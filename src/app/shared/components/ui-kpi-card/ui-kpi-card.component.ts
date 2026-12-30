import { Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IconComponent } from '../icon/icon.component';

export type KpiTone = 'primary' | 'warn' | 'info' | 'danger' | 'slate';

@Component({
  selector: 'app-kpi-card',
  standalone: true,
  imports: [CommonModule, IconComponent],
  styles: [`
    :host {
      display: block;
      min-width: 0;
    }
    .ui-kpi {
      width: 100%;
      height: 100%;
      background: #fff;
      border: 1px solid var(--line);
      border-top: 3px solid var(--primary);
      border-radius: var(--radius);
      padding: 15px 16px;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 8px;
      text-align: left;
      transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
    }
    .ui-kpi.clickable {
      cursor: pointer;
    }
    .ui-kpi.clickable:hover {
      transform: translateY(-1px);
      box-shadow: var(--shadow-md);
    }
    .ui-kpi.active {
      background: #f3faf8;
      border-color: var(--primary);
      box-shadow: 0 0 0 2px rgba(23, 102, 91, 0.18);
    }
    .ui-kpi.tone-warn { border-top-color: #d97706; }
    .ui-kpi.tone-info { border-top-color: #2c5990; }
    .ui-kpi.tone-danger { border-top-color: #dc2626; }
    .ui-kpi.tone-slate { border-top-color: #64748b; }

    .ui-kpi-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .ui-kpi-label {
      font-size: 12.5px;
      font-weight: 600;
      color: var(--muted);
      line-height: 1.3;
    }
    .ui-kpi-icon {
      width: 30px;
      height: 30px;
      border-radius: 8px;
      background: var(--primary-soft);
      color: var(--primary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .tone-warn .ui-kpi-icon { background: #fef6e6; color: #925613; }
    .tone-info .ui-kpi-icon { background: #edf4fd; color: #2c5990; }
    .tone-danger .ui-kpi-icon { background: #fdecec; color: #9f2d2d; }
    .tone-slate .ui-kpi-icon { background: #f0f3f2; color: #52625e; }

    .ui-kpi-value {
      font-family: "Plus Jakarta Sans", "Inter", ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 24px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--ink);
      line-height: 1.15;
      font-variant-numeric: tabular-nums;
    }
    .ui-kpi-sub {
      font-size: 12px;
      color: var(--muted);
      line-height: 1.35;
    }
  `],
  template: `
    @if (clickable()) {
      <button
        type="button"
        class="ui-kpi clickable"
        [class]="'ui-kpi clickable tone-' + tone()"
        [class.active]="active()"
        [attr.aria-label]="ariaLabel() || label()"
        [attr.aria-pressed]="active()"
        (click)="cardClick.emit()"
      >
        <div class="ui-kpi-top">
          <span class="ui-kpi-label">{{ label() }}</span>
          @if (icon()) {
            <span class="ui-kpi-icon"><app-icon [name]="icon()" [size]="15" /></span>
          }
        </div>
        <strong class="ui-kpi-value">{{ value() }}</strong>
        @if (subtitle()) {
          <span class="ui-kpi-sub">{{ subtitle() }}</span>
        }
      </button>
    } @else {
      <div [class]="'ui-kpi tone-' + tone()">
        <div class="ui-kpi-top">
          <span class="ui-kpi-label">{{ label() }}</span>
          @if (icon()) {
            <span class="ui-kpi-icon"><app-icon [name]="icon()" [size]="15" /></span>
          }
        </div>
        <strong class="ui-kpi-value">{{ value() }}</strong>
        @if (subtitle()) {
          <span class="ui-kpi-sub">{{ subtitle() }}</span>
        }
      </div>
    }
  `
})
export class UiKpiCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly subtitle = input<string>('');
  readonly icon = input<string>('');
  readonly tone = input<KpiTone>('primary');
  readonly clickable = input<boolean>(false);
  readonly active = input<boolean>(false);
  readonly ariaLabel = input<string>('');
  readonly cardClick = output<void>();
}
