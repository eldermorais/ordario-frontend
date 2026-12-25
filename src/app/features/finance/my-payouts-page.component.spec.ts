import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { MyPayoutsPageComponent } from './my-payouts-page.component';
import { ManagerialFinanceService } from './services/managerial-finance.service';
import { ToastService } from '../../core/services/toast.service';

describe('MyPayoutsPageComponent', () => {
  let service: ManagerialFinanceService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MyPayoutsPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), ToastService]
    }).compileComponents();

    service = TestBed.inject(ManagerialFinanceService);
  });

  it('should load doctor approved and paid statements and compute totals', () => {
    vi.spyOn(service, 'listMyStatements').mockReturnValue(of([
      {
        id: 'st-1',
        doctorId: 'doc-1',
        doctorName: 'Dra. Helena',
        unitName: 'Centro',
        periodStart: '2026-11-01',
        periodEnd: '2026-11-30',
        grossCollectedCents: 100000,
        deductionsCents: 5000,
        adjustmentsCents: 0,
        netPayoutCents: 57000,
        status: 'PAID',
        createdBy: 'Admin',
        createdAt: '2026-12-01T10:00:00Z',
        items: [],
        adjustments: []
      },
      {
        id: 'st-2',
        doctorId: 'doc-1',
        doctorName: 'Dra. Helena',
        unitName: 'Centro',
        periodStart: '2026-12-01',
        periodEnd: '2026-12-25',
        grossCollectedCents: 50000,
        deductionsCents: 0,
        adjustmentsCents: 0,
        netPayoutCents: 30000,
        status: 'APPROVED',
        createdBy: 'Admin',
        createdAt: '2026-12-25T10:00:00Z',
        items: [],
        adjustments: []
      }
    ]));

    const fixture = TestBed.createComponent(MyPayoutsPageComponent);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.statements().length).toBe(2);
    expect(comp.totalPaidCents()).toBe(57000);
    expect(comp.totalApprovedCents()).toBe(30000);
  });
});
