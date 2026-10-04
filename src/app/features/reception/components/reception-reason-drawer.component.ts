import { Component, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DrawerComponent } from '../../../shared/components/drawer/drawer.component';
import { ReceptionService } from '../services/reception.service';
import { ToastService } from '../../../core/services/toast.service';
import { QueueItemDto } from '../../../models/reception.models';
import { AppointmentResponseDto } from '../../../models/scheduling.models';

@Component({
  selector: 'app-reception-reason-drawer',
  standalone: true,
  imports: [CommonModule, FormsModule, DrawerComponent],
  template: `
    <app-drawer
      [isOpen]="isOpen()"
      [title]="action() === 'undo' ? 'Desfazer Check-in?' : 'Registrar Desistência?'"
      kicker="CORREÇÃO OPERACIONAL"
      width="480px"
      (closed)="close()"
    >
      @if (item(); as q) {
        <form (ngSubmit)="onSubmit()" class="panel-form">
          <div class="panel-body">
            <p class="form-intro">
              Paciente: <strong>{{ q.patientName }}</strong>.
              @if (action() === 'undo') {
                A consulta voltará ao status anterior à chegada. A ação ficará registrada na trilha de auditoria.
              } @else {
                O paciente realizou check-in e desistiu antes do atendimento médico. Este registro não contabilizará falta.
              }
            </p>

            <label class="field" for="reception-reason-text">
              {{ action() === 'undo' ? 'Justificativa obrigatória *' : 'Motivo da desistência *' }}
              <textarea
                id="reception-reason-text"
                [(ngModel)]="reason"
                name="reason"
                rows="4"
                required
                placeholder="Informe detalhadamente o motivo da operação..."
              ></textarea>
            </label>
          </div>

          <div class="panel-footer">
            <button type="button" class="button" (click)="close()">
              Voltar
            </button>
            <button
              type="submit"
              class="button danger"
              [disabled]="!reason.trim() || isSubmitting()"
            >
              @if (isSubmitting()) {
                Salvando...
              } @else {
                {{ action() === 'undo' ? 'Confirmar Desfazer Check-in' : 'Confirmar Desistência' }}
              }
            </button>
          </div>
        </form>
      }
    </app-drawer>
  `
})
export class ReceptionReasonDrawerComponent {
  private readonly receptionService = inject(ReceptionService);
  private readonly toast = inject(ToastService);

  readonly isOpen = input<boolean>(false);
  readonly item = input<QueueItemDto | null>(null);
  readonly action = input<'undo' | 'departure'>('undo');

  readonly completed = output<AppointmentResponseDto>();
  readonly closed = output<void>();

  readonly isSubmitting = signal<boolean>(false);
  reason = '';

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        this.reason = '';
      }
    });
  }

  close(): void {
    this.closed.emit();
  }

  onSubmit(): void {
    const q = this.item();
    if (!q || !this.reason.trim()) return;

    this.isSubmitting.set(true);
    const op$ = this.action() === 'undo'
      ? this.receptionService.undoCheckin(q.appointmentId, { reason: this.reason.trim() })
      : this.receptionService.markDeparture(q.appointmentId, { reason: this.reason.trim() });

    op$.subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        this.toast.show(this.action() === 'undo' ? 'Check-in desfeito.' : 'Desistência registrada.');
        this.completed.emit(res);
        this.close();
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.toast.show(err.error?.detail || 'Erro ao processar ação.');
      }
    });
  }
}
