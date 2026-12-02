import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export type FiscalInvoiceStatus = 'PENDING' | 'PROCESSING' | 'AUTHORIZED' | 'REJECTED' | 'CANCELLED';

export interface FiscalSettingsDto {
  cnpj: string;
  municipalRegistration: string;
  serviceListCode: string;
  cnaeCode?: string | null;
  cityIbgeCode?: string | null;
  simplesNacional?: boolean;
  issRatePercent: number;
  environment: string;
  providerName: string;
  nextRpsNumber: number;
  rpsSeries: string;
  configured: boolean;
  nfseIntegrationEnabled?: boolean;
  integrationProviderCode?: string | null;
}

export interface UpsertFiscalSettingsDto {
  cnpj: string;
  municipalRegistration: string;
  serviceListCode: string;
  cnaeCode?: string | null;
  cityIbgeCode?: string | null;
  simplesNacional?: boolean;
  issRatePercent: number;
  environment: string;
  providerName: string;
  rpsSeries: string;
}

export interface FiscalInvoiceDto {
  id: string;
  unitId: string;
  unitName: string;
  chargeId: string;
  patientId: string;
  patientName: string;
  rpsNumber: number;
  rpsSeries: string;
  nfseNumber?: string | null;
  verificationCode?: string | null;
  status: FiscalInvoiceStatus;
  amountCents: number;
  issAmountCents: number;
  takerName: string;
  takerDocument: string;
  serviceDescription: string;
  providerReference?: string | null;
  pdfUrl?: string | null;
  xmlUrl?: string | null;
  errorMessage?: string | null;
  issuedAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  createdAt: string;
}

@Injectable({
  providedIn: 'root'
})
export class FiscalInvoicesService {
  private readonly http = inject(HttpClient);

  getSettings(): Observable<FiscalSettingsDto> {
    return this.http.get<FiscalSettingsDto>('/api/finance/fiscal-settings');
  }

  saveSettings(dto: UpsertFiscalSettingsDto): Observable<FiscalSettingsDto> {
    return this.http.put<FiscalSettingsDto>('/api/finance/fiscal-settings', dto);
  }

  listInvoices(): Observable<FiscalInvoiceDto[]> {
    return this.http.get<FiscalInvoiceDto[]>('/api/finance/invoices');
  }

  issueInvoices(chargeIds: string[], serviceDescription?: string): Observable<FiscalInvoiceDto[]> {
    return this.http.post<FiscalInvoiceDto[]>('/api/finance/invoices/issue', { chargeIds, serviceDescription });
  }

  syncInvoice(id: string): Observable<FiscalInvoiceDto> {
    return this.http.post<FiscalInvoiceDto>(`/api/finance/invoices/${id}/sync`, {});
  }

  cancelInvoice(id: string, reason: string): Observable<FiscalInvoiceDto> {
    return this.http.post<FiscalInvoiceDto>(`/api/finance/invoices/${id}/cancel`, { reason });
  }
}
