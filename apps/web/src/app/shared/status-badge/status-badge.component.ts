import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type MonitorStatus = 'stable' | 'critical' | 'technical' | 'offline' | 'stopped';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  template: `<span class="badge" [attr.data-status]="status()" role="status">{{ icon() }} {{ label() }}</span>`,
  styleUrl: './status-badge.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusBadgeComponent {
  readonly status = input.required<MonitorStatus>();
  readonly label = input.required<string>();
  protected icon() {
    return ({ stable: '●', critical: '⚠', technical: '⌁', offline: '○', stopped: 'Ⅱ' } as const)[this.status()];
  }
}
