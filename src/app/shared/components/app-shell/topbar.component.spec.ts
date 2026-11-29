import { describe, it, expect, beforeEach, vi } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TopbarComponent } from './topbar.component';
import { AuthService } from '../../../core/auth/auth.service';
import { ClinicContextService } from '../../../core/context/clinic-context.service';
import { UserResponseDto } from '../../../models/auth.models';

describe('TopbarComponent', () => {
  const currentUserSignal = signal<UserResponseDto | null>(null);
  const selectedUnitIdSignal = signal<string>('u1');
  const setUnitSpy = vi.fn();

  beforeEach(async () => {
    setUnitSpy.mockReset();
    currentUserSignal.set({
      id: 'usr-1',
      clinicId: 'c1',
      name: 'Dra. Helena Ramos',
      email: 'helena@horizonte.com',
      role: 'DOCTOR',
      active: true,
      professionalName: 'Helena Ramos',
      assignedUnitIds: ['u1'],
      version: 1
    });

    await TestBed.configureTestingModule({
      imports: [TopbarComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: currentUserSignal,
            logout: vi.fn()
          }
        },
        {
          provide: ClinicContextService,
          useValue: {
            clinic: signal({ id: 'c1', name: 'Clínica Horizonte' }),
            units: signal([{ id: 'u1', name: 'Unidade Centro', active: true }]),
            selectedUnitId: selectedUnitIdSignal,
            setUnit: setUnitSpy
          }
        }
      ]
    }).compileComponents();
  });

  it('should compute initials ignoring honorifics and format DOCTOR role label cleanly', () => {
    const fixture = TestBed.createComponent(TopbarComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.userInitials()).toBe('HR');
    expect(component.roleLabel()).toBe('Médico');

    currentUserSignal.set({
      ...currentUserSignal()!,
      role: 'ADMIN',
      name: 'Administrador Sistema'
    });
    expect(component.userInitials()).toBe('AS');
    expect(component.roleLabel()).toBe('Administrador');
  });

  it('should delegate unit selection changes to ClinicContextService', () => {
    const fixture = TestBed.createComponent(TopbarComponent);
    const component = fixture.componentInstance;

    component.onUnitSelect('u2');
    expect(setUnitSpy).toHaveBeenCalledWith('u2');
  });
});
