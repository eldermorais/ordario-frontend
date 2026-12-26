import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { PaymentMethod } from '../../../models/finance.models';

export type TreatmentQuoteStatus = 'DRAFT' | 'SENT' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
export type SessionPackageStatus = 'ACTIVE' | 'COMPLETED' | 'EXPIRED' | 'CANCELLED';

export interface TreatmentQuoteItemRequestDto {
  procedureId?: string | null;
  description: string;
  quantity: number;
  unitPriceCents: number;
}

export interface TreatmentQuoteItemDto {
  id: string;
  procedureId?: string | null;
  procedureName?: string | null;
  description: string;
  quantity: number;
  unitPriceCents: number;
  totalCents: number;
}

export interface TreatmentQuoteCreateRequestDto {
  unitId: string;
  patientId: string;
  doctorId: string;
  title: string;
  discountCents?: number;
  installmentsCount?: number;
  paymentMethodPlanned?: PaymentMethod | null;
  validUntil?: string | null;
  notes?: string | null;
  items: TreatmentQuoteItemRequestDto[];
}

export interface TreatmentQuoteApproveRequestDto {
  installmentsCount?: number;
  firstDueDate?: string | null;
  paymentMethodPlanned?: PaymentMethod | null;
  createPackage: boolean;
  packageName?: string | null;
  packageExpiresAt?: string | null;
}

export interface TreatmentQuoteDto {
  id: string;
  unitId: string;
  unitName: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  title: string;
  status: TreatmentQuoteStatus;
  grossCents: number;
  discountCents: number;
  netCents: number;
  installmentsCount: number;
  paymentMethodPlanned?: PaymentMethod | null;
  validUntil?: string | null;
  notes?: string | null;
  approvedAt?: string | null;
  approvedBy?: string | null;
  createdAt: string;
  items: TreatmentQuoteItemDto[];
  generatedChargesCount?: number | null;
  generatedPackageId?: string | null;
}

export interface SessionPackageCreateRequestDto {
  unitId: string;
  patientId: string;
  doctorId?: string | null;
  procedureId?: string | null;
  name: string;
  totalSessions: number;
  totalCents?: number;
  expiresAt?: string | null;
  notes?: string | null;
}

export interface SessionPackageConsumptionDto {
  id: string;
  appointmentId?: string | null;
  consumedAt: string;
  performedBy: string;
  note?: string | null;
}

export interface SessionPackageDto {
  id: string;
  unitId: string;
  unitName: string;
  patientId: string;
  patientName: string;
  doctorId?: string | null;
  doctorName?: string | null;
  procedureId?: string | null;
  procedureName?: string | null;
  quoteId?: string | null;
  quoteTitle?: string | null;
  name: string;
  totalSessions: number;
  usedSessions: number;
  remainingSessions: number;
  totalCents: number;
  status: SessionPackageStatus;
  expiresAt?: string | null;
  notes?: string | null;
  createdAt: string;
  consumptions: SessionPackageConsumptionDto[];
}

@Injectable({
  providedIn: 'root'
})
export class QuotesPackagesService {
  private readonly http = inject(HttpClient);

  listQuotes(filters?: { unitId?: string | null; status?: TreatmentQuoteStatus | 'ALL'; patientId?: string }): Observable<TreatmentQuoteDto[]> {
    let params = new HttpParams();
    if (filters?.unitId) params = params.set('unitId', filters.unitId);
    if (filters?.status && filters.status !== 'ALL') params = params.set('status', filters.status);
    if (filters?.patientId) params = params.set('patientId', filters.patientId);
    return this.http.get<TreatmentQuoteDto[]>('/api/finance/quotes', { params });
  }

  createQuote(payload: TreatmentQuoteCreateRequestDto): Observable<TreatmentQuoteDto> {
    return this.http.post<TreatmentQuoteDto>('/api/finance/quotes', payload);
  }

  updateQuote(id: string, payload: TreatmentQuoteCreateRequestDto): Observable<TreatmentQuoteDto> {
    return this.http.put<TreatmentQuoteDto>(`/api/finance/quotes/${id}`, payload);
  }

  updateQuoteStatus(id: string, status: TreatmentQuoteStatus): Observable<TreatmentQuoteDto> {
    return this.http.patch<TreatmentQuoteDto>(`/api/finance/quotes/${id}/status`, { status });
  }

  approveQuote(id: string, payload: TreatmentQuoteApproveRequestDto): Observable<TreatmentQuoteDto> {
    return this.http.post<TreatmentQuoteDto>(`/api/finance/quotes/${id}/approve`, payload);
  }

  deleteQuote(id: string): Observable<void> {
    return this.http.delete<void>(`/api/finance/quotes/${id}`);
  }

  downloadQuotePdf(id: string): Observable<Blob> {
    return this.http.get(`/api/finance/quotes/${id}/pdf`, { responseType: 'blob' });
  }

  listPackages(filters?: { unitId?: string | null; status?: SessionPackageStatus | 'ALL'; patientId?: string }): Observable<SessionPackageDto[]> {
    let params = new HttpParams();
    if (filters?.unitId) params = params.set('unitId', filters.unitId);
    if (filters?.status && filters.status !== 'ALL') params = params.set('status', filters.status);
    if (filters?.patientId) params = params.set('patientId', filters.patientId);
    return this.http.get<SessionPackageDto[]>('/api/finance/packages', { params });
  }

  listActivePackagesByPatient(patientId: string): Observable<SessionPackageDto[]> {
    const params = new HttpParams().set('patientId', patientId);
    return this.http.get<SessionPackageDto[]>('/api/finance/packages/active', { params });
  }

  createPackage(payload: SessionPackageCreateRequestDto): Observable<SessionPackageDto> {
    return this.http.post<SessionPackageDto>('/api/finance/packages', payload);
  }

  updatePackage(id: string, payload: SessionPackageCreateRequestDto): Observable<SessionPackageDto> {
    return this.http.put<SessionPackageDto>(`/api/finance/packages/${id}`, payload);
  }

  deletePackage(id: string): Observable<void> {
    return this.http.delete<void>(`/api/finance/packages/${id}`);
  }

  consumeSession(id: string, note?: string): Observable<SessionPackageDto> {
    return this.http.post<SessionPackageDto>(`/api/finance/packages/${id}/consume`, { note: note || null });
  }

  cancelPackage(id: string, reason?: string): Observable<SessionPackageDto> {
    return this.http.post<SessionPackageDto>(`/api/finance/packages/${id}/cancel`, { reason: reason || null });
  }
}
