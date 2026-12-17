import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AlarmDto } from '@starter/contracts';
import { AlarmsApi } from '../../core/alarms.api';
import { RealtimeService } from '../../core/realtime.service';

@Component({ selector: 'app-acknowledge-dialog', standalone: true, imports: [FormsModule, DatePipe], templateUrl: './acknowledge-dialog.component.html', styleUrl: './acknowledge-dialog.component.scss', changeDetection: ChangeDetectionStrategy.OnPush })
export class AcknowledgeDialogComponent {
  readonly alarm = input.required<AlarmDto>();
  readonly dismissed = output<void>();
  readonly saved = output<void>();
  protected readonly reasons = ['Patient examiné, situation prise en charge', 'Capteur repositionné ou remplacé', 'Fausse alarme (mouvement, capteur mal posé)', 'Autre'];
  private readonly api = inject(AlarmsApi);
  private readonly realtime = inject(RealtimeService);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected by = '';
  protected selectedReason = this.reasons[0];
  protected comment = '';
  protected canSubmit() { return !!this.by.trim() && !!this.selectedReason && (this.selectedReason !== 'Autre' || !!this.comment.trim()); }
  protected cancel() { this.dismissed.emit(); }
  protected submit() {
    if (!this.canSubmit()) return;
    this.busy.set(true); this.error.set('');
    this.api.acknowledge(this.alarm().alertId, { by: this.by.trim(), reason: this.selectedReason === 'Autre' ? this.comment.trim() : this.selectedReason }).subscribe({
      next: () => {
        const reason = this.selectedReason === 'Autre' ? this.comment.trim() : this.selectedReason;
        this.realtime.markAcknowledged(this.alarm().alertId, this.by.trim(), reason);
        this.busy.set(false); this.saved.emit(); this.dismissed.emit();
      },
      error: () => { this.busy.set(false); this.error.set("L'acquittement n'a pas été enregistré. Réessayez."); },
    });
  }
}
