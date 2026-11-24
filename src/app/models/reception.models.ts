import { AppointmentStatus } from './scheduling.models';

export interface QueueItemDto {
  appointmentId: string;
  unitId: string;
  patientId: string;
  patientName: string;
  patientDob: string;
  patientPhone?: string;
  doctorId: string;
  doctorName: string;
  procedureName: string;
  scheduledTime: string;
  durationMinutes?: number;
  status: AppointmentStatus;
  arrivalAt?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  waitMinutes?: number | null;
  serviceMinutes?: number | null;
  lateMinutes?: number | null;
  waitDurationSeconds?: number | null;
  serviceDurationSeconds?: number | null;
}

export interface ReceptionMetricsDto {
  unitId?: string;
  date?: string;
  expected?: number;
  waiting?: number;
  inProgress?: number;
  finished?: number;
  absent?: number;
  expectedCount?: number;
  waitingCount?: number;
  inProgressCount?: number;
  finishedCount?: number;
  absentCount?: number;
  averageWaitMinutes?: number;
}

export interface CheckinRequestDto {
  notes?: string;
  administrativeNotes?: string;
}

export interface ReasonRequestDto {
  reason: string;
}
