import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AppointmentFormDrawerComponent } from './appointment-form-drawer.component';
import { AgendaService } from '../services/agenda.service';
import { PatientsService } from '../../patients/services/patients.service';
import { ClinicContextService } from '../../../core/context/clinic-context.service';

describe('AppointmentFormDrawerComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppointmentFormDrawerComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        AgendaService,
        PatientsService,
        ClinicContextService
      ]
    }).compileComponents();
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(AppointmentFormDrawerComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should initialize booking form with required controls', () => {
    const fixture = TestBed.createComponent(AppointmentFormDrawerComponent);
    const component = fixture.componentInstance;
    expect(component.bookingForm.contains('unitId')).toBe(true);
    expect(component.bookingForm.contains('doctorId')).toBe(true);
    expect(component.bookingForm.contains('procedureId')).toBe(true);
    expect(component.bookingForm.contains('date')).toBe(true);
    expect(component.bookingForm.contains('time')).toBe(true);
    expect(component.bookingForm.contains('durationMinutes')).toBe(true);
  });

  it('should select patient and update searchQuery', () => {
    const fixture = TestBed.createComponent(AppointmentFormDrawerComponent);
    const component = fixture.componentInstance;
    const mockPatient = {
      id: 'patient-123',
      name: 'Maria Santos',
      active: true
    };
    component.selectPatient(mockPatient as any);
    expect(component.selectedPatient()).toEqual({ id: 'patient-123', name: 'Maria Santos' });
    expect(component.patientSearchQuery()).toBe('Maria Santos');
  });

  it('should calculate availabilityText correctly based on time and duration', () => {
    const fixture = TestBed.createComponent(AppointmentFormDrawerComponent);
    const component = fixture.componentInstance;
    component.bookingForm.patchValue({ time: '10:00', durationMinutes: 45 });
    expect(component.availabilityText()).toContain('10:45');
  });
});
