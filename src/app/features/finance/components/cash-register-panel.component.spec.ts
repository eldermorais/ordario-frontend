import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { CashRegisterPanelComponent } from './cash-register-panel.component';
import { FinanceService } from '../services/finance.service';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { CashRegisterResponseDto } from '../../../models/finance.models';

describe('CashRegisterPanelComponent', () => {
  let financeService: FinanceService;
  let dialogService: DialogService;

  const mockOpenRegister: CashRegisterResponseDto = {
    id: 'reg-1',
    unitId: 'unit-1',
    unitName: 'Unidade Centro',
    operatorUserId: 'user-1',
    operatorName: 'Flávia Recepção',
    status: 'OPEN',
    openingBalanceCents: 10000,
    cashPaymentsCents: 0,
    pixPaymentsCents: 0,
    debitCardPaymentsCents: 0,
    creditCardPaymentsCents: 0,
    bankTransferPaymentsCents: 0,
    otherPaymentsCents: 0,
    totalPaymentsCents: 0,
    suppliesCents: 0,
    withdrawalsCents: 0,
    refundsCents: 0,
    expectedCashCents: 10000,
    openedAt: '2026-11-24T12:00:00Z',
    movements: []
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CashRegisterPanelComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        FinanceService,
        ToastService,
        DialogService
      ]
    }).compileComponents();

    financeService = TestBed.inject(FinanceService);
    dialogService = TestBed.inject(DialogService);
  });

  it('should render open register form when no register is open and open with parsed cents', () => {
    vi.spyOn(financeService, 'getCurrentCashRegister').mockReturnValue(of(null));
    vi.spyOn(financeService, 'listCashRegisters').mockReturnValue(of([]));
    const openSpy = vi.spyOn(financeService, 'openCashRegister').mockReturnValue(of(mockOpenRegister));

    const fixture = TestBed.createComponent(CashRegisterPanelComponent);
    fixture.componentRef.setInput('unitId', 'unit-1');
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.currentRegister()).toBeNull();
    comp.openingAmountText = '100,00';
    comp.submitOpen();

    expect(openSpy).toHaveBeenCalledWith({ unitId: 'unit-1', openingBalanceCents: 10000 });
    expect(comp.currentRegister()?.status).toBe('OPEN');
  });

  it('should add supply/withdrawal movement and close register after confirmation', async () => {
    vi.spyOn(financeService, 'getCurrentCashRegister').mockReturnValue(of(mockOpenRegister));
    vi.spyOn(financeService, 'listCashRegisters').mockReturnValue(of([mockOpenRegister]));
    const movSpy = vi.spyOn(financeService, 'addCashRegisterMovement').mockReturnValue(of({
      ...mockOpenRegister,
      suppliesCents: 5000,
      expectedCashCents: 15000
    }));
    const closeSpy = vi.spyOn(financeService, 'closeCashRegister').mockReturnValue(of({
      ...mockOpenRegister,
      status: 'CLOSED',
      expectedCashCents: 15000,
      countedCashCents: 15000,
      differenceCents: 0
    }));
    vi.spyOn(dialogService, 'confirm').mockResolvedValue(true);

    const fixture = TestBed.createComponent(CashRegisterPanelComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    comp.movementType = 'SUPPLY';
    comp.movementAmountText = '50,00';
    comp.movementReason = 'Troco inicial';
    comp.submitMovement(mockOpenRegister);

    expect(movSpy).toHaveBeenCalledWith('reg-1', {
      movementType: 'SUPPLY',
      amountCents: 5000,
      reason: 'Troco inicial'
    });
    expect(comp.currentRegister()?.expectedCashCents).toBe(15000);

    comp.countedAmountText = '150,00';
    await comp.submitClose(comp.currentRegister()!);
    expect(closeSpy).toHaveBeenCalledWith('reg-1', { countedCashCents: 15000, closingNote: undefined });
    expect(comp.currentRegister()).toBeNull();
  });
});
