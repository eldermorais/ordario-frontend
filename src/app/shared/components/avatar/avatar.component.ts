import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-avatar',
  standalone: true,
  template: `
    <span class="avatar" [class]="classes()">
      {{ initials() }}
    </span>
  `
})
export class AvatarComponent {
  readonly initials = input.required<string>();
  readonly color = input<string>('teal'); // 'teal' | 'blue' | 'violet' | ''
  readonly size = input<'small' | 'regular' | 'large'>('regular');

  readonly classes = computed(() => {
    const parts: string[] = [];
    if (this.color()) parts.push(this.color());
    if (this.size() === 'small') parts.push('small');
    if (this.size() === 'large') parts.push('large');
    return parts.join(' ');
  });
}
