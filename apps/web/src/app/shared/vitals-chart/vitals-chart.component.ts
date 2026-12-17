import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';

export interface ChartPoint { timestamp: string; value: number | null; }
export interface AlarmMarker { timestamp: string; label: string; }

@Component({
  selector: 'app-vitals-chart',
  standalone: true,
  imports: [DatePipe],
  host: { '[class.compact]': 'compact()' },
  templateUrl: './vitals-chart.component.html',
  styleUrl: './vitals-chart.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VitalsChartComponent {
  readonly title = input.required<string>();
  readonly points = input.required<ChartPoint[]>();
  readonly min = input.required<number>();
  readonly max = input.required<number>();
  readonly unit = input.required<string>();
  readonly threshold = input<number | null>(null);
  readonly secondaryThreshold = input<number | null>(null);
  readonly tone = input<'spo2' | 'temperature'>('spo2');
  readonly markers = input<AlarmMarker[]>([]);
  readonly compact = input(false);
  protected readonly hovered = signal<ChartPoint | null>(null);
  protected readonly plotted = computed(() => {
    const values = this.points().filter((point) => point.value !== null);
    if (!values.length) return [];
    const step = Math.max(1, Math.ceil(values.length / 1200));
    const sampled = values.filter((_, index) => index % step === 0);
    if (sampled.at(-1) !== values.at(-1)) sampled.push(values.at(-1)!);
    return sampled.map((point, index) => ({
      ...point,
      x: values.length === 1 ? 500 : index / (values.length - 1) * 1000,
      y: this.y(point.value!),
    }));
  });
  protected readonly linePoints = computed(() => this.plotted().map((point) => `${point.x},${point.y}`).join(' '));
  protected readonly thresholdY = computed(() => this.threshold() === null ? null : this.y(this.threshold()!));
  protected readonly secondaryThresholdY = computed(() => this.secondaryThreshold() === null ? null : this.y(this.secondaryThreshold()!));
  protected readonly thresholdText = computed(() => this.thresholdY() === null ? '' : `${this.thresholdY()},${this.thresholdY()}`);
  protected readonly hoverX = computed(() => {
    const point = this.hovered();
    const plotted = this.plotted();
    if (!point || !plotted.length) return null;
    return plotted.reduce((best, item) => Math.abs(Date.parse(item.timestamp) - Date.parse(point.timestamp)) < Math.abs(Date.parse(best.timestamp) - Date.parse(point.timestamp)) ? item : best).x;
  });
  protected readonly timeLabels = computed(() => {
    const points = this.points();
    if (!points.length) return [];
    return [points[0], points[Math.floor((points.length - 1) / 2)], points[points.length - 1]].map((point) => new Date(point.timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  });

  protected y(value: number): number {
    const range = this.max() - this.min() || 1;
    return 220 - ((value - this.min()) / range) * 200;
  }

  protected markerX(marker: AlarmMarker): number {
    const points = this.points();
    if (points.length < 2) return 500;
    const start = Date.parse(points[0].timestamp); const end = Date.parse(points[points.length - 1].timestamp);
    if (end <= start) return 500;
    return Math.max(0, Math.min(1000, (Date.parse(marker.timestamp) - start) / (end - start) * 1000));
  }

  protected onPointerMove(event: PointerEvent): void {
    const points = this.plotted();
    if (!points.length) return;
    const rect = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * 1000;
    const selected = points.reduce((best, item) => Math.abs(item.x - x) < Math.abs(best.x - x) ? item : best);
    this.hovered.set(selected);
  }
}
