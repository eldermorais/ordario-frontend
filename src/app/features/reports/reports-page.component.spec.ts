import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { ReportsPageComponent } from './reports-page.component';
import { ReportsService } from './services/reports.service';
import { ClinicContextService } from '../../core/context/clinic-context.service';
import { ToastService } from '../../core/services/toast.service';

describe('ReportsPageComponent', () => {
  let service: ReportsService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        ToastService,
        {
          provide: ClinicContextService,
          useValue: { selectedUnitId: signal(null) }
        }
      ]
    }).compileComponents();

    service = TestBed.inject(ReportsService);
  });

  it('should load profitability, switch to noshow tab and trigger accountant package download', () => {
    const profSpy = vi.spyOn(service, 'getProfitability').mockReturnValue(of({
      from: '2026-12-01',
      to: '2026-12-25',
      groupBy: 'PROCEDURE',
      totalGrossCents: 30000,
      totalFeesAndDisallowanceCents: 900,
      totalPayoutCents: 15000,
      totalMarginCents: 14100,
      overallMarginPercent: 47,
      lines: []
    }));

    const nsSpy = vi.spyOn(service, 'getNoShowAnalysis').mockReturnValue(of({
      from: '2026-12-01',
      to: '2026-12-25',
      totalAppointments: 10,
      totalAbsent: 2,
      totalCancelled: 1,
      overallAbsenceRatePercent: 20,
      overallCancellationRatePercent: 10,
      byProfessional: [],
      byWeekday: []
    }));

    const pkgSpy = vi.spyOn(service, 'downloadAccountantPackage').mockReturnValue(of(new Blob(['PK'])));
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const fixture = TestBed.createComponent(ReportsPageComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    expect(profSpy).toHaveBeenCalled();
    expect(comp.profitability()?.totalMarginCents).toBe(14100);

    comp.openTab('noshow');
    expect(nsSpy).toHaveBeenCalled();
    expect(comp.noShow()?.overallAbsenceRatePercent).toBe(20);

    comp.openTab('exports');
    comp.downloadAccountantPackage();
    expect(pkgSpy).toHaveBeenCalled();
  });
});
