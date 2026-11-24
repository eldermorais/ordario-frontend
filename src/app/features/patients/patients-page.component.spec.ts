import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { PatientsPageComponent } from './patients-page.component';
import { PatientsService } from './services/patients.service';
import { AgendaService } from '../agenda/services/agenda.service';
import { AuthService } from '../../core/auth/auth.service';
import { ClinicContextService } from '../../core/context/clinic-context.service';

describe('PatientsPageComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PatientsPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        PatientsService,
        AgendaService,
        AuthService,
        ClinicContextService
      ]
    }).compileComponents();
  });

  it('should create the PatientsPageComponent', () => {
    const fixture = TestBed.createComponent(PatientsPageComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should calculate age correctly from date of birth', () => {
    const fixture = TestBed.createComponent(PatientsPageComponent);
    const component = fixture.componentInstance;
    // Teste com uma data de 30 anos atrás
    const today = new Date();
    const dob = `${today.getFullYear() - 30}-01-15`;
    const age = component.calculateAge(dob);
    expect(age).toBeGreaterThanOrEqual(29);
    expect(age).toBeLessThanOrEqual(30);
  });

  it('should extract patient initials correctly', () => {
    const fixture = TestBed.createComponent(PatientsPageComponent);
    const component = fixture.componentInstance;
    expect(component.getInitials('Carlos Alberto')).toBe('CA');
    expect(component.getInitials('Beatriz')).toBe('BE');
  });

  it('should open and close create patient drawer', () => {
    const fixture = TestBed.createComponent(PatientsPageComponent);
    const component = fixture.componentInstance;
    expect(component.isDrawerOpen()).toBe(false);
    component.openCreateDrawer();
    expect(component.isDrawerOpen()).toBe(true);
    expect(component.patientToEdit()).toBeNull();
    component.closeDrawer();
    expect(component.isDrawerOpen()).toBe(false);
  });

  it('should navigate to /pacientes/:id when viewing profile and back to /pacientes', () => {
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(PatientsPageComponent);
    const component = fixture.componentInstance;

    component.viewProfile('pat-42');
    expect(component.selectedPatientId()).toBe('pat-42');
    expect(navSpy).toHaveBeenCalledWith(['/pacientes', 'pat-42']);

    component.onBackToList();
    expect(component.selectedPatientId()).toBeNull();
    expect(navSpy).toHaveBeenCalledWith(['/pacientes']);
  });

  it('should open quick booking drawer with new patient on onPatientSavedAndSchedule', () => {
    const fixture = TestBed.createComponent(PatientsPageComponent);
    const component = fixture.componentInstance;

    component.onPatientSavedAndSchedule({
      id: 'pat-new-2',
      clinicId: 'c1',
      name: 'Joana Oliveira',
      dob: '1990-01-10',
      active: true,
      version: 1,
      createdAt: '2026-11-24T12:00:00Z'
    });

    expect(component.isDrawerOpen()).toBe(false);
    expect(component.isBookingOpen()).toBe(true);
    expect(component.bookingPatient()).toEqual({ id: 'pat-new-2', name: 'Joana Oliveira' });
  });
});
