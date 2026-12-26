import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { ManagerialFinancePanelComponent } from './managerial-finance-panel.component';
import { ManagerialFinanceService } from '../services/managerial-finance.service';
import { ToastService } from '../../../core/services/toast.service';

describe('ManagerialFinancePanelComponent', () => {
  let service: ManagerialFinanceService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ManagerialFinancePanelComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), ToastService]
    }).compileComponents();

    service = TestBed.inject(ManagerialFinanceService);
  });

  it('should create commission rule, pay expense, and load DRE report', () => {
    vi.spyOn(service, 'listRules').mockReturnValue(of([]));
    vi.spyOn(service, 'listStatements').mockReturnValue(of([]));
    vi.spyOn(service, 'listCategories').mockReturnValue(of([
      { id: 'cat-1', name: 'Aluguel', expenseGroup: 'FIXED', active: true }
    ]));
    vi.spyOn(service, 'listExpenses').mockReturnValue(of([]));

    const ruleSpy = vi.spyOn(service, 'createRule').mockReturnValue(of({
      id: 'r-1',
      doctorName: 'Padrão da Clínica',
      procedureName: 'Todos os procedimentos',
      calculationMode: 'PERCENTAGE',
      percentageValue: 60,
      deductCardFeePercent: 0,
      deductTaxPercent: 0,
      active: true,
      createdAt: '2026-11-28T13:00:00Z'
    }));

    const expSpy = vi.spyOn(service, 'createExpense').mockReturnValue(of([
      {
        id: 'exp-1',
        unitName: 'Centro',
        categoryId: 'cat-1',
        categoryName: 'Aluguel',
        supplierName: 'Imob',
        description: 'Aluguel',
        dueDate: '2026-11-28',
        amountCents: 250000,
        paidCents: 0,
        status: 'OPEN',
        overdue: false,
        createdAt: '2026-11-28T13:00:00Z'
      }
    ]));

    const dreSpy = vi.spyOn(service, 'getDre').mockReturnValue(of({
      from: '2026-11-01',
      to: '2026-11-28',
      grossPrivateRevenueCents: 500000,
      grossTissRevenueCents: 0,
      grossRevenueCents: 500000,
      deductionsAndRefundsCents: 0,
      netRevenueCents: 500000,
      doctorPayoutsCents: 100000,
      operationalExpensesCents: 250000,
      operatingResultCents: 150000,
      operatingMarginPercent: 30,
      expenseBreakdown: []
    }));

    const fixture = TestBed.createComponent(ManagerialFinancePanelComponent);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.createRule();
    expect(ruleSpy).toHaveBeenCalled();
    expect(comp.rules().length).toBe(1);

    comp.newExpense.supplierName = 'Imob';
    comp.newExpense.description = 'Aluguel';
    comp.createExpense();
    expect(expSpy).toHaveBeenCalled();
    expect(comp.expenses().length).toBe(1);

    comp.openDreTab();
    expect(dreSpy).toHaveBeenCalled();
    expect(comp.dre()?.operatingResultCents).toBe(150000);
  });

  it('should generate batch payouts and apply manual adjustment on draft statement', () => {
    vi.spyOn(service, 'listRules').mockReturnValue(of([]));
    vi.spyOn(service, 'listStatements').mockReturnValue(of([]));
    vi.spyOn(service, 'listCategories').mockReturnValue(of([]));
    vi.spyOn(service, 'listExpenses').mockReturnValue(of([]));

    const draftStatement = {
      id: 'st-1',
      doctorId: 'doc-1',
      doctorName: 'Dra. Helena',
      unitName: 'Centro',
      periodStart: '2026-12-01',
      periodEnd: '2026-12-25',
      grossCollectedCents: 20000,
      deductionsCents: 0,
      adjustmentsCents: 0,
      netPayoutCents: 12000,
      status: 'DRAFT' as const,
      createdBy: 'Admin',
      createdAt: '2026-12-25T10:00:00Z',
      items: [],
      adjustments: []
    };

    const batchSpy = vi.spyOn(service, 'generateBatch').mockReturnValue(of({
      generatedCount: 1,
      skippedCount: 0,
      statements: [draftStatement],
      skippedDoctors: []
    }));

    const adjSpy = vi.spyOn(service, 'addAdjustment').mockReturnValue(of({
      ...draftStatement,
      adjustmentsCents: -2000,
      netPayoutCents: 10000
    }));

    const fixture = TestBed.createComponent(ManagerialFinancePanelComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    comp.generateBatch();
    expect(batchSpy).toHaveBeenCalled();
    expect(comp.statements().length).toBe(1);

    comp.openStatementDetail(draftStatement);
    comp.newAdj = { adjustmentType: 'ADVANCE', description: 'Vale' };
    comp.newAdjReais = 20;
    comp.addAdjustment(draftStatement);
    expect(adjSpy).toHaveBeenCalledWith('st-1', {
      adjustmentType: 'ADVANCE',
      description: 'Vale',
      amountCents: -2000
    });
    expect(comp.selectedStatement()?.netPayoutCents).toBe(10000);
  });

  it('should remove adjustment, approve with payable expense, and notify doctor', () => {
    vi.spyOn(service, 'listRules').mockReturnValue(of([]));
    vi.spyOn(service, 'listStatements').mockReturnValue(of([]));
    vi.spyOn(service, 'listCategories').mockReturnValue(of([]));
    vi.spyOn(service, 'listExpenses').mockReturnValue(of([]));

    const draftStatement = {
      id: 'st-2',
      doctorId: 'doc-1',
      doctorName: 'Dra. Helena',
      unitName: 'Centro',
      periodStart: '2026-12-01',
      periodEnd: '2026-12-25',
      grossCollectedCents: 20000,
      deductionsCents: 0,
      adjustmentsCents: -2000,
      netPayoutCents: 10000,
      status: 'DRAFT' as const,
      createdBy: 'Admin',
      createdAt: '2026-12-25T10:00:00Z',
      items: [],
      adjustments: [{
        id: 'adj-1',
        adjustmentType: 'ADVANCE' as const,
        description: 'Vale',
        amountCents: -2000,
        createdBy: 'Admin',
        createdAt: '2026-12-25T10:00:00Z'
      }]
    };

    const removeAdjSpy = vi.spyOn(service, 'removeAdjustment').mockReturnValue(of({
      ...draftStatement,
      adjustmentsCents: 0,
      netPayoutCents: 12000,
      adjustments: []
    }));
    const approveSpy = vi.spyOn(service, 'approveStatement').mockReturnValue(of({
      ...draftStatement,
      adjustmentsCents: 0,
      netPayoutCents: 12000,
      status: 'APPROVED',
      payableExpenseId: 'exp-99'
    }));
    const notifySpy = vi.spyOn(service, 'notifyStatement').mockReturnValue(of({
      channel: 'EMAIL',
      destination: 'helena@clinica.com',
      message: 'Demonstrativo enviado por e-mail.'
    }));

    const fixture = TestBed.createComponent(ManagerialFinancePanelComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    comp.openStatementDetail(draftStatement);
    comp.removeAdjustment(draftStatement, 'adj-1');
    expect(removeAdjSpy).toHaveBeenCalledWith('st-2', 'adj-1');
    expect(comp.selectedStatement()?.netPayoutCents).toBe(12000);

    comp.approveCreatePayable = true;
    comp.approveDueDate = '2026-12-30';
    comp.approveStatement(comp.selectedStatement()!);
    expect(approveSpy).toHaveBeenCalledWith('st-2', {
      createPayableExpense: true,
      dueDate: '2026-12-30'
    });
    expect(comp.selectedStatement()?.status).toBe('APPROVED');

    comp.notifyStatement(comp.selectedStatement()!, 'EMAIL');
    expect(notifySpy).toHaveBeenCalledWith('st-2', 'EMAIL');
  });

  it('should open cash flow tab, load configs and save payment method fee', () => {
    vi.spyOn(service, 'listRules').mockReturnValue(of([]));
    vi.spyOn(service, 'listStatements').mockReturnValue(of([]));
    vi.spyOn(service, 'listCategories').mockReturnValue(of([]));
    vi.spyOn(service, 'listExpenses').mockReturnValue(of([]));

    const cfSpy = vi.spyOn(service, 'getCashFlow').mockReturnValue(of({
      from: '2026-12-18',
      to: '2027-01-24',
      granularity: 'DAILY',
      initialBalanceCents: 0,
      totalRealizedInflowsCents: 100000,
      totalProjectedInflowsCents: 50000,
      totalRealizedOutflowsCents: 20000,
      totalProjectedOutflowsCents: 30000,
      finalProjectedBalanceCents: 100000,
      lowestProjectedBalanceCents: 0,
      negativeBalanceBucketsCount: 0,
      buckets: []
    }));

    const cfgListSpy = vi.spyOn(service, 'listPaymentMethodConfigs').mockReturnValue(of([
      { id: 'cfg-1', paymentMethod: 'CREDIT_CARD', feePercent: 3.2, settlementDays: 30, active: true }
    ]));
    const saveCfgSpy = vi.spyOn(service, 'savePaymentMethodConfig').mockReturnValue(of(
      { id: 'cfg-1', paymentMethod: 'CREDIT_CARD', feePercent: 2.9, settlementDays: 30, active: true }
    ));

    const fixture = TestBed.createComponent(ManagerialFinancePanelComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    comp.openCashFlowTab();
    expect(cfSpy).toHaveBeenCalled();
    expect(cfgListSpy).toHaveBeenCalled();
    expect(comp.cashFlow()?.finalProjectedBalanceCents).toBe(100000);

    const cfg = comp.paymentConfigs()[0];
    cfg.feePercent = 2.9;
    comp.savePaymentConfig(cfg);
    expect(saveCfgSpy).toHaveBeenCalledWith({
      paymentMethod: 'CREDIT_CARD',
      feePercent: 2.9,
      settlementDays: 30,
      active: true
    });
  });

  it('should open aging tab, filter by bucket and send WhatsApp collection reminder', () => {
    vi.spyOn(service, 'listRules').mockReturnValue(of([]));
    vi.spyOn(service, 'listStatements').mockReturnValue(of([]));
    vi.spyOn(service, 'listCategories').mockReturnValue(of([]));
    vi.spyOn(service, 'listExpenses').mockReturnValue(of([]));

    const item1 = {
      chargeId: 'ch-1',
      patientName: 'Maria',
      patientPhone: '41999991111',
      procedureName: 'Consulta',
      unitName: 'Centro',
      dueDate: '2026-12-01',
      daysOverdue: 24,
      agingBucket: '16_30',
      netCents: 20000,
      paidCents: 0,
      remainingCents: 20000,
      remindedToday: false
    };

    const agingSpy = vi.spyOn(service, 'getReceivablesAging').mockReturnValue(of({
      totalDelinquentCount: 1,
      totalDelinquentCents: 20000,
      buckets: [
        { key: '1_15', label: '1 a 15 dias', count: 0, totalCents: 0 },
        { key: '16_30', label: '16 a 30 dias', count: 1, totalCents: 20000 }
      ],
      items: [item1]
    }));

    const reminderSpy = vi.spyOn(service, 'sendCollectionReminder').mockReturnValue(of({
      logId: 'log-1',
      channel: 'WHATSAPP',
      destination: '41999991111',
      status: 'SENT',
      sentAt: '2026-12-25T21:00:00Z',
      message: 'Lembrete enviado via WhatsApp.'
    }));

    const fixture = TestBed.createComponent(ManagerialFinancePanelComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    comp.openAgingTab();
    expect(agingSpy).toHaveBeenCalled();
    expect(comp.filteredAgingItems().length).toBe(1);

    comp.agingBucketFilter.set('1_15');
    expect(comp.filteredAgingItems().length).toBe(0);

    comp.agingBucketFilter.set('16_30');
    expect(comp.filteredAgingItems().length).toBe(1);

    comp.sendReminder(item1, 'WHATSAPP');
    expect(reminderSpy).toHaveBeenCalledWith('ch-1', 'WHATSAPP');
  });

  it('should switch DRE modes between comparative 6/12 months and by-unit', () => {
    vi.spyOn(service, 'listRules').mockReturnValue(of([]));
    vi.spyOn(service, 'listStatements').mockReturnValue(of([]));
    vi.spyOn(service, 'listCategories').mockReturnValue(of([]));
    vi.spyOn(service, 'listExpenses').mockReturnValue(of([]));
    vi.spyOn(service, 'getDre').mockReturnValue(of({
      from: '2026-12-01',
      to: '2026-12-25',
      grossPrivateRevenueCents: 100000,
      grossTissRevenueCents: 0,
      grossRevenueCents: 100000,
      deductionsAndRefundsCents: 0,
      netRevenueCents: 100000,
      doctorPayoutsCents: 40000,
      operationalExpensesCents: 20000,
      operatingResultCents: 40000,
      operatingMarginPercent: 40,
      expenseBreakdown: []
    }));

    const compSpy = vi.spyOn(service, 'getComparativeDre').mockReturnValue(of({
      months: 6,
      periods: [{
        yearMonth: '2026-12',
        label: 'dez/2026',
        grossPrivateRevenueCents: 100000,
        grossTissRevenueCents: 0,
        grossRevenueCents: 100000,
        deductionsAndRefundsCents: 0,
        netRevenueCents: 100000,
        doctorPayoutsCents: 40000,
        operationalExpensesCents: 20000,
        operatingResultCents: 40000,
        operatingMarginPercent: 40
      }]
    }));

    const unitSpy = vi.spyOn(service, 'getDreByUnit').mockReturnValue(of({
      from: '2026-12-01',
      to: '2026-12-25',
      units: [{
        unitId: 'u1',
        unitName: 'Centro',
        grossRevenueCents: 100000,
        netRevenueCents: 100000,
        doctorPayoutsCents: 40000,
        operationalExpensesCents: 20000,
        operatingResultCents: 40000,
        operatingMarginPercent: 40
      }]
    }));

    const fixture = TestBed.createComponent(ManagerialFinancePanelComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    comp.setDreMode('comparative');
    expect(compSpy).toHaveBeenCalledWith(6, null);
    expect(comp.dreComparative()?.periods.length).toBe(1);

    comp.setDreMode('by-unit');
    expect(unitSpy).toHaveBeenCalled();
    expect(comp.dreByUnit()?.units[0].unitName).toBe('Centro');
  });

  it('should open audit tab and load finance audit logs', () => {
    vi.spyOn(service, 'listRules').mockReturnValue(of([]));
    vi.spyOn(service, 'listStatements').mockReturnValue(of([]));
    vi.spyOn(service, 'listCategories').mockReturnValue(of([]));
    vi.spyOn(service, 'listExpenses').mockReturnValue(of([]));

    const auditSpy = vi.spyOn(service, 'listAuditLogs').mockReturnValue(of([
      {
        id: 'aud-1',
        entityType: 'PAYOUT_STATEMENT',
        action: 'APPROVE_PAYOUT',
        amountCents: 50000,
        author: 'Admin',
        occurredAt: '2026-12-25T21:00:00Z'
      }
    ]));

    const fixture = TestBed.createComponent(ManagerialFinancePanelComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    comp.openAuditTab();
    expect(auditSpy).toHaveBeenCalled();
    expect(comp.auditLogs().length).toBe(1);
    expect(comp.auditEntityLabel('PAYOUT_STATEMENT')).toBe('Repasse Médico');
  });

  it('should edit an existing commission rule via updateRule', () => {
    const existingRule = {
      id: 'rule-1',
      doctorId: 'doc-1',
      doctorName: 'Dra. Helena',
      procedureName: 'Todos',
      billingSource: 'ALL' as const,
      basisMode: 'CASH' as const,
      calculationMode: 'PERCENTAGE' as const,
      percentageValue: 50,
      deductCardFeePercent: 0,
      deductTaxPercent: 0,
      active: true,
      createdAt: '2026-12-25T12:00:00Z'
    };
    const updatedRule = { ...existingRule, percentageValue: 65 };

    vi.spyOn(service, 'listRules').mockReturnValue(of([existingRule]));
    vi.spyOn(service, 'listStatements').mockReturnValue(of([]));
    vi.spyOn(service, 'listCategories').mockReturnValue(of([]));
    vi.spyOn(service, 'listExpenses').mockReturnValue(of([]));
    const updateSpy = vi.spyOn(service, 'updateRule').mockReturnValue(of(updatedRule));

    const fixture = TestBed.createComponent(ManagerialFinancePanelComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    comp.startEditRule(existingRule);
    expect(comp.editingRuleId()).toBe('rule-1');
    comp.newRule.percentageValue = 65;
    comp.createRule();

    expect(updateSpy).toHaveBeenCalledWith('rule-1', expect.objectContaining({ percentageValue: 65 }));
    expect(comp.editingRuleId()).toBeNull();
    expect(comp.rules()[0].percentageValue).toBe(65);
  });
});
