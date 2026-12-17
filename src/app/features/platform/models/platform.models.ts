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
  whatsappManagedAddonEnabled?: boolean;
  whatsappManagedQuotaOverride?: number | null;
  whatsappManagedExtraCredits?: number;
  whatsappManagedAddonPriceCents?: number | null;
  whatsappManagedUsedThisMonth?: number;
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
  whatsappManagedAddonEnabled?: boolean;
  whatsappManagedQuotaOverride?: number | null;
  clearWhatsappManagedQuotaOverride?: boolean;
  whatsappManagedExtraCredits?: number;
  whatsappManagedAddonPriceCents?: number | null;
}

export interface PlatformWhatsAppClinicUsageDto {
  clinicId: string;
  clinicName: string;
  usedCount: number;
}

export interface PlatformWhatsAppStatusDto {
  enabled: boolean;
  wabaId?: string | null;
  phoneNumberId?: string | null;
  displayPhoneNumber?: string | null;
  displayName?: string | null;
  hasAccessToken: boolean;
  maskedAccessToken?: string | null;
  templateConfirmation: string;
  templateDocument: string;
  templateReturn: string;
  qualityRating?: string | null;
  quotaTrial: number;
  quotaStarter: number;
  quotaEssencial: number;
  quotaPro: number;
  quotaEscala: number;
  quotaEnterprise: number;
  lastTestedAt?: string | null;
  lastTestStatus?: string | null;
  lastTestMessage?: string | null;
  updatedAt?: string | null;
  monthlyUsedCount: number;
  topClinics: PlatformWhatsAppClinicUsageDto[];
  metaAppId?: string | null;
  metaEmbeddedSignupConfigId?: string | null;
}

export interface PlatformWhatsAppUpdateDto {
  enabled?: boolean;
  wabaId?: string | null;
  phoneNumberId?: string | null;
  displayPhoneNumber?: string | null;
  displayName?: string | null;
  accessToken?: string | null;
  templateConfirmation?: string | null;
  templateDocument?: string | null;
  templateReturn?: string | null;
  quotaTrial?: number;
  quotaStarter?: number;
  quotaEssencial?: number;
  quotaPro?: number;
  quotaEscala?: number;
  quotaEnterprise?: number;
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
