import { Component, HostListener, ElementRef, OnDestroy, effect, inject, input, output, viewChild } from '@angular/core';
import { A11yModule } from '@angular/cdk/a11y';
import { IconComponent } from '../icon/icon.component';
import { DialogService } from '../../../core/services/dialog.service';

@Component({
  selector: 'app-drawer',
  standalone: true,
  imports: [A11yModule, IconComponent],
  template: `
    @if (isOpen()) {
      <div class="drawer-backdrop" (click)="onBackdropClick($event)" (wheel)="$event.preventDefault()">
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
          (wheel)="$event.stopPropagation()"
          (cancel)="$event.preventDefault(); close()"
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
      overscroll-behavior: contain;
    }
    .panel-content-wrapper {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overflow-x: hidden;
      overscroll-behavior: contain;
    }
  `]
})
export class DrawerComponent implements OnDestroy {
  private static openDrawers = 0;
  private static savedScrollY = 0;

  readonly isOpen = input<boolean>(false);
  readonly title = input<string>('');
  readonly kicker = input<string>('');
  readonly width = input<string>('480px');

  readonly closed = output<void>();

  private readonly dialogService = inject(DialogService);
  private readonly dialogEl = viewChild<ElementRef<HTMLDialogElement>>('dialogEl');
  private isLocked = false;

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        if (!this.isLocked) {
          this.isLocked = true;
          if (DrawerComponent.openDrawers === 0) {
            DrawerComponent.savedScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
            document.body.style.position = 'fixed';
            document.body.style.top = `-${DrawerComponent.savedScrollY}px`;
            document.body.style.left = '0';
            document.body.style.right = '0';
            document.body.style.width = '100%';
            document.body.style.overflowY = 'hidden';
          }
          DrawerComponent.openDrawers++;
        }
      } else {
        this.unlockScroll();
      }
    });
  }

  ngOnDestroy(): void {
    this.unlockScroll();
  }

  private unlockScroll(): void {
    if (this.isLocked) {
      this.isLocked = false;
      DrawerComponent.openDrawers = Math.max(0, DrawerComponent.openDrawers - 1);
      if (DrawerComponent.openDrawers === 0) {
        const scrollY = DrawerComponent.savedScrollY;
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.left = '';
        document.body.style.right = '';
        document.body.style.width = '';
        document.body.style.overflowY = '';
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          try {
            window.scrollTo(0, scrollY);
          } catch {
            // Ignored in non-browser test runners
          }
        }
      }
    }
  }

  @HostListener('window:keydown.escape', ['$event'])
  onEscape(event: Event): void {
    if (this.isOpen() && !this.dialogService.currentConfirm()) {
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
