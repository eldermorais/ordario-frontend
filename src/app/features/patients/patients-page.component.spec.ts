import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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
});
