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

  it('should handle WhatsApp self-service QR Code flow, managed quota and test message', () => {
    vi.spyOn(service, 'listIntegrations').mockReturnValue(of([
      {
        integrationType: 'WHATSAPP',
        billingOwner: 'PLATFORM_MANAGED',
        providerCode: 'ORDARIO_MANAGED',
        enabled: true,
        environment: 'PRODUCTION',
        publicConfig: { displayName: 'Clínica Teste' },
        hasSecrets: false,
        maskedSecrets: {},
        termsAccepted: false,
        configured: true
      }
    ]));
    vi.spyOn(service, 'listSncrBatches').mockReturnValue(of([]));
    vi.spyOn(service, 'getWhatsappStatus').mockReturnValue(of({
      providerCode: 'ORDARIO_MANAGED',
      enabled: true,
      environment: 'PRODUCTION',
      planCode: 'PRO',
      quota: { usedThisMonth: 5, monthlyLimit: 300, remaining: 295, usageMonth: '2026-12', percentUsed: 2 },
      qrSession: {
        instanceName: 'ordario_123',
        connectionState: 'DISCONNECTED',
        simulatedMode: true,
        webhookConfigured: false
      },
      metaPlatformConfigured: false,
      evolutionPlatformConfigured: false,
      displayName: 'Clínica Teste',
      receptionWhatsapp: '(11) 3000-1000'
    }));

    const connectSpy = vi.spyOn(service, 'connectWhatsappQr').mockReturnValue(of({
      providerCode: 'ORDARIO_QR',
      enabled: true,
      environment: 'PRODUCTION',
      planCode: 'PRO',
      quota: { usedThisMonth: 5, monthlyLimit: 300, remaining: 295, usageMonth: '2026-12', percentUsed: 2 },
      qrSession: {
        instanceName: 'ordario_123',
        connectionState: 'QRCODE',
        qrCodeDataUrl: 'data:image/svg+xml;base64,abc',
        simulatedMode: true,
        webhookConfigured: true
      },
      metaPlatformConfigured: false,
      evolutionPlatformConfigured: false
    }));

    const scanSpy = vi.spyOn(service, 'simulateWhatsappQrScan').mockReturnValue(of({
      providerCode: 'ORDARIO_QR',
      enabled: true,
      environment: 'PRODUCTION',
      planCode: 'PRO',
      quota: { usedThisMonth: 5, monthlyLimit: 300, remaining: 295, usageMonth: '2026-12', percentUsed: 2 },
      qrSession: {
        instanceName: 'ordario_123',
        connectionState: 'CONNECTED',
        connectedPhone: '(11) 99999-0000',
        simulatedMode: true,
        webhookConfigured: true
      },
      metaPlatformConfigured: false,
      evolutionPlatformConfigured: false
    }));

    const testMsgSpy = vi.spyOn(service, 'sendWhatsappTestMessage').mockReturnValue(of({
      ok: true,
      providerCode: 'ORDARIO_MANAGED',
      status: 'DELIVERED',
      message: 'Mensagem de teste enviada.',
      testedAt: '2026-12-01T16:00:00Z',
      quota: { usedThisMonth: 6, monthlyLimit: 300, remaining: 294, usageMonth: '2026-12', percentUsed: 2 }
    }));

    const fixture = TestBed.createComponent(IntegrationsSettingsPanelComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.waStatus()?.quota.usedThisMonth).toBe(5);

    component.testPhone.set('(11) 99999-8888');
    component.sendWhatsappTestMessage();
    expect(testMsgSpy).toHaveBeenCalledWith({ phone: '(11) 99999-8888' });
    expect(component.waStatus()?.quota.usedThisMonth).toBe(6);

    const waCard = component.cards()[0];
    component.selectWhatsappMode(waCard, 'ORDARIO_QR');
    expect(component.whatsappMode(waCard)).toBe('ORDARIO_QR');

    component.connectWhatsappQr();
    expect(connectSpy).toHaveBeenCalled();
    expect(component.waStatus()?.qrSession.connectionState).toBe('QRCODE');

    component.simulateWhatsappQrScan();
    expect(scanSpy).toHaveBeenCalled();
    expect(component.waStatus()?.qrSession.connectionState).toBe('CONNECTED');
  });
});
