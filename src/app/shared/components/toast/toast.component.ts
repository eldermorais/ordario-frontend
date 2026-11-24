import { Component, inject } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-toast',
  standalone: true,
  template: `
    <div
      id="toast"
      [attr.role]="toastService.type() === 'error' ? 'alert' : 'status'"
      aria-live="polite"
      [class.toast-success]="toastService.type() === 'success'"
      [class.toast-error]="toastService.type() === 'error'"
      [class.toast-warning]="toastService.type() === 'warning'"
      [class.toast-info]="toastService.type() === 'info'"
      [class.visible]="toastService.isVisible()"
    >
      <span>{{ toastService.message() }}</span>
      <button
        type="button"
        class="toast-close"
        aria-label="Fechar notificação"
        (click)="toastService.clear()"
      >
        ×
      </button>
    </div>
  `
})
export class ToastComponent {
  readonly toastService = inject(ToastService);
}
