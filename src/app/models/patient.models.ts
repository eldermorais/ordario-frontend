import { AddressDto } from './clinic.models';

export type ContactPreference = 'PHONE' | 'WHATSAPP' | 'EMAIL' | 'NONE';
export type PhoneOwner = 'PATIENT' | 'GUARDIAN';

export interface GuardianDto {
  name: string;
  relationship: string;
  phone: string;
}

export interface InsuranceInfoDto {
  insuranceName?: string;
  planName?: string;
  memberNumber?: string;
  insuranceExpiry?: string;
}

export interface PatientRequestDto {
  name: string;
  socialName?: string;
  cpf?: string;
  dob: string;
  gender?: string;
  phone?: string;
  alternatePhone?: string;
  phoneOwner?: PhoneOwner;
  email?: string;
  contactPreference?: ContactPreference;
  whatsappConsent?: boolean;
  hasGuardian?: boolean;
  guardian?: GuardianDto;
  address?: AddressDto;
  insurance?: InsuranceInfoDto;
  notes?: string;
  active?: boolean;

  // Campos para compatibilidade legada
  legalGuardianName?: string;
  legalGuardianCpf?: string;
  healthInsurance?: string;
  insuranceCardNumber?: string;
  administrativeNotes?: string;
}

export interface PatientResponseDto extends PatientRequestDto {
  id: string;
  clinicId: string;
  active: boolean;
  version: number;
  createdAt: string;
}

export interface PatientSummaryDto {
  id: string;
  name: string;
  socialName?: string;
  cpf?: string;
  dob: string;
  phone?: string;
  phoneOwner?: PhoneOwner;
  active: boolean;
}

export interface PatientDuplicateCheckDto {
  currentPatientId?: string;
  name: string;
  dob: string;
}
