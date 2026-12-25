import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export type CommissionCalculationMode = 'PERCENTAGE' | 'FIXED_CENTS';
export type CommissionBillingSource = 'ALL' | 'PRIVATE' | 'INSURANCE';
export type CommissionBasisMode = 'CASH' | 'ACCRUAL';
export type PayoutStatementStatus = 'DRAFT' | 'APPROVED' | 'PAID' | 'CANCELLED';
export type PayoutAdjustmentType = 'BONUS' | 'DEDUCTION' | 'ADVANCE' | 'ROOM_FEE' | 'DISALLOWANCE_CLAWBACK';
export type PayableExpenseStatus = 'OPEN' | 'PAID' | 'CANCELLED';

export interface CommissionRuleDto {
  id: string;
  doctorId?: string | null;
  doctorName: string;
  procedureId?: string | null;
  procedureName: string;
  billingSource?: CommissionBillingSource;
  insurerId?: string | null;
  insurerName?: string | null;
  basisMode?: CommissionBasisMode;
  calculationMode: CommissionCalculationMode;
  percentageValue?: number | null;
  fixedCents?: number | null;
  deductCardFeePercent: number;
  deductTaxPercent: number;
  active: boolean;
  createdAt: string;
}

export interface PayoutItemDto {
  id: string;
  paymentId?: string | null;
  chargeId?: string | null;
  serviceDate: string;
  patientName: string;
  procedureName: string;
  collectedCents: number;
  deductionCents: number;
  payoutCents: number;
  ruleSummary: string;
}

export interface PayoutAdjustmentDto {
  id: string;
  adjustmentType: PayoutAdjustmentType;
  description: string;
  amountCents: number;
  createdBy: string;
  createdAt: string;
}

export interface PayoutStatementDto {
  id: string;
  doctorId: string;
  doctorName: string;
  unitId?: string | null;
  unitName: string;
  periodStart: string;
  periodEnd: string;
  grossCollectedCents: number;
  deductionsCents: number;
  adjustmentsCents?: number;
  netPayoutCents: number;
  status: PayoutStatementStatus;
  approvedAt?: string | null;
  approvedBy?: string | null;
  payableExpenseId?: string | null;
  paidAt?: string | null;
  paymentMethod?: string | null;
  paymentNote?: string | null;
  createdBy: string;
  createdAt: string;
  items?: PayoutItemDto[];
  adjustments?: PayoutAdjustmentDto[];
}

export interface BatchPayoutResultDto {
  generatedCount: number;
  skippedCount: number;
  statements: PayoutStatementDto[];
  skippedDoctors: string[];
}

export interface NotifyPayoutResultDto {
  channel: string;
  destination: string;
  message: string;
}

export interface ExpenseCategoryDto {
  id: string;
  name: string;
  expenseGroup: string;
  active: boolean;
}

export interface PayableExpenseDto {
  id: string;
  unitId?: string | null;
  unitName: string;
  categoryId: string;
  categoryName: string;
  supplierName: string;
  description: string;
  dueDate: string;
  amountCents: number;
  paidCents: number;
  status: PayableExpenseStatus;
  overdue: boolean;
  paidAt?: string | null;
  paymentMethod?: string | null;
  recurrenceGroupId?: string | null;
  createdAt: string;
}

export interface DreReportDto {
  from: string;
  to: string;
  grossPrivateRevenueCents: number;
  grossTissRevenueCents: number;
  grossRevenueCents: number;
  deductionsAndRefundsCents: number;
  netRevenueCents: number;
  doctorPayoutsCents: number;
  operationalExpensesCents: number;
  operatingResultCents: number;
  operatingMarginPercent: number;
  expenseBreakdown: Array<{ categoryName: string; expenseGroup: string; totalCents: number }>;
}

@Injectable({
  providedIn: 'root'
})
export class ManagerialFinanceService {
  private readonly http = inject(HttpClient);

  listRules(): Observable<CommissionRuleDto[]> {
    return this.http.get<CommissionRuleDto[]>('/api/finance/commission-rules');
  }

  createRule(dto: {
    doctorId?: string | null;
    procedureId?: string | null;
    billingSource?: CommissionBillingSource;
    insurerId?: string | null;
    basisMode?: CommissionBasisMode;
    calculationMode: CommissionCalculationMode;
    percentageValue?: number;
    fixedCents?: number;
    deductCardFeePercent?: number;
    deductTaxPercent?: number;
  }): Observable<CommissionRuleDto> {
    return this.http.post<CommissionRuleDto>('/api/finance/commission-rules', dto);
  }

  deleteRule(id: string): Observable<void> {
    return this.http.delete<void>(`/api/finance/commission-rules/${id}`);
  }

  listStatements(): Observable<PayoutStatementDto[]> {
    return this.http.get<PayoutStatementDto[]>('/api/finance/payouts');
  }

  listMyStatements(): Observable<PayoutStatementDto[]> {
    return this.http.get<PayoutStatementDto[]>('/api/finance/payouts/my');
  }

  generateStatement(dto: { doctorId: string; unitId?: string | null; periodStart: string; periodEnd: string }): Observable<PayoutStatementDto> {
    return this.http.post<PayoutStatementDto>('/api/finance/payouts/generate', dto);
  }

  generateBatch(dto: { unitId?: string | null; periodStart: string; periodEnd: string }): Observable<BatchPayoutResultDto> {
    return this.http.post<BatchPayoutResultDto>('/api/finance/payouts/generate-batch', dto);
  }

  addAdjustment(statementId: string, dto: {
    adjustmentType: PayoutAdjustmentType;
    description: string;
    amountCents: number;
  }): Observable<PayoutStatementDto> {
    return this.http.post<PayoutStatementDto>(`/api/finance/payouts/${statementId}/adjustments`, dto);
  }

  removeAdjustment(statementId: string, adjustmentId: string): Observable<PayoutStatementDto> {
    return this.http.delete<PayoutStatementDto>(`/api/finance/payouts/${statementId}/adjustments/${adjustmentId}`);
  }

  approveStatement(id: string, dto?: { createPayableExpense?: boolean; dueDate?: string | null }): Observable<PayoutStatementDto> {
    return this.http.post<PayoutStatementDto>(`/api/finance/payouts/${id}/approve`, dto ?? {});
  }

  payStatement(id: string, paymentMethod: string, paymentNote?: string): Observable<PayoutStatementDto> {
    return this.http.post<PayoutStatementDto>(`/api/finance/payouts/${id}/pay`, { paymentMethod, paymentNote });
  }

  downloadPayoutPdf(id: string): Observable<Blob> {
    return this.http.get(`/api/finance/payouts/${id}/pdf`, { responseType: 'blob' });
  }

  downloadMyPayoutPdf(id: string): Observable<Blob> {
    return this.http.get(`/api/finance/payouts/my/${id}/pdf`, { responseType: 'blob' });
  }

  notifyStatement(id: string, channel: 'EMAIL' | 'WHATSAPP'): Observable<NotifyPayoutResultDto> {
    return this.http.post<NotifyPayoutResultDto>(`/api/finance/payouts/${id}/notify`, { channel });
  }

  listCategories(): Observable<ExpenseCategoryDto[]> {
    return this.http.get<ExpenseCategoryDto[]>('/api/finance/expense-categories');
  }

  listExpenses(from?: string, to?: string): Observable<PayableExpenseDto[]> {
    let params = new HttpParams();
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    return this.http.get<PayableExpenseDto[]>('/api/finance/expenses', { params });
  }

  createExpense(dto: {
    unitId?: string | null;
    categoryId: string;
    supplierName: string;
    description: string;
    dueDate: string;
    amountCents: number;
    installments?: number;
  }): Observable<PayableExpenseDto[]> {
    return this.http.post<PayableExpenseDto[]>('/api/finance/expenses', dto);
  }

  payExpense(id: string, paymentMethod: string): Observable<PayableExpenseDto> {
    return this.http.post<PayableExpenseDto>(`/api/finance/expenses/${id}/pay`, { paymentMethod });
  }

  cancelExpense(id: string): Observable<PayableExpenseDto> {
    return this.http.post<PayableExpenseDto>(`/api/finance/expenses/${id}/cancel`, {});
  }

  getDre(from: string, to: string, unitId?: string | null): Observable<DreReportDto> {
    let params = new HttpParams().set('from', from).set('to', to);
    if (unitId) params = params.set('unitId', unitId);
    return this.http.get<DreReportDto>('/api/finance/dre', { params });
  }
}
