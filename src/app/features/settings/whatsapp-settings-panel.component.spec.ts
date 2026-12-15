import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { WhatsappSettingsPanelComponent } from './whatsapp-settings-panel.component';
import { IntegrationsSettingsService } from './integrations-settings.service';
import { ToastService } from '../../core/services/toast.service';
import { DialogService } from '../../core/services/dialog.service';

describe('WhatsappSettingsPanelComponent', () => {
  let service: IntegrationsSettingsService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WhatsappSettingsPanelComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ToastService, useValue: { show: vi.fn() } },
        { provide: DialogService, useValue: { confirm: vi.fn().mockResolvedValue(true) } }
      ]
    }).compileComponents();

    service = TestBed.inject(IntegrationsSettingsService);
  });

  it('should hide Facebook login when metaEmbeddedSignupConfigured is false, never mention Tech Provider, and manage templates', () => {
    vi.spyOn(service, 'listIntegrations').mockReturnValue(of([
      {
        integrationType: 'WHATSAPP',
        billingOwner: 'CLINIC_BYOC',
        providerCode: 'META_CLOUD_API',
        enabled: true,
        environment: 'SANDBOX',
        publicConfig: { wabaId: 'waba_1', phoneNumberId: 'phone_1' },
        hasSecrets: false,
        maskedSecrets: {},
        termsAccepted: true,
        configured: true
      }
    ]));
    vi.spyOn(service, 'getWhatsappStatus').mockReturnValue(of({
      providerCode: 'META_CLOUD_API',
      enabled: true,
      environment: 'SANDBOX',
      planCode: 'PRO',
      quota: { usedThisMonth: 0, monthlyLimit: 300, remaining: 300, usageMonth: '2026-12', percentUsed: 0 },
      qrSession: { instanceName: 'ordario_1', connectionState: 'DISCONNECTED', simulatedMode: true, webhookConfigured: false },
      metaPlatformConfigured: false,
      evolutionPlatformConfigured: false,
      metaEmbeddedSignupConfigured: false
    }));
    vi.spyOn(service, 'listWhatsappTemplates').mockReturnValue(of({
      environment: 'SANDBOX',
      wabaId: 'waba_1',
      liveMetaSync: false,
      templateConfirmation: 'ordario_confirmacao_consulta',
      templateDocument: 'ordario_envio_documento',
      templateReturn: 'ordario_lembrete_retorno',
      templates: [
        {
          id: 't1',
          name: 'ordario_confirmacao_consulta',
          category: 'UTILITY',
          language: 'pt_BR',
          status: 'APPROVED',
          headerText: 'Confirmação de Consulta',
          bodyText: 'Olá {{1}}, confirmamos sua consulta na {{2}}.',
          footerText: 'Toque em uma opção abaixo',
          sampleValues: ['Maria', 'Clínica'],
          buttons: [
            { type: 'QUICK_REPLY', text: 'Confirmar presença', payload: 'CONFIRM' },
            { type: 'QUICK_REPLY', text: 'Remarcar', payload: 'RESCHEDULE' }
          ],
          boundFlow: 'CONFIRMATION',
          systemDefault: true
        }
      ]
    }));

    const fixture = TestBed.createComponent(WhatsappSettingsPanelComponent);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Templates HSM & Regra da Janela de 24h da Meta');
    expect(text).toContain('ordario_confirmacao_consulta');
    expect(text).toContain('Confirmar presença');
    expect(text).not.toContain('Tech Provider');
    expect(text).not.toContain('Conectar com Facebook');

    fixture.componentInstance.selectMode('EVOLUTION');
    fixture.detectChanges();
    const evoText = fixture.nativeElement.textContent;
    expect(evoText).toContain('Modelos de Mensagem da Clínica (Evolution API)');
    expect(evoText).toContain('Ativo no Ordário');
  });

  it('should hide Evolution API option and force META_OFFICIAL when qrUiEnabled is false', () => {
    vi.spyOn(service, 'listIntegrations').mockReturnValue(of([
      {
        integrationType: 'WHATSAPP',
        billingOwner: 'CLINIC_BYOC',
        providerCode: 'ORDARIO_QR',
        enabled: true,
        environment: 'PRODUCTION',
        publicConfig: {},
        hasSecrets: false,
        maskedSecrets: {},
        termsAccepted: true,
        configured: true
      }
    ]));
    vi.spyOn(service, 'getWhatsappStatus').mockReturnValue(of({
      providerCode: 'ORDARIO_QR',
      enabled: true,
      environment: 'PRODUCTION',
      planCode: 'PRO',
      quota: { usedThisMonth: 0, monthlyLimit: 300, remaining: 300, usageMonth: '2026-12', percentUsed: 0 },
      qrSession: { instanceName: 'ordario_1', connectionState: 'CONNECTED', simulatedMode: false, webhookConfigured: true },
      metaPlatformConfigured: true,
      evolutionPlatformConfigured: true,
      metaEmbeddedSignupConfigured: true,
      metaAppId: '2313481796268158',
      metaEmbeddedSignupConfigId: '1173658742215658',
      qrUiEnabled: false
    }));
    vi.spyOn(service, 'listWhatsappTemplates').mockReturnValue(of({
      environment: 'PRODUCTION',
      wabaId: null,
      liveMetaSync: false,
      templates: []
    }));

    const fixture = TestBed.createComponent(WhatsappSettingsPanelComponent);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('API Oficial (Meta / Facebook Empresas)');
    expect(text).toContain('Conectar com Facebook');
    expect(text).not.toContain('API Não Oficial');
    expect(text).not.toContain('Evolution API');
    expect(fixture.componentInstance.mode()).toBe('META_OFFICIAL');

    fixture.componentInstance.selectMode('EVOLUTION');
    expect(fixture.componentInstance.mode()).toBe('META_OFFICIAL');
  });

  it('should invoke preloaded FB.login synchronously with official Embedded Signup extras', () => {
    const fbInit = vi.fn();
    const fbLogin = vi.fn();
    (window as unknown as { FB?: unknown }).FB = { init: fbInit, login: fbLogin };

    try {
      vi.spyOn(service, 'listIntegrations').mockReturnValue(of([]));
      vi.spyOn(service, 'getWhatsappStatus').mockReturnValue(of({
        providerCode: 'META_CLOUD_API',
        enabled: false,
        environment: 'PRODUCTION',
        planCode: 'PRO',
        quota: { usedThisMonth: 0, monthlyLimit: 300, remaining: 300, usageMonth: '2026-12', percentUsed: 0 },
        qrSession: { instanceName: 'ordario_1', connectionState: 'DISCONNECTED', simulatedMode: false, webhookConfigured: false },
        metaPlatformConfigured: true,
        evolutionPlatformConfigured: false,
        metaEmbeddedSignupConfigured: true,
        metaAppId: '2313481796268158',
        metaEmbeddedSignupConfigId: '1173658742215658',
        qrUiEnabled: false
      }));
      vi.spyOn(service, 'listWhatsappTemplates').mockReturnValue(of({
        environment: 'PRODUCTION',
        wabaId: null,
        liveMetaSync: false,
        templates: []
      }));

      const fixture = TestBed.createComponent(WhatsappSettingsPanelComponent);
      fixture.detectChanges();

      expect(fbInit).toHaveBeenCalledWith(expect.objectContaining({ appId: '2313481796268158', version: 'v21.0' }));
      fixture.componentInstance.connectMetaEmbeddedSignup();

      expect(fbLogin).toHaveBeenCalledTimes(1);
      const opts = fbLogin.mock.calls[0][1];
      expect(opts).toEqual({
        config_id: '1173658742215658',
        response_type: 'code',
        override_default_response_type: true,
        extras: {
          setup: {},
          featureType: 'whatsapp_business_app_onboarding',
          sessionInfoVersion: '3'
        }
      });
    } finally {
      delete (window as unknown as { FB?: unknown }).FB;
    }
  });
});
