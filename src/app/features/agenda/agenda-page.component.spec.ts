import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AgendaPageComponent } from './agenda-page.component';
import { AgendaService } from './services/agenda.service';
import { ClinicContextService } from '../../core/context/clinic-context.service';
import { AuthService } from '../../core/auth/auth.service';

describe('AgendaPageComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AgendaPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        AgendaService,
        ClinicContextService,
        AuthService
      ]
    }).compileComponents();
  });

  it('should create the AgendaPageComponent', () => {
    const fixture = TestBed.createComponent(AgendaPageComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should initialize with default view mode day and today date', () => {
    const fixture = TestBed.createComponent(AgendaPageComponent);
    const component = fixture.componentInstance;
    expect(component.viewMode()).toBe('day');
    expect(component.selectedDate()).toBeDefined();
  });

  it('should toggle view mode between day and week', () => {
    const fixture = TestBed.createComponent(AgendaPageComponent);
    const component = fixture.componentInstance;
    component.viewMode.set('week');
    expect(component.viewMode()).toBe('week');
    component.viewMode.set('day');
    expect(component.viewMode()).toBe('day');
  });

  it('should open block drawer when openBlockDrawer is called', () => {
    const fixture = TestBed.createComponent(AgendaPageComponent);
    const component = fixture.componentInstance;
    expect(component.isBlockDrawerOpen()).toBe(false);
    component.openBlockDrawer();
    expect(component.isBlockDrawerOpen()).toBe(true);
  });

  it('should open booking drawer when openNewBooking is called', () => {
    const fixture = TestBed.createComponent(AgendaPageComponent);
    const component = fixture.componentInstance;
    expect(component.isFormDrawerOpen()).toBe(false);
    component.openNewBooking();
    expect(component.isFormDrawerOpen()).toBe(true);
  });
});
