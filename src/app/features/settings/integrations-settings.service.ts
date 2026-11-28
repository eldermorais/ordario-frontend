import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { PrescriptionType } from '../../models/document.models';

export type IntegrationType = 'ICP_SIGNATURE' | 'WHATSAPP' | 'NFSE' | 'EMAIL';
export type BillingOwner = 'CLINIC_BYOC' | 'PLATFORM_MANAGED';
export type IntegrationEnvironment = 'SANDBOX' | 'PRODUCTION';

export interface IntegrationConfigResponseDto {
  integrationType: IntegrationType;
  billingOwner: BillingOwner;
  providerCode: string;
  enabled: boolean;
  environment: IntegrationEnvironment;
  publicConfig: Record<string, unknown>;
  hasSecrets: boolean;
  maskedSecrets: Record<string, string>;
  termsAccepted: boolean;
  termsAcceptedAt?: string | null;
  lastTestedAt?: string | null;
  lastTestStatus?: string | null;
  lastTestMessage?: string | null;
  configured: boolean;
}

export interface UpsertIntegrationConfigRequestDto {
  billingOwner: BillingOwner;
  providerCode: string;
  enabled: boolean;
  environment: IntegrationEnvironment;
  publicConfig: Record<string, unknown>;
  secrets: Record<string, string>;
  termsAccepted: boolean;
}

export interface IntegrationTestResultDto {
  ok: boolean;
  status: string;
  message: string;
  testedAt: string;
}

export interface SncrBatchResponseDto {
  id: string;
  prescriptionType: PrescriptionType;
  series?: string | null;
  startNumber: number;
  endNumber: number;
  nextNumber: number;
  remainingCount: number;
  active: boolean;
  notes?: string | null;
  createdAt: string;
}

export interface CreateSncrBatchRequestDto {
  prescriptionType: PrescriptionType;
  series?: string | null;
  startNumber: number;
  endNumber: number;
  notes?: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class IntegrationsSettingsService {
  private readonly http = inject(HttpClient);

  listIntegrations(): Observable<IntegrationConfigResponseDto[]> {
    return this.http.get<IntegrationConfigResponseDto[]>('/api/settings/integrations');
  }

  upsertIntegration(
    type: IntegrationType,
    dto: UpsertIntegrationConfigRequestDto
  ): Observable<IntegrationConfigResponseDto> {
    return this.http.put<IntegrationConfigResponseDto>(`/api/settings/integrations/${type}`, dto);
  }

  testIntegration(type: IntegrationType): Observable<IntegrationTestResultDto> {
    return this.http.post<IntegrationTestResultDto>(`/api/settings/integrations/${type}/test`, {});
  }

  listSncrBatches(): Observable<SncrBatchResponseDto[]> {
    return this.http.get<SncrBatchResponseDto[]>('/api/sncr-batches');
  }

  createSncrBatch(dto: CreateSncrBatchRequestDto): Observable<SncrBatchResponseDto> {
    return this.http.post<SncrBatchResponseDto>('/api/sncr-batches', dto);
  }

  toggleSncrBatch(id: string, active: boolean): Observable<SncrBatchResponseDto> {
    const params = new HttpParams().set('active', String(active));
    return this.http.patch<SncrBatchResponseDto>(`/api/sncr-batches/${id}/toggle`, null, { params });
  }
}
