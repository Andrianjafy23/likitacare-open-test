import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { MonitorSummary } from '@starter/contracts';
import { ApiHealthService } from '../../core/api-health.service';
import { MonitorsApi } from '../../core/monitors.api';
import { RealtimeService } from '../../core/realtime.service';

type ApiState = 'loading' | 'online' | 'degraded' | 'offline';

@Component({
  selector: 'app-dashboard-page',
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage implements OnInit {
  private readonly health = inject(ApiHealthService);
  private readonly monitorsApi = inject(MonitorsApi);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly realtime = inject(RealtimeService);
  protected readonly monitors = signal<MonitorSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly now = signal(Date.now());
  protected readonly activeAlarms = computed(() => this.realtime.alarms());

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
      next: (items) => { this.monitors.set(items); this.loading.set(false); },
      error: () => { this.failed.set(true); this.loading.set(false); },
    });
  }

  latest(monitor: MonitorSummary) { return this.realtime.latest()[monitor.deviceId] ?? monitor.latest; }
  isOnline(monitor: MonitorSummary) {
    const received = this.realtime.lastReceivedAt()[monitor.deviceId];
    return received === undefined ? monitor.online : this.now() - received < 10_000;
  }
  hasAlarm(deviceId: string) { return this.activeAlarms().some((alarm) => alarm.deviceId === deviceId); }
}
