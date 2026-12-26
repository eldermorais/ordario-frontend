import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AgendaPageComponent } from './agenda-page.component';
import { AppointmentStatus } from '../../models/scheduling.models';
import { AgendaService } from './services/agenda.service';
import { ClinicContextService } from '../../core/context/clinic-context.service';
import { AuthService } from '../../core/auth/auth.service';

describe('AgendaPageComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AgendaPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        AgendaService,
        ClinicContextService,
        AuthService
      ]
    }).compileComponents();
  });

  it('should create the AgendaPageComponent', () => {
    const fixture = TestBed.createComponent(AgendaPageComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should initialize with default view mode day and today date', () => {
    const fixture = TestBed.createComponent(AgendaPageComponent);
    const component = fixture.componentInstance;
    expect(component.viewMode()).toBe('day');
    expect(component.selectedDate()).toBeDefined();
  });

  it('should toggle view mode between day and week', () => {
    const fixture = TestBed.createComponent(AgendaPageComponent);
    const component = fixture.componentInstance;
    component.viewMode.set('week');
    expect(component.viewMode()).toBe('week');
    component.viewMode.set('day');
    expect(component.viewMode()).toBe('day');
  });

  it('should open block drawer when openBlockDrawer is called', () => {
    const fixture = TestBed.createComponent(AgendaPageComponent);
    const component = fixture.componentInstance;
    expect(component.isBlockDrawerOpen()).toBe(false);
    component.openBlockDrawer();
    expect(component.isBlockDrawerOpen()).toBe(true);
  });

  it('should open booking drawer when openNewBooking is called', () => {
    const fixture = TestBed.createComponent(AgendaPageComponent);
    const component = fixture.componentInstance;
    expect(component.isFormDrawerOpen()).toBe(false);
    component.openNewBooking();
    expect(component.isFormDrawerOpen()).toBe(true);
  });

  it('should filter professionals by search and specialty, and isolate one doctor via selectOnlyDoctor', () => {
    const fixture = TestBed.createComponent(AgendaPageComponent);
    const component = fixture.componentInstance;
    component.doctors.set([
      { id: 'd1', name: 'Dra. Helena', initials: 'HR', color: 'teal', specialtyName: 'Clínica Geral', active: true } as any,
      { id: 'd2', name: 'Dr. Rafael', initials: 'RA', color: 'blue', specialtyName: 'Cardiologia', active: true } as any,
      { id: 'd3', name: 'Dra. Beatriz', initials: 'BS', color: 'violet', specialtyName: 'Pediatria', active: true } as any
    ]);
    component.selectedDoctorIds.set(new Set(['d1', 'd2', 'd3']));

    expect(component.availableSpecialties()).toEqual(['Cardiologia', 'Clínica Geral', 'Pediatria']);

    component.doctorSearch.set('rafael');
    expect(component.filteredDoctors().map(d => d.id)).toEqual(['d2']);

    component.doctorSearch.set('');
    component.selectedSpecialty.set('Pediatria');
    expect(component.filteredDoctors().map(d => d.id)).toEqual(['d3']);

    component.selectOnlyDoctor('d1');
    expect(Array.from(component.selectedDoctorIds())).toEqual(['d1']);
  });

  it('should filter agenda events by appointment status and schedule block toggle', () => {
    const fixture = TestBed.createComponent(AgendaPageComponent);
    const component = fixture.componentInstance;
    const today = component.selectedDate();

    component.selectedDoctorIds.set(new Set(['d1']));
    component.appointments.set([
      { id: 'a1', doctorId: 'd1', patientName: 'Ana', date: today, time: '09:00', durationMinutes: 30, status: 'CONFIRMED' } as any,
      { id: 'a2', doctorId: 'd1', patientName: 'Bruno', date: today, time: '10:00', durationMinutes: 30, status: 'CANCELLED' } as any
    ]);
    component.scheduleBlocks.set([
      { id: 'b1', active: true, startDate: today, endDate: today, startTime: '12:00', endTime: '13:00', professionalId: 'd1', reason: 'Almoço' } as any
    ]);

    const col = { id: 'd1', doctor: { id: 'd1' }, date: today };
    expect(component.getEventsForColumn(col).length).toBe(3);
    expect(component.statusCounts()['CONFIRMED']).toBe(1);
    expect(component.statusCounts()['CANCELLED']).toBe(1);

    component.toggleStatusFilter(AppointmentStatus.CONFIRMED);
    expect(component.getEventsForColumn(col).map(e => e.id)).toEqual(['a1', 'b1']);

    component.showScheduleBlocks.set(false);
    expect(component.getEventsForColumn(col).map(e => e.id)).toEqual(['a1']);

    component.clearStatusFilters();
    component.showScheduleBlocks.set(true);
    expect(component.getEventsForColumn(col).length).toBe(3);
  });
});
