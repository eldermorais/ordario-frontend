import { Component, HostListener, inject } from '@angular/core';
import { A11yModule } from '@angular/cdk/a11y';
import { DialogService } from '../../../core/services/dialog.service';

@Component({
  selector: 'app-confirm-modal',
  standalone: true,
  imports: [A11yModule],
  template: `
    @if (dialogService.currentConfirm(); as active) {
      <div class="confirmation-backdrop" (click)="cancel()">
        <dialog
          class="confirmation"
          open
          cdkTrapFocus
          [cdkTrapFocusAutoCapture]="true"
          aria-modal="true"
          aria-labelledby="confirmation-title"
          (click)="$event.stopPropagation()"
        >
          <div class="confirmation-body">
            <h2 id="confirmation-title">{{ active.title }}</h2>
            <p>{{ active.message }}</p>
          </div>
          <div class="panel-footer">
            <button
              type="button"
              class="button"
              id="confirmation-back"
              (click)="cancel()"
            >
              {{ active.cancelText }}
            </button>
            <button
              type="button"
              class="button"
              [class.primary]="!active.danger"
              [class.danger]="active.danger"
              [class.solid]="active.danger"
              id="confirmation-accept"
              (click)="confirm()"
            >
              {{ active.confirmText }}
            </button>
          </div>
        </dialog>
      </div>
    }
  `,
  styles: [`
    .confirmation-backdrop {
      position: fixed;
      inset: 0;
      background: #13282466;
      backdrop-filter: blur(2px);
      z-index: 60;
      display: grid;
      place-items: center;
    }
  `]
})
export class ConfirmModalComponent {
  readonly dialogService = inject(DialogService);

  @HostListener('window:keydown.escape', ['$event'])
  onEscape(event: Event): void {
    if (this.dialogService.currentConfirm()) {
      event.preventDefault();
      this.cancel();
    }
  }

  cancel(): void {
    this.dialogService.handleConfirmResult(false);
  }

  confirm(): void {
    this.dialogService.handleConfirmResult(true);
  }
}
