import { Component, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DrawerComponent } from '../../../shared/components/drawer/drawer.component';
import { AvatarComponent } from '../../../shared/components/avatar/avatar.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { ReceptionService } from '../services/reception.service';
import { ToastService } from '../../../core/services/toast.service';
import { QueueItemDto } from '../../../models/reception.models';
import { AppointmentResponseDto } from '../../../models/scheduling.models';

@Component({
  selector: 'app-checkin-drawer',
  standalone: true,
  imports: [CommonModule, FormsModule, DrawerComponent, AvatarComponent, IconComponent],
  template: `
    <app-drawer
      [isOpen]="isOpen()"
      title="Registrar Chegada"
      kicker="CONFERÊNCIA DE RECEPÇÃO"
      width="480px"
      (closed)="close()"
    >
      @if (item(); as q) {
        <form (ngSubmit)="onSubmit()" class="panel-form">
          <div class="panel-body">
            <div class="checkin-identity">
              <app-avatar [initials]="getInitials(q.patientName)" color="teal" size="large" />
              <h3>{{ q.patientName }}</h3>
              <p>Nascimento: <strong>{{ q.patientDob | date:'dd/MM/yyyy' }}</strong></p>
            </div>

            <dl class="details checkin-details">
              <dt>Médico</dt>
              <dd><strong>{{ q.doctorName }}</strong></dd>

              <dt>Procedimento</dt>
              <dd>{{ q.procedureName }}</dd>

              <dt>Horário Agendado</dt>
              <dd><strong>{{ q.scheduledTime }}</strong></dd>

              <dt>Telefone do Cadastro</dt>
              <dd>
                {{ q.patientPhone || 'Não informado' }}
                <button
                  type="button"
                  class="table-action"
                  style="display: block; padding-left: 0; margin-top: 3px;"
                  (click)="editPatient(q.patientId)"
                >
                  Editar em Pacientes
                </button>
              </dd>
            </dl>

            <label class="field" for="checkin-notes">
              Observação administrativa da chegada (opcional)
              <textarea
                id="checkin-notes"
                [(ngModel)]="notes"
                name="notes"
                rows="3"
                placeholder="Ex: Cadastro conferido, acompanhado de responsável..."
              ></textarea>
            </label>

            <div class="info-note">
              <app-icon name="clock" [size]="16" />
              <span>A chegada será gravada com a data e hora oficial atual da unidade.</span>
            </div>
          </div>

          <div class="panel-footer">
            <button type="button" class="button" (click)="attemptClose()">
              Voltar
            </button>
            <button
              type="submit"
              class="button primary"
              [disabled]="isSubmitting()"
            >
              @if (isSubmitting()) {
                Registrando...
              } @else {
                Confirmar Chegada
              }
            </button>
          </div>
        </form>
      }
    </app-drawer>
  `
})
export class CheckinDrawerComponent {
  private readonly receptionService = inject(ReceptionService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly isOpen = input<boolean>(false);
  readonly item = input<QueueItemDto | null>(null);

  readonly confirmed = output<AppointmentResponseDto>();
  readonly closed = output<void>();

  readonly isSubmitting = signal<boolean>(false);
  notes = '';

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        this.notes = '';
      }
    });
  }

  getInitials(name: string): string {
    const parts = name.trim().split(' ');
    if (parts.length > 1) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  attemptClose(): void {
    if (this.notes.trim() && !confirm('Descartar alterações? A observação de chegada ainda não foi salva.')) {
      return;
    }
    this.close();
  }

  close(): void {
    this.closed.emit();
  }

  editPatient(patientId: string): void {
    if (this.notes.trim() && !confirm('A observação de chegada não salva será descartada. Deseja abrir o cadastro do paciente?')) {
      return;
    }
    this.close();
    this.router.navigate(['/pacientes'], { queryParams: { id: patientId } });
  }

  onSubmit(): void {
    const q = this.item();
    if (!q) return;

    this.isSubmitting.set(true);
    const noteText = this.notes.trim();
    this.receptionService.checkin(q.appointmentId, {
      administrativeNotes: noteText || undefined
    }).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        this.toast.show(`Chegada de ${q.patientName} registrada com sucesso.`);
        this.confirmed.emit(res);
        this.close();
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.toast.show(err.error?.detail || 'Erro ao registrar check-in.');
      }
    });
  }
}
