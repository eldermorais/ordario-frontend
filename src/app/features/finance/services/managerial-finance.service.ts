import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export type CommissionCalculationMode = 'PERCENTAGE' | 'FIXED_CENTS';
export type PayoutStatementStatus = 'DRAFT' | 'APPROVED' | 'PAID' | 'CANCELLED';
export type PayableExpenseStatus = 'OPEN' | 'PAID' | 'CANCELLED';

export interface CommissionRuleDto {
  id: string;
  doctorId?: string | null;
  doctorName: string;
  procedureId?: string | null;
  procedureName: string;
  calculationMode: CommissionCalculationMode;
  percentageValue?: number | null;
  fixedCents?: number | null;
  deductCardFeePercent: number;
  deductTaxPercent: number;
  active: boolean;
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
  netPayoutCents: number;
  status: PayoutStatementStatus;
  paidAt?: string | null;
  paymentMethod?: string | null;
  paymentNote?: string | null;
  createdBy: string;
  createdAt: string;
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

  generateStatement(dto: { doctorId: string; unitId?: string | null; periodStart: string; periodEnd: string }): Observable<PayoutStatementDto> {
    return this.http.post<PayoutStatementDto>('/api/finance/payouts/generate', dto);
  }

  approveStatement(id: string): Observable<PayoutStatementDto> {
    return this.http.post<PayoutStatementDto>(`/api/finance/payouts/${id}/approve`, {});
  }

  payStatement(id: string, paymentMethod: string, paymentNote?: string): Observable<PayoutStatementDto> {
    return this.http.post<PayoutStatementDto>(`/api/finance/payouts/${id}/pay`, { paymentMethod, paymentNote });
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
