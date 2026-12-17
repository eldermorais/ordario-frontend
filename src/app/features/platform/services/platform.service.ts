import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ClinicPlanCode,
  ClinicStatus,
  PlatformAssistedAccessResponseDto,
  PlatformClinicDetailDto,
  PlatformClinicPlanUpdateDto,
  PlatformClinicSummaryDto,
  PlatformOverviewDto,
  PlatformWhatsAppStatusDto,
  PlatformWhatsAppUpdateDto
} from '../models/platform.models';
import {
  WhatsAppTemplatesOverviewDto,
  WhatsAppTestMessageRequestDto,
  WhatsAppTestMessageResultDto
} from '../../settings/integrations-settings.service';

@Injectable({
  providedIn: 'root'
})
export class PlatformService {
  private readonly http = inject(HttpClient);

  getOverview(): Observable<PlatformOverviewDto> {
    return this.http.get<PlatformOverviewDto>('/api/platform/overview');
  }

  listClinics(search?: string, status?: ClinicStatus | '', planCode?: ClinicPlanCode | ''): Observable<PlatformClinicSummaryDto[]> {
    let params = new HttpParams();
    if (search?.trim()) params = params.set('search', search.trim());
    if (status) params = params.set('status', status);
    if (planCode) params = params.set('planCode', planCode);
    return this.http.get<PlatformClinicSummaryDto[]>('/api/platform/clinics', { params });
  }

  getClinicDetail(id: string): Observable<PlatformClinicDetailDto> {
    return this.http.get<PlatformClinicDetailDto>(`/api/platform/clinics/${id}`);
  }

  createClinic(payload: Record<string, unknown>): Observable<PlatformClinicSummaryDto> {
    return this.http.post<PlatformClinicSummaryDto>('/api/platform/clinics', payload);
  }

  updatePlan(id: string, dto: PlatformClinicPlanUpdateDto): Observable<PlatformClinicSummaryDto> {
    return this.http.put<PlatformClinicSummaryDto>(`/api/platform/clinics/${id}/plan`, dto);
  }

  suspendClinic(id: string, reason: string): Observable<PlatformClinicSummaryDto> {
    return this.http.patch<PlatformClinicSummaryDto>(`/api/platform/clinics/${id}/suspend`, { reason });
  }

  activateClinic(id: string): Observable<PlatformClinicSummaryDto> {
    return this.http.patch<PlatformClinicSummaryDto>(`/api/platform/clinics/${id}/activate`, {});
  }

  startAssistedAccess(id: string, reason?: string): Observable<PlatformAssistedAccessResponseDto> {
    return this.http.post<PlatformAssistedAccessResponseDto>(
      `/api/platform/clinics/${id}/assisted-access`,
      reason ? { reason } : {}
    );
  }

  getPlatformWhatsApp(): Observable<PlatformWhatsAppStatusDto> {
    return this.http.get<PlatformWhatsAppStatusDto>('/api/platform/whatsapp');
  }

  updatePlatformWhatsApp(dto: PlatformWhatsAppUpdateDto): Observable<PlatformWhatsAppStatusDto> {
    return this.http.put<PlatformWhatsAppStatusDto>('/api/platform/whatsapp', dto);
  }

  completePlatformWhatsAppEmbeddedSignup(dto: {
    code: string;
    wabaId?: string | null;
    phoneNumberId?: string | null;
    termsAccepted: boolean;
    coexistence: boolean;
    redirectUri?: string | null;
  }): Observable<PlatformWhatsAppStatusDto> {
    return this.http.post<PlatformWhatsAppStatusDto>('/api/platform/whatsapp/embedded-signup', dto);
  }

  testPlatformWhatsAppConnection(): Observable<PlatformWhatsAppStatusDto> {
    return this.http.post<PlatformWhatsAppStatusDto>('/api/platform/whatsapp/test-connection', {});
  }

  sendPlatformWhatsAppTestMessage(dto: WhatsAppTestMessageRequestDto): Observable<WhatsAppTestMessageResultDto> {
    return this.http.post<WhatsAppTestMessageResultDto>('/api/platform/whatsapp/test-message', dto);
  }

  listPlatformWhatsAppTemplates(): Observable<WhatsAppTemplatesOverviewDto> {
    return this.http.get<WhatsAppTemplatesOverviewDto>('/api/platform/whatsapp/templates');
  }

  provisionPlatformWhatsAppDefaultTemplates(): Observable<WhatsAppTemplatesOverviewDto> {
    return this.http.post<WhatsAppTemplatesOverviewDto>('/api/platform/whatsapp/templates/provision-defaults', {});
  }
}
