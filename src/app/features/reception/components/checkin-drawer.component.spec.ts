import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { CheckinDrawerComponent } from './checkin-drawer.component';
import { ReceptionService } from '../services/reception.service';
import { ToastService } from '../../../core/services/toast.service';
import { QueueItemDto } from '../../../models/reception.models';
import { AppointmentStatus } from '../../../models/scheduling.models';

describe('CheckinDrawerComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CheckinDrawerComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        ReceptionService,
        ToastService
      ]
    }).compileComponents();
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(CheckinDrawerComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should extract patient initials correctly', () => {
    const fixture = TestBed.createComponent(CheckinDrawerComponent);
    const component = fixture.componentInstance;
    expect(component.getInitials('Maria Souza')).toBe('MS');
    expect(component.getInitials('João')).toBe('JO');
  });

  it('should close drawer on attemptClose when not dirty', () => {
    const fixture = TestBed.createComponent(CheckinDrawerComponent);
    const component = fixture.componentInstance;
    let closed = false;
    component.closed.subscribe(() => (closed = true));
    component.attemptClose();
    expect(closed).toBe(true);
  });
});
