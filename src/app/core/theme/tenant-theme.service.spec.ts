import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import {
  DEFAULT_PRIMARY_COLOR,
  TenantThemeService,
  calculateWhiteContrastRatio,
  deriveDarkColor,
  isAccessiblePrimaryColor
} from './tenant-theme.service';

describe('TenantThemeService', () => {
  let service: TenantThemeService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(TenantThemeService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    service.resetTheme();
    httpMock.verify();
  });

  it('deve validar contraste WCAG AA corretamente', () => {
    expect(calculateWhiteContrastRatio('#17665b')).toBeGreaterThanOrEqual(4.5);
    expect(isAccessiblePrimaryColor('#1d4ed8')).toBe(true);
    expect(isAccessiblePrimaryColor('#facc15')).toBe(false);
    expect(deriveDarkColor('#17665b')).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('deve aplicar variáveis CSS e resetar para padrão AppClin', () => {
    service.applyBranding({
      clinicId: '1',
      slug: 'vida-prime',
      brandName: 'Vida Prime',
      brandSubtitle: 'Saúde Integrada',
      primaryColor: '#1d4ed8',
      primaryDarkColor: '#173ead',
      logoUrl: '/api/public/branding/id/1/logo',
      iconUrl: null,
      showPoweredBy: false,
      whiteLabelEnabled: true
    });

    expect(service.brandName()).toBe('Vida Prime');
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe('#1d4ed8');
    expect(document.title).toContain('Vida Prime');

    service.resetTheme();
    expect(service.brandName()).toBe('AppClin');
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe(DEFAULT_PRIMARY_COLOR);
  });

  it('deve carregar branding público via slug', () => {
    service.loadPublicBrandingBySlug('vida-prime');

    const req = httpMock.expectOne('/api/public/branding/vida-prime');
    expect(req.request.method).toBe('GET');
    req.flush({
      clinicId: '1',
      slug: 'vida-prime',
      brandName: 'Vida Prime',
      brandSubtitle: 'Clínica',
      primaryColor: '#4338ca',
      primaryDarkColor: '#362da2',
      logoUrl: null,
      iconUrl: null,
      showPoweredBy: true,
      whiteLabelEnabled: true
    });

    expect(service.primaryColor()).toBe('#4338ca');
  });
});
