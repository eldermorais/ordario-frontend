import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  PatientDuplicateCheckDto,
  PatientRequestDto,
  PatientResponseDto,
  PatientSex,
  PatientSummaryDto
} from '../../../models/patient.models';
import { AddressDto } from '../../../models/clinic.models';
import { PageResponse } from '../../../models/common.models';

@Injectable({
  providedIn: 'root'
})
export class PatientsService {
  private readonly http = inject(HttpClient);

  search(query?: string, active?: boolean, page = 0, size = 20): Observable<PageResponse<PatientSummaryDto>> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());

    if (query && query.trim()) {
      params = params.set('query', query.trim());
    }
    if (active != null) {
      params = params.set('active', active.toString());
    }

    return this.http.get<PageResponse<PatientSummaryDto>>('/api/patients', { params });
  }

  list(page = 0, size = 20, active?: boolean): Observable<PageResponse<PatientSummaryDto>> {
    return this.search(undefined, active, page, size);
  }

  getById(id: string): Observable<PatientResponseDto> {
    return this.http.get<PatientResponseDto>(`/api/patients/${id}`);
  }

  checkDuplicates(dto: PatientDuplicateCheckDto): Observable<PatientSummaryDto[]> {
    return this.http.post<PatientSummaryDto[]>('/api/patients/check-duplicates', dto);
  }

  create(dto: PatientRequestDto): Observable<PatientResponseDto> {
    return this.http.post<PatientResponseDto>('/api/patients', dto);
  }

  update(id: string, dto: PatientRequestDto): Observable<PatientResponseDto> {
    return this.http.put<PatientResponseDto>(`/api/patients/${id}`, dto);
  }

  updateRegulatoryProfile(
    id: string,
    payload: { sex?: PatientSex | null; address?: AddressDto }
  ): Observable<PatientResponseDto> {
    return this.http.patch<PatientResponseDto>(`/api/patients/${id}/regulatory-profile`, payload);
  }

  toggleActive(id: string): Observable<PatientResponseDto> {
    return this.http.patch<PatientResponseDto>(`/api/patients/${id}/toggle-active`, {});
  }

  markAiReviewed(id: string): Observable<PatientResponseDto> {
    return this.http.patch<PatientResponseDto>(`/api/patients/${id}/mark-ai-reviewed`, {});
  }
}
