import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  ChargeCreateDto,
  ChargeResponseDto,
  ChargeStatus,
  DiscountApplyDto,
  FinanceMetricsDto,
  PaymentCreateDto,
  RefundCreateDto
} from '../../../models/finance.models';

@Injectable({
  providedIn: 'root'
})
export class FinanceService {
  private readonly http = inject(HttpClient);

  listCharges(patientId?: string, appointmentId?: string, status?: ChargeStatus, unitId?: string): Observable<ChargeResponseDto[]> {
    let params = new HttpParams();
    if (patientId) params = params.set('patientId', patientId);
    if (appointmentId) params = params.set('appointmentId', appointmentId);
    if (status) params = params.set('status', status);
    if (unitId) params = params.set('unitId', unitId);

    return this.http.get<ChargeResponseDto[]>('/api/finance/charges', { params });
  }

  getById(id: string): Observable<ChargeResponseDto> {
    return this.http.get<ChargeResponseDto>(`/api/finance/charges/${id}`);
  }

  createCharge(dto: ChargeCreateDto): Observable<ChargeResponseDto> {
    return this.http.post<ChargeResponseDto>('/api/finance/charges', dto);
  }

  applyDiscount(id: string, dto: DiscountApplyDto): Observable<ChargeResponseDto> {
    return this.http.post<ChargeResponseDto>(`/api/finance/charges/${id}/discounts`, dto);
  }

  addPayment(id: string, dto: PaymentCreateDto): Observable<ChargeResponseDto> {
    return this.http.post<ChargeResponseDto>(`/api/finance/charges/${id}/payments`, dto);
  }

  addRefund(id: string, dto: RefundCreateDto): Observable<ChargeResponseDto> {
    return this.http.post<ChargeResponseDto>(`/api/finance/charges/${id}/refunds`, dto);
  }

  cancelCharge(id: string, reason: string): Observable<ChargeResponseDto> {
    return this.http.post<ChargeResponseDto>(`/api/finance/charges/${id}/cancel`, { reason });
  }

  getMetrics(unitId?: string): Observable<FinanceMetricsDto> {
    let params = new HttpParams();
    if (unitId) params = params.set('unitId', unitId);
    return this.http.get<FinanceMetricsDto>('/api/finance/metrics', { params });
  }
}
