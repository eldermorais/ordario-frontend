export enum AppointmentStatus {
  SCHEDULED = 'SCHEDULED',       // status-0: Agendado
  CONFIRMED = 'CONFIRMED',       // status-1: Confirmado
  WAITING = 'WAITING',           // status-2: Aguardando atendimento
  IN_PROGRESS = 'IN_PROGRESS',   // status-3: Em atendimento
  FINISHED = 'FINISHED',         // status-4: Finalizado
  CANCELLED = 'CANCELLED',       // status-5: Cancelado
  ABSENT = 'ABSENT',             // status-6: Não compareceu
  LEFT = 'LEFT'                  // status-7: Desistiu após chegada
}

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  [AppointmentStatus.SCHEDULED]: 'Agendado',
  [AppointmentStatus.CONFIRMED]: 'Confirmado',
  [AppointmentStatus.WAITING]: 'Aguardando atendimento',
  [AppointmentStatus.IN_PROGRESS]: 'Em atendimento',
  [AppointmentStatus.FINISHED]: 'Finalizado',
  [AppointmentStatus.CANCELLED]: 'Cancelado',
  [AppointmentStatus.ABSENT]: 'Não compareceu',
  [AppointmentStatus.LEFT]: 'Desistiu após chegada'
};

export interface AppointmentResponseDto {
  id: string;
  clinicId: string;
  unitId: string;
  unitName: string;
  patientId: string;
  patientName: string;
  patientDob?: string;
  patientPhone?: string;
  doctorId: string;
  doctorName: string;
  doctorColor?: string;
  doctorInitials?: string;
  procedureId: string;
  procedureName: string;
  date: string;                  // YYYY-MM-DD
  time: string;                  // HH:mm
  durationMinutes: number;
  status: AppointmentStatus;
  arrivalAt?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  departureReason?: string | null;
  administrativeNotes?: string | null;
  version: number;
  sessionPackageId?: string | null;
  sessionPackageName?: string | null;
  sessionPackageUsedSessions?: number | null;
  sessionPackageTotalSessions?: number | null;
}

export interface AppointmentCreateDto {
  unitId: string;
  doctorId: string;
  patientId: string;
  procedureId: string;
  date: string;
  time: string;
  durationMinutes: number;
  administrativeNotes?: string;
  sessionPackageId?: string | null;
}

export interface AppointmentRescheduleDto {
  newDate: string;
  newTime: string;
  newDurationMinutes?: number;
  newDoctorId?: string;
  newProcedureId?: string;
  reason?: string;
  sessionPackageId?: string | null;
}

export interface AppointmentCancelDto {
  reason: string;
}

export interface AppointmentHistoryLogDto {
  id: string;
  appointmentId: string;
  action: string;
  author?: string;
  performedBy?: string;
  occurredAt?: string;
  timestamp?: string;
  details?: string;
}
