import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { PatientFormDrawerComponent } from './patient-form-drawer.component';
import { PatientsService } from '../services/patients.service';
import { CepLookupService } from '../../../core/services/cep-lookup.service';
import { PatientResponseDto } from '../../../models/patient.models';

describe('PatientFormDrawerComponent', () => {
  let patientsService: PatientsService;
  let cepLookupService: CepLookupService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PatientFormDrawerComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        PatientsService,
        CepLookupService
      ]
    }).compileComponents();

    patientsService = TestBed.inject(PatientsService);
    cepLookupService = TestBed.inject(CepLookupService);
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

  it('should populate address fields from ViaCEP lookup on blur or button', () => {
    const spy = vi.spyOn(cepLookupService, 'lookup').mockReturnValue(of({
      cep: '01310-100',
      street: 'Avenida Paulista',
      neighborhood: 'Bela Vista',
      city: 'São Paulo',
      state: 'SP'
    }));

    const fixture = TestBed.createComponent(PatientFormDrawerComponent);
    const component = fixture.componentInstance;

    component.patientForm.patchValue({ address: { postalCode: '01310100' } });
    component.onCepBlur();

    expect(spy).toHaveBeenCalledWith('01310100');
    expect(component.patientForm.get('address.postalCode')?.value).toBe('01310-100');
    expect(component.patientForm.get('address.street')?.value).toBe('Avenida Paulista');
    expect(component.patientForm.get('address.neighborhood')?.value).toBe('Bela Vista');
    expect(component.patientForm.get('address.city')?.value).toBe('São Paulo');
    expect(component.patientForm.get('address.state')?.value).toBe('SP');
  });

  it('should emit savedAndSchedule when clicking Salvar e Agendar on create', () => {
    const createdPatient: PatientResponseDto = {
      id: 'pat-new-1',
      clinicId: 'c1',
      name: 'Novo Paciente QA',
      dob: '1992-07-10',
      active: true,
      version: 1,
      createdAt: '2026-11-24T12:00:00Z'
    };
    vi.spyOn(patientsService, 'checkDuplicates').mockReturnValue(of([]));
    vi.spyOn(patientsService, 'create').mockReturnValue(of(createdPatient));

    const fixture = TestBed.createComponent(PatientFormDrawerComponent);
    const component = fixture.componentInstance;
    const savedScheduleSpy = vi.spyOn(component.savedAndSchedule, 'emit');
    const savedSpy = vi.spyOn(component.saved, 'emit');

    component.patientForm.patchValue({
      name: 'Novo Paciente QA',
      dob: '1992-07-10'
    });
    component.onSubmit(true);

    expect(savedScheduleSpy).toHaveBeenCalledWith(createdPatient);
    expect(savedSpy).not.toHaveBeenCalled();
  });

  it('should include sex field in patientForm and submit selected sex', () => {
    const createSpy = vi.spyOn(patientsService, 'create').mockReturnValue(of({
      id: 'pat-sex-1',
      clinicId: 'c1',
      name: 'Mariana Costa',
      dob: '1995-02-20',
      sex: 'FEMALE',
      active: true,
      version: 1,
      createdAt: '2026-11-24T12:00:00Z'
    }));
    vi.spyOn(patientsService, 'checkDuplicates').mockReturnValue(of([]));

    const fixture = TestBed.createComponent(PatientFormDrawerComponent);
    const component = fixture.componentInstance;

    expect(component.patientForm.contains('sex')).toBe(true);
    component.patientForm.patchValue({
      name: 'Mariana Costa',
      dob: '1995-02-20',
      sex: 'FEMALE'
    });
    component.onSubmit(false);

    expect(createSpy).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Mariana Costa',
      sex: 'FEMALE'
    }));
  });
});
