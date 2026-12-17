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

  it('should hide Evolution API option, hide leaked QR feedback, collapse manual fields, and force META_OFFICIAL when qrUiEnabled is false', () => {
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
        configured: true,
        lastTestStatus: 'FAILED',
        lastTestMessage: 'Instância conectada em produção'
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
    expect(text).toContain('Conexão API Oficial da Meta');
    expect(text).toContain('Conectar com Facebook');
    expect(text).not.toContain('Canal WhatsApp da Clínica');
    expect(text).not.toContain('Instância conectada em produção');
    expect(text).not.toContain('API Não Oficial');
    expect(text).not.toContain('Evolution API');
    expect(fixture.componentInstance.mode()).toBe('META_OFFICIAL');

    const detailsEl = fixture.nativeElement.querySelector('details.wa-advanced-box') as HTMLDetailsElement | null;
    expect(detailsEl).not.toBeNull();
    expect(detailsEl?.open).toBe(false);
    expect(detailsEl?.textContent).toContain('Configuração manual (avançado)');

    fixture.componentInstance.selectMode('EVOLUTION');
    expect(fixture.componentInstance.mode()).toBe('META_OFFICIAL');
  });

  it('should gate Facebook login behind termsAcceptedValue and invoke preloaded FB.login synchronously when accepted', () => {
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

      const fbButton = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
        .find((b) => b.textContent?.includes('Conectar com Facebook'));
      expect(fbButton).toBeDefined();
      expect(fbButton?.disabled).toBe(true);

      fixture.componentInstance.connectMetaEmbeddedSignup();
      expect(fbLogin).not.toHaveBeenCalled();

      const termsCheckbox = fixture.nativeElement.querySelector('input[name="waTermsAccepted"]') as HTMLInputElement | null;
      expect(termsCheckbox).not.toBeNull();
      termsCheckbox!.click();
      fixture.detectChanges();
      expect(fixture.componentInstance.termsAcceptedValue).toBe(true);
      expect(fbButton?.disabled).toBe(false);

      fixture.componentInstance.connectMetaEmbeddedSignup();

      expect(fbLogin).toHaveBeenCalledTimes(1);
      const opts = fbLogin.mock.calls[0][1];
      expect(opts).toEqual({
        config_id: '1173658742215658',
        response_type: 'code',
        override_default_response_type: true,
        extras: {
          setup: {},
          version: 'v4',
          featureType: 'whatsapp_business_app_onboarding',
          sessionInfoVersion: '3'
        }
      });
    } finally {
      delete (window as unknown as { FB?: unknown }).FB;
    }
  });

  it('should fallback to backend completion after 2.5s when FB.login returns code without WA_EMBEDDED_SIGNUP message', () => {
    vi.useFakeTimers();
    const fbInit = vi.fn();
    const fbLogin = vi.fn((cb: (resp: { authResponse?: { code?: string } }) => void) => {
      cb({ authResponse: { code: 'oauth_code_1' } });
    });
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
      const completeSpy = vi.spyOn(service, 'completeMetaEmbeddedSignup').mockReturnValue(of({
        providerCode: 'META_CLOUD_API',
        enabled: true,
        environment: 'PRODUCTION',
        planCode: 'PRO',
        quota: { usedThisMonth: 0, monthlyLimit: 300, remaining: 300, usageMonth: '2026-12', percentUsed: 0 },
        qrSession: { instanceName: 'ordario_1', connectionState: 'DISCONNECTED', simulatedMode: false, webhookConfigured: false },
        metaPlatformConfigured: true,
        evolutionPlatformConfigured: false,
        metaEmbeddedSignupConfigured: true,
        metaWabaId: 'waba_resolved',
        metaPhoneNumberId: 'phone_resolved',
        qrUiEnabled: false
      }));

      const fixture = TestBed.createComponent(WhatsappSettingsPanelComponent);
      fixture.detectChanges();
      fixture.componentInstance.termsAcceptedValue = true;
      fixture.detectChanges();

      fixture.componentInstance.connectMetaEmbeddedSignup();
      expect(completeSpy).not.toHaveBeenCalled();

      vi.advanceTimersByTime(2600);

      expect(completeSpy).toHaveBeenCalledWith({
        code: 'oauth_code_1',
        wabaId: null,
        phoneNumberId: null,
        termsAccepted: true,
        coexistence: false,
        redirectUri: expect.any(String)
      });
      expect(fixture.componentInstance.wabaIdValue).toBe('waba_resolved');
      expect(fixture.componentInstance.phoneNumberIdValue).toBe('phone_resolved');
    } finally {
      vi.useRealTimers();
      delete (window as unknown as { FB?: unknown }).FB;
    }
  });

  it('should complete immediately on WA_EMBEDDED_SIGNUP coexistence postMessage and cancel cleanly on CANCEL', () => {
    let loginCb: ((resp: { authResponse?: { code?: string } }) => void) | null = null;
    const fbInit = vi.fn();
    const fbLogin = vi.fn((cb: (resp: { authResponse?: { code?: string } }) => void) => {
      loginCb = cb;
    });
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
      const completeSpy = vi.spyOn(service, 'completeMetaEmbeddedSignup').mockReturnValue(of({
        providerCode: 'META_CLOUD_API',
        enabled: true,
        environment: 'PRODUCTION',
        planCode: 'PRO',
        quota: { usedThisMonth: 0, monthlyLimit: 300, remaining: 300, usageMonth: '2026-12', percentUsed: 0 },
        qrSession: { instanceName: 'ordario_1', connectionState: 'DISCONNECTED', simulatedMode: false, webhookConfigured: false },
        metaPlatformConfigured: true,
        evolutionPlatformConfigured: false,
        metaEmbeddedSignupConfigured: true,
        metaAppId: '2313481796268158',
        metaEmbeddedSignupConfigId: '1173658742215658',
        metaWabaId: 'waba_coex',
        metaPhoneNumberId: 'phone_coex',
        qrUiEnabled: false
      }));

      const fixture = TestBed.createComponent(WhatsappSettingsPanelComponent);
      fixture.detectChanges();
      fixture.componentInstance.termsAcceptedValue = true;
      fixture.detectChanges();

      fixture.componentInstance.connectMetaEmbeddedSignup();
      window.dispatchEvent(new MessageEvent('message', {
        origin: 'https://www.facebook.com',
        data: JSON.stringify({
          type: 'WA_EMBEDDED_SIGNUP',
          event: 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING',
          data: { waba_id: 'waba_coex' }
        })
      }));
      loginCb!({ authResponse: { code: 'code_coex' } });

      expect(completeSpy).toHaveBeenCalledWith({
        code: 'code_coex',
        wabaId: 'waba_coex',
        phoneNumberId: null,
        termsAccepted: true,
        coexistence: true,
        redirectUri: expect.any(String)
      });

      fixture.componentInstance.connectMetaEmbeddedSignup();
      expect(fixture.componentInstance.metaConnecting()).toBe(true);
      window.dispatchEvent(new MessageEvent('message', {
        origin: 'https://www.facebook.com',
        data: JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event: 'CANCEL' })
      }));
      expect(fixture.componentInstance.metaConnecting()).toBe(false);
    } finally {
      delete (window as unknown as { FB?: unknown }).FB;
    }
  });

  it('should display Meta provider lastTestMessage and gate Save button on termsAcceptedValue', () => {
    vi.spyOn(service, 'listIntegrations').mockReturnValue(of([
      {
        integrationType: 'WHATSAPP',
        billingOwner: 'CLINIC_BYOC',
        providerCode: 'META_CLOUD_API',
        enabled: true,
        environment: 'PRODUCTION',
        publicConfig: { wabaId: 'waba_1', phoneNumberId: 'phone_1' },
        hasSecrets: true,
        maskedSecrets: { apiKey: '••••9999' },
        termsAccepted: false,
        configured: true,
        lastTestStatus: 'SUCCESS',
        lastTestMessage: 'Conexão validada na Meta.'
      }
    ]));
    vi.spyOn(service, 'getWhatsappStatus').mockReturnValue(of({
      providerCode: 'META_CLOUD_API',
      enabled: true,
      environment: 'PRODUCTION',
      planCode: 'PRO',
      quota: { usedThisMonth: 0, monthlyLimit: 300, remaining: 300, usageMonth: '2026-12', percentUsed: 0 },
      qrSession: { instanceName: 'ordario_1', connectionState: 'DISCONNECTED', simulatedMode: false, webhookConfigured: false },
      metaPlatformConfigured: true,
      evolutionPlatformConfigured: false,
      metaEmbeddedSignupConfigured: false,
      qrUiEnabled: false
    }));
    vi.spyOn(service, 'listWhatsappTemplates').mockReturnValue(of({
      environment: 'PRODUCTION',
      wabaId: 'waba_1',
      liveMetaSync: false,
      templates: []
    }));

    const fixture = TestBed.createComponent(WhatsappSettingsPanelComponent);
    fixture.detectChanges();

    const feedbackEl = fixture.nativeElement.querySelector('.test-feedback.ok') as HTMLElement | null;
    expect(feedbackEl).not.toBeNull();
    expect(feedbackEl?.textContent).toContain('Conexão validada na Meta.');

    const saveBtn = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find((b) => b.textContent?.includes('Salvar configuração'));
    expect(saveBtn).toBeDefined();
    expect(saveBtn?.disabled).toBe(true);

    const termsCheckbox = fixture.nativeElement.querySelector('input[name="waTermsAccepted"]') as HTMLInputElement;
    termsCheckbox.click();
    fixture.detectChanges();
    expect(saveBtn?.disabled).toBe(false);
  });

  it('should keep Meta Embedded Signup listener active without timeout and allow explicit Cancelar cleanup', () => {
    vi.useFakeTimers();
    let loginCb: ((resp: { authResponse?: { code?: string } }) => void) | null = null;
    const fbInit = vi.fn();
    const fbLogin = vi.fn((cb: (resp: { authResponse?: { code?: string } }) => void) => {
      loginCb = cb;
    });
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
      const completeSpy = vi.spyOn(service, 'completeMetaEmbeddedSignup').mockReturnValue(of({
        providerCode: 'META_CLOUD_API',
        enabled: true,
        environment: 'PRODUCTION',
        planCode: 'PRO',
        quota: { usedThisMonth: 0, monthlyLimit: 300, remaining: 300, usageMonth: '2026-12', percentUsed: 0 },
        qrSession: { instanceName: 'ordario_1', connectionState: 'DISCONNECTED', simulatedMode: false, webhookConfigured: false },
        metaPlatformConfigured: true,
        evolutionPlatformConfigured: false,
        metaEmbeddedSignupConfigured: true,
        metaAppId: '2313481796268158',
        metaEmbeddedSignupConfigId: '1173658742215658',
        metaWabaId: 'waba_slow',
        metaPhoneNumberId: 'phone_slow',
        qrUiEnabled: false
      }));

      const fixture = TestBed.createComponent(WhatsappSettingsPanelComponent);
      fixture.detectChanges();
      fixture.componentInstance.termsAcceptedValue = true;
      fixture.detectChanges();

      fixture.componentInstance.connectMetaEmbeddedSignup();
      vi.advanceTimersByTime(1200000);
      fixture.detectChanges();
      expect(fixture.componentInstance.metaConnecting()).toBe(true);

      const cancelBtn = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
        .find((b) => b.textContent?.trim() === 'Cancelar');
      expect(cancelBtn).toBeDefined();

      cancelBtn!.click();
      fixture.detectChanges();
      expect(fixture.componentInstance.metaConnecting()).toBe(false);

      window.dispatchEvent(new MessageEvent('message', {
        origin: 'https://www.facebook.com',
        data: JSON.stringify({
          type: 'WA_EMBEDDED_SIGNUP',
          event: 'FINISH',
          data: { waba_id: 'waba_slow', phone_number_id: 'phone_slow' }
        })
      }));
      loginCb!({ authResponse: { code: 'code_slow' } });
      expect(completeSpy).not.toHaveBeenCalled();

      fixture.componentInstance.connectMetaEmbeddedSignup();
      vi.advanceTimersByTime(1200000);
      window.dispatchEvent(new MessageEvent('message', {
        origin: 'https://www.facebook.com',
        data: JSON.stringify({
          type: 'WA_EMBEDDED_SIGNUP',
          event: 'FINISH',
          data: { waba_id: 'waba_slow', phone_number_id: 'phone_slow' }
        })
      }));
      loginCb!({ authResponse: { code: 'code_slow' } });

      expect(completeSpy).toHaveBeenCalledTimes(1);
      expect(fixture.componentInstance.metaConnecting()).toBe(false);
    } finally {
      vi.useRealTimers();
      delete (window as unknown as { FB?: unknown }).FB;
    }
  });

  it('should display template submission/update dates, sync timestamp, and Meta warnings', () => {
    vi.spyOn(service, 'listIntegrations').mockReturnValue(of([]));
    vi.spyOn(service, 'getWhatsappStatus').mockReturnValue(of({
      providerCode: 'META_CLOUD_API',
      enabled: true,
      environment: 'PRODUCTION',
      planCode: 'PRO',
      quota: { usedThisMonth: 0, monthlyLimit: 300, remaining: 300, usageMonth: '2026-12', percentUsed: 0 },
      qrSession: { instanceName: 'ordario_1', connectionState: 'DISCONNECTED', simulatedMode: false, webhookConfigured: false },
      metaPlatformConfigured: true,
      evolutionPlatformConfigured: false,
      metaEmbeddedSignupConfigured: true,
      qrUiEnabled: false
    }));
    vi.spyOn(service, 'listWhatsappTemplates').mockReturnValue(of({
      environment: 'PRODUCTION',
      wabaId: 'waba_1',
      liveMetaSync: true,
      syncedAt: '2026-12-15T14:10:00Z',
      warnings: ['ordario_lembrete_retorno: Template name was recently deleted'],
      templates: [
        {
          id: 't1',
          name: 'ordario_confirmacao_consulta',
          category: 'UTILITY',
          language: 'pt_BR',
          status: 'PENDING',
          bodyText: 'Olá {{1}}.',
          sampleValues: ['Maria'],
          buttons: [],
          boundFlow: 'CONFIRMATION',
          systemDefault: true,
          rejectedReason: 'NONE',
          submittedAt: '2026-12-15T14:00:00Z',
          statusUpdatedAt: '2026-12-15T14:05:00Z'
        }
      ]
    }));

    const fixture = TestBed.createComponent(WhatsappSettingsPanelComponent);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Última atualização:');
    expect(text).toContain('Submissão:');
    expect(text).toContain('Atualização:');
    expect(text).toContain('15/12/2026');
    expect(text).toContain('Template name was recently deleted');
    expect(text).not.toContain('Motivo:');
  });

  it('should default Meta test message to TEMPLATE mode and support switching to TEXT mode with custom message', () => {
    vi.spyOn(service, 'listIntegrations').mockReturnValue(of([
      {
        integrationType: 'WHATSAPP',
        providerCode: 'META_CLOUD_API',
        environment: 'PRODUCTION',
        billingOwner: 'CLINIC_BYOC',
        enabled: true,
        hasSecrets: true,
        publicConfig: {},
        maskedSecrets: {},
        termsAccepted: true,
        configured: true
      }
    ]));
    vi.spyOn(service, 'getWhatsappStatus').mockReturnValue(of({
      providerCode: 'META_CLOUD_API',
      enabled: true,
      environment: 'PRODUCTION',
      planCode: 'PRO',
      quota: { usedThisMonth: 0, monthlyLimit: 300, remaining: 300, usageMonth: '2026-12', percentUsed: 0 },
      qrSession: { instanceName: 'ordario_1', connectionState: 'DISCONNECTED', simulatedMode: false, webhookConfigured: false },
      metaPlatformConfigured: true,
      evolutionPlatformConfigured: false,
      metaEmbeddedSignupConfigured: true,
      qrUiEnabled: false
    }));
    vi.spyOn(service, 'listWhatsappTemplates').mockReturnValue(of({
      environment: 'PRODUCTION',
      wabaId: 'waba_1',
      liveMetaSync: true,
      warnings: [],
      templates: []
    }));
    const sendSpy = vi.spyOn(service, 'sendWhatsappTestMessage').mockReturnValue(of({
      ok: true,
      providerCode: 'META_CLOUD_API',
      status: 'SENT',
      message: 'Enviado',
      testedAt: '2026-12-15T18:00:00Z'
    }));

    const fixture = TestBed.createComponent(WhatsappSettingsPanelComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.testPhone.set('(83) 99999-0000');
    component.sendWhatsappTestMessage();
    expect(sendSpy).toHaveBeenCalledWith({ phone: '(83) 99999-0000', mode: 'TEMPLATE' });

    const buttons = Array.from(fixture.nativeElement.querySelectorAll('button.wa-test-mode-pill')) as HTMLButtonElement[];
    const textModeBtn = buttons.find((b) => b.textContent?.includes('Mensagem simples'));
    expect(textModeBtn).toBeTruthy();
    textModeBtn!.click();
    fixture.detectChanges();

    component.testCustomMessage.set('Olá, teste janela 24h');
    component.sendWhatsappTestMessage();
    expect(sendSpy).toHaveBeenLastCalledWith({
      phone: '(83) 99999-0000',
      mode: 'TEXT',
      message: 'Olá, teste janela 24h'
    });
  });

  it('should render dual official selector when managedAddonEnabled=true and switch active mode without losing own credentials', () => {
    vi.spyOn(service, 'listIntegrations').mockReturnValue(of([
      {
        integrationType: 'WHATSAPP',
        providerCode: 'META_CLOUD_API',
        environment: 'PRODUCTION',
        billingOwner: 'CLINIC_BYOC',
        enabled: true,
        hasSecrets: true,
        publicConfig: { wabaId: 'own_waba', phoneNumberId: 'own_phone' },
        maskedSecrets: {},
        termsAccepted: true,
        configured: true
      }
    ]));
    vi.spyOn(service, 'getWhatsappStatus').mockReturnValue(of({
      providerCode: 'META_CLOUD_API',
      enabled: true,
      environment: 'PRODUCTION',
      planCode: 'PRO',
      quota: { usedThisMonth: 120, monthlyLimit: 1500, remaining: 1380, usageMonth: '2026-12', percentUsed: 8 },
      qrSession: { instanceName: 'ordario_1', connectionState: 'DISCONNECTED', simulatedMode: false, webhookConfigured: false },
      metaPlatformConfigured: true,
      evolutionPlatformConfigured: false,
      metaEmbeddedSignupConfigured: true,
      qrUiEnabled: false,
      managedAddonEnabled: true,
      managedPlatformAvailable: true,
      managedDisplayPhone: '+55 41 99999-8986',
      managedDisplayName: 'Ordário · Agendamentos',
      ownMetaConnected: true
    }));
    vi.spyOn(service, 'listWhatsappTemplates').mockReturnValue(of({
      environment: 'PRODUCTION',
      wabaId: 'own_waba',
      liveMetaSync: true,
      warnings: [],
      templates: []
    }));
    const switchSpy = vi.spyOn(service, 'switchWhatsappActiveMode').mockReturnValue(of({
      providerCode: 'ORDARIO_MANAGED',
      enabled: true,
      environment: 'PRODUCTION',
      planCode: 'PRO',
      quota: { usedThisMonth: 120, monthlyLimit: 1500, remaining: 1380, usageMonth: '2026-12', percentUsed: 8 },
      qrSession: { instanceName: 'ordario_1', connectionState: 'DISCONNECTED', simulatedMode: false, webhookConfigured: false },
      metaPlatformConfigured: true,
      evolutionPlatformConfigured: false,
      metaEmbeddedSignupConfigured: true,
      qrUiEnabled: false,
      managedAddonEnabled: true,
      managedPlatformAvailable: true,
      managedDisplayPhone: '+55 41 99999-8986',
      managedDisplayName: 'Ordário · Agendamentos',
      ownMetaConnected: true,
      receptionWhatsapp: '(41) 98888-7777'
    }));

    const fixture = TestBed.createComponent(WhatsappSettingsPanelComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('WhatsApp Oficial do Ordário');
    expect(text).toContain('Número Próprio da Clínica');
    expect(text).toContain('Clique para usar este canal');

    component.receptionWhatsappValue = '(41) 98888-7777';
    component.switchActiveMode('ORDARIO_MANAGED');
    fixture.detectChanges();

    expect(switchSpy).toHaveBeenCalledWith({
      providerCode: 'ORDARIO_MANAGED',
      receptionWhatsapp: '(41) 98888-7777'
    });
    expect(component.isManagedActive()).toBe(true);
    expect(component.ownMetaConnected()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Franquia mensal (2026-12)');
  });

  it('should display Rascunho local instead of Aprovado when liveMetaSync is false', () => {
    vi.spyOn(service, 'listIntegrations').mockReturnValue(of([]));
    vi.spyOn(service, 'getWhatsappStatus').mockReturnValue(of({
      providerCode: 'META_CLOUD_API',
      enabled: false,
      environment: 'SANDBOX',
      planCode: 'PRO',
      quota: { usedThisMonth: 0, monthlyLimit: 300, remaining: 300, usageMonth: '2026-12', percentUsed: 0 },
      qrSession: { instanceName: 'ordario_1', connectionState: 'DISCONNECTED', simulatedMode: false, webhookConfigured: false },
      metaPlatformConfigured: true,
      evolutionPlatformConfigured: false,
      metaEmbeddedSignupConfigured: true,
      qrUiEnabled: false
    }));
    vi.spyOn(service, 'listWhatsappTemplates').mockReturnValue(of({
      environment: 'SANDBOX',
      wabaId: null,
      liveMetaSync: false,
      warnings: [],
      templates: [
        {
          id: 'sbx_1',
          name: 'ordario_confirmacao_consulta',
          category: 'UTILITY',
          language: 'pt_BR',
          status: 'APPROVED',
          bodyText: 'Olá {{1}}.',
          sampleValues: ['Maria'],
          buttons: [],
          boundFlow: 'CONFIRMATION',
          systemDefault: true
        }
      ]
    }));

    const fixture = TestBed.createComponent(WhatsappSettingsPanelComponent);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Modo rascunho local');
    expect(text).toContain('Rascunho local');
    expect(text).not.toContain('Aprovado');
  });
});
