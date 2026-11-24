export type ClinicalDocumentType = 'PRESCRIPTION' | 'CERTIFICATE' | 'EXAMS';
export type ClinicalDocumentStatus = 'DRAFT' | 'COMPLETED' | 'CANCELLED' | 'REPLACED' | 'DISCARDED';

export const DOCUMENT_TYPE_LABELS: Record<ClinicalDocumentType, string> = {
  PRESCRIPTION: 'Receita simples de demonstração',
  CERTIFICATE: 'Atestado de demonstração',
  EXAMS: 'Solicitação de exames'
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
  authorId: string;
  authorName: string;
  doctorRegistration?: string;
  clinicId: string;
  clinicName?: string;
  unitId: string;
  unitName?: string;
  type: ClinicalDocumentType;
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
  completedAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  version: number;
  items: DocumentItemDto[];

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
  items?: DocumentItemDto[];
}

export interface DocumentDraftDto {
  version: number;
  title: string;
  documentDate: string;
  startDate?: string | null;
  days?: number | null;
  text?: string | null;
  justification?: string | null;
  cidCode?: string | null;
  cidDescription?: string | null;
  showCidOnPrint?: boolean;
  items?: DocumentItemDto[];

  // Compatibilidade transitória
  body?: string;
  certificateDays?: number | null;
  cid10?: string | null;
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
  generalNotes?: string;
  items: DocumentItemDto[];
}

export interface PrescriptionTemplateDto {
  id: string;
  name: string;
  category?: string;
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


