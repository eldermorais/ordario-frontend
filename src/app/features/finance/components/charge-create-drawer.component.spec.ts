import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ChargeCreateDrawerComponent } from './charge-create-drawer.component';
import { FinanceService } from '../services/finance.service';
import { PatientsService } from '../../patients/services/patients.service';
import { AgendaService } from '../../agenda/services/agenda.service';
import { ToastService } from '../../../core/services/toast.service';

describe('ChargeCreateDrawerComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChargeCreateDrawerComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        FinanceService,
        PatientsService,
        AgendaService,
        ToastService
      ]
    }).compileComponents();
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(ChargeCreateDrawerComponent);
    fixture.componentRef.setInput('unitId', 'unit-1');
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should calculate netAmountCents correctly', () => {
    const fixture = TestBed.createComponent(ChargeCreateDrawerComponent);
    fixture.componentRef.setInput('unitId', 'unit-1');
    const component = fixture.componentInstance;

    component.grossAmountInput = 250;
    component.discountAmountInput = 50;
    component.bumpTick();

    expect(component.netAmountCents()).toBe(20000); // R$ 200,00 em centavos
  });

  it('should validate form correctly', () => {
    const fixture = TestBed.createComponent(ChargeCreateDrawerComponent);
    fixture.componentRef.setInput('unitId', 'unit-1');
    const component = fixture.componentInstance;

    expect(component.isValid()).toBe(false);

    component.selectedPatient.set({ id: 'pat-1', name: 'Paciente Teste' });
    component.selectedDoctorId = 'doc-1';
    component.grossAmountInput = 100;

    expect(component.isValid()).toBe(true);

    component.discountAmountInput = -10;
    expect(component.isValid()).toBe(false);

    component.discountAmountInput = 150;
    expect(component.isValid()).toBe(false);
  });

  it('should identify dirty state', () => {
    const fixture = TestBed.createComponent(ChargeCreateDrawerComponent);
    fixture.componentRef.setInput('unitId', 'unit-1');
    const component = fixture.componentInstance;

    expect(component.isDirty()).toBe(false);

    component.selectedPatient.set({ id: 'pat-1', name: 'Paciente Teste' });
    expect(component.isDirty()).toBe(true);
  });
});
