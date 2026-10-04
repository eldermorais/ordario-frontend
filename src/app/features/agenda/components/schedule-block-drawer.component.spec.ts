import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ScheduleBlockDrawerComponent } from './schedule-block-drawer.component';
import { AgendaService } from '../services/agenda.service';
import { ClinicContextService } from '../../../core/context/clinic-context.service';

describe('ScheduleBlockDrawerComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ScheduleBlockDrawerComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        AgendaService,
        ClinicContextService
      ]
    }).compileComponents();
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(ScheduleBlockDrawerComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should have required controls in blockForm', () => {
    const fixture = TestBed.createComponent(ScheduleBlockDrawerComponent);
    const component = fixture.componentInstance;
    expect(component.blockForm.contains('unitId')).toBe(true);
    expect(component.blockForm.contains('professionalId')).toBe(true);
    expect(component.blockForm.contains('startDate')).toBe(true);
    expect(component.blockForm.contains('endDate')).toBe(true);
    expect(component.blockForm.contains('allDay')).toBe(true);
    expect(component.blockForm.contains('reason')).toBe(true);
  });

  it('should toggle validators when allDay changes', () => {
    const fixture = TestBed.createComponent(ScheduleBlockDrawerComponent);
    const component = fixture.componentInstance;
    component.blockForm.patchValue({ allDay: true });
    component.onAllDayChange();
    expect(component.blockForm.get('startTime')?.validator).toBeNull();

    component.blockForm.patchValue({ allDay: false });
    component.onAllDayChange();
    expect(component.blockForm.get('startTime')?.validator).toBeDefined();
  });
});
