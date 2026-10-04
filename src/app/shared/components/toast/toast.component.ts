import { Component, inject } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-toast',
  standalone: true,
  template: `
    <div
      id="toast"
      role="status"
      aria-live="polite"
      [class.visible]="toastService.isVisible()"
    >
      {{ toastService.message() }}
    </div>
  `
})
export class ToastComponent {
  readonly toastService = inject(ToastService);
}
