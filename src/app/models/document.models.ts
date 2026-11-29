import { PatientSex } from './patient.models';

export type ClinicalDocumentType =
  | 'PRESCRIPTION'
  | 'CERTIFICATE'
  | 'EXAMS'
  | 'ATTENDANCE_DECLARATION'
  | 'REFERRAL'
  | 'MEDICAL_REPORT'
  | 'CONSENT_TERM';
export type ClinicalDocumentStatus = 'DRAFT' | 'COMPLETED' | 'CANCELLED' | 'REPLACED' | 'DISCARDED';
export type SignatureStatus = 'UNSIGNED' | 'SIGNED' | 'REVOKED';
export type DocumentDeliveryMode = 'PDF_DIRECT' | 'SECURE_LINK';
export type DeliveryStatus = 'QUEUED' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';

export interface SendDocumentWhatsappRequestDto {
  deliveryMode: DocumentDeliveryMode;
  customMessage?: string | null;
}

export interface DocumentDeliveryResponseDto {
  id: string;
  documentId: string;
  patientId: string;
  channel: string;
  deliveryMode: DocumentDeliveryMode;
  recipientPhone?: string | null;
  recipientEmail?: string | null;
  providerCode: string;
  providerMessageId?: string | null;
  deliveryStatus: DeliveryStatus;
  messagePreview?: string | null;
  errorMessage?: string | null;
  sentBy: string;
  sentAt: string;
  deliveredAt?: string | null;
  readAt?: string | null;
  whatsappUrl?: string | null;
}

export interface PublicDocumentVerificationDto {
  found: boolean;
  status: 'VALID' | 'CANCELLED' | 'REPLACED' | 'EXPIRED' | 'DRAFT' | 'NOT_FOUND' | string;
  validationCode: string;
  documentType?: ClinicalDocumentType | null;
  prescriptionType?: PrescriptionType | null;
  documentTitle?: string | null;
  issuedDate?: string | null;
  validUntil?: string | null;
  doctorName?: string | null;
  doctorRegistration?: string | null;
  clinicName?: string | null;
  unitName?: string | null;
  patientMaskedName?: string | null;
  signatureStatus: SignatureStatus;
  signatureProvider?: string | null;
  signerCertificateCn?: string | null;
  signedAt?: string | null;
  contentHashSha256?: string | null;
  cancelReason?: string | null;
  privacyNotice?: string | null;
}

export const DOCUMENT_TYPE_ORDER: ClinicalDocumentType[] = [
  'PRESCRIPTION',
  'CERTIFICATE',
  'ATTENDANCE_DECLARATION',
  'EXAMS',
  'REFERRAL',
  'MEDICAL_REPORT',
  'CONSENT_TERM'
];

export const DOCUMENT_TYPE_SHORT_BADGES: Record<ClinicalDocumentType, string> = {
  PRESCRIPTION: 'Rx',
  CERTIFICATE: 'At',
  EXAMS: 'Ex',
  ATTENDANCE_DECLARATION: 'DC',
  REFERRAL: 'Enc',
  MEDICAL_REPORT: 'Laudo',
  CONSENT_TERM: 'TCLE'
};

export type PrescriptionType =
  | 'SIMPLE'
  | 'ANTIMICROBIAL'
  | 'SPECIAL_CONTROL_C1'
  | 'NOTIFICATION_B1'
  | 'NOTIFICATION_B2'
  | 'NOTIFICATION_A'
  | 'SPECIAL_RETINOID_C2';

export type MedicineControlType =
  | 'SIMPLE'
  | 'ANTIMICROBIAL'
  | 'CONTROLLED_C1'
  | 'LIST_B1'
  | 'LIST_B2'
  | 'LIST_A'
  | 'LIST_C2';

export interface PrescriptionTypeMetadata {
  type: PrescriptionType;
  label: string;
  shortLabel: string;
  officialHeader: string;
  defaultTitle: string;
  copiesCount: number;
  validityDays: number | null;
  maxItems: number | null;
  maxTreatmentDays: number | null;
  tone: 'simple' | 'antimicrobial' | 'c1' | 'b' | 'a' | 'c2';
  legalBasis: string;
  requiresPatientSex: boolean;
  requiresPatientAddress: boolean;
  requiresNotificationNumber: boolean;
  requiresConsentTerm: boolean;
}

export const PRESCRIPTION_TYPE_ORDER: PrescriptionType[] = [
  'SIMPLE',
  'ANTIMICROBIAL',
  'SPECIAL_CONTROL_C1',
  'NOTIFICATION_B1',
  'NOTIFICATION_B2',
  'NOTIFICATION_A',
  'SPECIAL_RETINOID_C2'
];

export const PRESCRIPTION_TYPE_META: Record<PrescriptionType, PrescriptionTypeMetadata> = {
  SIMPLE: {
    type: 'SIMPLE',
    label: 'Receita Simples',
    shortLabel: 'Simples',
    officialHeader: 'RECEITUÁRIO MÉDICO',
    defaultTitle: 'Receita Médica',
    copiesCount: 1,
    validityDays: null,
    maxItems: null,
    maxTreatmentDays: null,
    tone: 'simple',
    legalBasis: 'Uso geral · tarja vermelha comum / isentos',
    requiresPatientSex: false,
    requiresPatientAddress: false,
    requiresNotificationNumber: false,
    requiresConsentTerm: false
  },
  ANTIMICROBIAL: {
    type: 'ANTIMICROBIAL',
    label: 'Antimicrobiano',
    shortLabel: 'Antimicrobiano',
    officialHeader: 'RECEITUÁRIO DE ANTIMICROBIANO (RDC 471/2021)',
    defaultTitle: 'Receita de Antimicrobiano',
    copiesCount: 2,
    validityDays: 10,
    maxItems: null,
    maxTreatmentDays: 10,
    tone: 'antimicrobial',
    legalBasis: 'RDC Anvisa nº 471/2021 · 2 vias · validade 10 dias',
    requiresPatientSex: true,
    requiresPatientAddress: false,
    requiresNotificationNumber: false,
    requiresConsentTerm: false
  },
  SPECIAL_CONTROL_C1: {
    type: 'SPECIAL_CONTROL_C1',
    label: 'Controle Especial (C1)',
    shortLabel: 'Controle C1',
    officialHeader: 'RECEITUÁRIO DE CONTROLE ESPECIAL',
    defaultTitle: 'Receituário de Controle Especial (C1)',
    copiesCount: 2,
    validityDays: 30,
    maxItems: 3,
    maxTreatmentDays: 60,
    tone: 'c1',
    legalBasis: 'Portaria SVS/MS nº 344/1998 (Lista C1) · 2 vias · validade 30 dias',
    requiresPatientSex: false,
    requiresPatientAddress: true,
    requiresNotificationNumber: false,
    requiresConsentTerm: false
  },
  NOTIFICATION_B1: {
    type: 'NOTIFICATION_B1',
    label: 'Notificação B1 (Azul)',
    shortLabel: 'Notif. B1',
    officialHeader: 'NOTIFICAÇÃO DE RECEITA B1 — PSICOTRÓPICOS (AZUL)',
    defaultTitle: 'Notificação de Receita B1',
    copiesCount: 2,
    validityDays: 30,
    maxItems: null,
    maxTreatmentDays: 60,
    tone: 'b',
    legalBasis: 'Portaria 344/98 Lista B1 · Talonário Azul · validade 30 dias',
    requiresPatientSex: false,
    requiresPatientAddress: true,
    requiresNotificationNumber: true,
    requiresConsentTerm: false
  },
  NOTIFICATION_B2: {
    type: 'NOTIFICATION_B2',
    label: 'Notificação B2 (Azul)',
    shortLabel: 'Notif. B2',
    officialHeader: 'NOTIFICAÇÃO DE RECEITA B2 — ANOREXÍGENOS (AZUL)',
    defaultTitle: 'Notificação de Receita B2',
    copiesCount: 2,
    validityDays: 30,
    maxItems: 1,
    maxTreatmentDays: 30,
    tone: 'b',
    legalBasis: 'Portaria 344/98 Lista B2 / RDC 50 · máx. 1 substância · validade 30 dias',
    requiresPatientSex: false,
    requiresPatientAddress: true,
    requiresNotificationNumber: true,
    requiresConsentTerm: false
  },
  NOTIFICATION_A: {
    type: 'NOTIFICATION_A',
    label: 'Notificação A (Amarela)',
    shortLabel: 'Notif. A',
    officialHeader: 'NOTIFICAÇÃO DE RECEITA A — ENTORPECENTES (AMARELA)',
    defaultTitle: 'Notificação de Receita A',
    copiesCount: 2,
    validityDays: 30,
    maxItems: 1,
    maxTreatmentDays: 30,
    tone: 'a',
    legalBasis: 'Portaria 344/98 Listas A1/A2/A3 · Talonário Amarelo · máx. 1 item · 30 dias',
    requiresPatientSex: false,
    requiresPatientAddress: true,
    requiresNotificationNumber: true,
    requiresConsentTerm: false
  },
  SPECIAL_RETINOID_C2: {
    type: 'SPECIAL_RETINOID_C2',
    label: 'Retinoide (Lista C2)',
    shortLabel: 'Retinoide C2',
    officialHeader: 'NOTIFICAÇÃO DE RECEITA ESPECIAL — RETINOIDES (LISTA C2)',
    defaultTitle: 'Notificação Especial — Lista C2',
    copiesCount: 2,
    validityDays: 30,
    maxItems: 1,
    maxTreatmentDays: 30,
    tone: 'c2',
    legalBasis: 'Portaria 344/98 Lista C2 · máx. 1 item · exige Termo de Consentimento',
    requiresPatientSex: true,
    requiresPatientAddress: true,
    requiresNotificationNumber: true,
    requiresConsentTerm: true
  }
};

export function mapMedicineControlToPrescriptionType(controlType?: MedicineControlType | null): PrescriptionType {
  switch (controlType) {
    case 'ANTIMICROBIAL':
      return 'ANTIMICROBIAL';
    case 'CONTROLLED_C1':
      return 'SPECIAL_CONTROL_C1';
    case 'LIST_B1':
      return 'NOTIFICATION_B1';
    case 'LIST_B2':
      return 'NOTIFICATION_B2';
    case 'LIST_A':
      return 'NOTIFICATION_A';
    case 'LIST_C2':
      return 'SPECIAL_RETINOID_C2';
    default:
      return 'SIMPLE';
  }
}

export function getMedicineControlBadgeLabel(controlType?: MedicineControlType | null, anvisaList?: string | null): string | null {
  switch (controlType) {
    case 'ANTIMICROBIAL':
      return 'Antimicrobiano · 2 vias';
    case 'CONTROLLED_C1':
      return 'Controle C1 · 2 vias';
    case 'LIST_B1':
      return anvisaList ? `Lista ${anvisaList} · Azul` : 'Lista B1 · Azul';
    case 'LIST_B2':
      return 'Lista B2 · Azul';
    case 'LIST_A':
      return anvisaList ? `Lista ${anvisaList} · Amarela` : 'Lista A · Amarela';
    case 'LIST_C2':
      return 'Lista C2 · Termo';
    default:
      return null;
  }
}

export const DOCUMENT_TYPE_LABELS: Record<ClinicalDocumentType, string> = {
  PRESCRIPTION: 'Receita Médica',
  CERTIFICATE: 'Atestado Médico',
  EXAMS: 'Solicitação de Exames',
  ATTENDANCE_DECLARATION: 'Declaração de Comparecimento',
  REFERRAL: 'Encaminhamento Médico',
  MEDICAL_REPORT: 'Relatório / Laudo Médico',
  CONSENT_TERM: 'Termo de Consentimento (TCLE)'
};

export const DOCUMENT_STATUS_LABELS: Record<ClinicalDocumentStatus, string> = {
  DRAFT: 'Rascunho',
  COMPLETED: 'Concluído',
  CANCELLED: 'Cancelado',
  REPLACED: 'Substituído',
  DISCARDED: 'Rascunho descartado'
};

export interface DocumentItemDto {
  itemOrder?: number;
  name: string;
  presentation?: string;
  dose?: string;
  route?: string;
  frequency?: string;
  duration?: string;
  quantity?: string;
  notes?: string;

  // Compatibilidade transitória
  title?: string;
  dosage?: string;
  instructions?: string;
  orderIndex?: number;
}

export interface DocumentResponseDto {
  id: string;
  encounterId?: string | null;
  origin?: string;
  patientId: string;
  patientName: string;
  patientDob?: string;
  patientSex?: PatientSex | null;
  patientAgeLabel?: string | null;
  patientFullAddress?: string | null;
  authorId: string;
  authorName: string;
  doctorRegistration?: string;
  clinicId: string;
  clinicName?: string;
  unitId: string;
  unitName?: string;
  issuerAddress?: string | null;
  issuerPhone?: string | null;
  type: ClinicalDocumentType;
  prescriptionType?: PrescriptionType | null;
  copiesCount?: number | null;
  validUntil?: string | null;
  notificationNumber?: string | null;
  notificationSeries?: string | null;
  splitGroupId?: string | null;
  consentTermAcknowledged?: boolean;
  status: ClinicalDocumentStatus;
  originalId?: string | null;
  originalDocumentId?: string | null;
  replacedById?: string | null;
  title: string;
  documentDate: string;
  startDate?: string | null;
  days?: number | null;
  text?: string | null;
  justification?: string | null;
  cidCode?: string | null;
  cidDescription?: string | null;
  showCidOnPrint?: boolean;
  arrivalTime?: string | null;
  departureTime?: string | null;
  companionName?: string | null;
  companionDocument?: string | null;
  targetSpecialty?: string | null;
  referralUrgency?: string | null;
  reportPurpose?: string | null;
  patientAcceptedTerm?: boolean;
  completedAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  version: number;
  items: DocumentItemDto[];
  contentHashSha256?: string | null;
  validationCode?: string | null;
  signatureStatus?: SignatureStatus;
  signatureProvider?: string | null;
  signerCertificateCn?: string | null;
  signedAt?: string | null;
  hasSignedPdf?: boolean;

  // Compatibilidade transitória
  doctorId?: string;
  doctorName?: string;
  certificateDays?: number | null;
  cid10?: string | null;
  body?: string;
  issuedAt?: string | null;
  supersededById?: string | null;
}

export interface DocumentCreateDto {
  patientId?: string;
  encounterId?: string;
  unitId?: string;
  type: ClinicalDocumentType;
  prescriptionType?: PrescriptionType;
  notificationNumber?: string | null;
  notificationSeries?: string | null;
  consentTermAcknowledged?: boolean;
  originalDocumentId?: string;
  title?: string;
  documentDate?: string;
  startDate?: string | null;
  days?: number | null;
  text?: string | null;
  justification?: string | null;
  cidCode?: string | null;
  cidDescription?: string | null;
  showCidOnPrint?: boolean;
  arrivalTime?: string | null;
  departureTime?: string | null;
  companionName?: string | null;
  companionDocument?: string | null;
  targetSpecialty?: string | null;
  referralUrgency?: string | null;
  reportPurpose?: string | null;
  patientAcceptedTerm?: boolean;
  items?: DocumentItemDto[];
}

export interface DocumentDraftDto {
  version: number;
  title: string;
  documentDate: string;
  prescriptionType?: PrescriptionType;
  notificationNumber?: string | null;
  notificationSeries?: string | null;
  consentTermAcknowledged?: boolean;
  startDate?: string | null;
  days?: number | null;
  text?: string | null;
  justification?: string | null;
  cidCode?: string | null;
  cidDescription?: string | null;
  showCidOnPrint?: boolean;
  arrivalTime?: string | null;
  departureTime?: string | null;
  companionName?: string | null;
  companionDocument?: string | null;
  targetSpecialty?: string | null;
  referralUrgency?: string | null;
  reportPurpose?: string | null;
  patientAcceptedTerm?: boolean;
  items?: DocumentItemDto[];

  // Compatibilidade transitória
  body?: string;
  certificateDays?: number | null;
  cid10?: string | null;
}

export interface PrescriptionSplitGroupDto {
  prescriptionType: PrescriptionType;
  title?: string;
  justification?: string;
  notificationNumber?: string;
  notificationSeries?: string;
  consentTermAcknowledged?: boolean;
  items: DocumentItemDto[];
}

export interface PrescriptionSplitRequestDto {
  encounterId?: string;
  patientId?: string;
  unitId?: string;
  documentDate?: string;
  groups: PrescriptionSplitGroupDto[];
}

export interface DocumentCompleteDto {
  version: number;
}

export interface DocumentCancelDto {
  reason: string;
  version: number;
}

export interface MedicineCatalogDto {
  id: string;
  name: string;
  activeIngredient?: string;
  presentation?: string;
  dosageForm?: string;
  defaultRoute?: string;
  regulatoryCategory?: string;
  registrationNumber?: string;
  manufacturer?: string;
  status?: string;
  custom?: boolean;
  controlType?: MedicineControlType;
  anvisaList?: string | null;
  maxTreatmentDays?: number | null;
  requiresConsentTerm?: boolean;
}

export interface Cid10Dto {
  code: string;
  description: string;
  category?: string;
  chapter?: string;
  popularTerms?: string;
  isFrequent?: boolean;
}

export interface PrescriptionTemplateCreateDto {
  name: string;
  category?: string;
  prescriptionType?: PrescriptionType;
  generalNotes?: string;
  items: DocumentItemDto[];
}

export interface PrescriptionTemplateDto {
  id: string;
  name: string;
  category?: string;
  prescriptionType?: PrescriptionType;
  generalNotes?: string;
  createdAt?: string;
  updatedAt?: string;
  items: DocumentItemDto[];
}

export interface PrescriptionFavoriteItemCreateDto {
  label?: string;
  name: string;
  presentation?: string;
  dose?: string;
  route?: string;
  frequency?: string;
  duration?: string;
  quantity?: string;
  notes?: string;
}

export interface PrescriptionFavoriteItemDto extends PrescriptionFavoriteItemCreateDto {
  id: string;
  usageCount?: number;
  createdAt?: string;
  updatedAt?: string;
}
