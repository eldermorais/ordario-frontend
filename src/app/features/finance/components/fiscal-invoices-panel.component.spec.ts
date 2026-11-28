import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { FiscalInvoicesPanelComponent } from './fiscal-invoices-panel.component';
import { FiscalInvoicesService } from '../services/fiscal-invoices.service';
import { ToastService } from '../../../core/services/toast.service';

describe('FiscalInvoicesPanelComponent', () => {
  let service: FiscalInvoicesService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FiscalInvoicesPanelComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), ToastService]
    }).compileComponents();

    service = TestBed.inject(FiscalInvoicesService);
  });

  it('should load fiscal settings, issue NFS-e for selected charge, and cancel invoice', () => {
    vi.spyOn(service, 'getSettings').mockReturnValue(of({
      cnpj: '12.345.678/0001-99',
      municipalRegistration: '123456-7',
      serviceListCode: '04.01',
      issRatePercent: 2.0,
      environment: 'HOMOLOGATION',
      providerName: 'SANDBOX',
      nextRpsNumber: 1,
      rpsSeries: 'RPS',
      configured: true
    }));
    vi.spyOn(service, 'listInvoices').mockReturnValue(of([]));

    const issueSpy = vi.spyOn(service, 'issueInvoices').mockReturnValue(of([
      {
        id: 'inv-1',
        unitId: 'u-1',
        unitName: 'Centro',
        chargeId: 'ch-1',
        patientId: 'p-1',
        patientName: 'Ana Clara',
        rpsNumber: 1,
        rpsSeries: 'RPS',
        nfseNumber: '2026000001',
        verificationCode: 'ABCD1234',
        status: 'AUTHORIZED',
        amountCents: 20000,
        issAmountCents: 400,
        takerName: 'Ana Clara',
        takerDocument: '123.456.789-00',
        serviceDescription: 'Consulta',
        createdAt: '2026-11-28T13:00:00Z'
      }
    ]));

    const cancelSpy = vi.spyOn(service, 'cancelInvoice').mockReturnValue(of({
      id: 'inv-1',
      unitId: 'u-1',
      unitName: 'Centro',
      chargeId: 'ch-1',
      patientId: 'p-1',
      patientName: 'Ana Clara',
      rpsNumber: 1,
      rpsSeries: 'RPS',
      nfseNumber: '2026000001',
      verificationCode: 'ABCD1234',
      status: 'CANCELLED',
      amountCents: 20000,
      issAmountCents: 400,
      takerName: 'Ana Clara',
      takerDocument: '123.456.789-00',
      serviceDescription: 'Consulta',
      cancelReason: 'Cancelamento de teste',
      createdAt: '2026-11-28T13:00:00Z'
    }));

    const fixture = TestBed.createComponent(FiscalInvoicesPanelComponent);
    fixture.componentRef.setInput('charges', [
      {
        id: 'ch-1',
        clinicId: 'c-1',
        unitId: 'u-1',
        patientId: 'p-1',
        patientName: 'Ana Clara',
        doctorId: 'd-1',
        doctorName: 'Dra. Helena',
        grossCents: 20000,
        discountCents: 0,
        netCents: 20000,
        paidCents: 20000,
        status: 'PAID',
        payments: [],
        discounts: [],
        refunds: [],
        createdAt: '2026-11-28T13:00:00Z',
        version: 0
      }
    ]);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.eligibleCharges().length).toBe(1);

    comp.toggleCharge('ch-1', true);
    comp.issueSelected();
    expect(issueSpy).toHaveBeenCalledWith(['ch-1']);
    expect(comp.invoices().length).toBe(1);
    expect(comp.eligibleCharges().length).toBe(0);

    comp.openCancel(comp.invoices()[0]);
    comp.cancelReason = 'Cancelamento de teste';
    comp.confirmCancel();
    expect(cancelSpy).toHaveBeenCalledWith('inv-1', 'Cancelamento de teste');
    expect(comp.invoices()[0].status).toBe('CANCELLED');
  });
});
