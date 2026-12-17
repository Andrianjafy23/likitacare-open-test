import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { RealtimeService } from './realtime.service';

@Injectable({ providedIn: 'root' })
export class SoundService {
  private readonly realtime = inject(RealtimeService);
  private readonly critical = new Audio('/sounds/alarm-critical.wav');
  private readonly technical = new Audio('/sounds/alarm-technical.wav');
  readonly enabled = signal(false);
  readonly mutedUntil = signal<number | null>(null);
  readonly remainingSeconds = signal(0);
  readonly soundLabel = computed(() => this.mutedUntil() ? `Son coupé · ${this.remainingSeconds()} s` : this.enabled() ? 'Son actif' : 'Son désactivé');
  private previousIds = new Set<string>();
  private timer?: ReturnType<typeof setInterval>;

  constructor() {
    this.critical.loop = true;
    this.technical.loop = true;
    this.critical.preload = 'auto'; this.technical.preload = 'auto';
    effect(() => {
      const items = this.realtime.alarms().filter((alarm) => !alarm.acknowledgedAt);
      const ids = new Set(items.map((alarm) => alarm.alertId));
      const isNew = [...ids].some((id) => !this.previousIds.has(id));
      this.previousIds = ids;
      if (isNew) this.mutedUntil.set(null);
      this.refresh();
    });
  }

  async activate(): Promise<void> {
    this.enabled.set(true);
    try { await Promise.all([this.unlock(this.critical), this.unlock(this.technical)]); }
    catch { this.enabled.set(false); return; }
    this.refresh();
  }

  muteForTwoMinutes(): void {
    const until = Date.now() + 120_000;
    this.mutedUntil.set(until);
    this.stopAudio();
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      this.remainingSeconds.set(remaining);
      if (!remaining) { clearInterval(this.timer); this.timer = undefined; this.mutedUntil.set(null); this.refresh(); }
    }, 250);
    this.remainingSeconds.set(120);
  }

  private async unlock(audio: HTMLAudioElement): Promise<void> {
    audio.muted = true;
    await audio.play();
    audio.pause(); audio.currentTime = 0; audio.muted = false;
  }

  private refresh(): void {
    const active = this.realtime.alarms().filter((alarm) => !alarm.acknowledgedAt);
    if (!active.length || this.mutedUntil()) { this.stopAudio(); return; }
    if (!this.enabled()) return;
    const sound = active.some((alarm) => alarm.severity === 'critical') ? this.critical : this.technical;
    const other = sound === this.critical ? this.technical : this.critical;
    other.pause(); other.currentTime = 0;
    if (sound.paused) void sound.play().catch(() => this.enabled.set(false));
  }

  private stopAudio(): void { for (const audio of [this.critical, this.technical]) { audio.pause(); audio.currentTime = 0; } }
}
