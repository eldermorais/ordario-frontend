import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AppointmentDetailDrawerComponent } from './appointment-detail-drawer.component';
import { AgendaService } from '../services/agenda.service';
import { ReceptionService } from '../../reception/services/reception.service';
import { AuthService } from '../../../core/auth/auth.service';
import { AppointmentStatus } from '../../../models/scheduling.models';

describe('AppointmentDetailDrawerComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppointmentDetailDrawerComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        AgendaService,
        ReceptionService,
        AuthService
      ]
    }).compileComponents();
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(AppointmentDetailDrawerComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should format patient initials correctly', () => {
    const fixture = TestBed.createComponent(AppointmentDetailDrawerComponent);
    const component = fixture.componentInstance;
    expect(component.getInitials('Ana Maria Silva')).toBe('AS');
    expect(component.getInitials('Helena')).toBe('HE');
  });

  it('should check if appointment can be modified based on status', () => {
    const fixture = TestBed.createComponent(AppointmentDetailDrawerComponent);
    const component = fixture.componentInstance;
    expect(component.canModify(AppointmentStatus.SCHEDULED)).toBe(true);
    expect(component.canModify(AppointmentStatus.CONFIRMED)).toBe(true);
    expect(component.canModify(AppointmentStatus.WAITING)).toBe(false);
    expect(component.canModify(AppointmentStatus.FINISHED)).toBe(false);
  });
});
