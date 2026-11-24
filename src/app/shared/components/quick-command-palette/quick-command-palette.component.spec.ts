import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { signal } from '@angular/core';
import { QuickCommandPaletteComponent } from './quick-command-palette.component';
import { CommandPaletteService } from '../../../core/services/command-palette.service';
import { AuthService } from '../../../core/auth/auth.service';
import { ClinicContextService } from '../../../core/context/clinic-context.service';
import { PatientsService } from '../../../features/patients/services/patients.service';
import { TopbarComponent } from '../app-shell/topbar.component';
import { UserRole } from '../../../models/auth.models';

describe('QuickCommandPaletteComponent', () => {
  let mockRole = signal<UserRole | null>('ADMIN');
  let mockAuth: {
    isAuthenticated: ReturnType<typeof signal<boolean>>;
    currentUser: () => { id: string; name: string; email: string; role: UserRole } | null;
    logout: ReturnType<typeof vi.fn>;
  };
  let patientsServiceMock: { search: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    mockRole = signal<UserRole | null>('ADMIN');
    mockAuth = {
      isAuthenticated: signal(true),
      currentUser: () =>
        mockRole()
          ? { id: 'u-1', name: 'Usuário Teste', email: 'teste@appclin.com', role: mockRole()! }
          : null,
      logout: vi.fn()
    };

    patientsServiceMock = {
      search: vi.fn().mockReturnValue(
        of({
          content: [
            {
              id: 'pat-99',
              name: 'Carlos Eduardo',
              cpf: '12345678901',
              dob: '1990-01-10',
              phone: '(11) 99999-8888',
              active: true
            }
          ]
        })
      )
    };

    await TestBed.configureTestingModule({
      imports: [QuickCommandPaletteComponent, TopbarComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        CommandPaletteService,
        { provide: AuthService, useValue: mockAuth },
        { provide: PatientsService, useValue: patientsServiceMock },
        {
          provide: ClinicContextService,
          useValue: {
            clinic: signal({ id: 'c1', name: 'Clínica Horizonte', phone: '', units: [] }),
            selectedUnitId: signal('u1'),
            units: signal([{ id: 'u1', name: 'Unidade Centro', active: true }]),
            setUnit: vi.fn()
          }
        }
      ]
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
    TestBed.inject(CommandPaletteService).close();
  });

  it('should toggle on Ctrl+K when authenticated and filter routes strictly by role', () => {
    const palette = TestBed.inject(CommandPaletteService);
    const fixture = TestBed.createComponent(QuickCommandPaletteComponent);
    fixture.detectChanges();

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
    fixture.detectChanges();

    expect(palette.isOpen()).toBe(true);
    expect(fixture.nativeElement.querySelector('[data-cmd-route="/configuracoes"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-cmd-route="/atendimento"]')).toBeFalsy();

    mockRole.set('DOCTOR');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-cmd-route="/atendimento"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-cmd-route="/configuracoes"]')).toBeFalsy();
    expect(fixture.nativeElement.querySelector('[data-cmd-route="/financeiro"]')).toBeFalsy();

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(palette.isOpen()).toBe(false);
  });

  it('should search patients live and navigate to patient details when clicked or triggered from Topbar', () => {
    vi.useFakeTimers();
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const topbarFixture = TestBed.createComponent(TopbarComponent);
    const paletteFixture = TestBed.createComponent(QuickCommandPaletteComponent);
    topbarFixture.detectChanges();
    paletteFixture.detectChanges();

    const triggerBtn: HTMLButtonElement = topbarFixture.nativeElement.querySelector('#btn-open-command-palette');
    expect(triggerBtn).toBeTruthy();
    triggerBtn.click();
    paletteFixture.detectChanges();

    const input: HTMLInputElement = paletteFixture.nativeElement.querySelector('#quick-command-input');
    input.value = 'Carlos';
    input.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(250);
    paletteFixture.detectChanges();

    expect(patientsServiceMock.search).toHaveBeenCalledWith('Carlos', true, 0, 6);
    const patientOption: HTMLButtonElement = paletteFixture.nativeElement.querySelector('[data-cmd-patient-id="pat-99"]');
    expect(patientOption).toBeTruthy();
    patientOption.click();

    expect(navigateSpy).toHaveBeenCalledWith(['/pacientes', 'pat-99']);
  });
});
