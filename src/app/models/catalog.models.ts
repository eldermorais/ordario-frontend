export interface SpecialtyDto {
  id?: string;
  name: string;
  code: string;
  description?: string;
}

export interface ProcedureDto {
  id?: string;
  clinicId?: string;
  name: string;
  code: string;
  defaultDurationMinutes?: number;
  durationMinutes?: number;
  priceCents?: number;
  active: boolean;
  version?: number;
}

export interface ProfessionalResponseDto {
  id: string;
  clinicId?: string;
  fullName?: string;
  displayName?: string;
  name: string;
  council?: string;
  professionalCouncil: string;
  licenseNumber?: string;
  registrationNumber: string;
  color: string;
  initials: string;
  specialtyId?: string;
  specialtyName: string;
  specialties?: SpecialtyDto[];
  unitIds?: string[];
  active: boolean;
  version?: number;
}

export interface ProfessionalRequestDto {
  name: string;
  professionalCouncil: string;
  registrationNumber: string;
  color: string;
  initials: string;
  specialtyId: string;
  active?: boolean;
}

export interface OfferingDto {
  id?: string;
  unitId: string;
  professionalId: string;
  procedureId: string;
  customDurationMinutes?: number | null;
  basePriceCents?: number | null;
  active: boolean;
}

export interface AvailabilityRuleDto {
  id?: string;
  unitId: string;
  professionalId: string;
  dayOfWeek: number; // 1 = Monday ... 7 = Sunday
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  slotDurationMinutes: number;
  active: boolean;
}

export interface ScheduleBlockDto {
  id?: string;
  clinicId: string;
  unitId?: string | null;
  professionalId?: string | null;
  scope: 'CLINIC' | 'UNIT' | 'PROFESSIONAL';
  startDate: string;
  endDate: string;
  startTime?: string | null;
  endTime?: string | null;
  reason: string;
  active: boolean;
}

export interface EligibleSlotDto {
  date: string;
  time: string;
  durationMinutes: number;
  doctorId: string;
  unitId: string;
}
