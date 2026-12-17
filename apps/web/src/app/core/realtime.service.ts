import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import type { AlarmDto, RealtimeEvent, VitalsMessage } from '@starter/contracts';
import type { StoredMeasurement } from '@starter/contracts';

@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private readonly http = inject(HttpClient);
  readonly connected = signal(false);
  readonly alarms = signal<AlarmDto[]>([]);
  readonly alarmHistory = signal<AlarmDto[]>([]);
  readonly latest = signal<Record<string, VitalsMessage>>({});
  readonly trails = signal<Record<string, VitalsMessage[]>>({});
  readonly lastReceivedAt = signal<Record<string, number>>({});
  private source?: EventSource;
  private readonly clearedIds = new Set<string>();

  connect(): void {
    if (this.source) return;
    this.source = new EventSource('/api/stream');
    this.http.get<AlarmDto[]>('/api/alarms').subscribe({
      next: (items) => {
        this.mergeAlarmHistory(items);
        this.alarms.set(this.alarmHistory().filter((alarm) => alarm.state === 'raised' && !this.clearedIds.has(alarm.alertId)));
      },
      error: () => undefined,
    });
    this.source.onopen = () => this.connected.set(true);
    this.source.onerror = () => this.connected.set(false);
    const receive = (event: Event) => {
      const message = event as MessageEvent<string>;
      try {
        const value = JSON.parse(message.data) as RealtimeEvent;
        if (value.type === 'measurement') {
          this.latest.update((items) => ({ ...items, [value.data.deviceId]: value.data }));
          this.lastReceivedAt.update((items) => ({ ...items, [value.data.deviceId]: Date.now() }));
          this.trails.update((items) => {
            const cutoff = Date.now() - 60_000;
            const previous = items[value.data.deviceId] ?? [];
            return { ...items, [value.data.deviceId]: [...previous, value.data].filter((point) => Date.parse(point.timestamp) >= cutoff).slice(-300) };
          });
          return;
        }
        const alarm = value.data;
        if (alarm.state === 'cleared') this.clearedIds.add(alarm.alertId);
        else this.clearedIds.delete(alarm.alertId);
        this.mergeAlarmHistory([alarm]);
        this.alarms.update((items) => alarm.state === 'cleared' ? items.filter((item) => item.alertId !== alarm.alertId) : [alarm, ...items.filter((item) => item.alertId !== alarm.alertId)]);
      } catch { /* Ignore malformed event frames and keep the stream alive. */ }
    };
    this.source.addEventListener('measurement', receive);
    this.source.addEventListener('alarm', receive);
  }

  close(): void { this.source?.close(); this.source = undefined; this.connected.set(false); }

  seedMeasurements(deviceId: string, history: StoredMeasurement[]): void {
    this.trails.update((current) => {
      const combined = [...(current[deviceId] ?? []), ...history.map((row) => row.payload)];
      const unique = new Map(combined.map((item) => [`${item.sequence}:${item.timestamp}`, item]));
      return { ...current, [deviceId]: [...unique.values()].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp)).slice(-300) };
    });
  }

  markAcknowledged(alertId: string, by: string, reason: string): void {
    const acknowledgedAt = new Date().toISOString();
    this.alarms.update((items) => items.map((alarm) => alarm.alertId === alertId ? { ...alarm, acknowledgedAt, acknowledgedBy: by, acknowledgementReason: reason } : alarm));
    this.alarmHistory.update((items) => items.map((alarm) => alarm.alertId === alertId ? { ...alarm, acknowledgedAt, acknowledgedBy: by, acknowledgementReason: reason } : alarm));
  }

  private mergeAlarmHistory(updates: AlarmDto[]): void {
    this.alarmHistory.update((existing) => {
      const merged = new Map(existing.map((alarm) => [alarm.alertId, alarm]));
      for (const update of updates) {
        const previous = merged.get(update.alertId);
        const previousAt = Date.parse(previous?.timestamp ?? '');
        const updateAt = Date.parse(update.timestamp);
        const newest = previous && previousAt > updateAt ? previous : update;
        merged.set(update.alertId, {
          ...previous,
          ...newest,
          raisedAt: update.raisedAt ?? previous?.raisedAt ?? previous?.timestamp ?? update.timestamp,
          clearedAt: update.clearedAt ?? (update.state === 'cleared' ? update.timestamp : previous?.clearedAt ?? null),
          acknowledgedAt: update.acknowledgedAt ?? previous?.acknowledgedAt ?? null,
          acknowledgedBy: update.acknowledgedBy ?? previous?.acknowledgedBy ?? null,
          acknowledgementReason: update.acknowledgementReason ?? previous?.acknowledgementReason ?? null,
        });
      }
      return [...merged.values()].sort((a, b) => Date.parse(b.raisedAt ?? b.timestamp) - Date.parse(a.raisedAt ?? a.timestamp));
    });
  }
}
