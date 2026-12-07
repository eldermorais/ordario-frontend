import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BillingSubscriptionPanelComponent } from './billing-subscription-panel.component';
import { ToastService } from '../../core/services/toast.service';
import { DialogService } from '../../core/services/dialog.service';

describe('BillingSubscriptionPanelComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BillingSubscriptionPanelComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn(), show: vi.fn() } },
        { provide: DialogService, useValue: { confirm: vi.fn().mockResolvedValue(true) } }
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  it('should load overview, subscribe to PRO plan and list invoices', () => {
    const fixture = TestBed.createComponent(BillingSubscriptionPanelComponent);
    fixture.detectChanges();

    const overviewReq = httpMock.expectOne('/api/billing/overview');
    overviewReq.flush({
      gatewayConfigured: true,
      environment: 'SANDBOX',
      currentPlanCode: 'TRIAL',
      clinicStatus: 'TRIAL',
      clinicCnpj: '12.345.678/0001-90',
      clinicEmail: 'admin@clinica.com',
      clinicPhone: '11999990000',
      trialEndsAt: '2026-12-20T00:00:00Z',
      trialDaysRemaining: 14,
      maxUnits: 2,
      maxUsers: 10,
      currentUnits: 1,
      currentUsers: 2,
      subscription: null,
      availablePlans: [
        {
          code: 'PRO',
          name: 'Pro',
          tagline: 'Para clínicas em crescimento.',
          monthlyPriceCents: 29900,
          annualMonthlyPriceCents: 23920,
          annualTotalCents: 287040,
          maxUnits: 1,
          maxUsers: 8,
          whiteLabelEnabled: true,
          featured: true,
          customPricing: false,
          features: ['1 unidade', 'Até 8 usuários']
        }
      ]
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Meu Plano & Assinatura (Asaas)');

    fixture.componentInstance.subscribePlan('PRO');
    const subReq = httpMock.expectOne('/api/billing/subscription');
    expect(subReq.request.method).toBe('POST');
    subReq.flush({
      gatewayConfigured: true,
      environment: 'SANDBOX',
      currentPlanCode: 'TRIAL',
      clinicStatus: 'TRIAL',
      clinicCnpj: '12.345.678/0001-90',
      clinicEmail: 'admin@clinica.com',
      clinicPhone: '11999990000',
      trialEndsAt: '2026-12-20T00:00:00Z',
      trialDaysRemaining: 14,
      maxUnits: 2,
      maxUsers: 10,
      currentUnits: 1,
      currentUsers: 2,
      subscription: {
        id: 's1',
        planCode: 'PRO',
        billingCycle: 'MONTHLY',
        billingType: 'UNDEFINED',
        status: 'PENDING',
        priceCents: 29900,
        asaasSubscriptionId: 'sub_123',
        latestInvoiceUrl: 'https://sandbox.asaas.com/i/123',
        nextDueDate: '2026-12-20',
        currentPeriodEnd: null,
        overdueSince: null,
        graceUntil: null
      },
      availablePlans: []
    });

    const invReq = httpMock.expectOne('/api/billing/invoices');
    invReq.flush([
      {
        id: 'pay_1',
        status: 'PENDING',
        valueCents: 29900,
        dueDate: '2026-12-20',
        paymentDate: null,
        billingType: 'UNDEFINED',
        invoiceUrl: 'https://sandbox.asaas.com/i/123',
        bankSlipUrl: null,
        description: 'Ordário · Plano Pro'
      }
    ]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Abrir Fatura / Pagar no Asaas');
    expect(fixture.nativeElement.textContent).toContain('20/12/2026');
    expect(fixture.nativeElement.textContent).toContain('Escolher na fatura');
    expect(fixture.nativeElement.textContent).toContain('Pendente');
    expect(fixture.nativeElement.textContent).not.toContain('UNDEFINED');
    expect(fixture.nativeElement.textContent).not.toContain('PENDING');
  });
});
