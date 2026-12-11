export interface ConfirmationSettingsDto {
  leadHours: number;
  windowStart: string;
  windowEnd: string;
  template: string;
  revision?: number;
  automationEnabled?: boolean;
  secondReminderHours?: number;
  webhookVerifyToken?: string | null;
  autoCancelOnWebhook?: boolean;
  clinicId?: string | null;
  emailEnabled?: boolean;
  emailSubjectTemplate?: string | null;
}

export interface AutomationRunSummaryDto {
  evaluated: number;
  sent: number;
  skipped: number;
  failed: number;
  executedAt: string;
  message: string;
}

export interface ConfirmationReminderDto {
  id: string;
  clinicId: string;
  appointmentId: string;
  appointmentVersion: string;
  channel: string;
  ruleRevision: number;
  dedupeKey: string;
  recipientName: string;
  recipientPhone: string | null;
  recipientEmail?: string | null;
  recipientKind: string;
  message: string;
  state: 'prepared' | 'sent' | 'failed' | 'awaiting' | 'responded' | 'stale';
  manual: boolean;
  invalidatedAt?: string;
  invalidationReason?: string;
  createdAt: string;
  createdBy?: string;
}

export interface ConfirmationEligibilityDto {
  appointmentId: string;
  eligible: boolean;
  reason?: string;
  currentReminder?: ConfirmationReminderDto;
}

export interface SendReminderRequestDto {
  result: 'success' | 'failure';
  operationId?: string;
}

export interface SimulateResponseRequestDto {
  type: 'confirm' | 'cancel' | 'reschedule';
}

export interface RescheduleRequestDto {
  id: string;
  clinicId: string;
  appointmentId: string;
  reminderId?: string;
  status: 'OPEN' | 'RESOLVED' | 'CLOSED' | 'open' | 'closed' | 'resolved';
  resolution?: string;
  reason?: string;
  requestedAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
  patientName?: string;
  patientPhone?: string;
  doctorName?: string;
  unitName?: string;
  appointmentDate?: string;
  appointmentTime?: string;
  appointmentStatus?: string;
}
