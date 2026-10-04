import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { PatientFormDrawerComponent } from './patient-form-drawer.component';
import { PatientsService } from '../services/patients.service';

describe('PatientFormDrawerComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PatientFormDrawerComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        PatientsService
      ]
    }).compileComponents();
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(PatientFormDrawerComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should have required controls for patient identification', () => {
    const fixture = TestBed.createComponent(PatientFormDrawerComponent);
    const component = fixture.componentInstance;
    expect(component.patientForm.contains('name')).toBe(true);
    expect(component.patientForm.contains('dob')).toBe(true);
    expect(component.patientForm.contains('cpf')).toBe(true);
    expect(component.patientForm.contains('phone')).toBe(true);
    expect(component.patientForm.contains('hasGuardian')).toBe(true);
  });

  it('should format CPF correctly on blur when digits are 11', () => {
    const fixture = TestBed.createComponent(PatientFormDrawerComponent);
    const component = fixture.componentInstance;
    component.patientForm.patchValue({ cpf: '12345678901' });
    component.onCpfBlur();
    expect(component.patientForm.get('cpf')?.value).toBe('123.456.789-01');
  });

  it('should format phone number correctly on blur', () => {
    const fixture = TestBed.createComponent(PatientFormDrawerComponent);
    const component = fixture.componentInstance;
    component.patientForm.patchValue({ phone: '11987654321' });
    component.onPhoneBlur('phone');
    expect(component.patientForm.get('phone')?.value).toBe('(11) 98765-4321');
  });

  it('should toggle guardian validators when hasGuardian is true', () => {
    const fixture = TestBed.createComponent(PatientFormDrawerComponent);
    const component = fixture.componentInstance;
    component.patientForm.patchValue({ hasGuardian: true });
    component.onHasGuardianChange();
    const gGroup = component.patientForm.get('guardian');
    expect(gGroup?.get('name')?.validator).toBeDefined();

    component.patientForm.patchValue({ hasGuardian: false });
    component.onHasGuardianChange();
    expect(gGroup?.get('name')?.validator).toBeNull();
  });
});
