import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  WaitlistEntryCreateDto,
  WaitlistEntryDto,
  WaitlistOfferSlotDto,
  WaitlistStatus
} from '../../../models/waitlist.models';

@Injectable({
  providedIn: 'root'
})
export class WaitlistService {
  private readonly http = inject(HttpClient);

  list(filters?: { unitId?: string | null; status?: WaitlistStatus | 'ALL'; doctorId?: string | null }): Observable<WaitlistEntryDto[]> {
    let params = new HttpParams();
    if (filters?.unitId) params = params.set('unitId', filters.unitId);
    if (filters?.status && filters.status !== 'ALL') params = params.set('status', filters.status);
    if (filters?.doctorId) params = params.set('doctorId', filters.doctorId);
    return this.http.get<WaitlistEntryDto[]>('/api/waitlist', { params });
  }

  findCandidates(unitId: string | null | undefined, doctorId: string, date: string, time: string): Observable<WaitlistEntryDto[]> {
    let params = new HttpParams().set('doctorId', doctorId).set('date', date).set('time', time.slice(0, 5));
    if (unitId) params = params.set('unitId', unitId);
    return this.http.get<WaitlistEntryDto[]>('/api/waitlist/candidates', { params });
  }

  create(dto: WaitlistEntryCreateDto): Observable<WaitlistEntryDto> {
    return this.http.post<WaitlistEntryDto>('/api/waitlist', dto);
  }

  offerSlot(id: string, dto: WaitlistOfferSlotDto): Observable<WaitlistEntryDto> {
    return this.http.post<WaitlistEntryDto>(`/api/waitlist/${id}/offer`, dto);
  }

  book(id: string, dto?: { procedureId?: string | null; durationMinutes?: number | null }): Observable<WaitlistEntryDto> {
    return this.http.post<WaitlistEntryDto>(`/api/waitlist/${id}/book`, dto || {});
  }

  cancel(id: string): Observable<void> {
    return this.http.delete<void>(`/api/waitlist/${id}`);
  }
}
