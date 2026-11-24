import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { PatientProfileComponent } from './patient-profile.component';
import { PatientsService } from '../services/patients.service';
import { AgendaService } from '../../agenda/services/agenda.service';
import { AuthService } from '../../../core/auth/auth.service';

describe('PatientProfileComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PatientProfileComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        PatientsService,
        AgendaService,
        AuthService
      ]
    }).compileComponents();
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(PatientProfileComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should start on data tab and allow switching to history and attachments tabs', () => {
    const fixture = TestBed.createComponent(PatientProfileComponent);
    const component = fixture.componentInstance;
    expect(component.activeTab()).toBe('data');
    component.activeTab.set('history');
    expect(component.activeTab()).toBe('history');
    component.activeTab.set('attachments');
    expect(component.activeTab()).toBe('attachments');
  });

  it('should map contact preference label correctly', () => {
    const fixture = TestBed.createComponent(PatientProfileComponent);
    const component = fixture.componentInstance;
    expect(component.contactPreferenceLabel('WHATSAPP')).toBe('WhatsApp');
    expect(component.contactPreferenceLabel('PHONE')).toBe('Telefone');
    expect(component.contactPreferenceLabel('EMAIL')).toBe('E-mail');
    expect(component.contactPreferenceLabel('NONE')).toBe('Sem preferência');
  });
});
