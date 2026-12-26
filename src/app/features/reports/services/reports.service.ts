import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ProfitabilityLineDto {
  groupKey: string;
  label: string;
  count: number;
  grossCents: number;
  feesAndDisallowanceCents: number;
  payoutCents: number;
  marginCents: number;
  marginPercent: number;
}

export interface ProfitabilityReportDto {
  from: string;
  to: string;
  groupBy: string;
  totalGrossCents: number;
  totalFeesAndDisallowanceCents: number;
  totalPayoutCents: number;
  totalMarginCents: number;
  overallMarginPercent: number;
  lines: ProfitabilityLineDto[];
}

export interface NoShowBreakdownDto {
  label: string;
  totalAppointments: number;
  absentCount: number;
  cancelledCount: number;
  absenceRatePercent: number;
  cancellationRatePercent: number;
}

export interface NoShowReportDto {
  from: string;
  to: string;
  totalAppointments: number;
  totalAbsent: number;
  totalCancelled: number;
  overallAbsenceRatePercent: number;
  overallCancellationRatePercent: number;
  byProfessional: NoShowBreakdownDto[];
  byWeekday: NoShowBreakdownDto[];
}

@Injectable({
  providedIn: 'root'
})
export class ReportsService {
  private readonly http = inject(HttpClient);

  getProfitability(from: string, to: string, groupBy: string, unitId?: string | null): Observable<ProfitabilityReportDto> {
    let params = new HttpParams().set('from', from).set('to', to).set('groupBy', groupBy);
    if (unitId) params = params.set('unitId', unitId);
    return this.http.get<ProfitabilityReportDto>('/api/reports/profitability', { params });
  }

  exportProfitability(from: string, to: string, groupBy: string, format: 'xlsx' | 'pdf', unitId?: string | null): Observable<Blob> {
    let params = new HttpParams().set('from', from).set('to', to).set('groupBy', groupBy).set('format', format);
    if (unitId) params = params.set('unitId', unitId);
    return this.http.get('/api/reports/profitability/export', { params, responseType: 'blob' });
  }

  getNoShowAnalysis(from: string, to: string, unitId?: string | null): Observable<NoShowReportDto> {
    let params = new HttpParams().set('from', from).set('to', to);
    if (unitId) params = params.set('unitId', unitId);
    return this.http.get<NoShowReportDto>('/api/reports/noshow', { params });
  }

  exportNoShow(from: string, to: string, format: 'xlsx' | 'pdf', unitId?: string | null): Observable<Blob> {
    let params = new HttpParams().set('from', from).set('to', to).set('format', format);
    if (unitId) params = params.set('unitId', unitId);
    return this.http.get('/api/reports/noshow/export', { params, responseType: 'blob' });
  }

  exportDre(from: string, to: string, format: 'xlsx' | 'pdf', unitId?: string | null): Observable<Blob> {
    let params = new HttpParams().set('from', from).set('to', to).set('format', format);
    if (unitId) params = params.set('unitId', unitId);
    return this.http.get('/api/reports/dre/export', { params, responseType: 'blob' });
  }

  downloadAccountantPackage(yearMonth: string, unitId?: string | null): Observable<Blob> {
    let params = new HttpParams().set('yearMonth', yearMonth);
    if (unitId) params = params.set('unitId', unitId);
    return this.http.get('/api/reports/accountant-package', { params, responseType: 'blob' });
  }

  downloadReceiptsBundle(yearMonth: string, unitId?: string | null): Observable<Blob> {
    let params = new HttpParams().set('yearMonth', yearMonth);
    if (unitId) params = params.set('unitId', unitId);
    return this.http.get('/api/reports/receipts-bundle', { params, responseType: 'blob' });
  }
}
