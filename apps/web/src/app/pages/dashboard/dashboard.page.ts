import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import type { MonitorSummary } from '@starter/contracts';
import { RouterLink } from '@angular/router';
import { ApiHealthService } from '../../core/api-health.service';
import { MonitorsApi } from '../../core/monitors.api';
import { RealtimeService } from '../../core/realtime.service';
import { MeasurementsApi } from '../../core/measurements.api';
import { StatusBadgeComponent, type MonitorStatus } from '../../shared/status-badge/status-badge.component';
import { VitalValueComponent } from '../../shared/vital-value/vital-value.component';
import { VitalsChartComponent, type AlarmMarker, type ChartPoint } from '../../shared/vitals-chart/vitals-chart.component';

type ApiState = 'loading' | 'online' | 'degraded' | 'offline';

@Component({
  selector: 'app-dashboard-page',
  imports: [DatePipe, RouterLink, StatusBadgeComponent, VitalValueComponent, VitalsChartComponent],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage implements OnInit {
  private readonly health = inject(ApiHealthService);
  private readonly monitorsApi = inject(MonitorsApi);
  private readonly measurementsApi = inject(MeasurementsApi);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly realtime = inject(RealtimeService);
  protected readonly monitors = signal<MonitorSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly now = signal(Date.now());
  protected readonly search = signal('');
  protected readonly filter = signal<'all' | 'alarms' | 'stable' | 'offline'>('all');
  protected readonly sort = signal<'severity' | 'patient'>('severity');
  protected readonly activeAlarms = computed(() => this.realtime.alarms());
  protected readonly visibleMonitors = computed(() => {
    const term = this.search().trim().toLocaleLowerCase('fr');
    const filtered = this.monitors().filter((monitor) => {
      const status = this.statusFor(monitor);
      const matchesFilter = this.filter() === 'all' || (this.filter() === 'alarms' && (status === 'critical' || status === 'technical')) || (this.filter() === 'stable' && status === 'stable') || (this.filter() === 'offline' && (status === 'offline' || status === 'stopped'));
      const matchesTerm = !term || `${monitor.patientId} ${monitor.deviceId}`.toLocaleLowerCase('fr').includes(term);
      return matchesFilter && matchesTerm;
    });
    return filtered.sort((a, b) => {
      if (this.sort() === 'patient') return a.patientId.localeCompare(b.patientId, 'fr');
      const rank: Record<MonitorStatus, number> = { critical: 0, technical: 1, offline: 2, stopped: 3, stable: 4 };
      return rank[this.statusFor(a)] - rank[this.statusFor(b)];
    });
  });
  protected readonly criticalCount = computed(() => this.activeAlarms().filter((alarm) => alarm.severity === 'critical').length);
  protected readonly technicalCount = computed(() => this.activeAlarms().filter((alarm) => alarm.type === 'technical').length);
  protected readonly stableCount = computed(() => this.monitors().filter((monitor) => this.statusFor(monitor) === 'stable').length);
  protected readonly offlineCount = computed(() => this.monitors().filter((monitor) => this.statusFor(monitor) === 'offline' || this.statusFor(monitor) === 'stopped').length);
  protected readonly activeMonitorCount = computed(() => this.monitors().filter((monitor) => this.isOnline(monitor)).length);
  protected readonly latestAge = computed(() => {
    const received = Math.max(0, ...Object.values(this.realtime.lastReceivedAt()));
    return received ? Math.max(0, Math.floor((this.now() - received) / 1000)) : null;
  });

  protected readonly apiState = toSignal(
    this.health.check().pipe(
      map((h): ApiState => (h.status === 'ok' ? 'online' : 'degraded')),
      catchError(() => of<ApiState>('offline')),
      startWith<ApiState>('loading'),
    ),
    { requireSync: true },
  );

  ngOnInit(): void {
    this.realtime.connect();
    const clock = setInterval(() => this.now.set(Date.now()), 1000);
    this.destroyRef.onDestroy(() => clearInterval(clock));
    this.monitorsApi.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (items) => {
        this.monitors.set(items); this.loading.set(false);
        const end = new Date(); const start = new Date(end.getTime() - 60_000);
        for (const monitor of items) this.measurementsApi.history(monitor.deviceId, start, end, 300).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (page) => this.realtime.seedMeasurements(monitor.deviceId, page.items), error: () => undefined });
      },
      error: () => { this.failed.set(true); this.loading.set(false); },
    });
  }

  latest(monitor: MonitorSummary) { return this.realtime.latest()[monitor.deviceId] ?? monitor.latest; }
  series(monitor: MonitorSummary, key: 'spo2' | 'temperature'): ChartPoint[] {
    const trail = this.realtime.trails()[monitor.deviceId] ?? [];
    return trail.map((item) => ({ timestamp: item.timestamp, value: item[key]?.value ?? null }));
  }
  markers(deviceId: string): AlarmMarker[] { return this.activeAlarms().filter((alarm) => alarm.deviceId === deviceId && alarm.type !== 'technical').map((alarm) => ({ timestamp: alarm.timestamp, label: alarm.message })); }
  lastSeenSeconds(monitor: MonitorSummary): number {
    const received = this.realtime.lastReceivedAt()[monitor.deviceId];
    if (received !== undefined) return Math.max(0, Math.floor((this.now() - received) / 1000));
    return monitor.lastSeenAt ? Math.max(0, Math.floor((this.now() - Date.parse(monitor.lastSeenAt)) / 1000)) : 0;
  }
  statusFor(monitor: MonitorSummary): MonitorStatus {
    const alarms = this.activeAlarms().filter((alarm) => alarm.deviceId === monitor.deviceId && !alarm.acknowledgedAt);
    if (alarms.some((alarm) => alarm.severity === 'critical')) return 'critical';
    if (alarms.some((alarm) => alarm.type === 'technical')) return 'technical';
    return this.isOnline(monitor) ? 'stable' : 'offline';
  }
  statusLabel(status: MonitorStatus): string { return ({ stable: 'Stable', critical: 'Alarme', technical: 'Capteur débranché', offline: 'Arrêté / hors ligne', stopped: 'Arrêté' })[status]; }
  isOnline(monitor: MonitorSummary) {
    const received = this.realtime.lastReceivedAt()[monitor.deviceId];
    return received === undefined ? monitor.online : this.now() - received < 10_000;
  }
  hasAlarm(deviceId: string) { return this.activeAlarms().some((alarm) => alarm.deviceId === deviceId); }
  updateSearch(event: Event): void { this.search.set((event.target as HTMLInputElement).value); }
}
