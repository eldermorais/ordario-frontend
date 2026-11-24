import { Component, computed, input } from '@angular/core';
import { AppointmentStatus, APPOINTMENT_STATUS_LABELS } from '../../../models/scheduling.models';

const STATUS_CLASS_MAP: Record<AppointmentStatus, string> = {
  [AppointmentStatus.SCHEDULED]: 'status-0',
  [AppointmentStatus.CONFIRMED]: 'status-1',
  [AppointmentStatus.WAITING]: 'status-2',
  [AppointmentStatus.IN_PROGRESS]: 'status-5',
  [AppointmentStatus.FINISHED]: 'status-finished',
  [AppointmentStatus.CANCELLED]: 'status-4',
  [AppointmentStatus.ABSENT]: 'status-6',
  [AppointmentStatus.LEFT]: 'status-7'
};

@Component({
  selector: 'app-status-badge',
  standalone: true,
  template: `
    <span class="badge" [class]="badgeClass()">
      {{ label() }}
    </span>
  `
})
export class StatusBadgeComponent {
  readonly status = input<AppointmentStatus | string>('SCHEDULED');

  readonly normalizedStatus = computed(() => {
    const raw = this.status();
    // Suporte tanto ao enum quanto a strings legadas
    if (Object.values(AppointmentStatus).includes(raw as AppointmentStatus)) {
      return raw as AppointmentStatus;
    }
    // Mapeamento de texto em português do protótipo
    switch (raw) {
      case 'Agendada':
      case 'Agendado':
        return AppointmentStatus.SCHEDULED;
      case 'Confirmada':
      case 'Confirmado':
        return AppointmentStatus.CONFIRMED;
      case 'Na recepção':
      case 'Aguardando':
        return AppointmentStatus.WAITING;
      case 'Em atendimento':
        return AppointmentStatus.IN_PROGRESS;
      case 'Atendida':
      case 'Finalizado':
        return AppointmentStatus.FINISHED;
      case 'Cancelada':
      case 'Cancelado':
        return AppointmentStatus.CANCELLED;
      case 'Falta':
      case 'Não compareceu':
        return AppointmentStatus.ABSENT;
      case 'Desistência':
      case 'Desistiu após chegada':
        return AppointmentStatus.LEFT;
      default:
        return AppointmentStatus.SCHEDULED;
    }
  });

  readonly badgeClass = computed(() => STATUS_CLASS_MAP[this.normalizedStatus()]);
  readonly label = computed(() => APPOINTMENT_STATUS_LABELS[this.normalizedStatus()]);
}
