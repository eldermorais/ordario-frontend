import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ChargeDetailModalComponent } from './charge-detail-modal.component';
import { FinanceService } from '../services/finance.service';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { AuthService } from '../../../core/auth/auth.service';
import { ChargeResponseDto } from '../../../models/finance.models';

describe('ChargeDetailModalComponent', () => {
  let financeService: FinanceService;
  let toastService: ToastService;
  let dialogService: DialogService;

  const mockCharge: ChargeResponseDto = {
    id: 'ch-1',
    unitId: 'unit-1',
    patientId: 'pat-1',
    patientName: 'João da Silva',
    status: 'PENDING',
    grossCents: 20000,
    discountCents: 2000,
    netCents: 18000,
    paidCents: 5000,
    remainingCents: 13000,
    description: 'Consulta Cardiologia',
    doctorName: 'Dr. Roberto',
    createdAt: '2026-03-20T10:00:00Z',
    version: 1,
    payments: [],
    discounts: [],
    refunds: []
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChargeDetailModalComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        FinanceService,
        ToastService,
        AuthService
      ]
    }).compileComponents();

    financeService = TestBed.inject(FinanceService);
    toastService = TestBed.inject(ToastService);
    dialogService = TestBed.inject(DialogService);
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(ChargeDetailModalComponent);
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('charge', mockCharge);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should calculate cents helpers correctly', () => {
    const fixture = TestBed.createComponent(ChargeDetailModalComponent);
    const component = fixture.componentInstance;

    expect(component.getGrossCents(mockCharge)).toBe(20000);
    expect(component.getDiscountCents(mockCharge)).toBe(2000);
    expect(component.getNetCents(mockCharge)).toBe(18000);
    expect(component.getPaidCents(mockCharge)).toBe(5000);
    expect(component.getRemainingCents(mockCharge)).toBe(13000);
  });

  it('should submit payment successfully', () => {
    const fixture = TestBed.createComponent(ChargeDetailModalComponent);
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('charge', mockCharge);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    const addPaymentSpy = vi.spyOn(financeService, 'addPayment').mockReturnValue(of({
      ...mockCharge,
      paidCents: 18000,
      remainingCents: 0,
      status: 'PAID'
    }));
    const toastSpy = vi.spyOn(toastService, 'show');

    component.paymentAmountReals = 130;
    component.paymentMethod = 'PIX';
    component.submitPayment(mockCharge);

    expect(addPaymentSpy).toHaveBeenCalledWith('ch-1', {
      amountCents: 13000,
      method: 'PIX',
      notes: undefined,
      version: 1
    });
    expect(toastSpy).toHaveBeenCalledWith('Pagamento registrado com sucesso!');
  });

  it('should submit discount successfully', () => {
    const fixture = TestBed.createComponent(ChargeDetailModalComponent);
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('charge', mockCharge);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    const discountSpy = vi.spyOn(financeService, 'applyDiscount').mockReturnValue(of({
      ...mockCharge,
      discountCents: 3000,
      netCents: 17000,
      remainingCents: 12000
    }));

    component.discountAmountReals = 10;
    component.discountReason = 'Parceria convênio';
    component.submitDiscount(mockCharge);

    expect(discountSpy).toHaveBeenCalledWith('ch-1', {
      amountCents: 1000,
      mode: 'FIXED',
      reason: 'Parceria convênio',
      version: 1
    });
  });

  it('should block cancel when charge has paid amount', () => {
    const fixture = TestBed.createComponent(ChargeDetailModalComponent);
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('charge', mockCharge);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    const cancelSpy = vi.spyOn(financeService, 'cancelCharge');

    component.cancelReason = 'Paciente desistiu';
    component.submitCancel(mockCharge);

    expect(cancelSpy).not.toHaveBeenCalled();
  });

  it('should submit cancel with reason when charge has no payments', async () => {
    const unpaidCharge = { ...mockCharge, paidCents: 0 };
    const fixture = TestBed.createComponent(ChargeDetailModalComponent);
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('charge', unpaidCharge);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    vi.spyOn(dialogService, 'confirm').mockResolvedValue(true);
    const cancelSpy = vi.spyOn(financeService, 'cancelCharge').mockReturnValue(of({
      ...unpaidCharge,
      status: 'CANCELLED',
      cancelReason: 'Paciente desistiu'
    }));

    component.cancelReason = 'Paciente desistiu';
    await component.submitCancel(unpaidCharge);

    expect(cancelSpy).toHaveBeenCalledWith('ch-1', 'Paciente desistiu');
    expect(component.getRemainingCents({ ...unpaidCharge, status: 'CANCELLED' })).toBe(0);
  });

  it('should show Imprimir Comprovante only when paid amount > 0 and open receipt preview', () => {
    const fixture = TestBed.createComponent(ChargeDetailModalComponent);
    const component = fixture.componentInstance;

    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('charge', { ...mockCharge, paidCents: 0 });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#btn-print-receipt')).toBeNull();

    fixture.componentRef.setInput('charge', mockCharge);
    fixture.detectChanges();
    const btn = fixture.nativeElement.querySelector('#btn-print-receipt') as HTMLButtonElement;
    expect(btn).toBeTruthy();

    btn.click();
    fixture.detectChanges();
    expect(component.showReceiptPreview()).toBe(true);
    expect(fixture.nativeElement.querySelector('#finance-receipt-print-root')).toBeTruthy();

    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    component.printReceipt();
    expect(printSpy).toHaveBeenCalled();

    component.closeReceiptPreview();
    expect(component.showReceiptPreview()).toBe(false);
  });
});
