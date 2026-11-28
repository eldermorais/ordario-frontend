import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BrandingSettingsPanelComponent } from './branding-settings-panel.component';
import { ClinicBrandingDto } from '../../models/clinic.models';

describe('BrandingSettingsPanelComponent', () => {
  let fixture: ComponentFixture<BrandingSettingsPanelComponent>;
  let component: BrandingSettingsPanelComponent;
  let httpMock: HttpTestingController;

  const mockBranding: ClinicBrandingDto = {
    clinicId: 'clinic-1',
    slug: 'clinica-horizonte',
    brandName: 'Clínica Horizonte',
    brandSubtitle: 'Gestão Médica',
    primaryColor: '#17665b',
    primaryDarkColor: '#105247',
    logoUrl: null,
    iconUrl: null,
    showPoweredBy: true,
    whiteLabelEnabled: true
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BrandingSettingsPanelComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(BrandingSettingsPanelComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    const req = httpMock.expectOne('/api/clinic/branding');
    req.flush(mockBranding);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('deve carregar branding inicial e atualizar contraste ao selecionar preset', () => {
    expect(component.brandName()).toBe('Clínica Horizonte');
    expect(component.isColorAccessible()).toBe(true);

    component.selectPreset('#1d4ed8');
    expect(component.primaryColor()).toBe('#1d4ed8');
    expect(component.isColorAccessible()).toBe(true);

    component.onColorChange('#facc15');
    expect(component.isColorAccessible()).toBe(false);
  });

  it('deve salvar alterações de identidade visual via PUT /api/clinic/branding', () => {
    component.brandName.set('Horizonte Prime');
    component.selectPreset('#4338ca');
    component.saveBranding();

    const putReq = httpMock.expectOne('/api/clinic/branding');
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body.brandName).toBe('Horizonte Prime');
    expect(putReq.request.body.primaryColor).toBe('#4338ca');

    putReq.flush({ ...mockBranding, brandName: 'Horizonte Prime', primaryColor: '#4338ca' });
    expect(component.isSaving()).toBe(false);
  });
});
