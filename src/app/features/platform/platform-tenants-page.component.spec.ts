import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { PlatformTenantsPageComponent } from './platform-tenants-page.component';
import { PlatformClinicSummaryDto } from './models/platform.models';

describe('PlatformTenantsPageComponent', () => {
  let fixture: ComponentFixture<PlatformTenantsPageComponent>;
  let component: PlatformTenantsPageComponent;
  let httpMock: HttpTestingController;

  const mockClinic: PlatformClinicSummaryDto = {
    id: 'c1',
    name: 'Clínica Horizonte',
    slug: 'clinica-horizonte',
    cnpj: '12.345.678/0001-90',
    status: 'ACTIVE',
    planCode: 'PRO',
    maxUnits: 5,
    maxUsers: 25,
    unitsCount: 2,
    usersCount: 8,
    whiteLabelEnabled: true,
    showPoweredBy: true,
    primaryColor: '#17665b',
    createdAt: '2026-11-01T10:00:00Z'
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlatformTenantsPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(PlatformTenantsPageComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    httpMock.expectOne('/api/platform/overview').flush({
      totalClinics: 1,
      activeClinics: 1,
      trialClinics: 0,
      suspendedClinics: 0,
      totalUsers: 8,
      totalPatients: 40
    });
    httpMock.expectOne('/api/platform/clinics').flush([mockClinic]);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('deve exibir indicadores e listar clínicas da plataforma', () => {
    expect(component.overview()?.totalClinics).toBe(1);
    expect(component.clinics().length).toBe(1);
    expect(component.clinics()[0].name).toBe('Clínica Horizonte');
  });

  it('deve abrir drawer de plano, salvar alterações e suspender clínica', () => {
    component.openManageDrawer(mockClinic);
    httpMock.expectOne('/api/platform/clinics/c1').flush({
      clinic: mockClinic,
      auditLogs: []
    });

    component.editPlanCode.set('ENTERPRISE');
    component.editMaxUnits.set(15);
    component.savePlan();

    const putReq = httpMock.expectOne('/api/platform/clinics/c1/plan');
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body.planCode).toBe('ENTERPRISE');
    putReq.flush({ ...mockClinic, planCode: 'ENTERPRISE', maxUnits: 15 });

    httpMock.expectOne('/api/platform/overview').flush({
      totalClinics: 1, activeClinics: 1, trialClinics: 0, suspendedClinics: 0, totalUsers: 8, totalPatients: 40
    });
    httpMock.expectOne('/api/platform/clinics').flush([{ ...mockClinic, planCode: 'ENTERPRISE' }]);

    component.openSuspendDrawer(mockClinic);
    component.suspendReason.set('Inadimplência');
    component.confirmSuspend();

    const patchReq = httpMock.expectOne('/api/platform/clinics/c1/suspend');
    expect(patchReq.request.method).toBe('PATCH');
    patchReq.flush({ ...mockClinic, status: 'SUSPENDED' });

    httpMock.expectOne('/api/platform/overview').flush({
      totalClinics: 1, activeClinics: 0, trialClinics: 0, suspendedClinics: 1, totalUsers: 8, totalPatients: 40
    });
    httpMock.expectOne('/api/platform/clinics').flush([{ ...mockClinic, status: 'SUSPENDED' }]);
  });

  it('deve iniciar modo de implantação assistida ao clicar no botão da clínica', () => {
    const authService = TestBed.inject(AuthService);
    const enterSpy = vi.spyOn(authService, 'enterAssistedMode').mockImplementation(() => {});

    component.startAssistedAccess(mockClinic);
    const req = httpMock.expectOne('/api/platform/clinics/c1/assisted-access');
    expect(req.request.method).toBe('POST');
    req.flush({
      token: 'assisted-jwt',
      expiresInMs: 3600000,
      clinicId: 'c1',
      clinicName: 'Clínica Horizonte',
      clinicSlug: 'clinica-horizonte',
      user: {
        id: 'u1',
        clinicId: 'c1',
        name: 'Admin Clínica',
        email: 'admin@horizonte.com',
        role: 'ADMIN',
        active: true,
        professionalId: null,
        professionalName: null,
        assignedUnitIds: [],
        version: 1
      }
    });

    expect(enterSpy).toHaveBeenCalledWith(expect.objectContaining({
      token: 'assisted-jwt',
      clinicName: 'Clínica Horizonte'
    }));
  });
});
