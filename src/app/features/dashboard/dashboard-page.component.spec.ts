import { describe, it, expect, beforeEach, vi } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { DashboardPageComponent } from './dashboard-page.component';
import { DashboardService } from './services/dashboard.service';
import { AgendaService } from '../agenda/services/agenda.service';
import { AuthService } from '../../core/auth/auth.service';
import { ClinicContextService } from '../../core/context/clinic-context.service';
import { ToastService } from '../../core/services/toast.service';
import { DashboardResponseDto } from '../../models/dashboard.models';

describe('DashboardPageComponent', () => {
  let dashboardService: DashboardService;
  let agendaService: AgendaService;

  const mockResponse: DashboardResponseDto = {
    clinicId: 'c1',
    preset: 'last7',
    from: '2026-11-18',
    to: '2026-11-24',
    current: {
      total: 10,
      finished: 6,
      clinicalFinal: 6,
      operationalOnly: 0,
      absent: 1,
      cancelled: 1,
      absenceRate: 14.3,
      cancellationRate: 9.1,
      pastOpenCount: 0,
      waitMeanSeconds: 420,
      waitValidCount: 6,
      waitMissingCount: 0,
      waitExcludedCount: 0,
      waitCurrentCount: 6,
      paymentsCents: 120000,
      refundsCents: 0,
      netMovementCents: 120000,
      netChargedCents: 150000,
      currentPaidCents: 120000,
      pendingCents: 30000,
      partialChargesCount: 1,
      cancelledChargesCount: 0,
      unchargedAppointmentsCount: 0,
      returnPendingCount: 2,
      returnOverdueCount: 1
    },
    daily: [
      { date: '2026-11-24', total: 4, statuses: { FINISHED: 3 }, paymentsCents: 50000, refundsCents: 0, netMovementCents: 50000 }
    ],
    unitsSummary: [],
    professionals: [
      { doctorId: 'd1', name: 'Helena Ramos', totalFinished: 6 }
    ]
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        DashboardService,
        AgendaService,
        ToastService,
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({ role: 'ADMIN', name: 'Admin' })
          }
        },
        {
          provide: ClinicContextService,
          useValue: {
            units: signal([{ id: 'u1', name: 'Unidade Centro', active: true }])
          }
        }
      ]
    }).compileComponents();

    dashboardService = TestBed.inject(DashboardService);
    agendaService = TestBed.inject(AgendaService);
    vi.spyOn(agendaService, 'getProfessionals').mockReturnValue(of([]));
    vi.spyOn(agendaService, 'getProcedures').mockReturnValue(of([]));
  });

  it('should format PT-BR decimal comma percentages and calculate bar chart widths', () => {
    vi.spyOn(dashboardService, 'getDashboardData').mockReturnValue(of(mockResponse));
    const fixture = TestBed.createComponent(DashboardPageComponent);
    const component = fixture.componentInstance;
    component.ngOnInit();

    expect(component.formatPercent(14.3)).toBe('14,3%');
    expect(component.formatPercent(null)).toBe('0%');
    expect(component.barWidthPercent(3, 6)).toBe(50);
    expect(component.barWidthPercent(0, 6)).toBe(0);
    expect(component.maxDailyTotal()).toBe(4);
    expect(component.maxProfessionalFinished()).toBe(6);
  });

  it('should reset filters and detect empty state properly', () => {
    const emptyRes: DashboardResponseDto = {
      ...mockResponse,
      current: { ...mockResponse.current, total: 0, netMovementCents: 0, netChargedCents: 0 }
    };
    const spy = vi.spyOn(dashboardService, 'getDashboardData')
      .mockReturnValueOnce(of(emptyRes))
      .mockReturnValueOnce(of(mockResponse));

    const fixture = TestBed.createComponent(DashboardPageComponent);
    const component = fixture.componentInstance;
    component.ngOnInit();

    expect(component.isEmpty()).toBe(true);

    component.filterUnit = 'u1';
    component.filterPreset = 'month';
    component.resetFilters();

    expect(component.filterUnit).toBe('all');
    expect(component.filterPreset).toBe('last7');
    expect(spy).toHaveBeenCalledTimes(2);
    expect(component.isEmpty()).toBe(false);
  });

  it('should navigate on actionable alerts and save monthly goal from drawer', () => {
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const withAlerts: DashboardResponseDto = {
      ...mockResponse,
      current: {
        ...mockResponse.current,
        averageTicketCents: 20000,
        occupancyRatePercent: 85.5,
        privateRevenueSharePercent: 75.0,
        insuranceRevenueSharePercent: 25.0,
        newPatientsCount: 4,
        returningPatientsCount: 6
      },
      alerts: {
        unchargedAppointmentsCount: 2,
        unchargedEstimatedCents: 40000,
        payablesDueNext7DaysCount: 1,
        payablesDueNext7DaysCents: 20000,
        overduePayablesCount: 1,
        overduePayablesCents: 15000,
        openDisallowancesCount: 1,
        openDisallowancesCents: 10000,
        overdueReturnsCount: 3
      },
      monthlyGoal: {
        yearMonth: '2026-12',
        revenueGoalCents: 500000,
        currentMonthRevenueCents: 250000,
        projectedMonthRevenueCents: 450000,
        revenueProgressPercent: 50,
        finishedAppointmentsGoal: 40,
        currentMonthFinished: 20,
        maxNoshowPercent: 10,
        currentMonthAbsenceRate: 5,
        daysElapsed: 15,
        daysInMonth: 31,
        configured: true
      }
    };

    vi.spyOn(dashboardService, 'getDashboardData').mockReturnValue(of(withAlerts));
    const saveGoalSpy = vi.spyOn(dashboardService, 'saveMonthlyGoal').mockReturnValue(of({
      id: 'g1',
      yearMonth: '2026-12',
      revenueGoalCents: 600000,
      finishedAppointmentsGoal: 45,
      maxNoshowPercent: 8
    }));

    const fixture = TestBed.createComponent(DashboardPageComponent);
    const component = fixture.componentInstance;
    component.ngOnInit();

    expect(component.hasAlerts()).toBe(true);
    expect(component.goalProgressBarPercent(50)).toBe(50);
    expect(component.data()?.current.averageTicketCents).toBe(20000);
    expect(component.data()?.current.occupancyRatePercent).toBe(85.5);

    component.navigateToAlert('uncharged');
    expect(navSpy).toHaveBeenCalledWith(['/financeiro'], { queryParams: { tab: 'charges', status: 'UNBILLED' } });

    component.navigateToAlert('payables');
    expect(navSpy).toHaveBeenCalledWith(['/financeiro'], { queryParams: { tab: 'managerial', subtab: 'expenses' } });

    component.openGoalDrawer();
    expect(component.isGoalDrawerOpen()).toBe(true);
    component.goalForm.revenueGoalReais = 6000;
    component.saveGoal();
    expect(saveGoalSpy).toHaveBeenCalled();
    expect(component.isGoalDrawerOpen()).toBe(false);
  });

  it('should switch thematic tabs, toggle daily chart mode, and compute donut slices and wait time', () => {
    const richResponse: DashboardResponseDto = {
      ...mockResponse,
      current: {
        ...mockResponse.current,
        privateRevenueSharePercent: 70,
        insuranceRevenueSharePercent: 30,
        newPatientsCount: 3,
        returningPatientsCount: 7
      }
    };
    vi.spyOn(dashboardService, 'getDashboardData').mockReturnValue(of(richResponse));

    const fixture = TestBed.createComponent(DashboardPageComponent);
    const component = fixture.componentInstance;
    component.ngOnInit();

    expect(component.activeTab()).toBe('overview');
    component.setActiveTab('finance');
    expect(component.activeTab()).toBe('finance');
    component.setActiveTab('operation');
    expect(component.activeTab()).toBe('operation');

    expect(component.dailyMetricMode()).toBe('revenue');
    expect(component.dailyChartBars()[0].value).toBe(500);
    component.dailyMetricMode.set('appointments');
    expect(component.dailyChartBars()[0].value).toBe(4);

    expect(component.appointmentDonutSlices().map(s => s.label)).toEqual(['Finalizadas', 'Faltas', 'Canceladas', 'Em aberto']);
    expect(component.revenueMixSlices()[0].percent).toBeCloseTo(70, 1);
    expect(component.patientMixSlices()[1].percent).toBeCloseTo(70, 1);
    expect(component.formatWaitTime(420)).toBe('7 min 00s');
    expect(component.formatWaitTime(null)).toBe('—');
  });
});
