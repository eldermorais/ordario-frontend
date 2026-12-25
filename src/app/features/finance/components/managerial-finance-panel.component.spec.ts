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
});
