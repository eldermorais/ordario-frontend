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
});
