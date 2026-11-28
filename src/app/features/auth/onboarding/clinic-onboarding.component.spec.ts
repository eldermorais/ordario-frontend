import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { ClinicOnboardingComponent } from './clinic-onboarding.component';

describe('ClinicOnboardingComponent', () => {
  let fixture: ComponentFixture<ClinicOnboardingComponent>;
  let component: ClinicOnboardingComponent;
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClinicOnboardingComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(ClinicOnboardingComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
    httpMock.verify();
  });

  it('deve gerar slug automaticamente e avançar pelos 3 passos', () => {
    component.onClinicNameChange('Clínica Vida Nova');
    expect(component.slug()).toBe('clinica-vida-nova');

    const slugReq = httpMock.expectOne('/api/public/onboarding/check-slug?slug=clinica-vida-nova');
    slugReq.flush({ slug: 'clinica-vida-nova', available: true, suggestedSlug: 'clinica-vida-nova' });

    expect(component.slugAvailable()).toBe(true);
    component.goToStep2();
    expect(component.step()).toBe(2);

    component.step.set(3);
    expect(component.step()).toBe(3);
  });

  it('deve validar senhas divergentes e registrar clínica com auto-login', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.clinicName.set('Clínica Teste');
    component.slug.set('clinica-teste');
    component.step.set(3);
    component.adminName.set('Dr. Carlos');
    component.adminEmail.set('carlos@teste.com');
    component.adminPassword.set('Senha@2026');
    component.confirmPassword.set('Diferente@2026');
    component.acceptedTerms.set(true);

    component.submit();
    expect(component.errorMessage()).toContain('não coincidem');

    component.confirmPassword.set('Senha@2026');
    component.submit();

    const regReq = httpMock.expectOne('/api/public/onboarding/register');
    expect(regReq.request.method).toBe('POST');
    regReq.flush({
      token: 'jwt-onboard',
      tokenType: 'Bearer',
      expiresIn: 86400000,
      user: {
        id: 'u1',
        clinicId: 'c1',
        name: 'Dr. Carlos',
        email: 'carlos@teste.com',
        role: 'ADMIN',
        active: true
      }
    });

    const clinicReq = httpMock.expectOne('/api/clinic');
    clinicReq.flush({ id: 'c1', name: 'Clínica Teste' });
    const unitsReq = httpMock.expectOne('/api/units');
    unitsReq.flush([{ id: 'un1', clinicId: 'c1', name: 'Unidade Matriz', code: 'MATRIZ', timeZone: 'America/Sao_Paulo', active: true, version: 0 }]);

    expect(navigateSpy).toHaveBeenCalledWith(['/configuracoes']);
  });
});
