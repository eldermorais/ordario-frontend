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

export interface WhatsAppQuotaDto {
  usedThisMonth: number;
  monthlyLimit: number;
  remaining: number;
  usageMonth: string;
  percentUsed: number;
}

export interface WhatsAppQrSessionDto {
  instanceName: string;
  connectionState: 'DISCONNECTED' | 'QRCODE' | 'CONNECTED' | string;
  connectedPhone?: string | null;
  profileName?: string | null;
  qrCodeDataUrl?: string | null;
  simulatedMode: boolean;
  webhookConfigured: boolean;
  lastUpdatedAt?: string | null;
}

export interface WhatsAppSelfServiceStatusDto {
  providerCode: string;
  enabled: boolean;
  environment: IntegrationEnvironment;
  planCode: string;
  quota: WhatsAppQuotaDto;
  qrSession: WhatsAppQrSessionDto;
  metaPlatformConfigured: boolean;
  evolutionPlatformConfigured: boolean;
  displayName?: string | null;
  receptionWhatsapp?: string | null;
  metaEmbeddedSignupConfigured?: boolean;
  metaAppId?: string | null;
  metaEmbeddedSignupConfigId?: string | null;
  metaWabaId?: string | null;
  metaPhoneNumberId?: string | null;
  qrUiEnabled?: boolean;
  managedAddonEnabled?: boolean;
  managedPlatformAvailable?: boolean;
  managedDisplayPhone?: string | null;
  managedDisplayName?: string | null;
  ownMetaConnected?: boolean;
}

export type WhatsAppTestMessageMode = 'TEMPLATE' | 'TEXT';

export interface WhatsAppTestMessageRequestDto {
  phone: string;
  message?: string;
  mode?: WhatsAppTestMessageMode;
  templateName?: string;
}

export interface WhatsAppTestMessageResultDto {
  ok: boolean;
  providerCode: string;
  status: string;
  message: string;
  providerMessageId?: string | null;
  whatsappUrl?: string | null;
  testedAt: string;
  quota?: WhatsAppQuotaDto | null;
}

export type WhatsAppTemplateCategory = 'UTILITY' | 'MARKETING';
export type WhatsAppTemplateFlow = 'CONFIRMATION' | 'DOCUMENT' | 'RETURN';

export interface WhatsAppTemplateButtonDto {
  type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER' | string;
  text: string;
  url?: string | null;
  urlExample?: string | null;
  phoneNumber?: string | null;
  payload?: string | null;
}

export interface WhatsAppTemplateDto {
  id: string;
  name: string;
  category: WhatsAppTemplateCategory | string;
  language: string;
  status: 'APPROVED' | 'PENDING' | 'REJECTED' | 'PAUSED' | 'DISABLED' | string;
  headerText?: string | null;
  bodyText: string;
  footerText?: string | null;
  sampleValues: string[];
  buttons?: WhatsAppTemplateButtonDto[];
  rejectedReason?: string | null;
  boundFlow?: WhatsAppTemplateFlow | null;
  systemDefault: boolean;
  submittedAt?: string | null;
  statusUpdatedAt?: string | null;
}

export interface WhatsAppTemplatesOverviewDto {
  environment: IntegrationEnvironment;
  wabaId?: string | null;
  liveMetaSync: boolean;
  templateConfirmation?: string | null;
  templateDocument?: string | null;
  templateReturn?: string | null;
  templates: WhatsAppTemplateDto[];
  syncedAt?: string | null;
  warnings?: string[] | null;
}

export interface UpsertWhatsAppTemplateRequestDto {
  name: string;
  category: string;
  language?: string;
  headerText?: string | null;
  bodyText: string;
  footerText?: string | null;
  sampleValues?: string[];
  buttons?: WhatsAppTemplateButtonDto[];
  bindToFlow?: string | null;
}

export interface UpdateWhatsAppTemplateBindingsRequestDto {
  templateConfirmation?: string | null;
  templateDocument?: string | null;
  templateReturn?: string | null;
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

  getWhatsappStatus(): Observable<WhatsAppSelfServiceStatusDto> {
    return this.http.get<WhatsAppSelfServiceStatusDto>('/api/settings/integrations/whatsapp/status');
  }

  switchWhatsappActiveMode(dto: {
    providerCode: 'ORDARIO_MANAGED' | 'META_CLOUD_API';
    receptionWhatsapp?: string | null;
  }): Observable<WhatsAppSelfServiceStatusDto> {
    return this.http.put<WhatsAppSelfServiceStatusDto>('/api/settings/integrations/whatsapp/active-mode', dto);
  }

  connectWhatsappQr(): Observable<WhatsAppSelfServiceStatusDto> {
    return this.http.post<WhatsAppSelfServiceStatusDto>('/api/settings/integrations/whatsapp/qr/connect', {});
  }

  simulateWhatsappQrScan(): Observable<WhatsAppSelfServiceStatusDto> {
    return this.http.post<WhatsAppSelfServiceStatusDto>('/api/settings/integrations/whatsapp/qr/simulate-scan', {});
  }

  disconnectWhatsappQr(): Observable<WhatsAppSelfServiceStatusDto> {
    return this.http.post<WhatsAppSelfServiceStatusDto>('/api/settings/integrations/whatsapp/qr/disconnect', {});
  }

  sendWhatsappTestMessage(dto: WhatsAppTestMessageRequestDto): Observable<WhatsAppTestMessageResultDto> {
    return this.http.post<WhatsAppTestMessageResultDto>('/api/settings/integrations/whatsapp/test-message', dto);
  }

  completeMetaEmbeddedSignup(dto: {
    code: string;
    wabaId?: string | null;
    phoneNumberId?: string | null;
    termsAccepted: boolean;
    coexistence: boolean;
    redirectUri?: string | null;
  }): Observable<WhatsAppSelfServiceStatusDto> {
    return this.http.post<WhatsAppSelfServiceStatusDto>('/api/settings/integrations/whatsapp/meta/embedded-signup', dto);
  }

  listWhatsappTemplates(): Observable<WhatsAppTemplatesOverviewDto> {
    return this.http.get<WhatsAppTemplatesOverviewDto>('/api/settings/integrations/whatsapp/meta/templates');
  }

  provisionDefaultWhatsappTemplates(): Observable<WhatsAppTemplatesOverviewDto> {
    return this.http.post<WhatsAppTemplatesOverviewDto>('/api/settings/integrations/whatsapp/meta/templates/provision-defaults', {});
  }

  createWhatsappTemplate(dto: UpsertWhatsAppTemplateRequestDto): Observable<WhatsAppTemplatesOverviewDto> {
    return this.http.post<WhatsAppTemplatesOverviewDto>('/api/settings/integrations/whatsapp/meta/templates', dto);
  }

  updateWhatsappTemplate(templateId: string, dto: UpsertWhatsAppTemplateRequestDto): Observable<WhatsAppTemplatesOverviewDto> {
    return this.http.put<WhatsAppTemplatesOverviewDto>(`/api/settings/integrations/whatsapp/meta/templates/${encodeURIComponent(templateId)}`, dto);
  }

  deleteWhatsappTemplate(name: string): Observable<WhatsAppTemplatesOverviewDto> {
    return this.http.delete<WhatsAppTemplatesOverviewDto>(`/api/settings/integrations/whatsapp/meta/templates/${encodeURIComponent(name)}`);
  }

  updateWhatsappTemplateBindings(dto: UpdateWhatsAppTemplateBindingsRequestDto): Observable<WhatsAppTemplatesOverviewDto> {
    return this.http.put<WhatsAppTemplatesOverviewDto>('/api/settings/integrations/whatsapp/meta/templates/bindings', dto);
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
