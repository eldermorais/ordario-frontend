import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class ToastService {
  readonly message = signal<string | null>(null);
  readonly isVisible = signal<boolean>(false);
  readonly type = signal<'success' | 'error' | 'warning' | 'info'>('info');

  private timer: any = null;

  show(text: string, durationMs = 4000): void {
    this.info(text, durationMs);
  }

  success(text: string, durationMs = 4000): void {
    this.showWithType(text, 'success', durationMs);
  }

  error(text: string, durationMs = 4000): void {
    this.showWithType(text, 'error', durationMs);
  }

  warning(text: string, durationMs = 4000): void {
    this.showWithType(text, 'warning', durationMs);
  }

  info(text: string, durationMs = 4000): void {
    this.showWithType(text, 'info', durationMs);
  }

  private showWithType(text: string, type: 'success' | 'error' | 'warning' | 'info', durationMs = 4000): void {
    if (this.timer) {
      clearTimeout(this.timer);
    }
    this.message.set(text);
    this.type.set(type);
    this.isVisible.set(true);

    this.timer = setTimeout(() => {
      this.clear();
    }, durationMs);
  }

  clear(): void {
    this.isVisible.set(false);
    setTimeout(() => {
      if (!this.isVisible()) {
        this.message.set(null);
      }
    }, 250);
  }
}
