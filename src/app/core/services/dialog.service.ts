import { Injectable, signal } from '@angular/core';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

interface ConfirmState extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

@Injectable({
  providedIn: 'root'
})
export class DialogService {
  readonly currentConfirm = signal<ConfirmState | null>(null);

  confirm(options: ConfirmOptions): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.currentConfirm.set({
        ...options,
        confirmText: options.confirmText ?? 'Confirmar',
        cancelText: options.cancelText ?? 'Voltar',
        danger: options.danger ?? false,
        resolve
      });
    });
  }

  handleConfirmResult(result: boolean): void {
    const active = this.currentConfirm();
    if (active) {
      this.currentConfirm.set(null);
      active.resolve(result);
    }
  }
}
