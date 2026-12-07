export type ClinicStatus = 'TRIAL' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
export type ClinicPlanCode = 'TRIAL' | 'STARTER' | 'ESSENCIAL' | 'PRO' | 'ESCALA' | 'ENTERPRISE';

export interface PlatformOverviewDto {
  totalClinics: number;
  activeClinics: number;
  trialClinics: number;
  suspendedClinics: number;
  totalUsers: number;
  totalPatients: number;
}

export interface PlatformClinicSummaryDto {
  id: string;
  name: string;
  slug: string;
  cnpj?: string | null;
  status: ClinicStatus;
  planCode: ClinicPlanCode;
  trialEndsAt?: string | null;
  suspendedAt?: string | null;
  suspensionReason?: string | null;
  maxUnits: number;
  maxUsers: number;
  unitsCount: number;
  usersCount: number;
  whiteLabelEnabled: boolean;
  showPoweredBy: boolean;
  primaryColor: string;
  createdAt: string;
}

export interface PlatformAuditLogDto {
  id: string;
  actorUserId: string;
  targetClinicId?: string | null;
  action: string;
  detailsJson?: string | null;
  createdAt: string;
}

export interface PlatformClinicDetailDto {
  clinic: PlatformClinicSummaryDto;
  auditLogs: PlatformAuditLogDto[];
}

export interface PlatformClinicPlanUpdateDto {
  planCode: ClinicPlanCode;
  trialEndsAt?: string | null;
  maxUnits?: number;
  maxUsers?: number;
  whiteLabelEnabled?: boolean;
  showPoweredBy?: boolean;
}

export interface PlatformAssistedAccessResponseDto {
  token: string;
  expiresInMs: number;
  clinicId: string;
  clinicName: string;
  clinicSlug: string;
  user: {
    id: string;
    clinicId: string | null;
    name: string;
    email: string;
    role: 'ADMIN' | 'DOCTOR' | 'RECEPTIONIST' | 'SUPER_ADMIN';
    active: boolean;
    professionalId: string | null;
    professionalName: string | null;
    assignedUnitIds: string[];
    version: number;
  };
}
