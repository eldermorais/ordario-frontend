import { Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface SegmentedTabItem {
  id: string;
  label: string;
  count?: number | null;
}

@Component({
  selector: 'app-segmented-tabs',
  standalone: true,
  imports: [CommonModule],
  styles: [`
    .seg-tab-count {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 20px;
      height: 18px;
      padding: 0 6px;
      border-radius: 999px;
      background: #fef3c7;
      color: #92400e;
      font-size: 11px;
      font-weight: 700;
      margin-left: 6px;
    }
  `],
  template: `
    <div class="patient-tabs" role="tablist" [attr.aria-label]="ariaLabel()">
      @for (tab of tabs(); track tab.id) {
        <button
          type="button"
          role="tab"
          [id]="'tab-' + tab.id"
          [class.active]="activeId() === tab.id"
          [attr.aria-selected]="activeId() === tab.id"
          (click)="tabChange.emit(tab.id)"
        >
          <span>{{ tab.label }}</span>
          @if (tab.count != null && tab.count > 0) {
            <span class="seg-tab-count">{{ tab.count }}</span>
          }
        </button>
      }
    </div>
  `
})
export class UiSegmentedTabsComponent {
  readonly tabs = input.required<SegmentedTabItem[]>();
  readonly activeId = input.required<string>();
  readonly ariaLabel = input<string>('Abas');
  readonly tabChange = output<string>();
}
