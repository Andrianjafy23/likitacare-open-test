import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-vital-value',
  standalone: true,
  template: `<div class="value" [attr.data-tone]="tone()"><span class="label">{{ label() }}</span><strong>{{ value() ?? '—' }}<small>{{ unit() }}</small></strong></div>`,
  styleUrl: './vital-value.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VitalValueComponent {
  readonly label = input.required<string>();
  readonly value = input<number | null>(null);
  readonly unit = input.required<string>();
  readonly tone = input<'spo2' | 'temperature' | 'muted'>('spo2');
}
