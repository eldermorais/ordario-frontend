import { Component, HostListener, effect, ElementRef, input, output, viewChild } from '@angular/core';
import { A11yModule } from '@angular/cdk/a11y';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-drawer',
  standalone: true,
  imports: [A11yModule, IconComponent],
  template: `
    @if (isOpen()) {
      <div class="drawer-backdrop" (click)="onBackdropClick($event)">
        <dialog
          #dialogEl
          class="panel"
          open
          cdkTrapFocus
          [cdkTrapFocusAutoCapture]="true"
          aria-modal="true"
          [attr.aria-labelledby]="title() ? 'panel-title' : null"
          [style.width]="width()"
          (click)="$event.stopPropagation()"
        >
          @if (title() || kicker()) {
            <header class="panel-header">
              <div>
                @if (kicker()) {
                  <div class="eyebrow">{{ kicker() }}</div>
                }
                <h2 id="panel-title">{{ title() }}</h2>
              </div>
              <button
                type="button"
                class="icon-btn"
                id="close-panel"
                aria-label="Fechar painel"
                (click)="close()"
              >
                <app-icon [name]="'close'" />
              </button>
            </header>
          }
          <div class="panel-content-wrapper">
            <ng-content />
          </div>
        </dialog>
      </div>
    }
  `,
  styles: [`
    .drawer-backdrop {
      position: fixed;
      inset: 0;
      background: #152c3655;
      backdrop-filter: blur(2px);
      z-index: 50;
      display: flex;
      justify-content: flex-end;
    }
    .panel-content-wrapper {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      overflow: hidden;
    }
  `]
})
export class DrawerComponent {
  readonly isOpen = input<boolean>(false);
  readonly title = input<string>('');
  readonly kicker = input<string>('');
  readonly width = input<string>('480px');

  readonly closed = output<void>();

  private readonly dialogEl = viewChild<ElementRef<HTMLDialogElement>>('dialogEl');

  @HostListener('window:keydown.escape', ['$event'])
  onEscape(event: Event): void {
    if (this.isOpen()) {
      event.preventDefault();
      this.close();
    }
  }

  onBackdropClick(event: MouseEvent): void {
    this.close();
  }

  close(): void {
    this.closed.emit();
  }
}
