import { DocumentResponseDto } from './document.models';

export interface VitalsDto {
  pressure?: string;
  heartRate?: string;
  temperature?: string;
  saturation?: string;
  weight?: string;
  height?: string;
}

export interface ClinicalContentDto {
  chief?: string;
  hpi?: string;
  background?: string;
  exam?: string;
  evolution?: string;
  diagnosis?: string;
  plan?: string;
  returnNote?: string;
  returnPlan?: ReturnPlanDto;
  vitals?: VitalsDto;
}

export interface AddendumResponseDto {
  id: string;
  encounterId: string;
  authorId: string;
  authorName: string;
  reason: string;
  text: string;
  createdAt: string;
}

export interface AddendumCreateDto {
  reason: string;
  text: string;
}

export interface EncounterResponseDto {
  id: string;
  appointmentId: string;
  patientId: string;
  patientName: string;
  patientDob?: string;
  doctorId: string;
  doctorName: string;
  unitId: string;
  unitName?: string;
  status: 'DRAFT' | 'FINAL';
  startedAt: string;
  finishedAt?: string | null;
  chiefComplaint?: string;
  hpi?: string;
  background?: string;
  physicalExam?: string;
  evolution?: string;
  diagnosis?: string;
  plan?: string;
  returnNotes?: string;
  vitals?: VitalsDto;
  content?: ClinicalContentDto;
  addenda: AddendumResponseDto[];
  version: number;
}

export interface StartEncounterDto {
  appointmentId: string;
}

export interface ClinicalDraftDto {
  content: ClinicalContentDto;
  version: number;
}

export interface ReturnPlanDto {
  indicated?: boolean;
  mode?: 'days' | 'range';
  days?: number | string;
  startDate?: string;
  endDate?: string;
  suggestedDoctorId?: string;
  suggestedProcedureId?: string;
  clinicalGuidance?: string;
  administrativeNote?: string;
  reviewed?: boolean;
}

export interface FinalizeEncounterDto {
  content: ClinicalContentDto;
  version: number;
  returnPlan?: ReturnPlanDto;
}

export interface AllergyDto {
  id?: string;
  patientId?: string;
  status: 'UNKNOWN' | 'DENIED' | 'REGISTERED';
  text?: string;
  authorName?: string;
  occurredAt?: string;
  registeredAt?: string;
}

export interface MedicationDto {
  id?: string;
  patientId?: string;
  status: 'UNKNOWN' | 'DENIED' | 'REGISTERED';
  text?: string;
  authorName?: string;
  occurredAt?: string;
  registeredAt?: string;
}

export interface ChartAccessLogDto {
  id: string;
  doctorName?: string;
  origin: string;
  occurredAt: string;
}

export type AttachmentCategory =
  | 'EXAM_RESULT'
  | 'MEDICAL_REPORT'
  | 'PRESCRIPTION_SCAN'
  | 'EXTERNAL_DOCUMENT'
  | 'OTHER';

export const ATTACHMENT_CATEGORY_LABELS: Record<AttachmentCategory, string> = {
  EXAM_RESULT: 'Resultado de Exame',
  MEDICAL_REPORT: 'Laudo / Relatório',
  PRESCRIPTION_SCAN: 'Receita Digitalizada',
  EXTERNAL_DOCUMENT: 'Documento Externo',
  OTHER: 'Outro'
};

export interface AttachmentDto {
  id?: string;
  patientId?: string;
  encounterId?: string | null;
  name: string;
  mimeType?: string;
  mime?: string;
  storageKey?: string;
  sizeBytes?: number;
  category?: AttachmentCategory;
  url?: string;
  description?: string;
  authorName?: string;
  uploadedByRole?: string;
  hasBinaryContent?: boolean;
  uploadedAt?: string;
  createdAt?: string;
}

export interface ChartSummaryDto {
  patientId?: string;
  patient?: any;
  encounters?: EncounterResponseDto[];
  historicalEncounters?: EncounterResponseDto[];
  allergies?: AllergyDto[];
  medications?: MedicationDto[];
  documents?: DocumentResponseDto[];
  background?: string;
  latestVitals?: VitalsDto;
  latestAllergy?: AllergyDto;
  latestMedication?: MedicationDto;
}

export interface ClinicalAiStatusDto {
  configured: boolean;
  simulatedFallbackEnabled: boolean;
  model: string;
  briefingUsedThisMonth: number;
  briefingMonthlyLimit: number;
  soapVoiceUsedThisMonth: number;
  soapVoiceMonthlyLimit: number;
}

export interface PatientAiBriefingDto {
  patientId: string;
  recentHistorySummary: string;
  allergiesHighlight: string[];
  activeMedications: string[];
  lastPlanPendingItems: string[];
  clinicalAlerts: string[];
  modelUsed: string;
  simulated: boolean;
  fromCache: boolean;
  stale: boolean;
  generatedAt: string;
  disclaimer: string;
}

export interface SuggestedCidDto {
  code: string;
  description: string;
  validatedInCatalog: boolean;
}

export interface SoapVoiceSuggestionDto {
  transcript: string;
  chiefComplaint: string;
  hpi: string;
  physicalExam: string;
  vitals?: VitalsDto | null;
  evolution: string;
  diagnosis: string;
  plan: string;
  patientGuidance: string;
  suggestedCids: SuggestedCidDto[];
  modelUsed: string;
  simulated: boolean;
  disclaimer: string;
}
