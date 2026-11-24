import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { PatientSearchAutocompleteComponent } from './patient-search-autocomplete.component';
import { PatientsService } from '../../../features/patients/services/patients.service';
import { PatientSummaryDto } from '../../../models/patient.models';

describe('PatientSearchAutocompleteComponent', () => {
  let component: PatientSearchAutocompleteComponent;
  let fixture: ComponentFixture<PatientSearchAutocompleteComponent>;
  let patientsService: PatientsService;

  const mockPatients: PatientSummaryDto[] = [
    {
      id: 'pat-1',
      name: 'Maria Clara Souza',
      socialName: 'Mari Souza',
      cpf: '12345678901',
      dob: '1990-05-12',
      phone: '11999990000',
      active: true
    },
    {
      id: 'pat-2',
      name: 'Carlos Eduardo Lima',
      cpf: '98765432100',
      dob: '1982-11-03',
      active: true
    }
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PatientSearchAutocompleteComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        PatientsService
      ]
    }).compileComponents();

    patientsService = TestBed.inject(PatientsService);
    fixture = TestBed.createComponent(PatientSearchAutocompleteComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should search patients via API with debounce and recover after error', async () => {
    const spy = vi.spyOn(patientsService, 'search')
      .mockReturnValueOnce(throwError(() => new Error('API offline')))
      .mockReturnValueOnce(of({
        content: mockPatients,
        totalElements: 2,
        totalPages: 1,
        pageSize: 12,
        pageNumber: 0,
        last: true
      }));

    component.onInput({ target: { value: 'Mari' } } as unknown as Event);
    await new Promise((r) => setTimeout(r, 300));
    expect(component.items()).toEqual([]);

    component.onInput({ target: { value: 'Carlos' } } as unknown as Event);
    await new Promise((r) => setTimeout(r, 300));
    expect(spy).toHaveBeenCalledTimes(2);
    expect(component.items().length).toBe(2);
    expect(component.isOpen()).toBe(true);
  });

  it('should navigate by keyboard, select patient and clear selection', () => {
    const selectedSpy = vi.spyOn(component.patientSelected, 'emit');
    component.items.set(mockPatients);
    component.isOpen.set(true);
    component.selectedIndex.set(0);

    component.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    expect(component.selectedIndex()).toBe(1);

    component.onKeydown(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(component.selectedPatientId).toBe('pat-2');
    expect(component.query).toBe('Carlos Eduardo Lima');
    expect(component.isOpen()).toBe(false);
    expect(selectedSpy).toHaveBeenCalledWith(mockPatients[1]);

    component.clearSelection();
    expect(component.selectedPatientId).toBe('');
    expect(component.query).toBe('');
    expect(selectedSpy).toHaveBeenCalledWith(null);
  });
});
