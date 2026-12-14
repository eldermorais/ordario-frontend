export type ReturnTaskStatus = 'pending' | 'scheduled' | 'completed' | 'closed';

export interface ReturnTaskResponseDto {
  id: string;
  clinicId: string;
  patientId: string;
  patientName: string;
  originEncounterId: string;
  originAppointmentId: string;
  originUnitId: string;
  originUnitName: string;
  originDate: string;
  periodStart: string;
  periodEnd: string;
  suggestedDoctorId: string;
  suggestedDoctorName: string;
  suggestedProcedureId?: string;
  suggestedProcedureName?: string;
  administrativeNote?: string;
  status: ReturnTaskStatus;
  linkedAppointmentId?: string;
  linkedAppointmentDate?: string;
  linkedAppointmentTime?: string;
  linkedAppointmentStatus?: string;
  completedAt?: string;
  closeReason?: string;
  closeDetails?: string;
  closedAt?: string;
  reopenReason?: string;
  reopenedAt?: string;
  version: number;
  createdAt: string;
  whatsappReplyStatus?: 'REQUESTED_SCHEDULE' | 'DECLINED_FOR_NOW' | string | null;
  whatsappReplyAt?: string | null;
  whatsappInviteSentAt?: string | null;
  patientPhone?: string | null;
}

export interface ReturnTaskAttemptDto {
  id: string;
  appointmentId: string;
  appointmentDate: string;
  appointmentTime: string;
  appointmentStatus: string;
  occurredAt: string;
}

export interface ReturnTaskEventDto {
  id: string;
  action: string;
  authorId?: string;
  authorName?: string;
  occurredAt: string;
  details?: Record<string, any>;
}

export interface ReturnTaskDetailDto {
  task: ReturnTaskResponseDto;
  attempts: ReturnTaskAttemptDto[];
  events: ReturnTaskEventDto[];
}

export interface LinkReturnAppointmentDto {
  appointmentId: string;
  reason?: string;
}

export interface CloseReturnTaskDto {
  reasonCode: string;
  details?: string;
}

export interface ReopenReturnTaskDto {
  reason: string;
}
