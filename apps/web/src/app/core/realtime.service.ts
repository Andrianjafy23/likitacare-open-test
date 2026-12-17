import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import type { AlarmDto, RealtimeEvent, VitalsMessage } from '@starter/contracts';

@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private readonly http = inject(HttpClient);
  readonly connected = signal(false);
  readonly alarms = signal<AlarmDto[]>([]);
  readonly latest = signal<Record<string, VitalsMessage>>({});
  readonly lastReceivedAt = signal<Record<string, number>>({});
  private source?: EventSource;
  private readonly clearedIds = new Set<string>();

  connect(): void {
    if (this.source) return;
    this.source = new EventSource('/api/stream');
    this.http.get<AlarmDto[]>('/api/alarms').subscribe({
      next: (items) => this.alarms.set(items.filter((alarm) => alarm.state === 'raised' && !this.clearedIds.has(alarm.alertId))),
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
          return;
        }
        const alarm = value.data;
        if (alarm.state === 'cleared') this.clearedIds.add(alarm.alertId);
        else this.clearedIds.delete(alarm.alertId);
        this.alarms.update((items) => alarm.state === 'cleared' ? items.filter((item) => item.alertId !== alarm.alertId) : [alarm, ...items.filter((item) => item.alertId !== alarm.alertId)]);
      } catch { /* Ignore malformed event frames and keep the stream alive. */ }
    };
    this.source.addEventListener('measurement', receive);
    this.source.addEventListener('alarm', receive);
  }

  close(): void { this.source?.close(); this.source = undefined; this.connected.set(false); }
}
