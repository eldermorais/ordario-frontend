import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ReceptionPageComponent } from './reception-page.component';
import { ReceptionService } from './services/reception.service';
import { AgendaService } from '../agenda/services/agenda.service';
import { ClinicContextService } from '../../core/context/clinic-context.service';
import { ToastService } from '../../core/services/toast.service';
import { DialogService } from '../../core/services/dialog.service';
import { AppointmentStatus } from '../../models/scheduling.models';
import { QueueItemDto } from '../../models/reception.models';

describe('ReceptionPageComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReceptionPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        ReceptionService,
        AgendaService,
        ClinicContextService,
        ToastService,
        DialogService
      ]
    }).compileComponents();
  });

  it('should create the ReceptionPageComponent', () => {
    const fixture = TestBed.createComponent(ReceptionPageComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should toggle status on counter click', () => {
    const fixture = TestBed.createComponent(ReceptionPageComponent);
    const component = fixture.componentInstance;

    expect(component.selectedStatus).toBe('all');
    component.onCounterClick('expected');
    expect(component.selectedStatus).toBe('expected');

    // Clicar novamente no mesmo status reseta para 'all'
    component.onCounterClick('expected');
    expect(component.selectedStatus).toBe('all');

    component.onCounterClick('WAITING');
    expect(component.selectedStatus).toBe('WAITING');
  });

  it('should clear all filters', () => {
    const fixture = TestBed.createComponent(ReceptionPageComponent);
    const component = fixture.componentInstance;

    component.searchQuery = 'Maria';
    component.selectedDoctorId = 'doc-1';
    component.selectedStatus = 'WAITING';

    component.clearFilters();

    expect(component.searchQuery).toBe('');
    expect(component.selectedDoctorId).toBe('all');
    expect(component.selectedStatus).toBe('all');
  });

  it('should check if appointment can check-in', () => {
    const fixture = TestBed.createComponent(ReceptionPageComponent);
    const component = fixture.componentInstance;

    const scheduledItem = { status: AppointmentStatus.SCHEDULED } as QueueItemDto;
    const confirmedItem = { status: AppointmentStatus.CONFIRMED } as QueueItemDto;
    const waitingItem = { status: AppointmentStatus.WAITING } as QueueItemDto;

    expect(component.canCheckin(scheduledItem)).toBe(true);
    expect(component.canCheckin(confirmedItem)).toBe(true);
    expect(component.canCheckin(waitingItem)).toBe(false);
  });

  it('should identify arrived or later statuses correctly', () => {
    const fixture = TestBed.createComponent(ReceptionPageComponent);
    const component = fixture.componentInstance;

    expect(component.isArrivedOrAfter(AppointmentStatus.WAITING)).toBe(true);
    expect(component.isArrivedOrAfter(AppointmentStatus.IN_PROGRESS)).toBe(true);
    expect(component.isArrivedOrAfter(AppointmentStatus.FINISHED)).toBe(true);
    expect(component.isArrivedOrAfter(AppointmentStatus.LEFT)).toBe(true);
    expect(component.isArrivedOrAfter(AppointmentStatus.SCHEDULED)).toBe(false);
  });
});
