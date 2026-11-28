import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ClinicPlanCode,
  ClinicStatus,
  PlatformClinicDetailDto,
  PlatformClinicPlanUpdateDto,
  PlatformClinicSummaryDto,
  PlatformOverviewDto
} from '../models/platform.models';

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
}
