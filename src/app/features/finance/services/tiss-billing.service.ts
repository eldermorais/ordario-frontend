import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  ImportCommitResponseDto,
  ImportDuplicateStrategy,
  ImportPreviewResponseDto
} from '../../settings/import-migration-panel.component';

export type TissGuideType = 'CONSULTATION' | 'SP_SADT';
export type TissGuideStatus = 'DRAFT' | 'READY_FOR_BATCH' | 'SENT_IN_BATCH' | 'PAID' | 'PARTIALLY_DISALLOWED' | 'DISALLOWED';
export type TissBatchStatus = 'GENERATED' | 'SENT' | 'PARTIALLY_PAID' | 'CLOSED';
export type TissDisallowanceStatus = 'OPEN' | 'APPEALED' | 'RECOVERED' | 'ACCEPTED_LOSS';

export interface HealthInsurerDto {
  id: string;
  ansCode: string;
  cnpj: string;
  corporateName: string;
  tradeName: string;
  tissVersion: string;
  paymentTermDays: number;
  active: boolean;
  createdAt: string;
}

export interface UpsertHealthInsurerDto {
  ansCode: string;
  cnpj: string;
  corporateName: string;
  tradeName: string;
  tissVersion?: string;
  paymentTermDays?: number;
  active?: boolean;
}

export interface InsurerProcedureDto {
  id: string;
  healthInsurerId: string;
  procedureId: string;
  procedureName: string;
  tussCode: string;
  tussDescription?: string | null;
  agreedPriceCents: number;
  active: boolean;
}

export interface UpsertInsurerProcedureDto {
  procedureId: string;
  tussCode: string;
  tussDescription?: string | null;
  agreedPriceCents: number;
}

export interface TissGuideDto {
  id: string;
  unitId: string;
  unitName: string;
  healthInsurerId: string;
  insurerName: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  batchId?: string | null;
  batchNumber?: string | null;
  guideType: TissGuideType;
  guideNumber: string;
  authorizationNumber?: string | null;
  beneficiaryCardNumber: string;
  tussCode: string;
  serviceDate: string;
  billedCents: number;
  approvedCents: number;
  disallowedCents: number;
  status: TissGuideStatus;
  createdAt: string;
}

export interface CreateTissGuideDto {
  unitId: string;
  healthInsurerId: string;
  patientId: string;
  doctorId: string;
  guideType: TissGuideType;
  guideNumber?: string;
  authorizationNumber?: string;
  beneficiaryCardNumber: string;
  tussCode: string;
  serviceDate: string;
  billedCents: number;
}

export interface TissBatchDto {
  id: string;
  healthInsurerId: string;
  insurerName: string;
  batchNumber: string;
  competenceMonth: string;
  status: TissBatchStatus;
  totalGuides: number;
  totalBilledCents: number;
  totalPaidCents: number;
  totalDisallowedCents: number;
  epilogueHash?: string | null;
  hasXml: boolean;
  generatedAt: string;
}

export interface TissDisallowanceDto {
  id: string;
  guideId: string;
  guideNumber: string;
  insurerName: string;
  patientName: string;
  ansReasonCode: string;
  reasonDescription: string;
  disallowedCents: number;
  recoveredCents: number;
  status: TissDisallowanceStatus;
  appealNote?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class TissBillingService {
  private readonly http = inject(HttpClient);

  listInsurers(): Observable<HealthInsurerDto[]> {
    return this.http.get<HealthInsurerDto[]>('/api/finance/insurers');
  }

  createInsurer(dto: UpsertHealthInsurerDto): Observable<HealthInsurerDto> {
    return this.http.post<HealthInsurerDto>('/api/finance/insurers', dto);
  }

  updateInsurer(id: string, dto: UpsertHealthInsurerDto): Observable<HealthInsurerDto> {
    return this.http.put<HealthInsurerDto>(`/api/finance/insurers/${id}`, dto);
  }

  listInsurerProcedures(insurerId: string): Observable<InsurerProcedureDto[]> {
    return this.http.get<InsurerProcedureDto[]>(`/api/finance/insurers/${insurerId}/procedures`);
  }

  addInsurerProcedure(insurerId: string, dto: UpsertInsurerProcedureDto): Observable<InsurerProcedureDto> {
    return this.http.post<InsurerProcedureDto>(`/api/finance/insurers/${insurerId}/procedures`, dto);
  }

  downloadTussTemplate(format: 'xlsx' | 'csv'): Observable<Blob> {
    return this.http.get('/api/finance/insurers/tuss-template', {
      params: { format },
      responseType: 'blob'
    });
  }

  previewTussImport(insurerId: string, file: File): Observable<ImportPreviewResponseDto> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<ImportPreviewResponseDto>(`/api/finance/insurers/${insurerId}/procedures/import/preview`, form);
  }

  commitTussImport(
    insurerId: string,
    file: File,
    duplicateStrategy: ImportDuplicateStrategy
  ): Observable<ImportCommitResponseDto> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<ImportCommitResponseDto>(
      `/api/finance/insurers/${insurerId}/procedures/import/commit`,
      form,
      { params: { duplicateStrategy } }
    );
  }

  listGuides(): Observable<TissGuideDto[]> {
    return this.http.get<TissGuideDto[]>('/api/finance/tiss/guides');
  }

  createGuide(dto: CreateTissGuideDto): Observable<TissGuideDto> {
    return this.http.post<TissGuideDto>('/api/finance/tiss/guides', dto);
  }

  updateGuide(id: string, dto: CreateTissGuideDto): Observable<TissGuideDto> {
    return this.http.put<TissGuideDto>(`/api/finance/tiss/guides/${id}`, dto);
  }

  deleteGuide(id: string): Observable<void> {
    return this.http.delete<void>(`/api/finance/tiss/guides/${id}`);
  }

  markGuideReady(id: string): Observable<TissGuideDto> {
    return this.http.patch<TissGuideDto>(`/api/finance/tiss/guides/${id}/ready`, {});
  }

  listBatches(): Observable<TissBatchDto[]> {
    return this.http.get<TissBatchDto[]>('/api/finance/tiss/batches');
  }

  generateBatch(healthInsurerId: string, competenceMonth?: string): Observable<TissBatchDto> {
    return this.http.post<TissBatchDto>('/api/finance/tiss/batches', { healthInsurerId, competenceMonth });
  }

  downloadBatchXml(id: string): Observable<Blob> {
    return this.http.get(`/api/finance/tiss/batches/${id}/xml`, { responseType: 'blob' });
  }

  settleGuide(
    id: string,
    dto: { approvedCents: number; disallowedCents: number; ansReasonCode?: string; reasonDescription?: string }
  ): Observable<TissGuideDto> {
    return this.http.post<TissGuideDto>(`/api/finance/tiss/guides/${id}/settlement`, dto);
  }

  listDisallowances(): Observable<TissDisallowanceDto[]> {
    return this.http.get<TissDisallowanceDto[]>('/api/finance/tiss/disallowances');
  }

  appealDisallowance(
    id: string,
    dto: { status?: TissDisallowanceStatus; recoveredCents?: number; appealNote: string }
  ): Observable<TissDisallowanceDto> {
    return this.http.post<TissDisallowanceDto>(`/api/finance/tiss/disallowances/${id}/appeal`, dto);
  }
}
