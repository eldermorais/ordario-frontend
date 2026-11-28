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
});
