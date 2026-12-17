import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { AlarmDto, MonitorSummary, StoredMeasurement } from '@starter/contracts';
import { combineLatest, map, switchMap } from 'rxjs';
import { CommandsApi } from '../../core/commands.api';
import { MeasurementsApi } from '../../core/measurements.api';
import { MonitorsApi } from '../../core/monitors.api';
import { RealtimeService } from '../../core/realtime.service';
import { AcknowledgeDialogComponent } from '../../shared/acknowledge-dialog/acknowledge-dialog.component';
import { StatusBadgeComponent, type MonitorStatus } from '../../shared/status-badge/status-badge.component';
import { VitalValueComponent } from '../../shared/vital-value/vital-value.component';
import { VitalsChartComponent, type AlarmMarker, type ChartPoint } from '../../shared/vitals-chart/vitals-chart.component';

@Component({ selector: 'app-patient-detail-page', imports: [DatePipe, RouterLink, StatusBadgeComponent, VitalValueComponent, VitalsChartComponent, AcknowledgeDialogComponent], templateUrl: './patient-detail.page.html', styleUrl: './patient-detail.page.scss', changeDetection: ChangeDetectionStrategy.OnPush })
export class PatientDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly monitorsApi = inject(MonitorsApi);
  private readonly measurementsApi = inject(MeasurementsApi);
  private readonly commands = inject(CommandsApi);
  protected readonly realtime = inject(RealtimeService);
  protected readonly monitor = signal<MonitorSummary | null>(null);
  protected readonly history = signal<StoredMeasurement[]>([]);
  protected readonly period = signal(15);
  protected readonly loading = signal(true);
  protected readonly actionMessage = signal('');
  protected readonly now = signal(Date.now());
  protected readonly thresholdSpo2 = signal(90);
  protected readonly thresholdTempLow = signal(35);
  protected readonly thresholdTempHigh = signal(38.5);
  protected readonly selectedAlarm = signal<AlarmDto | null>(null);
  protected readonly alarms = computed(() => this.realtime.alarmHistory().filter((alarm) => alarm.deviceId === this.monitor()?.deviceId));
  protected readonly activeAlarms = computed(() => this.alarms().filter((alarm) => alarm.state === 'raised'));
  protected readonly recentAlarms = computed(() => this.alarms().filter((alarm) => Date.parse(alarm.raisedAt ?? alarm.timestamp) >= this.now() - 60 * 60_000));
  protected readonly points = computed(() => {
    const id = this.monitor()?.deviceId;
    if (!id) return [];
    const live = this.realtime.trails()[id] ?? [];
    const all = [...this.history().map((row) => row.payload), ...live];
    return [...new Map(all.map((item) => [`${item.sequence}:${item.timestamp}`, item])).values()].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  });
  protected readonly spo2Points = computed<ChartPoint[]>(() => this.points().map((item) => ({ timestamp: item.timestamp, value: item.spo2?.value ?? null })));
  protected readonly tempPoints = computed<ChartPoint[]>(() => this.points().map((item) => ({ timestamp: item.timestamp, value: item.temperature?.value ?? null })));
  protected readonly markers = computed<AlarmMarker[]>(() => this.recentAlarms().filter((alarm) => alarm.type === 'threshold').map((alarm) => ({ timestamp: alarm.raisedAt ?? alarm.timestamp, label: alarm.message })));
  protected readonly latest = computed(() => { const monitor = this.monitor(); return monitor ? this.realtime.latest()[monitor.deviceId] ?? monitor.latest : null; });
  protected readonly monitorStatus = computed<MonitorStatus>(() => {
    if (this.activeAlarms().some((alarm) => !alarm.acknowledgedAt && alarm.severity === 'critical')) return 'critical';
    if (this.activeAlarms().some((alarm) => !alarm.acknowledgedAt && alarm.type === 'technical')) return 'technical';
    const monitor = this.monitor();
    if (!monitor) return 'offline';
    const receivedAt = this.realtime.lastReceivedAt()[monitor.deviceId];
    const lastSeen = receivedAt ?? (monitor.lastSeenAt ? Date.parse(monitor.lastSeenAt) : 0);
    return lastSeen > 0 && this.now() - lastSeen < 10_000 ? 'stable' : 'offline';
  });

  constructor() {
    const clock = setInterval(() => this.now.set(Date.now()), 1000);
    this.destroyRef.onDestroy(() => clearInterval(clock));
    this.route.paramMap.pipe(
      switchMap((params) => this.monitorsApi.list().pipe(map((monitors) => ({ monitors, deviceId: params.get('deviceId') ?? 'MON-001' })))),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: ({ monitors, deviceId }) => {
        const selected = monitors.find((item) => item.deviceId === deviceId) ?? monitors[0] ?? null;
        this.monitor.set(selected); this.loading.set(false);
        if (selected) this.loadHistory(selected.deviceId);
      }, error: () => this.loading.set(false),
    });
  }

  protected setPeriod(minutes: number) { this.period.set(minutes); const monitor = this.monitor(); if (monitor) this.loadHistory(monitor.deviceId); }
  protected isActive(alarm: AlarmDto) { return alarm.state === 'raised'; }
  protected send(command: 'start' | 'stop') {
    const monitor = this.monitor(); if (!monitor) return;
    this.commands.send(monitor.deviceId, { command }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => this.actionMessage.set(command === 'stop' ? 'Commande d’arrêt envoyée au moniteur.' : 'Commande de reprise envoyée au moniteur.'), error: () => this.actionMessage.set('La commande n’a pas pu être envoyée.') });
  }
  protected applyThresholds() {
    const id = this.monitor()?.deviceId; if (!id) return;
    const commands = [
      this.commands.send(id, { command: 'set-threshold', parameter: 'spo2', operator: 'lt', value: this.thresholdSpo2() }),
      this.commands.send(id, { command: 'set-threshold', parameter: 'temperature', operator: 'lt', value: this.thresholdTempLow() }),
      this.commands.send(id, { command: 'set-threshold', parameter: 'temperature', operator: 'gt', value: this.thresholdTempHigh() }),
    ];
    combineLatest(commands).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => this.actionMessage.set('Les trois commandes de seuil ont été envoyées au simulateur.'), error: () => this.actionMessage.set('Une ou plusieurs commandes de seuil ont échoué.') });
  }
  protected lastPoint(key: 'spo2' | 'temperature') { return this.latest()?.[key]?.value ?? null; }
  protected detailLabel() { return this.monitorStatus() === 'critical' ? 'Alarme' : this.monitorStatus() === 'technical' ? 'Capteur débranché' : this.monitorStatus() === 'stable' ? 'Stable' : 'Hors ligne'; }
  protected unit(key: 'spo2' | 'temperature') { return key === 'spo2' ? '%' : '°C'; }

  private loadHistory(deviceId: string) {
    this.loading.set(true); const end = new Date(); const start = new Date(end.getTime() - this.period() * 60_000);
    this.measurementsApi.history(deviceId, start, end, 2400).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (page) => { this.history.set(page.items); this.realtime.seedMeasurements(deviceId, page.items); this.loading.set(false); }, error: () => { this.loading.set(false); } });
  }
}
