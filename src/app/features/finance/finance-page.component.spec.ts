import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { FinancePageComponent } from './finance-page.component';
import { FinanceService } from './services/finance.service';
import { AgendaService } from '../agenda/services/agenda.service';
import { ClinicContextService } from '../../core/context/clinic-context.service';
import { AuthService } from '../../core/auth/auth.service';

describe('FinancePageComponent', () => {
  let financeService: FinanceService;
  let agendaService: AgendaService;
  let authService: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FinancePageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        FinanceService,
        AgendaService,
        ClinicContextService,
        AuthService,
        {
          provide: ActivatedRoute,
          useValue: {
            queryParams: of({ patient: 'Maria' })
          }
        }
      ]
    }).compileComponents();

    financeService = TestBed.inject(FinanceService);
    agendaService = TestBed.inject(AgendaService);
    authService = TestBed.inject(AuthService);

    vi.spyOn(financeService, 'getMetrics').mockReturnValue(of({
      pendingAmountCents: 10000,
      partialAmountCents: 5000,
      paidAmountCents: 25000,
      cancelledCount: 2
    }));
    vi.spyOn(financeService, 'listCharges').mockReturnValue(of([]));
    vi.spyOn(agendaService, 'getProfessionals').mockReturnValue(of([]));
    vi.spyOn(agendaService, 'getProcedures').mockReturnValue(of([]));
    vi.spyOn(agendaService, 'listAppointments').mockReturnValue(of([]));
    vi.spyOn(financeService, 'getCurrentCashRegister').mockReturnValue(of(null));
    vi.spyOn(financeService, 'listCashRegisters').mockReturnValue(of([]));
  });

  it('should create the component and read patient query param', () => {
    const fixture = TestBed.createComponent(FinancePageComponent);
    const component = fixture.componentInstance;
    component.ngOnInit();

    expect(component).toBeTruthy();
    expect(component.searchPatient).toBe('Maria');
    expect(component.metrics()?.paidAmountCents).toBe(25000);
  });

  it('should reset filters on clearFilters', () => {
    const fixture = TestBed.createComponent(FinancePageComponent);
    const component = fixture.componentInstance;
    component.ngOnInit();

    component.filterDoctor = 'doc-1';
    component.filterStatus = 'PAID';
    component.clearFilters();

    expect(component.filterDoctor).toBe('all');
    expect(component.filterStatus).toBe('all');
    expect(component.searchPatient).toBe('');
  });

  it('should distinguish doctor role view', () => {
    const fixture = TestBed.createComponent(FinancePageComponent);
    const component = fixture.componentInstance;

    vi.spyOn(authService, 'isDoctor').mockReturnValue(true);
    expect(component.auth.isDoctor()).toBe(true);
  });

  it('should switch between charges and cash-register tabs', () => {
    const fixture = TestBed.createComponent(FinancePageComponent);
    const component = fixture.componentInstance;
    expect(component.activeTab()).toBe('charges');
    component.activeTab.set('cash-register');
    expect(component.activeTab()).toBe('cash-register');
  });
});
