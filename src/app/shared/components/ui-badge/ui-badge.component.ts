import { Component, computed, input } from '@angular/core';

export type UiBadgeTone = 'success' | 'warn' | 'danger' | 'info' | 'neutral';

const TONE_CLASS_MAP: Record<UiBadgeTone, string> = {
  success: 'status-1',
  warn: 'status-2',
  danger: 'status-4',
  info: 'status-0',
  neutral: 'status-3'
};

@Component({
  selector: 'app-ui-badge',
  standalone: true,
  template: `
    <span class="badge" [class]="toneClass()">{{ label() }}</span>
  `
})
export class UiBadgeComponent {
  readonly label = input.required<string>();
  readonly tone = input<UiBadgeTone>('neutral');
  readonly toneClass = computed(() => TONE_CLASS_MAP[this.tone()]);
}
