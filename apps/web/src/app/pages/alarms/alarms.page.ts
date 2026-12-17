import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { AlarmDto, MonitorSummary } from '@starter/contracts';
import { forkJoin } from 'rxjs';
import { AlarmsApi } from '../../core/alarms.api';
import { CommandsApi } from '../../core/commands.api';
import { MonitorsApi } from '../../core/monitors.api';
import { AcknowledgeDialogComponent } from '../../shared/acknowledge-dialog/acknowledge-dialog.component';
import { StatusBadgeComponent } from '../../shared/status-badge/status-badge.component';

type AlarmFilter = 'all' | 'active' | 'critical' | 'technical';
interface ThresholdDraft { spo2: number; low: number; high: number; }

@Component({ selector: 'app-alarms-page', imports: [DatePipe, StatusBadgeComponent, AcknowledgeDialogComponent], templateUrl: './alarms.page.html', styleUrl: './alarms.page.scss', changeDetection: ChangeDetectionStrategy.OnPush })
export class AlarmsPage {
  private readonly alarmsApi = inject(AlarmsApi);
  private readonly commands = inject(CommandsApi);
  private readonly monitorsApi = inject(MonitorsApi);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly alarms = signal<AlarmDto[]>([]);
  protected readonly monitors = signal<MonitorSummary[]>([]);
  protected readonly filter = signal<AlarmFilter>('all');
  protected readonly monitorFilter = signal('all');
  protected readonly periodFilter = signal('today');
  protected readonly selectedAlarm = signal<AlarmDto | null>(null);
  protected readonly drafts = signal<Record<string, ThresholdDraft>>({});
  protected readonly notice = signal('');
  protected readonly loading = signal(true);
  protected readonly filtered = () => this.alarms().filter((alarm) => {
    if (this.monitorFilter() !== 'all' && alarm.deviceId !== this.monitorFilter()) return false;
    if (this.filter() === 'active' && (alarm.state !== 'raised' || alarm.acknowledgedAt)) return false;
    if (this.filter() === 'critical' && alarm.severity !== 'critical') return false;
    if (this.filter() === 'technical' && alarm.type !== 'technical') return false;
    if (this.periodFilter() === 'today' && Date.parse(alarm.raisedAt ?? alarm.timestamp) < new Date(new Date().setHours(0, 0, 0, 0)).getTime()) return false;
    return true;
  });

  constructor() { this.reload(); this.monitorsApi.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (items) => { this.monitors.set(items); this.drafts.set(Object.fromEntries(items.map((m) => [m.deviceId, { spo2: 90, low: 35, high: 38.5 }]))); } }); }
  protected count(filter: AlarmFilter) { return filter === 'all' ? this.alarms().length : filter === 'active' ? this.alarms().filter((a) => a.state === 'raised' && !a.acknowledgedAt).length : filter === 'critical' ? this.alarms().filter((a) => a.severity === 'critical').length : this.alarms().filter((a) => a.type === 'technical').length; }
  protected draft(id: string) { return this.drafts()[id] ?? { spo2: 90, low: 35, high: 38.5 }; }
  protected changeDraft(id: string, key: keyof ThresholdDraft, event: Event) { const value = Number((event.target as HTMLInputElement).value); this.drafts.update((all) => ({ ...all, [id]: { ...this.draft(id), [key]: value } })); }
  protected apply(id: string) {
    const draft = this.draft(id);
    const requests = [this.commands.send(id, { command: 'set-threshold', parameter: 'spo2', operator: 'lt', value: draft.spo2 }), this.commands.send(id, { command: 'set-threshold', parameter: 'temperature', operator: 'lt', value: draft.low }), this.commands.send(id, { command: 'set-threshold', parameter: 'temperature', operator: 'gt', value: draft.high })];
    forkJoin(requests).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => this.notice.set(`Seuils envoyés à ${id}.`), error: () => this.notice.set(`Échec de l’envoi des seuils à ${id}.`) });
  }
  protected applyToAll() { for (const monitor of this.monitors()) this.apply(monitor.deviceId); }
  protected status(monitor: MonitorSummary) { return monitor.online ? 'stable' as const : 'offline' as const; }
  protected label(monitor: MonitorSummary) { return monitor.online ? 'Actif' : 'Arrêté'; }
  protected duration(alarm: AlarmDto) {
    const seconds = Math.max(0, Math.floor(((alarm.clearedAt ? Date.parse(alarm.clearedAt) : Date.now()) - Date.parse(alarm.raisedAt ?? alarm.timestamp)) / 1000));
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  }
  protected exportCsv() {
    const headings = ['state', 'timestamp', 'deviceId', 'patientId', 'parameter', 'value', 'threshold', 'duration', 'acknowledgedBy', 'reason'];
    const rows = this.filtered().map((a) => [a.state, a.raisedAt ?? a.timestamp, a.deviceId, a.patientId, a.parameter, a.value, a.threshold, this.duration(a), a.acknowledgedBy, a.acknowledgementReason]);
    const csv = [headings, ...rows].map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' })); link.download = 'alarm-history.csv'; link.click(); URL.revokeObjectURL(link.href);
  }
  protected reload() { this.loading.set(true); this.alarmsApi.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (items) => { this.alarms.set(items.sort((a, b) => Date.parse(b.raisedAt ?? b.timestamp) - Date.parse(a.raisedAt ?? a.timestamp))); this.loading.set(false); }, error: () => { this.loading.set(false); this.notice.set("Impossible de charger l'historique des alarmes."); } }); }
}
