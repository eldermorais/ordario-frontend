import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { OnboardingChecklistComponent } from './onboarding-checklist.component';

describe('OnboardingChecklistComponent', () => {
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OnboardingChecklistComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  it('should load progress, navigate to step tab and dismiss/reopen guide', () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(OnboardingChecklistComponent);
    fixture.detectChanges();

    const loadReq = httpMock.expectOne('/api/settings/onboarding-checklist');
    loadReq.flush({
      dismissed: false,
      completedCount: 1,
      totalCount: 5,
      progressPercent: 20,
      allCompleted: false,
      steps: [
        {
          key: 'branding',
          title: 'Dados da clínica e marca',
          description: 'Complete CNPJ e logo.',
          completed: true,
          actionLabel: 'Revisar dados',
          route: '/configuracoes',
          tab: 'clinic'
        },
        {
          key: 'team',
          title: 'Equipe médica cadastrada',
          description: 'Cadastre os médicos.',
          completed: false,
          actionLabel: 'Cadastrar médico',
          route: '/configuracoes',
          tab: 'professionals'
        }
      ]
    });
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('1 de 5 concluídos (20%)');

    const teamBtn = fixture.nativeElement.querySelector('[data-onb-step="team"]') as HTMLButtonElement;
    teamBtn.click();
    expect(navSpy).toHaveBeenCalledWith(['/configuracoes'], { queryParams: { tab: 'professionals' } });

    const dismissBtn = fixture.nativeElement.querySelector('#btn-dismiss-onboarding-checklist') as HTMLButtonElement;
    dismissBtn.click();

    const dismissReq = httpMock.expectOne('/api/settings/onboarding-checklist/dismiss');
    dismissReq.flush({
      dismissed: true,
      completedCount: 1,
      totalCount: 5,
      progressPercent: 20,
      allCompleted: false,
      steps: []
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Exibir guia novamente');
  });
});
