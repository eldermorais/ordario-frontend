import { Component, computed, input } from '@angular/core';

export const ICON_PATHS: Record<string, string> = {
  calendar: 'M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m18 0v-2a4 4 0 0 0-3-3.87M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8-7a4 4 0 0 1 0 8',
  reception: 'M4 21V3h16v18M9 21v-5h6v5M8 7h8M8 11h8',
  wallet: 'M3 6h17v15H3V6Zm0 0V3h14v3m-2 7h6v4h-6v-4Z',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2',
  chevron: 'm9 5 7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  close: 'm6 6 12 12M6 18 18 6',
  clock: 'M12 8v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  lock: 'M6 10h12v11H6V10Zm2 0V6a4 4 0 0 1 8 0v4',
  check: 'm5 12 4 4L19 6',
  search: 'm21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  arrow: 'M5 12h14m-5-5 5 5-5 5',
  info: 'M12 11v6m0-10v1M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  chart: 'M3 3v18h18M18 17V9m-5 8V5m-5 12v-5',
  refresh: 'M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16m0 5v-5h5'
};

@Component({
  selector: 'app-icon',
  standalone: true,
  template: `
    <svg
      [class]="svgClass()"
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path [attr.d]="d()" />
    </svg>
  `
})
export class IconComponent {
  readonly name = input<string>('calendar');
  readonly size = input<number>(20);
  readonly customClass = input<string>('');

  readonly d = computed(() => ICON_PATHS[this.name() || 'calendar'] || ICON_PATHS['calendar']);
  readonly svgClass = computed(() => {
    const extra = this.customClass();
    return extra ? `icon ${extra}` : 'icon';
  });
}
