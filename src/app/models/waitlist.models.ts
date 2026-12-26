export type WaitlistShift = 'MORNING' | 'AFTERNOON' | 'ANY';
export type WaitlistStatus = 'WAITING' | 'OFFERED' | 'BOOKED' | 'CANCELLED';

export const WAITLIST_SHIFT_LABELS: Record<WaitlistShift, string> = {
  ANY: 'Qualquer turno',
  MORNING: 'Manhã (até 12h)',
  AFTERNOON: 'Tarde (após 12h)'
};

export const WAITLIST_STATUS_LABELS: Record<WaitlistStatus, string> = {
  WAITING: 'Aguardando',
  OFFERED: 'Vaga ofertada',
  BOOKED: 'Agendado',
  CANCELLED: 'Cancelado'
};

export interface WaitlistEntryDto {
  id: string;
  unitId: string;
  unitName: string;
  patientId: string;
  patientName: string;
  patientPhone?: string | null;
  doctorId?: string | null;
  doctorName?: string | null;
  procedureId?: string | null;
  procedureName?: string | null;
  preferredShift: WaitlistShift;
  priorityLevel: number;
  status: WaitlistStatus;
  notes?: string | null;
  offeredDate?: string | null;
  offeredTime?: string | null;
  offeredDoctorId?: string | null;
  offeredDoctorName?: string | null;
  offeredAt?: string | null;
  bookedAppointmentId?: string | null;
  createdAt: string;
  whatsappDelivered?: boolean | null;
  whatsappFeedback?: string | null;
}

export interface WaitlistEntryCreateDto {
  unitId: string;
  patientId: string;
  doctorId?: string | null;
  procedureId?: string | null;
  preferredShift: WaitlistShift;
  priorityLevel: number;
  notes?: string | null;
}

export interface WaitlistOfferSlotDto {
  date: string;
  time: string;
  doctorId?: string | null;
  sendWhatsApp: boolean;
}
