import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { IntegrationsSettingsPanelComponent } from './integrations-settings-panel.component';
import { IntegrationsSettingsService } from './integrations-settings.service';
import { ToastService } from '../../core/services/toast.service';

describe('IntegrationsSettingsPanelComponent', () => {
  let service: IntegrationsSettingsService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IntegrationsSettingsPanelComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), ToastService]
    }).compileComponents();

    service = TestBed.inject(IntegrationsSettingsService);
  });

  it('should load BYOC integration cards and SNCR batches, save config and test connection', () => {
    vi.spyOn(service, 'listIntegrations').mockReturnValue(of([
      {
        integrationType: 'ICP_SIGNATURE',
        billingOwner: 'CLINIC_BYOC',
        providerCode: 'SANDBOX_PADES',
        enabled: false,
        environment: 'SANDBOX',
        publicConfig: {},
        hasSecrets: false,
        maskedSecrets: {},
        termsAccepted: false,
        configured: false
      }
    ]));
    vi.spyOn(service, 'listSncrBatches').mockReturnValue(of([]));

    const upsertSpy = vi.spyOn(service, 'upsertIntegration').mockReturnValue(of({
      integrationType: 'ICP_SIGNATURE',
      billingOwner: 'CLINIC_BYOC',
      providerCode: 'SANDBOX_PADES',
      enabled: true,
      environment: 'SANDBOX',
      publicConfig: {},
      hasSecrets: false,
      maskedSecrets: {},
      termsAccepted: true,
      configured: true
    }));

    const testSpy = vi.spyOn(service, 'testIntegration').mockReturnValue(of({
      ok: true,
      status: 'SUCCESS',
      message: 'Conexão Sandbox validada.',
      testedAt: '2026-11-25T18:00:00Z'
    }));

    const fixture = TestBed.createComponent(IntegrationsSettingsPanelComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.cards().length).toBe(1);

    const card = component.cards()[0];
    card.enabled = true;
    card.termsAccepted = true;
    component.saveCard(card);
    expect(upsertSpy).toHaveBeenCalled();

    component.testCard(card);
    expect(testSpy).toHaveBeenCalledWith('ICP_SIGNATURE');
    expect(card.lastTestStatus).toBe('SUCCESS');
  });

  it('should create SNCR batch and prepend to list', () => {
    vi.spyOn(service, 'listIntegrations').mockReturnValue(of([]));
    vi.spyOn(service, 'listSncrBatches').mockReturnValue(of([]));
    const createSpy = vi.spyOn(service, 'createSncrBatch').mockReturnValue(of({
      id: 'batch-1',
      prescriptionType: 'NOTIFICATION_B1',
      series: 'SP01',
      startNumber: 1,
      endNumber: 50,
      nextNumber: 1,
      remainingCount: 50,
      active: true,
      createdAt: '2026-11-25T18:00:00Z'
    }));

    const fixture = TestBed.createComponent(IntegrationsSettingsPanelComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component.newBatch.series = 'SP01';
    component.createSncrBatch();

    expect(createSpy).toHaveBeenCalled();
    expect(component.batches().length).toBe(1);
    expect(component.batches()[0].series).toBe('SP01');
  });
});
