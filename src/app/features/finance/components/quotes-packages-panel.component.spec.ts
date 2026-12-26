import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { QuotesPackagesPanelComponent } from './quotes-packages-panel.component';
import { QuotesPackagesService, SessionPackageDto, TreatmentQuoteDto } from '../services/quotes-packages.service';
import { AgendaService } from '../../agenda/services/agenda.service';
import { PatientsService } from '../../patients/services/patients.service';
import { ClinicContextService } from '../../../core/context/clinic-context.service';
import { ToastService } from '../../../core/services/toast.service';
import { signal } from '@angular/core';

describe('QuotesPackagesPanelComponent', () => {
  let fixture: ComponentFixture<QuotesPackagesPanelComponent>;
  let component: QuotesPackagesPanelComponent;

  const sampleQuote: TreatmentQuoteDto = {
    id: 'q1',
    unitId: 'u1',
    unitName: 'Matriz',
    patientId: 'p1',
    patientName: 'Maria Silva',
    doctorId: 'd1',
    doctorName: 'Dr. João',
    title: 'Plano 10 Sessões',
    status: 'SENT',
    grossCents: 100000,
    discountCents: 0,
    netCents: 100000,
    installmentsCount: 2,
    paymentMethodPlanned: 'PIX',
    createdAt: '2026-12-25T12:00:00Z',
    items: [
      { id: 'i1', description: 'Fisioterapia', quantity: 10, unitPriceCents: 10000, totalCents: 100000 }
    ]
  };

  const samplePackage: SessionPackageDto = {
    id: 'pkg1',
    unitId: 'u1',
    unitName: 'Matriz',
    patientId: 'p1',
    patientName: 'Maria Silva',
    name: 'Pacote Fisio 10x',
    totalSessions: 10,
    usedSessions: 2,
    remainingSessions: 8,
    totalCents: 100000,
    status: 'ACTIVE',
    createdAt: '2026-12-25T12:00:00Z',
    consumptions: []
  };

  const quotesPackagesServiceMock = {
    listQuotes: vi.fn().mockReturnValue(of([sampleQuote])),
    createQuote: vi.fn().mockReturnValue(of(sampleQuote)),
    updateQuoteStatus: vi.fn().mockReturnValue(of(sampleQuote)),
    approveQuote: vi.fn().mockReturnValue(of({ ...sampleQuote, status: 'APPROVED', generatedChargesCount: 2, generatedPackageId: 'pkg1' })),
    deleteQuote: vi.fn().mockReturnValue(of(void 0)),
    downloadQuotePdf: vi.fn().mockReturnValue(of(new Blob(['%PDF'], { type: 'application/pdf' }))),
    listPackages: vi.fn().mockReturnValue(of([samplePackage])),
    createPackage: vi.fn().mockReturnValue(of(samplePackage)),
    consumeSession: vi.fn().mockReturnValue(of({ ...samplePackage, usedSessions: 3, remainingSessions: 7 })),
    cancelPackage: vi.fn().mockReturnValue(of({ ...samplePackage, status: 'CANCELLED' }))
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [QuotesPackagesPanelComponent],
      providers: [
        { provide: QuotesPackagesService, useValue: quotesPackagesServiceMock },
        {
          provide: AgendaService,
          useValue: {
            getProfessionals: () => of([{ id: 'd1', fullName: 'Dr. João' }]),
            getProcedures: () => of([{ id: 'pr1', code: 'FISIO', name: 'Fisioterapia', priceCents: 10000 }])
          }
        },
        {
          provide: PatientsService,
          useValue: {
            list: () => of({ content: [{ id: 'p1', name: 'Maria Silva' }] })
          }
        },
        {
          provide: ClinicContextService,
          useValue: {
            units: signal([{ id: 'u1', name: 'Matriz' }]),
            selectedUnitId: signal('u1')
          }
        },
        {
          provide: ToastService,
          useValue: { show: vi.fn() }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(QuotesPackagesPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should load quotes and packages on init', () => {
    expect(component.quotes().length).toBe(1);
    expect(component.packages().length).toBe(1);
  });

  it('should approve a quote and reload packages', () => {
    component.startApproveQuote(sampleQuote);
    component.confirmApproveQuote();

    expect(quotesPackagesServiceMock.approveQuote).toHaveBeenCalledWith('q1', expect.objectContaining({ createPackage: true }));
    expect(component.quotes()[0].status).toBe('APPROVED');
  });

  it('should consume a session from active package', () => {
    component.consumeSession(samplePackage);

    expect(quotesPackagesServiceMock.consumeSession).toHaveBeenCalledWith('pkg1');
    expect(component.packages()[0].usedSessions).toBe(3);
    expect(component.packages()[0].remainingSessions).toBe(7);
  });
});
