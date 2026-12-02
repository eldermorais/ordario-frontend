import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ProfilePageComponent } from './profile-page.component';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../core/services/toast.service';

describe('ProfilePageComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfilePageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({
              id: 'doc-1',
              name: 'Helena Ramos',
              email: 'helena@horizonte.com',
              role: 'DOCTOR',
              clinicId: 'clinic-1'
            })
          }
        },
        { provide: ToastService, useValue: { show: vi.fn(), error: vi.fn() } }
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  it('should adapt digital signature card automatically for A1_PFX, VIDAAS and SANDBOX_PADES', () => {
    const fixture = TestBed.createComponent(ProfilePageComponent);
    fixture.detectChanges();

    const req = httpMock.expectOne('/api/profile/certificate');
    req.flush({
      configured: true,
      clinicProviderCode: 'A1_PFX',
      providerCode: 'A1_PFX',
      certificateSubject: 'HELENA RAMOS:12345SP'
    });
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.clinicProviderCode()).toBe('A1_PFX');
    expect(comp.isClinicCloudMode()).toBe(false);
    expect(comp.isClinicSandboxMode()).toBe(false);

    comp.certificateStatus.set({
      configured: false,
      clinicProviderCode: 'VIDAAS',
      providerCode: 'VIDAAS'
    } as any);
    fixture.detectChanges();
    expect(comp.isClinicCloudMode()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Valid VIDaaS');

    comp.certificateStatus.set({
      configured: false,
      clinicProviderCode: 'SANDBOX_PADES',
      providerCode: 'SANDBOX_PADES'
    } as any);
    fixture.detectChanges();
    expect(comp.isClinicSandboxMode()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Sandbox');
  });
});
