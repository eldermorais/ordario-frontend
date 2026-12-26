import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export type CommissionCalculationMode = 'PERCENTAGE' | 'FIXED_CENTS';
export type CommissionBillingSource = 'ALL' | 'PRIVATE' | 'INSURANCE';
export type CommissionBasisMode = 'CASH' | 'ACCRUAL';
export type PayoutStatementStatus = 'DRAFT' | 'APPROVED' | 'PAID' | 'CANCELLED';
export type PayoutAdjustmentType = 'BONUS' | 'DEDUCTION' | 'ADVANCE' | 'ROOM_FEE' | 'DISALLOWANCE_CLAWBACK';
export type PayableExpenseStatus = 'OPEN' | 'PAID' | 'CANCELLED';
export type ExpenseRecurrenceType = 'NONE' | 'WEEKLY' | 'MONTHLY' | 'ANNUAL';

export interface PaymentMethodConfigDto {
  id: string;
  paymentMethod: string;
  feePercent: number;
  settlementDays: number;
  active: boolean;
}

export interface CashFlowBucketDto {
  startDate: string;
  endDate: string;
  label: string;
  realizedInflowsCents: number;
  projectedInflowsCents: number;
  realizedOutflowsCents: number;
  projectedOutflowsCents: number;
  netBucketCents: number;
  cumulativeBalanceCents: number;
  negativeBalance: boolean;
}

export interface CashFlowReportDto {
  from: string;
  to: string;
  granularity: string;
  initialBalanceCents: number;
  totalRealizedInflowsCents: number;
  totalProjectedInflowsCents: number;
  totalRealizedOutflowsCents: number;
  totalProjectedOutflowsCents: number;
  finalProjectedBalanceCents: number;
  lowestProjectedBalanceCents: number;
  negativeBalanceBucketsCount: number;
  buckets: CashFlowBucketDto[];
}

export interface ReceivableAgingBucketDto {
  key: string;
  label: string;
  count: number;
  totalCents: number;
}

export interface DelinquentChargeDto {
  chargeId: string;
  patientId?: string | null;
  patientName: string;
  patientPhone?: string | null;
  patientEmail?: string | null;
  procedureName: string;
  unitName: string;
  dueDate: string;
  daysOverdue: number;
  agingBucket: string;
  netCents: number;
  paidCents: number;
  remainingCents: number;
  lastReminderAt?: string | null;
  lastReminderChannel?: string | null;
  remindedToday: boolean;
}

export interface ReceivablesAgingReportDto {
  totalDelinquentCount: number;
  totalDelinquentCents: number;
  buckets: ReceivableAgingBucketDto[];
  items: DelinquentChargeDto[];
}

export interface SendCollectionReminderResultDto {
  logId: string;
  channel: string;
  destination: string;
  status: string;
  sentAt: string;
  message: string;
}

export interface FinanceAuditLogDto {
  id: string;
  entityType: string;
  entityId?: string | null;
  chargeId?: string | null;
  action: string;
  amountCents?: number | null;
  method?: string | null;
  reason?: string | null;
  note?: string | null;
  author: string;
  occurredAt: string;
}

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
  sourceType?: 'MANUAL' | 'DOCTOR_PAYOUT';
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

export interface DreComparativePeriodDto {
  yearMonth: string;
  label: string;
  grossPrivateRevenueCents: number;
  grossTissRevenueCents: number;
  grossRevenueCents: number;
  deductionsAndRefundsCents: number;
  netRevenueCents: number;
  doctorPayoutsCents: number;
  operationalExpensesCents: number;
  operatingResultCents: number;
  operatingMarginPercent: number;
}

export interface DreComparativeReportDto {
  months: number;
  periods: DreComparativePeriodDto[];
}

export interface DreUnitComparisonDto {
  unitId: string;
  unitName: string;
  grossRevenueCents: number;
  netRevenueCents: number;
  doctorPayoutsCents: number;
  operationalExpensesCents: number;
  operatingResultCents: number;
  operatingMarginPercent: number;
}

export interface DreByUnitReportDto {
  from: string;
  to: string;
  units: DreUnitComparisonDto[];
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

  updateRule(id: string, dto: {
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
    return this.http.put<CommissionRuleDto>(`/api/finance/commission-rules/${id}`, dto);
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

  deleteStatement(id: string): Observable<void> {
    return this.http.delete<void>(`/api/finance/payouts/${id}`);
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

  listExpenses(from?: string, to?: string, unitId?: string | null): Observable<PayableExpenseDto[]> {
    let params = new HttpParams();
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    if (unitId) params = params.set('unitId', unitId);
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
    recurrenceType?: ExpenseRecurrenceType;
  }): Observable<PayableExpenseDto[]> {
    return this.http.post<PayableExpenseDto[]>('/api/finance/expenses', dto);
  }

  updateExpense(id: string, dto: {
    unitId?: string | null;
    categoryId: string;
    supplierName: string;
    description: string;
    dueDate: string;
    amountCents: number;
  }): Observable<PayableExpenseDto> {
    return this.http.put<PayableExpenseDto>(`/api/finance/expenses/${id}`, dto);
  }

  getCashFlow(from: string, to: string, unitId?: string | null, granularity?: string): Observable<CashFlowReportDto> {
    let params = new HttpParams().set('from', from).set('to', to);
    if (unitId) params = params.set('unitId', unitId);
    if (granularity) params = params.set('granularity', granularity);
    return this.http.get<CashFlowReportDto>('/api/finance/cash-flow', { params });
  }

  listPaymentMethodConfigs(): Observable<PaymentMethodConfigDto[]> {
    return this.http.get<PaymentMethodConfigDto[]>('/api/finance/payment-method-configs');
  }

  savePaymentMethodConfig(dto: {
    paymentMethod: string;
    feePercent: number;
    settlementDays: number;
    active?: boolean;
  }): Observable<PaymentMethodConfigDto> {
    return this.http.put<PaymentMethodConfigDto>('/api/finance/payment-method-configs', dto);
  }

  getReceivablesAging(unitId?: string | null): Observable<ReceivablesAgingReportDto> {
    let params = new HttpParams();
    if (unitId) params = params.set('unitId', unitId);
    return this.http.get<ReceivablesAgingReportDto>('/api/finance/receivables/aging', { params });
  }

  sendCollectionReminder(
    chargeId: string,
    channel: 'WHATSAPP' | 'EMAIL',
    customMessage?: string
  ): Observable<SendCollectionReminderResultDto> {
    return this.http.post<SendCollectionReminderResultDto>(
      `/api/finance/charges/${chargeId}/send-collection-reminder`,
      { channel, customMessage }
    );
  }

  listAuditLogs(filters?: {
    from?: string;
    to?: string;
    entityType?: string;
    author?: string;
  }): Observable<FinanceAuditLogDto[]> {
    let params = new HttpParams();
    if (filters?.from) params = params.set('from', filters.from);
    if (filters?.to) params = params.set('to', filters.to);
    if (filters?.entityType && filters.entityType !== 'ALL') params = params.set('entityType', filters.entityType);
    if (filters?.author) params = params.set('author', filters.author);
    return this.http.get<FinanceAuditLogDto[]>('/api/finance/audit-logs', { params });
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

  getComparativeDre(months = 6, unitId?: string | null): Observable<DreComparativeReportDto> {
    let params = new HttpParams().set('months', String(months));
    if (unitId) params = params.set('unitId', unitId);
    return this.http.get<DreComparativeReportDto>('/api/finance/dre/comparative', { params });
  }

  getDreByUnit(from: string, to: string): Observable<DreByUnitReportDto> {
    const params = new HttpParams().set('from', from).set('to', to);
    return this.http.get<DreByUnitReportDto>('/api/finance/dre/by-unit', { params });
  }
}
