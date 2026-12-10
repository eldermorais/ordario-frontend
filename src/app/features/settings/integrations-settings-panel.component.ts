import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CreateSncrBatchRequestDto,
  IntegrationConfigResponseDto,
  IntegrationEnvironment,
  IntegrationType,
  IntegrationsSettingsService,
  SncrBatchResponseDto,
  WhatsAppSelfServiceStatusDto,
  WhatsAppTestMessageResultDto
} from './integrations-settings.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { PrescriptionType } from '../../models/document.models';

interface IntegrationCardForm {
  integrationType: IntegrationType;
  title: string;
  description: string;
  providerOptions: Array<{ code: string; label: string }>;
  providerCode: string;
  enabled: boolean;
  environment: IntegrationEnvironment;
  termsAccepted: boolean;
  hasSecrets: boolean;
  lastTestStatus?: string | null;
  lastTestMessage?: string | null;
  publicFieldLabel: string;
  publicFieldKey: string;
  publicFieldValue: string;
  secretFieldLabel: string;
  secretFieldKey: string;
  secretFieldValue: string;
  secretPlaceholder: string;
  fromEmail?: string;
  smtpHost?: string;
  smtpPort?: string;
  smtpUsername?: string;
  smtpStartTls?: boolean;
  templateDocument?: string;
  templateConfirmation?: string;
  templateReturn?: string;
  displayName?: string;
  receptionWhatsapp?: string;
  instanceName?: string;
  saving: boolean;
  testing: boolean;
}

@Component({
  selector: 'app-integrations-settings-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="byoc-banner">
      <app-icon [name]="'lock'" [size]="18" />
      <div>
        <strong>Modelo BYOC (Credenciais Próprias da Clínica)</strong>
        <p>
          Cada clínica conecta suas próprias contas de Assinatura ICP-Brasil, WhatsApp e E-mail.
          As chaves são armazenadas com criptografia <strong>AES-256-GCM</strong> e os custos de consumo dos provedores
          são faturados diretamente para a clínica contratante.
        </p>
      </div>
    </div>

    @if (loading()) {
      <div class="settings-card"><p>Carregando integrações...</p></div>
    } @else {
      <div class="integrations-grid">
        @for (card of cards(); track card.integrationType) {
          <article class="settings-card integration-card">
            <div class="integration-card-head">
              <div>
                <h3>{{ card.title }}</h3>
                <p class="section-desc">{{ card.description }}</p>
              </div>
              <span class="badge" [class.status-1]="card.enabled" [class.status-3]="!card.enabled">
                {{ card.enabled ? 'Ativa' : 'Inativa' }}
              </span>
            </div>

            <div class="integration-form">
              @if (card.integrationType === 'WHATSAPP') {
                <div class="wa-mode-grid" role="radiogroup" aria-label="Modo de envio WhatsApp">
                  <button
                    type="button"
                    class="wa-mode-option"
                    [class.is-selected]="whatsappMode(card) === 'META_OFFICIAL'"
                    (click)="selectWhatsappMode(card, 'META_OFFICIAL')"
                  >
                    <div class="wa-mode-top">
                      <strong>API Oficial (Meta / Facebook Empresas)</strong>
                      <span class="wa-pill wa-pill-pro">Oficial</span>
                    </div>
                    <small>Conecte sua conta WhatsApp Business da Meta. Tarifas da Meta são faturadas direto para a clínica.</small>
                  </button>

                  <button
                    type="button"
                    class="wa-mode-option"
                    [class.is-selected]="whatsappMode(card) === 'EVOLUTION'"
                    (click)="selectWhatsappMode(card, 'EVOLUTION')"
                  >
                    <div class="wa-mode-top">
                      <strong>API Não Oficial (Evolution API)</strong>
                      <span class="wa-pill wa-pill-qr">QR Code / Própria</span>
                    </div>
                    <small>Conecte via QR Code ou informe sua própria instância Evolution API por conta e risco da clínica.</small>
                  </button>
                </div>

                @if (whatsappMode(card) === 'META_OFFICIAL') {
                  <div class="wa-managed-box">
                    <strong>API Oficial da Meta — Conta própria da clínica</strong>
                    <p style="margin: 6px 0 8px; font-size: 13px;">
                      A conta WhatsApp Business (WABA) pertence à clínica e eventuais tarifas de conversas/templates da Meta são cobradas diretamente pela Meta — o Ordário não cobra taxa adicional por disparo.
                    </p>
                    @if (waStatus()?.metaEmbeddedSignupConfigured) {
                      <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 8px;">
                        <button
                          type="button"
                          class="button primary compact"
                          [disabled]="metaConnecting()"
                          (click)="connectMetaEmbeddedSignup(card)"
                        >
                          {{ metaConnecting() ? 'Conectando com Facebook...' : 'Conectar com Facebook' }}
                        </button>
                        @if (waStatus()?.metaWabaId) {
                          <small>WABA conectada: <code>{{ waStatus()!.metaWabaId }}</code></small>
                        }
                      </div>
                    } @else {
                      <p style="margin: 6px 0 0; font-size: 12px; color: var(--muted);">
                        Login automático com Facebook (Tech Provider) aguardando ativação no servidor. Você pode conectar manualmente abaixo usando o Phone Number ID e o Access Token da Meta.
                      </p>
                    }
                  </div>
                } @else {
                  <div class="wa-warning-box" style="background: #fffbeb; border: 1px solid #fde68a; color: #92400e; border-radius: 10px; padding: 12px 14px; font-size: 12.5px;">
                    <strong>Aviso de responsabilidade (API não oficial):</strong> A Evolution API não é homologada pela Meta. A clínica assume integralmente os custos, a manutenção do número e o risco de eventual restrição ou banimento pelo WhatsApp.
                  </div>

                  <div class="wa-submode-row" style="display: flex; gap: 8px; flex-wrap: wrap;">
                    <button
                      type="button"
                      class="button compact"
                      [class.primary]="card.providerCode === 'ORDARIO_QR'"
                      [class.secondary]="card.providerCode !== 'ORDARIO_QR'"
                      (click)="selectEvolutionSubmode(card, 'ORDARIO_QR')"
                    >
                      QR Code (Conexão rápida)
                    </button>
                    <button
                      type="button"
                      class="button compact"
                      [class.primary]="card.providerCode !== 'ORDARIO_QR'"
                      [class.secondary]="card.providerCode === 'ORDARIO_QR'"
                      (click)="selectEvolutionSubmode(card, 'EVOLUTION_API')"
                    >
                      Instância própria (URL + API Key)
                    </button>
                  </div>

                  @if (card.providerCode === 'ORDARIO_QR') {
                    <div class="wa-qr-box">
                      <div class="wa-qr-head">
                        <div>
                          <strong>WhatsApp da Clínica via QR Code</strong>
                          <p>Conecte o número da recepção escaneando o QR Code da Evolution API.</p>
                        </div>
                        <span
                          class="badge"
                          [class.status-1]="waStatus()?.qrSession?.connectionState === 'CONNECTED'"
                          [class.status-2]="waStatus()?.qrSession?.connectionState === 'QRCODE'"
                          [class.status-3]="!waStatus()?.qrSession || waStatus()?.qrSession?.connectionState === 'DISCONNECTED'"
                        >
                          {{ formatQrState(waStatus()?.qrSession?.connectionState) }}
                        </span>
                      </div>

                      @if (waStatus()?.qrSession?.connectionState === 'CONNECTED') {
                        <div class="wa-qr-connected">
                          <div>
                            <strong>Conectado: {{ waStatus()?.qrSession?.connectedPhone || waStatus()?.qrSession?.instanceName }}</strong>
                            <small>
                              Instância <code>{{ waStatus()?.qrSession?.instanceName }}</code>
                              @if (waStatus()?.qrSession?.webhookConfigured) {
                                · Webhook automático ativo
                              }
                            </small>
                          </div>
                          <button
                            type="button"
                            class="button secondary compact"
                            [disabled]="qrBusy()"
                            (click)="disconnectWhatsappQr()"
                          >
                            {{ qrBusy() ? 'Desconectando...' : 'Desconectar' }}
                          </button>
                        </div>
                      } @else if (waStatus()?.qrSession?.connectionState === 'QRCODE' && waStatus()?.qrSession?.qrCodeDataUrl) {
                        <div class="wa-qr-scan-area">
                          <img
                            class="wa-qr-img"
                            [src]="waStatus()!.qrSession.qrCodeDataUrl!"
                            alt="QR Code WhatsApp"
                          />
                          <div class="wa-qr-steps">
                            @if (waStatus()?.qrSession?.simulatedMode) {
                              <span class="wa-pill wa-pill-free">Modo Homologação Local</span>
                            }
                            <ol>
                              <li>Abra o WhatsApp no celular da clínica</li>
                              <li>Toque em <strong>Dispositivos conectados → Conectar dispositivo</strong></li>
                              <li>Aponte a câmera para este QR Code</li>
                            </ol>
                            <div class="wa-qr-actions">
                              <button
                                type="button"
                                class="button secondary compact"
                                [disabled]="qrBusy()"
                                (click)="refreshWhatsappStatus()"
                              >
                                Atualizar status
                              </button>
                              @if (waStatus()?.qrSession?.simulatedMode) {
                                <button
                                  type="button"
                                  class="button primary compact"
                                  [disabled]="qrBusy()"
                                  (click)="simulateWhatsappQrScan()"
                                >
                                  {{ qrBusy() ? 'Conectando...' : 'Simular leitura do QR Code' }}
                                </button>
                              }
                            </div>
                          </div>
                        </div>
                      } @else if (waStatus()?.qrSession?.connectionState === 'QRCODE') {
                        <div class="wa-qr-empty">
                          <p>Gerando QR Code do WhatsApp... Aguarde alguns segundos ou clique em Atualizar status.</p>
                          <div class="wa-qr-actions">
                            <button
                              type="button"
                              class="button secondary compact"
                              [disabled]="qrBusy()"
                              (click)="refreshWhatsappStatus()"
                            >
                              Atualizar status
                            </button>
                            <button
                              type="button"
                              class="button primary compact"
                              [disabled]="qrBusy()"
                              (click)="connectWhatsappQr()"
                            >
                              {{ qrBusy() ? 'Gerando...' : 'Gerar novamente' }}
                            </button>
                          </div>
                        </div>
                      } @else {
                        <div class="wa-qr-empty">
                          <p>Clique abaixo para provisionar sua instância e gerar o QR Code automaticamente.</p>
                          <button
                            type="button"
                            class="button primary compact"
                            [disabled]="qrBusy()"
                            (click)="connectWhatsappQr()"
                          >
                            {{ qrBusy() ? 'Gerando QR Code...' : 'Gerar QR Code e Conectar' }}
                          </button>
                        </div>
                      }
                    </div>
                  }
                }
              }

              @if (card.integrationType === 'WHATSAPP' && ((whatsappMode(card) === 'META_OFFICIAL' && card.enabled && (card.hasSecrets || waStatus()?.metaPhoneNumberId)) || (card.providerCode === 'ORDARIO_QR' && waStatus()?.qrSession?.connectionState === 'CONNECTED') || (card.providerCode === 'EVOLUTION_API' && card.enabled && card.hasSecrets))) {
                <div class="wa-test-send-box">
                  <label class="field">
                    Testar disparo real agora (WhatsApp destino)
                    <div class="wa-test-send-row">
                      <input
                        type="text"
                        [ngModel]="testPhone()"
                        (ngModelChange)="testPhone.set($event)"
                        name="waTestPhone"
                        placeholder="(11) 99999-8888"
                        autocomplete="off"
                      />
                      <button
                        type="button"
                        class="button secondary compact"
                        [disabled]="sendingTest()"
                        (click)="sendWhatsappTestMessage()"
                      >
                        {{ sendingTest() ? 'Enviando...' : 'Enviar teste agora' }}
                      </button>
                    </div>
                  </label>
                  @if (testMessageFeedback(); as fb) {
                    <div class="test-feedback" [class.ok]="fb.ok" [class.fail]="!fb.ok">
                      <strong>{{ fb.ok ? 'Sucesso:' : 'Falha:' }}</strong>
                      {{ fb.message }}
                    </div>
                  }
                </div>
              }

              @if (!isZeroConfigWhatsapp(card) && card.integrationType !== 'WHATSAPP') {
                <label class="field">
                  Provedor
                  <select [(ngModel)]="card.providerCode" (ngModelChange)="onProviderChanged(card)" [name]="'prov-' + card.integrationType">
                    @for (opt of card.providerOptions; track opt.code) {
                      <option [value]="opt.code">{{ opt.label }}</option>
                    }
                  </select>
                </label>
              }

              @if (!isZeroConfigWhatsapp(card)) {

                @if (card.integrationType === 'ICP_SIGNATURE' && card.providerCode === 'A1_PFX') {
                  <div class="wa-simple-box">
                    <strong>Certificado A1 individual por médico</strong>
                    <p>Cada médico cadastra seu próprio arquivo <code>.pfx</code> / <code>.p12</code> e senha em <strong>Meu Perfil → Assinatura Digital</strong>. Nenhuma credencial da clínica é necessária.</p>
                  </div>
                } @else if (card.integrationType === 'ICP_SIGNATURE' && card.providerCode === 'SANDBOX_PADES') {
                  <div class="wa-simple-box">
                    <strong>Modo Homologação Local (Sandbox PAdES)</strong>
                    <p>Emite assinaturas simuladas para testes locais sem certificado digital pago.</p>
                  </div>
                } @else if (card.integrationType === 'EMAIL' && card.providerCode === 'SANDBOX') {
                  <div class="wa-simple-box">
                    <strong>Modo Homologação Local (Sandbox E-mail)</strong>
                    <p>Registra os disparos apenas para testes locais sem precisar de servidor SMTP ou API Key externa.</p>
                  </div>
                }

                @if (showsEnvironment(card)) {
                  <div class="two-cols">
                    <label class="field">
                      Ambiente
                      <select [(ngModel)]="card.environment" [name]="'env-' + card.integrationType">
                        <option value="SANDBOX">Sandbox (Homologação)</option>
                        <option value="PRODUCTION">Produção</option>
                      </select>
                    </label>

                    <label class="check-field toggle-field">
                      <input type="checkbox" [(ngModel)]="card.enabled" [name]="'enabled-' + card.integrationType" />
                      <span>Integração habilitada</span>
                    </label>
                  </div>
                } @else {
                  <label class="check-field toggle-field">
                    <input type="checkbox" [(ngModel)]="card.enabled" [name]="'enabled-' + card.integrationType" />
                    <span>Integração habilitada</span>
                  </label>
                }

                @if (showsPublicField(card)) {
                  <label class="field">
                    {{ dynamicPublicFieldLabel(card) }}
                    <input
                      type="text"
                      [(ngModel)]="card.publicFieldValue"
                      [name]="'pub-' + card.integrationType"
                      [placeholder]="dynamicPublicFieldPlaceholder(card)"
                    />
                  </label>
                }
              }

              @if (card.integrationType === 'EMAIL') {
                @if (card.providerCode !== 'SANDBOX') {
                  <label class="field">
                    E-mail Remetente *
                    <input
                      type="email"
                      [(ngModel)]="card.fromEmail"
                      [name]="'fromEmail-' + card.integrationType"
                      placeholder="Ex.: atendimento@clinica.com.br"
                    />
                  </label>
                }

                @if (card.providerCode === 'SMTP') {
                  <div class="two-cols">
                    <label class="field">
                      Host SMTP
                      <input type="text" [(ngModel)]="card.smtpHost" name="emailSmtpHost" placeholder="Ex.: smtp.gmail.com" />
                    </label>
                    <label class="field">
                      Porta SMTP
                      <input type="text" [(ngModel)]="card.smtpPort" name="emailSmtpPort" placeholder="587" />
                    </label>
                  </div>
                  <label class="field">
                    Usuário SMTP
                    <input type="text" [(ngModel)]="card.smtpUsername" name="emailSmtpUser" placeholder="E-mail ou usuário SMTP" />
                  </label>
                }
              }

              @if (card.integrationType === 'WHATSAPP' && !isZeroConfigWhatsapp(card)) {
                @if (card.providerCode === 'META_CLOUD_API' || card.providerCode === 'META_CLOUD') {
                  <label class="field">
                    Template HSM de Documentos/Receitas (opcional)
                    <input
                      type="text"
                      [(ngModel)]="card.templateDocument"
                      name="waTemplateDoc"
                      placeholder="Ex.: ordario_envio_documento"
                    />
                  </label>
                  <div class="two-cols">
                    <label class="field">
                      Template HSM Confirmação
                      <input
                        type="text"
                        [(ngModel)]="card.templateConfirmation"
                        name="waTemplateConf"
                        placeholder="Ex.: ordario_confirmacao_consulta"
                      />
                    </label>
                    <label class="field">
                      Template HSM Retornos
                      <input
                        type="text"
                        [(ngModel)]="card.templateReturn"
                        name="waTemplateRet"
                        placeholder="Ex.: ordario_lembrete_retorno"
                      />
                    </label>
                  </div>
                } @else if (card.providerCode === 'EVOLUTION_API') {
                  <label class="field">
                    Nome da Instância (Evolution API)
                    <input
                      type="text"
                      [(ngModel)]="card.instanceName"
                      name="waInstanceName"
                      placeholder="Ex.: clinica-horizonte"
                    />
                  </label>
                }
              }

              @if (showsSecretField(card)) {
                <label class="field">
                  <span>
                    {{ dynamicSecretFieldLabel(card) }}
                    @if (card.hasSecrets) {
                      <span class="secret-saved-pill">Credencial salva</span>
                    }
                  </span>
                  <input
                    type="password"
                    [(ngModel)]="card.secretFieldValue"
                    [name]="'sec-' + card.integrationType"
                    [placeholder]="card.secretPlaceholder"
                    autocomplete="new-password"
                  />
                </label>

                <label class="byoc-terms-check">
                  <input type="checkbox" [(ngModel)]="card.termsAccepted" [name]="'terms-' + card.integrationType" />
                  <span>Declaro que a clínica é titular desta conta/credencial e assume os custos do provedor (BYOC).</span>
                </label>
              }

              @if (card.lastTestMessage && (card.integrationType !== 'WHATSAPP' || !testMessageFeedback())) {
                <div class="test-feedback" [class.ok]="card.lastTestStatus === 'SUCCESS'" [class.fail]="card.lastTestStatus !== 'SUCCESS'">
                  <strong>{{ card.lastTestStatus === 'SUCCESS' ? 'Conexão OK:' : 'Atenção:' }}</strong>
                  {{ card.lastTestMessage }}
                </div>
              }

              <div class="card-actions">
                <button
                  type="button"
                  class="button secondary compact"
                  [disabled]="card.testing || card.saving"
                  (click)="testCard(card)"
                >
                  {{ card.testing ? 'Testando...' : 'Testar conexão' }}
                </button>
                <button
                  type="button"
                  class="button primary compact"
                  [disabled]="card.saving"
                  (click)="saveCard(card)"
                >
                  {{ card.saving ? 'Salvando...' : 'Salvar configuração' }}
                </button>
              </div>
            </div>
          </article>
        }
      </div>
    }

    <!-- Seção SNCR / Talonários (RDC 873/2024) -->
    <section class="settings-card sncr-card">
      <div class="card-header-row">
        <div>
          <h2>Numeração SNCR / Talonários Oficiais (RDC 873/2024)</h2>
          <p class="section-desc">
            Cadastre faixas de numeração autorizadas pela Vigilância Sanitária para alocação automática em Notificações A, B1, B2 e C2.
          </p>
        </div>
      </div>

      <form class="sncr-form" (ngSubmit)="createSncrBatch()">
        <label class="field">
          Tipo de Receituário
          <select [(ngModel)]="newBatch.prescriptionType" name="sncrType">
            <option value="NOTIFICATION_B1">Notificação B1 (Azul)</option>
            <option value="NOTIFICATION_B2">Notificação B2 (Azul)</option>
            <option value="NOTIFICATION_A">Notificação A (Amarela)</option>
            <option value="SPECIAL_RETINOID_C2">Especial Retinoide C2</option>
          </select>
        </label>

        <label class="field">
          Série
          <input type="text" [(ngModel)]="newBatch.series" name="sncrSeries" placeholder="Ex.: SP01" maxlength="20" />
        </label>

        <label class="field">
          Número Inicial *
          <input type="number" [(ngModel)]="newBatch.startNumber" name="sncrStart" min="1" required />
        </label>

        <label class="field">
          Número Final *
          <input type="number" [(ngModel)]="newBatch.endNumber" name="sncrEnd" min="1" required />
        </label>

        <button type="submit" class="button primary" style="white-space: nowrap; min-height: 44px;" [disabled]="creatingBatch()">
          <app-icon [name]="'plus'" [size]="16" />
          {{ creatingBatch() ? 'Cadastrando...' : 'Cadastrar Talonário' }}
        </button>
      </form>

      @if (batches().length === 0) {
        <p class="empty-note">Nenhum lote SNCR cadastrado. Sem lote ativo, o médico informa o número do talonário manualmente.</p>
      } @else {
        <div class="sncr-table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Receituário</th>
                <th>Série</th>
                <th>Faixa</th>
                <th>Próximo</th>
                <th>Disponíveis</th>
                <th>Status</th>
                <th>Ação</th>
              </tr>
            </thead>
            <tbody>
              @for (batch of batches(); track batch.id) {
                <tr>
                  <td><strong>{{ formatPrescriptionType(batch.prescriptionType) }}</strong></td>
                  <td>{{ batch.series || '—' }}</td>
                  <td>{{ batch.startNumber }} – {{ batch.endNumber }}</td>
                  <td><code>{{ batch.nextNumber }}</code></td>
                  <td>{{ batch.remainingCount }}</td>
                  <td>
                    <span class="badge" [class.status-1]="batch.active" [class.status-3]="!batch.active">
                      {{ batch.active ? 'Ativo' : 'Inativo' }}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      class="button compact"
                      (click)="toggleBatch(batch)"
                    >
                      {{ batch.active ? 'Pausar' : 'Ativar' }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styles: [`
    .byoc-banner {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      padding: 16px;
      background: #f0fdfa;
      border: 1px solid #99f6e4;
      border-radius: 10px;
      margin-bottom: 20px;
      color: #134e4a;
      font-size: 13px;
    }
    .byoc-banner p {
      margin: 4px 0 0;
      line-height: 1.5;
    }
    .integrations-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 18px;
      margin-bottom: 24px;
    }
    @media (max-width: 820px) {
      .integrations-grid {
        grid-template-columns: 1fr;
      }
    }
    .integration-card {
      display: flex;
      flex-direction: column;
    }
    .integration-card-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
      margin-bottom: 14px;
    }
    .integration-card-head h3 {
      margin: 0;
      font-size: 16px;
    }
    .integration-form {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .integration-form .field {
      margin-bottom: 0;
    }
    .two-cols {
      display: grid;
      grid-template-columns: 1fr;
      gap: 10px;
      align-items: center;
    }
    .toggle-field {
      padding-bottom: 0;
      white-space: nowrap;
    }
    @media (max-width: 700px) {
      .two-cols {
        grid-template-columns: 1fr;
      }
      .toggle-field {
        padding-bottom: 0;
      }
    }
    .secret-saved-pill {
      display: inline-block;
      margin-left: 6px;
      padding: 1px 7px;
      border-radius: 999px;
      background: #dcfce7;
      color: #166534;
      font-size: 11px;
      font-weight: 600;
    }
    .byoc-terms-check {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      font-size: 12px;
      color: var(--muted);
      line-height: 1.4;
    }
    .wa-mode-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      margin-bottom: 6px;
    }
    @media (max-width: 640px) {
      .wa-mode-grid {
        grid-template-columns: 1fr;
      }
    }
    .wa-mode-option {
      text-align: left;
      border: 1px solid var(--line);
      background: #fff;
      border-radius: 10px;
      padding: 10px 11px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 6px;
      transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
    }
    .wa-mode-option:hover {
      border-color: var(--primary);
    }
    .wa-mode-option.is-selected {
      border: 2px solid var(--primary);
      background: #f0f9f6;
      box-shadow: 0 2px 8px rgba(23, 102, 91, 0.1);
    }
    .wa-mode-top {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 4px;
    }
    .wa-mode-top strong {
      font-size: 13px;
      color: var(--ink);
    }
    .wa-mode-option small {
      font-size: 11px;
      color: var(--muted);
      line-height: 1.35;
    }
    .wa-pill {
      display: inline-block;
      font-size: 10px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
      background: #eef2f1;
      color: var(--muted);
    }
    .wa-pill-pro {
      background: #d1fae5;
      color: #065f46;
    }
    .wa-pill-free {
      background: #e0f2fe;
      color: #0369a1;
    }
    .wa-pill-qr {
      background: #fef3c7;
      color: #92400e;
    }
    .wa-quota-wrap {
      margin-top: 10px;
      padding-top: 10px;
      border-top: 1px dashed #6ee7b7;
    }
    .wa-quota-header {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      margin-bottom: 5px;
    }
    .wa-quota-bar {
      width: 100%;
      height: 8px;
      background: #d1fae5;
      border-radius: 999px;
      overflow: hidden;
    }
    .wa-quota-fill {
      height: 100%;
      background: #059669;
      border-radius: 999px;
      transition: width 0.25s ease;
    }
    .wa-quota-fill.is-warn {
      background: #d97706;
    }
    .wa-quota-fill.is-full {
      background: #dc2626;
    }
    .wa-qr-box {
      background: #f8fafc;
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .wa-qr-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
    }
    .wa-qr-head strong {
      display: block;
      font-size: 13px;
    }
    .wa-qr-head p {
      margin: 2px 0 0;
      font-size: 12px;
      color: var(--muted);
    }
    .wa-qr-connected {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      border-radius: 8px;
      padding: 10px 12px;
      flex-wrap: wrap;
    }
    .wa-qr-connected strong {
      display: block;
      font-size: 13px;
      color: #065f46;
    }
    .wa-qr-connected small {
      font-size: 11px;
      color: #047857;
    }
    .wa-qr-scan-area {
      display: flex;
      gap: 14px;
      align-items: center;
      flex-wrap: wrap;
    }
    .wa-qr-img {
      width: 170px;
      height: 170px;
      border-radius: 10px;
      border: 1px solid var(--line);
      background: #fff;
      padding: 6px;
    }
    .wa-qr-steps {
      flex: 1;
      min-width: 190px;
      font-size: 12px;
    }
    .wa-qr-steps ol {
      margin: 8px 0 10px;
      padding-left: 18px;
      line-height: 1.5;
      color: var(--ink);
    }
    .wa-qr-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .wa-qr-empty p {
      margin: 0 0 10px;
      font-size: 12px;
      color: var(--muted);
    }
    .wa-test-send-box {
      background: #f8fafc;
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .wa-test-send-row {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .wa-test-send-row input {
      flex: 1;
    }
    .wa-managed-box {
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      border-radius: 10px;
      padding: 12px 14px;
      font-size: 12px;
      color: #065f46;
    }
    .wa-managed-box strong {
      display: block;
      margin-bottom: 6px;
      font-size: 13px;
    }
    .wa-managed-box ul {
      margin: 0;
      padding-left: 18px;
      line-height: 1.5;
    }
    .wa-simple-box {
      background: #f8fafc;
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 12px 14px;
      font-size: 12px;
      color: var(--ink);
    }
    .wa-simple-box strong {
      display: block;
      margin-bottom: 4px;
      font-size: 13px;
    }
    .wa-simple-box p {
      margin: 0;
      color: var(--muted);
      line-height: 1.45;
    }
    .test-feedback {
      padding: 8px 10px;
      border-radius: 6px;
      font-size: 12px;
    }
    .test-feedback.ok {
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
    }
    .test-feedback.fail {
      background: #fef2f2;
      color: #991b1b;
      border: 1px solid #fecaca;
    }
    .card-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: auto;
      padding-top: 8px;
    }
    .card-actions .button {
      white-space: nowrap;
    }
    .sncr-form {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 12px;
      align-items: end;
      margin: 16px 0;
    }
    .sncr-form .field {
      margin-bottom: 0;
    }
    .sncr-form > button {
      height: 44px;
      min-height: 44px;
    }
    .sncr-table-wrap {
      overflow-x: auto;
    }
    .empty-note {
      color: var(--muted);
      font-size: 13px;
      margin: 8px 0 0;
    }
  `]
})
export class IntegrationsSettingsPanelComponent implements OnInit, OnDestroy {
  private readonly service = inject(IntegrationsSettingsService);
  private readonly toast = inject(ToastService);

  readonly loading = signal(false);
  readonly cards = signal<IntegrationCardForm[]>([]);
  readonly batches = signal<SncrBatchResponseDto[]>([]);
  readonly creatingBatch = signal(false);
  readonly waStatus = signal<WhatsAppSelfServiceStatusDto | null>(null);
  readonly qrBusy = signal(false);
  readonly metaConnecting = signal(false);
  readonly testPhone = signal('');
  readonly sendingTest = signal(false);
  readonly testMessageFeedback = signal<WhatsAppTestMessageResultDto | null>(null);

  private qrPollTimer: ReturnType<typeof setInterval> | null = null;

  newBatch: CreateSncrBatchRequestDto = {
    prescriptionType: 'NOTIFICATION_B1',
    series: '',
    startNumber: 1,
    endNumber: 50,
    notes: ''
  };

  ngOnInit(): void {
    this.loadAll();
  }

  ngOnDestroy(): void {
    this.stopQrPolling();
  }

  loadAll(): void {
    this.loading.set(true);
    this.service.listIntegrations().subscribe({
      next: (items) => {
        this.loading.set(false);
        // Módulo NFS-e temporariamente inativado na interface
        this.cards.set(items.filter((item) => item.integrationType !== 'NFSE').map((item) => this.toCardForm(item)));
      },
      error: () => {
        this.loading.set(false);
        this.toast.show('Erro ao carregar configurações de integrações.');
      }
    });

    this.refreshWhatsappStatus();

    this.service.listSncrBatches().subscribe({
      next: (list) => this.batches.set(list),
      error: () => {}
    });
  }

  refreshWhatsappStatus(): void {
    this.service.getWhatsappStatus().subscribe({
      next: (status) => {
        this.waStatus.set(status);
        this.applyWhatsappStatusToCard(status);
        this.syncQrPolling(status);
      },
      error: () => {}
    });
  }

  whatsappMode(card: IntegrationCardForm): 'META_OFFICIAL' | 'EVOLUTION' {
    if (card.providerCode === 'META_CLOUD_API' || card.providerCode === 'META_CLOUD') {
      return 'META_OFFICIAL';
    }
    return 'EVOLUTION';
  }

  selectWhatsappMode(card: IntegrationCardForm, mode: 'META_OFFICIAL' | 'EVOLUTION'): void {
    this.testMessageFeedback.set(null);
    if (mode === 'META_OFFICIAL') {
      card.providerCode = 'META_CLOUD_API';
      card.environment = 'PRODUCTION';
    } else if (card.providerCode === 'META_CLOUD_API' || card.providerCode === 'META_CLOUD' || card.providerCode === 'ORDARIO_MANAGED' || card.providerCode === 'WA_ME') {
      card.providerCode = 'ORDARIO_QR';
      card.environment = 'PRODUCTION';
      card.enabled = this.waStatus()?.qrSession?.connectionState === 'CONNECTED';
    }
    this.cards.update((list) => [...list]);
  }

  selectEvolutionSubmode(card: IntegrationCardForm, provider: 'ORDARIO_QR' | 'EVOLUTION_API'): void {
    this.testMessageFeedback.set(null);
    card.providerCode = provider;
    card.environment = 'PRODUCTION';
    if (provider === 'ORDARIO_QR') {
      card.enabled = this.waStatus()?.qrSession?.connectionState === 'CONNECTED';
    }
    this.cards.update((list) => [...list]);
  }

  isZeroConfigWhatsapp(card: IntegrationCardForm): boolean {
    return card.integrationType === 'WHATSAPP' && card.providerCode === 'ORDARIO_QR';
  }

  async connectMetaEmbeddedSignup(card: IntegrationCardForm): Promise<void> {
    const st = this.waStatus();
    if (!st?.metaEmbeddedSignupConfigured || !st.metaAppId || !st.metaEmbeddedSignupConfigId) {
      this.toast.show('Login com Facebook (Meta Tech Provider) ainda não configurado no servidor.');
      return;
    }

    this.metaConnecting.set(true);
    try {
      await this.loadFacebookSdk(st.metaAppId);
      const win = window as unknown as {
        FB?: {
          login: (
            cb: (resp: { authResponse?: { code?: string } }) => void,
            opts: Record<string, unknown>
          ) => void;
        };
      };
      if (!win.FB) {
        throw new Error('SDK do Facebook não carregado.');
      }

      let wabaId = '';
      let phoneNumberId = '';
      const sessionListener = (event: MessageEvent) => {
        if (event.origin !== 'https://www.facebook.com' && event.origin !== 'https://web.facebook.com') {
          return;
        }
        try {
          const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
          if (data?.type === 'WA_EMBEDDED_SIGNUP' && data?.event === 'FINISH') {
            wabaId = data.data?.waba_id || wabaId;
            phoneNumberId = data.data?.phone_number_id || phoneNumberId;
          }
        } catch {
          // ignore non-JSON messages
        }
      };
      window.addEventListener('message', sessionListener);

      win.FB.login(
        (response) => {
          window.removeEventListener('message', sessionListener);
          const code = response?.authResponse?.code;
          if (!code || !wabaId || !phoneNumberId) {
            this.metaConnecting.set(false);
            this.toast.show('Conexão com Facebook cancelada ou incompleta.');
            return;
          }
          this.service
            .completeMetaEmbeddedSignup({
              code,
              wabaId,
              phoneNumberId,
              termsAccepted: true
            })
            .subscribe({
              next: (updated) => {
                this.metaConnecting.set(false);
                this.waStatus.set(updated);
                card.providerCode = 'META_CLOUD_API';
                card.enabled = true;
                card.environment = 'PRODUCTION';
                card.termsAccepted = true;
                card.publicFieldValue = phoneNumberId;
                this.cards.update((list) => [...list]);
                this.toast.show('WhatsApp Oficial da Meta conectado com sucesso!');
              },
              error: (err) => {
                this.metaConnecting.set(false);
                this.toast.show(err?.error?.detail || 'Falha ao concluir conexão com a Meta.');
              }
            });
        },
        {
          config_id: st.metaEmbeddedSignupConfigId,
          response_type: 'code',
          override_default_response_type: true,
          extras: { setup: {}, featureType: '', sessionInfoVersion: '3' }
        }
      );
    } catch (err: unknown) {
      this.metaConnecting.set(false);
      this.toast.show(err instanceof Error ? err.message : 'Erro ao abrir login do Facebook.');
    }
  }

  private loadFacebookSdk(appId: string): Promise<void> {
    const win = window as unknown as {
      FB?: { init: (cfg: Record<string, unknown>) => void };
      fbAsyncInit?: () => void;
    };
    if (win.FB) {
      win.FB.init({ appId, autoLogAppEvents: true, xfbml: true, version: 'v21.0' });
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      win.fbAsyncInit = () => {
        win.FB?.init({ appId, autoLogAppEvents: true, xfbml: true, version: 'v21.0' });
        resolve();
      };
      const script = document.createElement('script');
      script.src = 'https://connect.facebook.net/pt_BR/sdk.js';
      script.async = true;
      script.defer = true;
      script.onerror = () => reject(new Error('Não foi possível carregar o SDK do Facebook.'));
      document.body.appendChild(script);
    });
  }

  showsEnvironment(card: IntegrationCardForm): boolean {
    if (this.isZeroConfigWhatsapp(card)) return false;
    if (card.integrationType === 'ICP_SIGNATURE'
      && (card.providerCode === 'A1_PFX' || card.providerCode === 'SANDBOX_PADES')) {
      return false;
    }
    if (card.integrationType === 'EMAIL' && card.providerCode === 'SANDBOX') {
      return false;
    }
    return true;
  }

  showsPublicField(card: IntegrationCardForm): boolean {
    if (this.isZeroConfigWhatsapp(card)) return false;
    if (card.integrationType === 'ICP_SIGNATURE'
      && (card.providerCode === 'A1_PFX' || card.providerCode === 'SANDBOX_PADES')) {
      return false;
    }
    if (card.integrationType === 'EMAIL' && card.providerCode === 'SANDBOX') {
      return false;
    }
    return true;
  }

  showsSecretField(card: IntegrationCardForm): boolean {
    if (this.isZeroConfigWhatsapp(card)) return false;
    if (card.integrationType === 'ICP_SIGNATURE'
      && (card.providerCode === 'A1_PFX' || card.providerCode === 'SANDBOX_PADES')) {
      return false;
    }
    if (card.integrationType === 'EMAIL' && card.providerCode === 'SANDBOX') {
      return false;
    }
    return true;
  }

  dynamicPublicFieldLabel(card: IntegrationCardForm): string {
    if (card.integrationType === 'WHATSAPP') {
      if (card.providerCode === 'META_CLOUD_API' || card.providerCode === 'META_CLOUD') {
        return 'Phone Number ID (Meta)';
      }
      if (card.providerCode === 'EVOLUTION_API') {
        return 'URL Base da Evolution API';
      }
      if (card.providerCode === 'Z_API') {
        return 'URL Base / Instância Z-API';
      }
    }
    return card.publicFieldLabel;
  }

  dynamicPublicFieldPlaceholder(card: IntegrationCardForm): string {
    if (card.integrationType === 'EMAIL') return 'Ex.: Clínica Horizonte';
    if (card.integrationType === 'NFSE') return 'Ex.: 123456-7';
    if (card.integrationType === 'WHATSAPP') {
      if (card.providerCode === 'META_CLOUD_API' || card.providerCode === 'META_CLOUD') return 'Ex.: 104928374651234';
      return 'Ex.: https://api.seudominio.com.br';
    }
    if (card.integrationType === 'ICP_SIGNATURE') return 'Informe o Client ID da aplicação';
    return 'Informe o identificador';
  }

  dynamicSecretFieldLabel(card: IntegrationCardForm): string {
    if (card.integrationType === 'EMAIL') {
      return card.providerCode === 'RESEND' ? 'API Key (Resend)' : 'Senha SMTP / App Password';
    }
    return card.secretFieldLabel;
  }

  effectiveSecretKey(card: IntegrationCardForm): string {
    if (card.integrationType === 'EMAIL') {
      return card.providerCode === 'RESEND' ? 'apiKey' : 'smtpPassword';
    }
    return card.secretFieldKey;
  }

  onProviderChanged(card: IntegrationCardForm): void {
    card.lastTestStatus = null;
    card.lastTestMessage = null;
    if (card.integrationType === 'ICP_SIGNATURE' && card.providerCode === 'A1_PFX') {
      card.environment = 'PRODUCTION';
    } else if ((card.integrationType === 'ICP_SIGNATURE' && card.providerCode === 'SANDBOX_PADES')
      || (card.integrationType === 'EMAIL' && card.providerCode === 'SANDBOX')) {
      card.environment = 'SANDBOX';
    }
    this.cards.update((list) => [...list]);
  }

  formatQrState(state?: string | null): string {
    switch (state) {
      case 'CONNECTED':
        return 'Conectado';
      case 'QRCODE':
        return 'Aguardando leitura';
      default:
        return 'Desconectado';
    }
  }

  connectWhatsappQr(): void {
    this.qrBusy.set(true);
    this.testMessageFeedback.set(null);
    this.clearWhatsappLastTestFeedback();
    this.service.connectWhatsappQr().subscribe({
      next: (status) => {
        this.qrBusy.set(false);
        this.waStatus.set(status);
        this.applyWhatsappStatusToCard(status);
        this.syncQrPolling(status);
        this.toast.show('QR Code gerado. Escaneie com o WhatsApp da clínica.');
      },
      error: (err) => {
        this.qrBusy.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao gerar QR Code.');
      }
    });
  }

  simulateWhatsappQrScan(): void {
    this.qrBusy.set(true);
    this.service.simulateWhatsappQrScan().subscribe({
      next: (status) => {
        this.qrBusy.set(false);
        this.waStatus.set(status);
        this.applyWhatsappStatusToCard(status);
        this.stopQrPolling();
        this.toast.show('WhatsApp conectado em modo homologação!');
      },
      error: (err) => {
        this.qrBusy.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao simular leitura do QR Code.');
      }
    });
  }

  disconnectWhatsappQr(): void {
    this.qrBusy.set(true);
    this.testMessageFeedback.set(null);
    this.clearWhatsappLastTestFeedback();
    this.service.disconnectWhatsappQr().subscribe({
      next: (status) => {
        this.qrBusy.set(false);
        this.waStatus.set(status);
        this.applyWhatsappStatusToCard(status);
        this.stopQrPolling();
        this.toast.show('Sessão QR Code desconectada.');
      },
      error: (err) => {
        this.qrBusy.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao desconectar sessão.');
      }
    });
  }

  sendWhatsappTestMessage(): void {
    const phone = this.testPhone().trim();
    if (!phone) {
      this.toast.show('Informe um número de WhatsApp para enviar o teste.');
      return;
    }
    this.sendingTest.set(true);
    this.testMessageFeedback.set(null);
    this.service.sendWhatsappTestMessage({ phone }).subscribe({
      next: (res) => {
        this.sendingTest.set(false);
        this.testMessageFeedback.set(res);
        this.updateWhatsappLastTestFeedback(res.ok ? 'SUCCESS' : 'FAILED', res.message);
        if (res.quota) {
          this.waStatus.update((prev) => (prev ? { ...prev, quota: res.quota! } : prev));
        }
        this.toast.show(res.message);
      },
      error: (err) => {
        this.sendingTest.set(false);
        const msg = err?.error?.detail || 'Falha ao enviar mensagem de teste.';
        this.updateWhatsappLastTestFeedback('FAILED', msg);
        this.testMessageFeedback.set({
          ok: false,
          providerCode: 'WHATSAPP',
          status: 'FAILED',
          message: msg,
          testedAt: new Date().toISOString()
        });
        this.toast.show(msg);
      }
    });
  }

  private clearWhatsappLastTestFeedback(): void {
    this.cards.update((list) =>
      list.map((c) => (c.integrationType === 'WHATSAPP' ? { ...c, lastTestStatus: null, lastTestMessage: null } : c))
    );
  }

  private updateWhatsappLastTestFeedback(status: string, message: string): void {
    this.cards.update((list) =>
      list.map((c) => (c.integrationType === 'WHATSAPP' ? { ...c, lastTestStatus: status, lastTestMessage: message } : c))
    );
  }

  private applyWhatsappStatusToCard(status: WhatsAppSelfServiceStatusDto): void {
    this.cards.update((list) =>
      list.map((c) => {
        if (c.integrationType !== 'WHATSAPP') return c;
        return {
          ...c,
          displayName: c.displayName || status.displayName || '',
          receptionWhatsapp: c.receptionWhatsapp || status.receptionWhatsapp || '',
          enabled: status.providerCode === c.providerCode ? status.enabled : c.enabled
        };
      })
    );
  }

  private syncQrPolling(status: WhatsAppSelfServiceStatusDto): void {
    if (status.qrSession?.connectionState === 'QRCODE' && !status.qrSession.simulatedMode) {
      if (!this.qrPollTimer) {
        this.qrPollTimer = setInterval(() => this.refreshWhatsappStatus(), 5000);
      }
    } else {
      this.stopQrPolling();
    }
  }

  private stopQrPolling(): void {
    if (this.qrPollTimer) {
      clearInterval(this.qrPollTimer);
      this.qrPollTimer = null;
    }
  }

  saveCard(card: IntegrationCardForm): void {
    card.saving = true;
    const publicConfig: Record<string, unknown> = {};
    if (this.showsPublicField(card) && card.publicFieldValue.trim()) {
      publicConfig[card.publicFieldKey] = card.publicFieldValue.trim();
    }
    if (card.integrationType === 'EMAIL' && card.providerCode !== 'SANDBOX') {
      if (card.fromEmail?.trim()) publicConfig['fromEmail'] = card.fromEmail.trim();
      if (card.providerCode === 'SMTP') {
        if (card.smtpHost?.trim()) publicConfig['smtpHost'] = card.smtpHost.trim();
        if (card.smtpPort?.trim()) publicConfig['smtpPort'] = card.smtpPort.trim();
        if (card.smtpUsername?.trim()) publicConfig['smtpUsername'] = card.smtpUsername.trim();
        publicConfig['smtpStartTls'] = card.smtpStartTls ?? true;
      }
    }
    if (card.integrationType === 'WHATSAPP') {
      if (card.providerCode === 'ORDARIO_MANAGED') {
        if (card.displayName?.trim()) publicConfig['displayName'] = card.displayName.trim();
        if (card.receptionWhatsapp?.trim()) publicConfig['receptionWhatsapp'] = card.receptionWhatsapp.trim();
      } else if (!this.isZeroConfigWhatsapp(card)) {
        if (card.providerCode === 'META_CLOUD_API' || card.providerCode === 'META_CLOUD') {
          if (card.templateDocument?.trim()) publicConfig['templateDocument'] = card.templateDocument.trim();
          if (card.templateConfirmation?.trim()) publicConfig['templateConfirmation'] = card.templateConfirmation.trim();
          if (card.templateReturn?.trim()) publicConfig['templateReturn'] = card.templateReturn.trim();
        } else if (card.providerCode === 'EVOLUTION_API') {
          if (card.instanceName?.trim()) publicConfig['instanceName'] = card.instanceName.trim();
        }
      }
    }
    const secrets: Record<string, string> = {};
    const secretKey = this.effectiveSecretKey(card);
    if (this.showsSecretField(card) && card.secretFieldValue.trim() && !card.secretFieldValue.trim().startsWith('••••')) {
      secrets[secretKey] = card.secretFieldValue.trim();
    }

    const billingOwner = 'CLINIC_BYOC';

    const environment: IntegrationEnvironment = (card.integrationType === 'ICP_SIGNATURE' && card.providerCode === 'A1_PFX')
      ? 'PRODUCTION'
      : ((card.integrationType === 'ICP_SIGNATURE' && card.providerCode === 'SANDBOX_PADES')
        || (card.integrationType === 'EMAIL' && card.providerCode === 'SANDBOX'))
        ? 'SANDBOX'
        : card.environment;

    this.service.upsertIntegration(card.integrationType, {
      billingOwner,
      providerCode: card.providerCode,
      enabled: card.enabled,
      environment,
      publicConfig,
      secrets,
      termsAccepted: card.termsAccepted
    }).subscribe({
      next: (saved) => {
        card.saving = false;
        card.environment = saved.environment;
        card.hasSecrets = saved.hasSecrets;
        card.termsAccepted = saved.termsAccepted;
        card.secretFieldValue = '';
        card.secretPlaceholder = saved.maskedSecrets[secretKey] || card.secretPlaceholder;
        this.cards.update((list) => [...list]);
        this.toast.show(`Configuração de ${card.title} salva.`);
        if (card.integrationType === 'WHATSAPP') {
          this.refreshWhatsappStatus();
        }
      },
      error: (err) => {
        card.saving = false;
        this.cards.update((list) => [...list]);
        this.toast.show(err?.error?.detail || 'Erro ao salvar configuração.');
      }
    });
  }

  testCard(card: IntegrationCardForm): void {
    card.testing = true;
    this.cards.update((list) => [...list]);
    this.service.testIntegration(card.integrationType).subscribe({
      next: (res) => {
        card.testing = false;
        card.lastTestStatus = res.status;
        card.lastTestMessage = res.message;
        this.cards.update((list) => [...list]);
        this.toast.show(res.message);
      },
      error: (err) => {
        card.testing = false;
        card.lastTestStatus = 'FAILED';
        card.lastTestMessage = err?.error?.detail || 'Falha ao testar conexão.';
        this.cards.update((list) => [...list]);
        this.toast.show(card.lastTestMessage || 'Falha ao testar conexão.');
      }
    });
  }

  createSncrBatch(): void {
    this.creatingBatch.set(true);
    this.service.createSncrBatch(this.newBatch).subscribe({
      next: (created) => {
        this.creatingBatch.set(false);
        this.batches.update((list) => [created, ...list]);
        this.toast.show('Talonário SNCR cadastrado com sucesso.');
      },
      error: (err) => {
        this.creatingBatch.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao cadastrar talonário SNCR.');
      }
    });
  }

  toggleBatch(batch: SncrBatchResponseDto): void {
    this.service.toggleSncrBatch(batch.id, !batch.active).subscribe({
      next: (updated) => {
        this.batches.update((list) => list.map((b) => (b.id === updated.id ? updated : b)));
        this.toast.show(updated.active ? 'Lote SNCR ativado.' : 'Lote SNCR pausado.');
      },
      error: (err) => {
        this.toast.show(err?.error?.detail || 'Erro ao atualizar lote SNCR.');
      }
    });
  }

  formatPrescriptionType(type: PrescriptionType): string {
    switch (type) {
      case 'NOTIFICATION_A':
        return 'Notificação A';
      case 'NOTIFICATION_B1':
        return 'Notificação B1';
      case 'NOTIFICATION_B2':
        return 'Notificação B2';
      case 'SPECIAL_RETINOID_C2':
        return 'Lista C2 (Retinoide)';
      default:
        return type;
    }
  }

  private toCardForm(dto: IntegrationConfigResponseDto): IntegrationCardForm {
    const meta = this.cardMeta(dto.integrationType);
    const pubVal = dto.publicConfig?.[meta.publicFieldKey];
    const maskedVal = dto.maskedSecrets?.[meta.secretFieldKey];

    return {
      integrationType: dto.integrationType,
      title: meta.title,
      description: meta.description,
      providerOptions: meta.providerOptions,
      providerCode: dto.providerCode,
      enabled: dto.enabled,
      environment: dto.environment,
      termsAccepted: dto.termsAccepted,
      hasSecrets: dto.hasSecrets,
      lastTestStatus: dto.lastTestStatus,
      lastTestMessage: dto.lastTestMessage,
      publicFieldLabel: meta.publicFieldLabel,
      publicFieldKey: meta.publicFieldKey,
      publicFieldValue: typeof pubVal === 'string' ? pubVal : '',
      secretFieldLabel: meta.secretFieldLabel,
      secretFieldKey: meta.secretFieldKey,
      secretFieldValue: '',
      secretPlaceholder: maskedVal || meta.defaultSecretPlaceholder,
      fromEmail: typeof dto.publicConfig?.['fromEmail'] === 'string' ? String(dto.publicConfig['fromEmail']) : '',
      smtpHost: typeof dto.publicConfig?.['smtpHost'] === 'string' ? String(dto.publicConfig['smtpHost']) : '',
      smtpPort: typeof dto.publicConfig?.['smtpPort'] === 'string' ? String(dto.publicConfig['smtpPort']) : '587',
      smtpUsername: typeof dto.publicConfig?.['smtpUsername'] === 'string' ? String(dto.publicConfig['smtpUsername']) : '',
      smtpStartTls: dto.publicConfig?.['smtpStartTls'] !== false,
      templateDocument: typeof dto.publicConfig?.['templateDocument'] === 'string' ? String(dto.publicConfig['templateDocument']) : '',
      templateConfirmation: typeof dto.publicConfig?.['templateConfirmation'] === 'string' ? String(dto.publicConfig['templateConfirmation']) : '',
      templateReturn: typeof dto.publicConfig?.['templateReturn'] === 'string' ? String(dto.publicConfig['templateReturn']) : '',
      displayName: typeof dto.publicConfig?.['displayName'] === 'string' ? String(dto.publicConfig['displayName']) : '',
      receptionWhatsapp: typeof dto.publicConfig?.['receptionWhatsapp'] === 'string' ? String(dto.publicConfig['receptionWhatsapp']) : '',
      instanceName: typeof dto.publicConfig?.['instanceName'] === 'string' ? String(dto.publicConfig['instanceName']) : '',
      saving: false,
      testing: false
    };
  }

  private cardMeta(type: IntegrationType) {
    switch (type) {
      case 'ICP_SIGNATURE':
        return {
          title: 'Assinatura Digital ICP-Brasil',
          description: 'Assinatura PAdES em receitas, atestados e laudos.',
          providerOptions: [
            { code: 'A1_PFX', label: 'Certificado A1 por Médico (.pfx / .p12)' },
            { code: 'VIDAAS', label: 'Valid VIDaaS (Nuvem ICP-Brasil)' },
            { code: 'BIRD_ID', label: 'Soluti BirdID (Nuvem ICP-Brasil)' },
            { code: 'SAFE_ID', label: 'Safeweb SafeID (Nuvem ICP-Brasil)' },
            { code: 'SANDBOX_PADES', label: 'Sandbox PAdES (Homologação Local)' }
          ],
          publicFieldLabel: 'Client ID / Identificador do Aplicativo',
          publicFieldKey: 'clientId',
          secretFieldLabel: 'Client Secret / Token',
          secretFieldKey: 'clientSecret',
          defaultSecretPlaceholder: 'Informe o Client Secret (opcional em Sandbox)'
        };
      case 'WHATSAPP':
        return {
          title: 'WhatsApp (Mensageria & Documentos)',
          description: 'Lembretes, confirmações e envio de PDF/link seguro.',
          providerOptions: [
            { code: 'META_CLOUD_API', label: 'Meta Cloud API (Oficial + Templates HSM)' },
            { code: 'EVOLUTION_API', label: 'Evolution API (Não oficial)' }
          ],
          publicFieldLabel: 'URL Base / Phone Number ID',
          publicFieldKey: 'baseUrl',
          secretFieldLabel: 'API Key / Access Token',
          secretFieldKey: 'apiKey',
          defaultSecretPlaceholder: 'Informe a API Key ou Bearer Token'
        };
      case 'NFSE':
        return {
          title: 'Emissão Fiscal (NFS-e)',
          description: 'Emissão automática de Nota Fiscal de Serviços.',
          providerOptions: [
            { code: 'FOCUS_NFE', label: 'Focus NFe' }
          ],
          publicFieldLabel: 'CNPJ / Inscrição Municipal',
          publicFieldKey: 'municipalRegistration',
          secretFieldLabel: 'Token da API Fiscal',
          secretFieldKey: 'apiToken',
          defaultSecretPlaceholder: 'Informe o Token da API Fiscal'
        };
      case 'EMAIL':
        return {
          title: 'E-mail (SMTP / API)',
          description: 'Lembretes de consulta e envio de receitas/documentos por e-mail.',
          providerOptions: [
            { code: 'SANDBOX', label: 'Sandbox E-mail (Homologação Local)' },
            { code: 'SMTP', label: 'SMTP Próprio (Gmail, Outlook, SES, Locaweb)' },
            { code: 'RESEND', label: 'Resend API' }
          ],
          publicFieldLabel: 'Nome do Remetente',
          publicFieldKey: 'fromName',
          secretFieldLabel: 'Senha SMTP / API Key',
          secretFieldKey: 'smtpPassword',
          defaultSecretPlaceholder: 'Informe a senha SMTP (App Password) ou API Key'
        };
    }
  }
}
