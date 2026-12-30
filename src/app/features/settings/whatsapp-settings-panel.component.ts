import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogService } from '../../core/services/dialog.service';
import { ToastService } from '../../core/services/toast.service';
import { DrawerComponent } from '../../shared/components/drawer/drawer.component';
import { AiSchedulingService } from '../confirmations/services/ai-scheduling.service';
import {
  IntegrationConfigResponseDto,
  IntegrationEnvironment,
  IntegrationsSettingsService,
  WhatsAppSelfServiceStatusDto,
  WhatsAppTemplateButtonDto,
  WhatsAppTemplateDto,
  WhatsAppTemplatesOverviewDto,
  WhatsAppTestMessageResultDto
} from './integrations-settings.service';

@Component({
  selector: 'app-whatsapp-settings-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, DrawerComponent],
  template: `
    @if (loading()) {
      <section class="settings-card"><p>Carregando configurações do WhatsApp...</p></section>
    } @else {
      <div class="wa-workspace">
        @if (qrUiEnabled()) {
          <!-- 1. Seleção do Canal WhatsApp -->
          <section class="settings-card">
            <div class="card-header-row">
              <div>
                <h2>Canal WhatsApp da Clínica</h2>
                <p class="section-desc">
                  Escolha como a clínica envia confirmações de consulta, receitas, documentos e lembretes de retorno. O Ordário não cobra taxa por disparo.
                </p>
              </div>
              <span class="badge" [class.status-1]="enabled()" [class.status-3]="!enabled()">
                {{ enabled() ? 'Ativo' : 'Inativo' }}
              </span>
            </div>

            <div class="wa-mode-grid" role="radiogroup" aria-label="Modo de envio WhatsApp">
              <button
                type="button"
                class="wa-mode-option"
                [class.is-selected]="mode() === 'META_OFFICIAL'"
                (click)="selectMode('META_OFFICIAL')"
              >
                <div class="wa-mode-top">
                  <strong>API Oficial (Meta / Facebook Empresas)</strong>
                  <span class="wa-pill wa-pill-pro">Oficial</span>
                </div>
                <small>Conecte sua conta WhatsApp Business da Meta. Tarifas de mensagens da Meta são faturadas direto para a clínica.</small>
              </button>

              <button
                type="button"
                class="wa-mode-option"
                [class.is-selected]="mode() === 'EVOLUTION'"
                (click)="selectMode('EVOLUTION')"
              >
                <div class="wa-mode-top">
                  <strong>API Não Oficial (Evolution API)</strong>
                  <span class="wa-pill wa-pill-qr">QR Code</span>
                </div>
                <small>Escaneie o QR Code com o celular da clínica por conta e risco da clínica.</small>
              </button>
            </div>
          </section>
        }

        @if (mode() === 'META_OFFICIAL') {
          @if (managedAddonEnabled()) {
            <!-- Seletor Dual Oficial (Número do Ordário vs Número Próprio) -->
            <section class="settings-card">
              <div class="card-header-row">
                <div>
                  <h2>Canal Oficial WhatsApp</h2>
                  <p class="section-desc">
                    Alterne livremente entre o número oficial do Ordário (Add-on ativo) e o número próprio da clínica sem perder suas credenciais.
                  </p>
                </div>
              </div>

              <div class="wa-dual-grid" role="radiogroup" aria-label="Canal oficial WhatsApp">
                <button
                  type="button"
                  role="radio"
                  class="wa-dual-card"
                  [class.is-active]="isManagedActive()"
                  [attr.aria-checked]="isManagedActive()"
                  [disabled]="switchingMode() || (!isManagedActive() && !managedPlatformAvailable())"
                  (click)="!isManagedActive() && switchActiveMode('ORDARIO_MANAGED')"
                >
                  <div class="wa-mode-top">
                    <strong>WhatsApp Oficial do Ordário</strong>
                    @if (isManagedActive()) {
                      <span class="badge status-1">Em uso</span>
                    } @else {
                      <span class="wa-pill wa-pill-pro">Add-on ativo</span>
                    }
                  </div>
                  <p class="wa-dual-desc">
                    Pronto para uso sem configurar conta na Meta.
                    @if (waStatus()?.managedDisplayPhone) {
                      <br />Número de envio: <strong>{{ waStatus()?.managedDisplayName || 'Ordário' }} ({{ waStatus()?.managedDisplayPhone }})</strong>
                    }
                  </p>
                  <div class="wa-dual-foot">
                    @if (isManagedActive()) {
                      <span class="wa-dual-state is-selected">✓ Canal selecionado</span>
                    } @else if (managedPlatformAvailable()) {
                      <span class="wa-dual-state">Clique para usar este canal →</span>
                    } @else {
                      <span class="wa-dual-state is-muted">Aguardando ativação na plataforma</span>
                    }
                  </div>
                </button>

                <button
                  type="button"
                  role="radio"
                  class="wa-dual-card"
                  [class.is-active]="!isManagedActive()"
                  [attr.aria-checked]="!isManagedActive()"
                  [disabled]="switchingMode()"
                  (click)="isManagedActive() && switchActiveMode('META_CLOUD_API')"
                >
                  <div class="wa-mode-top">
                    <strong>Número Próprio da Clínica</strong>
                    @if (!isManagedActive() && ownMetaConnected()) {
                      <span class="badge status-1">Em uso</span>
                    } @else if (!isManagedActive()) {
                      <span class="badge status-2">Selecionado</span>
                    } @else if (ownMetaConnected()) {
                      <span class="badge status-1">Conectado</span>
                    } @else {
                      <span class="wa-pill">API Oficial Meta</span>
                    }
                  </div>
                  <p class="wa-dual-desc">
                    Use sua própria conta WhatsApp Business da Meta.
                    @if (ownMetaConnected()) {
                      <br /><small>Suas credenciais próprias estão salvas e prontas.</small>
                    }
                  </p>
                  <div class="wa-dual-foot">
                    @if (!isManagedActive()) {
                      <span class="wa-dual-state is-selected">✓ Canal selecionado · Configure abaixo</span>
                    } @else if (ownMetaConnected()) {
                      <span class="wa-dual-state">Clique para usar meu número próprio →</span>
                    } @else {
                      <span class="wa-dual-state">Clique para configurar abaixo →</span>
                    }
                  </div>
                </button>
              </div>

              @if (isManagedActive()) {
                <div class="wa-managed-panel">
                  <div class="wa-managed-row">
                    <label class="field" style="flex: 1; margin: 0;">
                      WhatsApp da Recepção (para onde o paciente é direcionado se responder texto livre)
                      <div style="display: flex; gap: 8px; margin-top: 6px;">
                        <input
                          type="text"
                          [(ngModel)]="receptionWhatsappValue"
                          name="waReceptionPhone"
                          placeholder="(41) 99999-8888"
                        />
                        <button
                          type="button"
                          class="button secondary compact"
                          [disabled]="switchingMode()"
                          (click)="switchActiveMode('ORDARIO_MANAGED')"
                        >
                          Salvar número
                        </button>
                      </div>
                    </label>
                  </div>

                  @if (waStatus()?.quota; as q) {
                    <div class="wa-quota-box" style="margin-top: 14px;">
                      <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px;">
                        <strong>Franquia mensal ({{ q.usageMonth }})</strong>
                        <span>{{ q.usedThisMonth }} / {{ q.monthlyLimit }} envios ({{ q.percentUsed }}%)</span>
                      </div>
                      <div class="wa-quota-track">
                        <div
                          class="wa-quota-fill"
                          [class.is-warn]="q.percentUsed >= 80 && q.percentUsed < 100"
                          [class.is-full]="q.percentUsed >= 100"
                          [style.width.%]="q.percentUsed > 100 ? 100 : q.percentUsed"
                        ></div>
                      </div>
                      @if (q.percentUsed >= 100) {
                        <small style="color: #b91c1c; display: block; margin-top: 6px;">
                          Franquia mensal atingida. Solicite créditos extras ou alterne para seu número próprio.
                        </small>
                      } @else if (q.percentUsed >= 80) {
                        <small style="color: #92400e; display: block; margin-top: 6px;">
                          Você atingiu {{ q.percentUsed }}% da franquia mensal.
                        </small>
                      }
                    </div>
                  }

                  <div class="wa-test-send-box">
                    <label class="field">
                      <span>Testar disparo real agora (WhatsApp Oficial do Ordário)</span>
                      <div class="wa-test-mode-switch" role="group" aria-label="Tipo de envio de teste">
                        <button
                          type="button"
                          class="wa-test-mode-pill"
                          [class.active]="testMode() === 'TEMPLATE'"
                          (click)="testMode.set('TEMPLATE')"
                        >
                          Template (fora da janela 24h)
                        </button>
                        <button
                          type="button"
                          class="wa-test-mode-pill"
                          [class.active]="testMode() === 'TEXT'"
                          (click)="testMode.set('TEXT')"
                        >
                          Mensagem simples (janela 24h)
                        </button>
                      </div>
                      @if (testMode() === 'TEXT') {
                        <textarea
                          rows="2"
                          class="wa-test-custom-msg"
                          [ngModel]="testCustomMessage()"
                          (ngModelChange)="testCustomMessage.set($event)"
                          name="waManagedTestCustomMsg"
                          placeholder="Mensagem personalizada opcional..."
                        ></textarea>
                      }
                      <div class="wa-test-send-row">
                        <input
                          type="text"
                          [ngModel]="testPhone()"
                          (ngModelChange)="testPhone.set($event)"
                          name="waManagedTestPhone"
                          placeholder="(11) 99999-8888"
                        />
                        <button
                          type="button"
                          class="button primary compact"
                          [disabled]="sendingTest()"
                          (click)="sendWhatsappTestMessage()"
                        >
                          {{ sendingTest() ? 'Enviando...' : 'Enviar teste' }}
                        </button>
                      </div>
                    </label>
                    @if (testMessageFeedback(); as fb) {
                      <div class="test-feedback" [class.ok]="fb.ok" [class.fail]="!fb.ok">
                        <strong>{{ fb.ok ? 'Sucesso:' : 'Falha:' }}</strong> {{ fb.message }}
                      </div>
                    }
                  </div>
                </div>
              }
            </section>
          } @else {
            <div class="wa-addon-promo">
              <span>Quer enviar confirmações e documentos sem precisar configurar conta na Meta? Solicite a ativação do <strong>Add-on WhatsApp Oficial do Ordário</strong> junto ao suporte.</span>
            </div>
          }

          @if (!isManagedActive()) {
          <!-- 2A. Conexão API Oficial da Meta -->
          <section class="settings-card">
            <div class="card-header-row">
              <div>
                <h2>Conexão API Oficial da Meta</h2>
                <p class="section-desc">
                  A conta WhatsApp Business (WABA) pertence à clínica e eventuais tarifas de conversas/templates são cobradas diretamente pela Meta.
                </p>
              </div>
              <div class="wa-header-controls">
                <span class="badge" [class.status-1]="metaConnected()" [class.status-3]="!metaConnected()">
                  {{ metaConnected() ? 'Conectado' : 'Não conectado' }}
                </span>
                <label class="wa-switch" title="Pausar ou ativar envios automáticos sem apagar suas credenciais">
                  <input type="checkbox" [(ngModel)]="enabledValue" name="waEnabled" />
                  <span class="wa-switch-track"></span>
                  <span class="wa-switch-label">{{ enabledValue ? 'Envios ativos' : 'Envios pausados' }}</span>
                </label>
              </div>
            </div>

            <div class="wa-terms-box">
              <label class="check-field">
                <input type="checkbox" [(ngModel)]="termsAcceptedValue" name="waTermsAccepted" />
                <span>Declaro que a clínica é titular desta conta Meta e assume eventuais tarifas cobradas diretamente pela Meta.</span>
              </label>
            </div>

            @if (waStatus()?.metaEmbeddedSignupConfigured) {
              <div class="wa-fb-box">
                <div>
                  <strong>Conexão rápida com Facebook para Empresas</strong>
                  <p>Autorize sua conta WhatsApp Business em poucos cliques sem precisar copiar tokens manualmente.</p>
                </div>
                <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                  <button
                    type="button"
                    class="button facebook-btn compact"
                    [disabled]="metaConnecting() || !termsAcceptedValue"
                    (click)="connectMetaEmbeddedSignup()"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M22.675 0h-21.35c-.732 0-1.325.593-1.325 1.325v21.351c0 .731.593 1.324 1.325 1.324h11.495v-9.294h-3.128v-3.622h3.128v-2.671c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12v9.293h6.116c.73 0 1.323-.593 1.323-1.325v-21.35c0-.732-.593-1.325-1.325-1.325z"/>
                    </svg>
                    {{
                      metaConnecting()
                        ? 'Conectando com Facebook...'
                        : metaConnected()
                          ? 'Reconectar com Facebook'
                          : 'Conectar com Facebook'
                    }}
                  </button>
                  @if (metaConnecting()) {
                    <button
                      type="button"
                      class="button secondary compact"
                      (click)="cancelMetaEmbeddedSignup()"
                    >
                      Cancelar
                    </button>
                  }
                  @if (metaConnected()) {
                    <button
                      type="button"
                      class="button secondary compact"
                      [disabled]="testing() || saving()"
                      (click)="testConnection()"
                    >
                      {{ testing() ? 'Testando...' : 'Testar conexão' }}
                    </button>
                    <small>
                      @if (waStatus()?.metaWabaId || wabaIdValue) {
                        WABA: <code>{{ waStatus()?.metaWabaId || wabaIdValue }}</code>
                      }
                      @if (waStatus()?.metaPhoneNumberId || phoneNumberIdValue) {
                        · Phone ID: <code>{{ waStatus()?.metaPhoneNumberId || phoneNumberIdValue }}</code>
                      }
                    </small>
                  }
                  @if (!termsAcceptedValue) {
                    <small class="wa-terms-hint">Marque a declaração de titularidade acima para liberar a conexão.</small>
                  }
                </div>
              </div>

              <details class="wa-advanced-box">
                <summary>Configuração manual (avançado) · Ambiente: {{ environmentValue === 'PRODUCTION' ? 'Produção' : 'Sandbox' }}</summary>
                <div class="wa-form-grid" style="margin-top: 12px;">
                  <label class="field">
                    WABA ID (WhatsApp Business Account)
                    <input
                      type="text"
                      [(ngModel)]="wabaIdValue"
                      name="waWabaId"
                      placeholder="Ex.: 109283746512345"
                    />
                  </label>

                  <label class="field">
                    Phone Number ID (Meta)
                    <input
                      type="text"
                      [(ngModel)]="phoneNumberIdValue"
                      name="waPhoneNumberId"
                      placeholder="Ex.: 104928374651234"
                    />
                  </label>

                  <label class="field">
                    <span>
                      Access Token (Meta Cloud API)
                      @if (hasSecrets()) {
                        <span class="secret-saved-pill">Credencial salva</span>
                      }
                    </span>
                    <input
                      type="password"
                      [(ngModel)]="accessTokenValue"
                      name="waAccessToken"
                      [placeholder]="secretPlaceholder()"
                      autocomplete="new-password"
                    />
                  </label>
                </div>

                <label class="field" style="margin-top: 6px; max-width: 280px;">
                  Ambiente
                  <select [(ngModel)]="environmentValue" name="waEnvironment">
                    <option value="PRODUCTION">Produção (disparos reais na Meta)</option>
                    <option value="SANDBOX">Sandbox (homologação local)</option>
                  </select>
                </label>

                <div class="wa-actions-bar">
                  <button type="button" class="button secondary compact" [disabled]="testing() || saving()" (click)="testConnection()">
                    {{ testing() ? 'Testando...' : 'Testar conexão' }}
                  </button>
                  <button type="button" class="button primary compact" [disabled]="saving() || !termsAcceptedValue" (click)="saveMetaConfig()">
                    {{ saving() ? 'Salvando...' : 'Salvar configuração' }}
                  </button>
                </div>
              </details>
            } @else {
              <div class="wa-form-grid">
                <label class="field">
                  WABA ID (WhatsApp Business Account)
                  <input
                    type="text"
                    [(ngModel)]="wabaIdValue"
                    name="waWabaId"
                    placeholder="Ex.: 109283746512345"
                  />
                </label>

                <label class="field">
                  Phone Number ID (Meta)
                  <input
                    type="text"
                    [(ngModel)]="phoneNumberIdValue"
                    name="waPhoneNumberId"
                    placeholder="Ex.: 104928374651234"
                  />
                </label>

                <label class="field">
                  <span>
                    Access Token (Meta Cloud API)
                    @if (hasSecrets()) {
                      <span class="secret-saved-pill">Credencial salva</span>
                    }
                  </span>
                  <input
                    type="password"
                    [(ngModel)]="accessTokenValue"
                    name="waAccessToken"
                    [placeholder]="secretPlaceholder()"
                    autocomplete="new-password"
                  />
                </label>
              </div>

              <details class="wa-advanced-box">
                <summary>Opções avançadas de homologação (Ambiente: {{ environmentValue === 'PRODUCTION' ? 'Produção' : 'Sandbox' }})</summary>
                <label class="field" style="margin-top: 10px; max-width: 280px;">
                  Ambiente
                  <select [(ngModel)]="environmentValue" name="waEnvironment">
                    <option value="PRODUCTION">Produção (disparos reais na Meta)</option>
                    <option value="SANDBOX">Sandbox (homologação local)</option>
                  </select>
                </label>
              </details>

              <div class="wa-actions-bar">
                <button type="button" class="button secondary compact" [disabled]="testing() || saving()" (click)="testConnection()">
                  {{ testing() ? 'Testando...' : 'Testar conexão' }}
                </button>
                <button type="button" class="button primary compact" [disabled]="saving() || !termsAcceptedValue" (click)="saveMetaConfig()">
                  {{ saving() ? 'Salvando...' : 'Salvar configuração' }}
                </button>
              </div>
            }

            @if (showMetaLastTestFeedback()) {
              <div class="test-feedback" [class.ok]="lastTestOk()" [class.fail]="!lastTestOk()">
                <strong>{{ lastTestOk() ? 'Conexão OK:' : 'Atenção:' }}</strong>
                {{ lastTestMessage() }}
              </div>
            }

            @if (metaConnected() && enabled()) {
              <div class="wa-test-send-box">
                <div class="wa-test-mode-switch" role="group" aria-label="Tipo de mensagem de teste">
                  <button
                    type="button"
                    class="wa-test-mode-pill"
                    [class.active]="testMode() === 'TEMPLATE'"
                    (click)="testMode.set('TEMPLATE')"
                  >
                    Template (fora da janela 24h)
                  </button>
                  <button
                    type="button"
                    class="wa-test-mode-pill"
                    [class.active]="testMode() === 'TEXT'"
                    (click)="testMode.set('TEXT')"
                  >
                    Mensagem simples (janela 24h)
                  </button>
                </div>
                <p class="wa-test-mode-hint">
                  @if (testMode() === 'TEMPLATE') {
                    Usa o template vinculado em Confirmação de Consulta (requer template aprovado pela Meta).
                  } @else {
                    A mensagem simples exige que o número destino tenha enviado uma mensagem para a clínica nas últimas 24h.
                  }
                </p>
                @if (testMode() === 'TEXT') {
                  <label class="field wa-test-custom-msg">
                    Mensagem de teste (opcional)
                    <input
                      type="text"
                      [ngModel]="testCustomMessage()"
                      (ngModelChange)="testCustomMessage.set($event)"
                      name="waTestCustomMessage"
                      placeholder="Mensagem opcional (deixe em branco para usar o texto padrão)"
                      autocomplete="off"
                    />
                  </label>
                }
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
          </section>
          }
        } @else {
          <!-- 2B. Evolution API (QR Code) -->
          <section class="settings-card">
            <div class="card-header-row">
              <div>
                <h2>Conexão via QR Code (Evolution API)</h2>
                <p class="section-desc">Conecte o WhatsApp da clínica escaneando o QR Code diretamente no aplicativo.</p>
              </div>
            </div>

            <div class="wa-warning-box">
              <strong>Aviso de responsabilidade (API não oficial):</strong> A Evolution API não é homologada pela Meta. A clínica assume integralmente os custos, a manutenção do número e o risco de eventual restrição ou banimento pelo WhatsApp.
            </div>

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
                  <button type="button" class="button secondary compact" [disabled]="qrBusy()" (click)="disconnectWhatsappQr()">
                    {{ qrBusy() ? 'Desconectando...' : 'Desconectar' }}
                  </button>
                </div>
              } @else if (waStatus()?.qrSession?.connectionState === 'QRCODE' && waStatus()?.qrSession?.qrCodeDataUrl) {
                <div class="wa-qr-scan-area">
                  <img class="wa-qr-img" [src]="waStatus()!.qrSession.qrCodeDataUrl!" alt="QR Code WhatsApp" />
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
                      <button type="button" class="button secondary compact" [disabled]="qrBusy()" (click)="refreshWhatsappStatus()">
                        Atualizar status
                      </button>
                      @if (waStatus()?.qrSession?.simulatedMode) {
                        <button type="button" class="button primary compact" [disabled]="qrBusy()" (click)="simulateWhatsappQrScan()">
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
                    <button type="button" class="button secondary compact" [disabled]="qrBusy()" (click)="refreshWhatsappStatus()">
                      Atualizar status
                    </button>
                    <button type="button" class="button primary compact" [disabled]="qrBusy()" (click)="connectWhatsappQr()">
                      {{ qrBusy() ? 'Gerando...' : 'Gerar novamente' }}
                    </button>
                  </div>
                </div>
              } @else {
                <div class="wa-qr-empty">
                  <p>Clique abaixo para provisionar sua instância e gerar o QR Code automaticamente.</p>
                  <button type="button" class="button primary compact" [disabled]="qrBusy()" (click)="connectWhatsappQr()">
                    {{ qrBusy() ? 'Gerando QR Code...' : 'Gerar QR Code e Conectar' }}
                  </button>
                </div>
              }
            </div>

            @if (waStatus()?.qrSession?.connectionState === 'CONNECTED') {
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
                    <button type="button" class="button secondary compact" [disabled]="sendingTest()" (click)="sendWhatsappTestMessage()">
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
          </section>
        }

        <!-- 3. Templates HSM (Meta) / Modelos de Mensagem (Evolution) -->
        @if (mode() !== 'META_OFFICIAL' || !isManagedActive()) {
        <section class="settings-card">
          <div class="card-header-row">
            <div>
              @if (mode() === 'META_OFFICIAL') {
                <h2>Templates HSM &amp; Regra da Janela de 24h da Meta</h2>
                <p class="section-desc">
                  Cadastre templates dinâmicos com cabeçalho, rodapé e botões interativos na sua conta Meta e vincule aos fluxos do sistema.
                  @if (templatesOverview()?.syncedAt) {
                    <span class="wa-sync-time"> · Última atualização: {{ formatDateTime(templatesOverview()?.syncedAt) }}</span>
                  }
                </p>
              } @else {
                <h2>Modelos de Mensagem da Clínica (Evolution API)</h2>
                <p class="section-desc">
                  Personalize os textos formatados que o Ordário envia pelo seu WhatsApp conectado (sem botões e sem necessidade de aprovação da Meta).
                </p>
              }
            </div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <button type="button" class="button secondary compact" [disabled]="templatesBusy()" (click)="provisionDefaultTemplates()">
                {{ mode() === 'META_OFFICIAL' ? 'Criar Templates Padrão' : 'Restaurar Modelos Padrão' }}
              </button>
              @if (mode() === 'META_OFFICIAL') {
                <button type="button" class="button secondary compact" [disabled]="templatesBusy()" (click)="loadTemplates()">
                  Atualizar Status
                </button>
              }
              <button type="button" class="button primary compact" [disabled]="templatesBusy()" (click)="openCreateTemplateDrawer()">
                {{ mode() === 'META_OFFICIAL' ? '+ Novo Template' : '+ Novo Modelo' }}
              </button>
            </div>
          </div>

          @if (mode() === 'META_OFFICIAL') {
            <div class="wa-readiness-row">
              <div class="wa-readiness-pill" [class.is-ok]="flowReadiness('CONFIRMATION') === 'APPROVED'" [class.is-warn]="flowReadiness('CONFIRMATION') === 'PENDING'">
                <strong>Confirmação:</strong> {{ readinessLabel('CONFIRMATION') }}
              </div>
              <div class="wa-readiness-pill" [class.is-ok]="flowReadiness('DOCUMENT') === 'APPROVED'" [class.is-warn]="flowReadiness('DOCUMENT') === 'PENDING'">
                <strong>Documentos:</strong> {{ readinessLabel('DOCUMENT') }}
              </div>
              <div class="wa-readiness-pill" [class.is-ok]="flowReadiness('RETURN') === 'APPROVED'" [class.is-warn]="flowReadiness('RETURN') === 'PENDING'">
                <strong>Retornos:</strong> {{ readinessLabel('RETURN') }}
              </div>
            </div>

            <div class="wa-window-rule-box">
              <strong>Como funciona a janela de 24 horas na API Oficial da Meta:</strong>
              <ul>
                <li><strong>Fora da janela de 24h (primeiro contato / lembrete / envio de receita):</strong> a Meta exige o envio de um <strong>Template aprovado</strong> (categoria <code>UTILITY</code>). O Ordário dispara automaticamente o template vinculado abaixo, incluindo botões de resposta rápida e link.</li>
                <li><strong>Dentro da janela de 24h:</strong> após o paciente responder ou tocar em um botão, mensagens livres podem ser trocadas normalmente durante as próximas 24 horas.</li>
              </ul>
            </div>
          } @else {
            <div class="wa-window-rule-box">
              <strong>Envio direto via Evolution API (texto formatado):</strong>
              <p style="margin: 6px 0 0;">
                A API não oficial não suporta botões interativos da Meta, por isso o Ordário envia suas mensagens com formatação limpa (<code>*negrito*</code>, <code>_itálico_</code> e link direto quando aplicável). Todo modelo salvo aqui entra em vigor imediatamente.
              </p>
            </div>
          }

          <!-- Vínculos com os fluxos do sistema -->
          <div class="wa-bindings-card">
            <div class="wa-bindings-head">
              <div>
                <h3>Vínculo com os Fluxos do Ordário</h3>
                <p class="section-desc">Selecione qual {{ mode() === 'META_OFFICIAL' ? 'template aprovado' : 'modelo' }} será disparado automaticamente em cada etapa.</p>
              </div>
              <button type="button" class="button secondary compact" [disabled]="templatesBusy()" (click)="saveBindings()">
                Salvar vínculos
              </button>
            </div>

            <div class="wa-bindings-grid">
              <label class="field">
                Confirmação de Consulta
                <select [(ngModel)]="bindConfirmation" name="bindConfirmation">
                  @if (!hasTemplateNamed('ordario_confirmacao_consulta')) {
                    <option value="ordario_confirmacao_consulta">Padrão (ordario_confirmacao_consulta)</option>
                  }
                  @for (tpl of templates(); track tpl.name) {
                    <option [value]="tpl.name">{{ tpl.name }}{{ mode() === 'META_OFFICIAL' ? ' (' + (isLiveMetaTemplates() ? templateStatusLabel(tpl.status) : 'Rascunho local') + ')' : '' }}</option>
                  }
                  @if (bindConfirmation && !hasTemplateNamed(bindConfirmation) && bindConfirmation !== 'ordario_confirmacao_consulta') {
                    <option [value]="bindConfirmation">{{ bindConfirmation }}</option>
                  }
                </select>
                <small class="field-hint">Variáveis: <code>{{ '{{1}}' }}</code> Paciente · <code>{{ '{{2}}' }}</code> Clínica · <code>{{ '{{3}}' }}</code> Data · <code>{{ '{{4}}' }}</code> Hora</small>
              </label>

              <label class="field">
                Envio de Documentos / Receitas
                <select [(ngModel)]="bindDocument" name="bindDocument">
                  @if (!hasTemplateNamed('ordario_envio_documento')) {
                    <option value="ordario_envio_documento">Padrão (ordario_envio_documento)</option>
                  }
                  @for (tpl of templates(); track tpl.name) {
                    <option [value]="tpl.name">{{ tpl.name }}{{ mode() === 'META_OFFICIAL' ? ' (' + (isLiveMetaTemplates() ? templateStatusLabel(tpl.status) : 'Rascunho local') + ')' : '' }}</option>
                  }
                  @if (bindDocument && !hasTemplateNamed(bindDocument) && bindDocument !== 'ordario_envio_documento') {
                    <option [value]="bindDocument">{{ bindDocument }}</option>
                  }
                </select>
                <small class="field-hint">Variáveis: <code>{{ '{{1}}' }}</code> Paciente · <code>{{ '{{2}}' }}</code> Clínica · <code>{{ '{{3}}' }}</code> Tipo do documento · <code>{{ '{{4}}' }}</code> Link seguro</small>
              </label>

              <label class="field">
                Lembrete de Retorno
                <select [(ngModel)]="bindReturn" name="bindReturn">
                  @if (!hasTemplateNamed('ordario_lembrete_retorno')) {
                    <option value="ordario_lembrete_retorno">Padrão (ordario_lembrete_retorno)</option>
                  }
                  @for (tpl of templates(); track tpl.name) {
                    <option [value]="tpl.name">{{ tpl.name }}{{ mode() === 'META_OFFICIAL' ? ' (' + (isLiveMetaTemplates() ? templateStatusLabel(tpl.status) : 'Rascunho local') + ')' : '' }}</option>
                  }
                  @if (bindReturn && !hasTemplateNamed(bindReturn) && bindReturn !== 'ordario_lembrete_retorno') {
                    <option [value]="bindReturn">{{ bindReturn }}</option>
                  }
                </select>
                <small class="field-hint">Variáveis: <code>{{ '{{1}}' }}</code> Paciente · <code>{{ '{{2}}' }}</code> Clínica · <code>{{ '{{3}}' }}</code> Data prevista · <code>{{ '{{4}}' }}</code> Profissional</small>
              </label>
            </div>
          </div>

          <!-- Lista de Templates -->
          @if (mode() === 'META_OFFICIAL' && !isLiveMetaTemplates() && templates().length > 0) {
            <div class="wa-warning-box" style="margin-bottom: 12px;">
              <strong>Modo rascunho local:</strong> estes modelos ainda não foram enviados à Meta. Ao conectar sua conta Meta acima, os templates padrão e seus rascunhos personalizados serão submetidos automaticamente para aprovação.
            </div>
          }
          @if (templatesOverview()?.warnings?.length) {
            <div class="wa-warning-box" style="margin-bottom: 12px;">
              <strong>Aviso ao provisionar templates na Meta:</strong>
              <ul style="margin: 6px 0 0; padding-left: 18px;">
                @for (w of templatesOverview()!.warnings!; track w) {
                  <li>{{ w }}</li>
                }
              </ul>
            </div>
          }

          @if (templatesLoading()) {
            <p class="section-desc">Consultando {{ mode() === 'META_OFFICIAL' ? 'templates' : 'modelos' }}...</p>
          } @else if (templates().length === 0) {
            <div class="wa-empty-templates">
              <p>Nenhum {{ mode() === 'META_OFFICIAL' ? 'template' : 'modelo' }} cadastrado ainda nesta conta.</p>
              <button type="button" class="button primary compact" (click)="provisionDefaultTemplates()">
                Criar os 3 {{ mode() === 'META_OFFICIAL' ? 'Templates' : 'Modelos' }} Padrão do Ordário
              </button>
            </div>
          } @else {
            <div class="wa-table-wrap">
              <table class="wa-templates-table">
                <thead>
                  <tr>
                    <th>Nome</th>
                    @if (mode() === 'META_OFFICIAL') {
                      <th>Categoria</th>
                    }
                    <th>Mensagem</th>
                    <th>Fluxo</th>
                    <th>Status</th>
                    <th>Submissão / Atualização</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  @for (tpl of templates(); track tpl.name) {
                    <tr>
                      <td>
                        <strong>{{ tpl.name }}</strong>
                        <small class="tpl-lang">{{ tpl.language }}</small>
                      </td>
                      @if (mode() === 'META_OFFICIAL') {
                        <td>
                          <span class="badge">{{ tpl.category === 'MARKETING' ? 'Marketing' : 'Utilidade' }}</span>
                        </td>
                      }
                      <td class="tpl-body-cell">
                        @if (tpl.headerText) {
                          <strong class="tpl-preview-header">{{ tpl.headerText }}</strong>
                        }
                        <span>{{ tpl.bodyText }}</span>
                        @if (tpl.footerText) {
                          <small class="tpl-preview-footer">{{ tpl.footerText }}</small>
                        }
                        @if (mode() === 'META_OFFICIAL' && tpl.buttons && tpl.buttons.length > 0) {
                          <div class="tpl-btn-chips">
                            @for (btn of tpl.buttons; track $index) {
                              <span class="tpl-btn-chip">
                                {{ btn.type === 'URL' ? '↗' : (btn.type === 'PHONE_NUMBER' ? '📞' : '↩') }} {{ btn.text }}
                              </span>
                            }
                          </div>
                        }
                        @if (mode() === 'META_OFFICIAL' && tpl.rejectedReason && tpl.rejectedReason !== 'NONE') {
                          <small class="tpl-reject">Motivo: {{ tpl.rejectedReason }}</small>
                        }
                      </td>
                      <td class="nowrap">{{ flowLabel(tpl.boundFlow) }}</td>
                      <td class="nowrap">
                        @if (mode() === 'META_OFFICIAL') {
                          @if (isLiveMetaTemplates()) {
                            <span
                              class="badge"
                              [class.status-1]="tpl.status === 'APPROVED'"
                              [class.status-2]="tpl.status === 'PENDING'"
                              [class.status-4]="tpl.status === 'REJECTED' || tpl.status === 'DISABLED'"
                            >
                              {{ templateStatusLabel(tpl.status) }}
                            </span>
                          } @else {
                            <span class="badge status-2" title="Modelo salvo apenas localmente; ainda não enviado à Meta">
                              Rascunho local
                            </span>
                          }
                        } @else {
                          <span class="badge status-1">Ativo no Ordário</span>
                        }
                      </td>
                      <td class="nowrap">
                        <div class="tpl-dates">
                          <small>Submissão: {{ formatDateTime(tpl.submittedAt) }}</small>
                          <small>Atualização: {{ formatDateTime(tpl.statusUpdatedAt) }}</small>
                        </div>
                      </td>
                      <td class="nowrap">
                        <div style="display: flex; gap: 6px;">
                          <button type="button" class="button secondary compact" (click)="openEditTemplateDrawer(tpl)">
                            Editar
                          </button>
                          <button type="button" class="button secondary compact" style="color: #b91c1c;" (click)="deleteTemplate(tpl)">
                            Excluir
                          </button>
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
        }
      </div>

      <!-- Drawer: Criar / Editar Template HSM ou Modelo -->
      <app-drawer
        [isOpen]="drawerOpen()"
        [title]="editingTemplateId() ? (mode() === 'META_OFFICIAL' ? 'Editar Template WhatsApp' : 'Editar Modelo WhatsApp') : (mode() === 'META_OFFICIAL' ? 'Novo Template WhatsApp' : 'Novo Modelo WhatsApp')"
        eyebrow="MODELO WHATSAPP"
        (closed)="drawerOpen.set(false)"
      >
        <div class="panel-body">
          <label class="field">
            Nome (letras minúsculas e underline)
            <input
              type="text"
              [ngModel]="formName"
              (ngModelChange)="onTemplateNameInput($event)"
              name="tplName"
              [disabled]="!!editingTemplateId()"
              placeholder="ex.: confirmacao_consulta_vip"
            />
          </label>

          <div class="wa-form-grid">
            @if (mode() === 'META_OFFICIAL') {
              <label class="field">
                Categoria
                <select [(ngModel)]="formCategory" name="tplCategory">
                  <option value="UTILITY">Utilidade (UTILITY · Recomendado)</option>
                  <option value="MARKETING">Marketing (MARKETING)</option>
                </select>
              </label>
            }

            <label class="field">
              Vincular ao fluxo
              <select [(ngModel)]="formBindToFlow" name="tplBindFlow">
                <option value="NONE">Não vincular agora</option>
                <option value="CONFIRMATION">Confirmação de Consulta</option>
                <option value="DOCUMENT">Envio de Documentos / Receitas</option>
                <option value="RETURN">Lembrete de Retorno</option>
              </select>
            </label>
          </div>

          <label class="field">
            Cabeçalho (opcional)
            <input
              type="text"
              [(ngModel)]="formHeaderText"
              name="tplHeader"
              maxlength="60"
              placeholder="Ex.: Confirmação de Consulta"
            />
          </label>

          <div class="field">
            <span>Mensagem principal</span>
            <div class="wa-var-chips">
              <button type="button" class="button secondary compact" (click)="insertVariable('{{1}}')">+ {{ '{{1}}' }} Paciente</button>
              <button type="button" class="button secondary compact" (click)="insertVariable('{{2}}')">+ {{ '{{2}}' }} Clínica</button>
              <button type="button" class="button secondary compact" (click)="insertVariable('{{3}}')">+ {{ '{{3}}' }} Data / Link</button>
              <button type="button" class="button secondary compact" (click)="insertVariable('{{4}}')">+ {{ '{{4}}' }} Hora</button>
            </div>
            <textarea
              rows="4"
              [(ngModel)]="formBodyText"
              name="tplBody"
              placeholder="Olá {{1}}, confirmamos sua consulta na *{{2}}* para {{3}} às {{4}}."
            ></textarea>
          </div>

          <label class="field">
            Rodapé (opcional)
            <input
              type="text"
              [(ngModel)]="formFooterText"
              name="tplFooter"
              maxlength="60"
              placeholder="Ex.: Toque em uma opção abaixo para responder"
            />
          </label>

          @if (mode() === 'META_OFFICIAL') {
            <div class="wa-buttons-builder">
              <div class="wa-buttons-head">
                <strong>Botões interativos (opcional · máx. 3)</strong>
                <div class="wa-var-chips" style="margin: 0;">
                  <button type="button" class="button secondary compact" (click)="applyButtonPreset('CONFIRMATION')">Preset Confirmação</button>
                  <button type="button" class="button secondary compact" (click)="applyButtonPreset('DOCUMENT')">Preset Documento (URL)</button>
                </div>
              </div>

              @for (btn of formButtons; track $index) {
                <div class="wa-btn-row">
                  <select [(ngModel)]="btn.type" [name]="'btnType' + $index">
                    <option value="QUICK_REPLY">Resposta rápida</option>
                    <option value="URL">Botão de Link (URL)</option>
                    <option value="PHONE_NUMBER">Ligar</option>
                  </select>
                  <input
                    type="text"
                    [(ngModel)]="btn.text"
                    [name]="'btnText' + $index"
                    maxlength="25"
                    placeholder="Texto do botão (máx. 25)"
                  />
                  @if (btn.type === 'URL') {
                    <input
                      type="text"
                      [(ngModel)]="btn.url"
                      [name]="'btnUrl' + $index"
                      placeholder="https://app.ordario.com.br/d/{{1}}"
                    />
                  } @else if (btn.type === 'PHONE_NUMBER') {
                    <input
                      type="text"
                      [(ngModel)]="btn.phoneNumber"
                      [name]="'btnPhone' + $index"
                      placeholder="+5511999998888"
                    />
                  }
                  <button type="button" class="button secondary compact" style="color: #b91c1c;" (click)="removeButton($index)">
                    Remover
                  </button>
                </div>
              }

              @if (formButtons.length < 3) {
                <div class="wa-var-chips" style="margin-top: 8px;">
                  <button type="button" class="button secondary compact" (click)="addButton('QUICK_REPLY')">+ Resposta rápida</button>
                  <button type="button" class="button secondary compact" (click)="addButton('URL')">+ Botão de Link (URL)</button>
                </div>
              }
            </div>
          }

          @if (mode() === 'META_OFFICIAL' && detectedVariables().length > 0) {
            <div class="wa-samples-box">
              <strong>Exemplos para aprovação na Meta (obrigatório quando há variáveis)</strong>
              @for (varIndex of detectedVariables(); track varIndex) {
                <label class="field" style="margin-bottom: 8px;">
                  Exemplo para {{ '{{' + varIndex + '}}' }}
                  <input
                    type="text"
                    [ngModel]="formSamples[varIndex - 1] || ''"
                    (ngModelChange)="setSampleValue(varIndex - 1, $event)"
                    [name]="'tplSample' + varIndex"
                    [placeholder]="'Exemplo ' + varIndex"
                  />
                </label>
              }
            </div>
          }

          <div class="wa-preview-box">
            <small>PRÉVIA NO WHATSAPP</small>
            <div class="wa-bubble">
              @if (formHeaderText.trim()) {
                <strong class="wa-bubble-header">{{ formHeaderText }}</strong>
              }
              <div>{{ previewMessage() }}</div>
              @if (formFooterText.trim()) {
                <small class="wa-bubble-footer">{{ formFooterText }}</small>
              }
            </div>
            @if (mode() === 'META_OFFICIAL' && formButtons.length > 0) {
              <div class="wa-bubble-buttons">
                @for (btn of formButtons; track $index) {
                  <div class="wa-bubble-btn">
                    {{ btn.type === 'URL' ? '↗' : (btn.type === 'PHONE_NUMBER' ? '📞' : '↩') }}
                    {{ btn.text || 'Botão' }}
                  </div>
                }
              </div>
            }
          </div>
        </div>
        <div class="panel-footer">
          <button type="button" class="button secondary" (click)="drawerOpen.set(false)">Cancelar</button>
          <button type="button" class="button primary" [disabled]="templatesBusy()" (click)="submitTemplate()">
            {{ templatesBusy() ? 'Salvando...' : (editingTemplateId() ? 'Salvar alterações' : (mode() === 'META_OFFICIAL' ? 'Enviar para aprovação' : 'Salvar modelo')) }}
          </button>
        </div>
      </app-drawer>
    }
  `,
  styles: [`
    .wa-workspace {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .card-header-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .card-header-row h2 {
      margin: 0 0 4px;
    }
    .wa-mode-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 12px;
      margin-top: 12px;
    }
    .wa-mode-option {
      text-align: left;
      background: #fff;
      border: 1.5px solid var(--line);
      border-radius: 12px;
      padding: 14px 16px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 6px;
      transition: border-color 0.15s ease, background 0.15s ease;
    }
    .wa-mode-option.is-selected {
      border-color: var(--primary);
      background: #f0fdfa;
    }
    .wa-mode-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .wa-mode-option small { color: var(--muted); font-size: 12.5px; line-height: 1.4; }
    .wa-pill {
      font-size: 11px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;
      background: #f1f5f9;
      color: #475569;
    }
    .wa-pill-pro { background: #ccfbf1; color: #0f766e; }
    .wa-pill-qr { background: #e0f2fe; color: #0369a1; }
    .wa-pill-free { background: #fef3c7; color: #92400e; }
    .wa-fb-box {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
      padding: 14px 16px;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      border-radius: 10px;
      margin-bottom: 16px;
    }
    .wa-fb-box p { margin: 4px 0 0; font-size: 13px; color: #1e40af; }
    .wa-form-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 14px;
      margin-bottom: 12px;
    }
    .wa-terms-box {
      background: #f8fafc;
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 12px 14px;
      margin: 12px 0 14px;
    }
    .wa-advanced-box {
      border: 1px dashed var(--line);
      border-radius: 10px;
      padding: 10px 14px;
      margin: 8px 0 4px;
      font-size: 13px;
      color: var(--muted);
    }
    .wa-advanced-box summary {
      cursor: pointer;
      font-weight: 600;
      color: var(--ink);
    }
    .wa-header-controls {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .wa-terms-hint {
      display: block;
      width: 100%;
      font-size: 12px;
      color: #1e40af;
      margin-top: 6px;
    }
    .wa-switch {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      user-select: none;
    }
    .wa-switch input {
      position: absolute;
      opacity: 0;
      width: 0;
      height: 0;
    }
    .wa-switch-track {
      width: 40px;
      height: 22px;
      background: #cbd5e1;
      border-radius: 999px;
      position: relative;
      transition: background 0.15s ease;
      flex-shrink: 0;
    }
    .wa-switch-track::after {
      content: '';
      position: absolute;
      top: 3px;
      left: 3px;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: #fff;
      transition: transform 0.15s ease;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
    }
    .wa-switch input:checked + .wa-switch-track {
      background: var(--primary);
    }
    .wa-switch input:checked + .wa-switch-track::after {
      transform: translateX(18px);
    }
    .wa-switch-label {
      font-size: 13px;
      font-weight: 600;
      color: var(--ink);
    }
    .wa-readiness-row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin: 4px 0 14px;
    }
    .wa-readiness-pill {
      font-size: 12px;
      padding: 5px 11px;
      border-radius: 999px;
      background: #f1f5f9;
      color: #475569;
      border: 1px solid #e2e8f0;
    }
    .wa-readiness-pill.is-ok {
      background: #ecfdf5;
      color: #065f46;
      border-color: #a7f3d0;
    }
    .wa-readiness-pill.is-warn {
      background: #fffbeb;
      color: #92400e;
      border-color: #fde68a;
    }
    .wa-actions-bar {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: 14px;
    }
    .secret-saved-pill {
      margin-left: 8px;
      font-size: 11px;
      background: #dcfce7;
      color: #166534;
      padding: 1px 7px;
      border-radius: 999px;
    }
    .byoc-terms-check, .toggle-field {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      font-size: 13px;
      cursor: pointer;
    }
    .wa-warning-box {
      background: #fffbeb;
      border: 1px solid #fde68a;
      color: #92400e;
      border-radius: 10px;
      padding: 12px 14px;
      font-size: 13px;
      margin-bottom: 14px;
    }
    .wa-window-rule-box {
      background: #f8fafc;
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 14px 16px;
      font-size: 13px;
      margin-bottom: 16px;
    }
    .wa-window-rule-box ul { margin: 8px 0 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px; }
    .wa-bindings-card {
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 14px 16px;
      margin-bottom: 16px;
      background: #fcfdfd;
    }
    .wa-bindings-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }
    .wa-bindings-head h3 { margin: 0 0 2px; font-size: 15px; }
    .wa-bindings-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 14px;
    }
    .field-hint { font-size: 11.5px; color: var(--muted); margin-top: 4px; display: block; }
    .wa-table-wrap { overflow-x: auto; border: 1px solid var(--line); border-radius: 10px; }
    .wa-templates-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .wa-templates-table th {
      text-align: left;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--muted);
      background: #f8fafc;
      padding: 10px 14px;
      border-bottom: 1px solid var(--line);
      white-space: nowrap;
    }
    .wa-templates-table td {
      padding: 12px 14px;
      border-bottom: 1px solid var(--line);
      vertical-align: middle;
    }
    .wa-templates-table tbody tr:last-child td { border-bottom: none; }
    .wa-templates-table td.nowrap { white-space: nowrap; }
    .tpl-lang { display: block; color: var(--muted); font-size: 11px; }
    .tpl-dates { display: flex; flex-direction: column; gap: 2px; color: var(--muted); font-size: 11.5px; }
    .wa-sync-time { font-weight: 600; color: var(--ink); }
    .tpl-body-cell { max-width: 340px; }
    .tpl-reject { display: block; color: #b91c1c; font-size: 11.5px; margin-top: 4px; }
    .wa-empty-templates {
      text-align: center;
      padding: 24px 16px;
      border: 1px dashed var(--line);
      border-radius: 10px;
      color: var(--muted);
    }
    .wa-qr-box {
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 14px 16px;
      background: #fafcfb;
    }
    .wa-qr-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 12px; }
    .wa-qr-head p { margin: 4px 0 0; font-size: 13px; color: var(--muted); }
    .wa-qr-connected { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .wa-qr-connected small { display: block; color: var(--muted); margin-top: 2px; }
    .wa-qr-scan-area { display: flex; gap: 16px; align-items: center; flex-wrap: wrap; }
    .wa-qr-img { width: 180px; height: 180px; border-radius: 10px; border: 1px solid var(--line); background: #fff; }
    .wa-qr-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; }
    .wa-test-send-box { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--line); }
    .wa-test-mode-switch { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
    .wa-test-mode-pill {
      padding: 6px 12px;
      border-radius: 999px;
      border: 1px solid var(--line);
      background: #fff;
      color: var(--muted);
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .wa-test-mode-pill.active {
      border-color: #0f766e;
      background: #f0fdfa;
      color: #0f766e;
    }
    .wa-test-mode-hint { margin: 0 0 10px; font-size: 12px; color: var(--muted); }
    .wa-test-custom-msg { margin-bottom: 10px; }
    .wa-test-send-row { display: flex; gap: 8px; align-items: center; margin-top: 6px; }
    .wa-dual-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }
    .wa-dual-card {
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 16px;
      background: #fafcfb;
      display: flex;
      flex-direction: column;
      gap: 10px;
      text-align: left;
      width: 100%;
      cursor: pointer;
      transition: border-color .15s ease, box-shadow .15s ease, background .15s ease;
    }
    .wa-dual-card:hover:not(:disabled):not(.is-active) {
      border-color: #94a3b8;
      background: #ffffff;
      box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05);
    }
    .wa-dual-card:disabled {
      opacity: 0.72;
      cursor: not-allowed;
    }
    .wa-dual-card.is-active {
      border: 2px solid var(--primary);
      background: #f0fdfa;
      cursor: default;
    }
    .wa-dual-desc { margin: 0; font-size: 13px; color: var(--muted); line-height: 1.5; flex: 1; }
    .wa-dual-foot { padding-top: 8px; border-top: 1px solid rgba(148, 163, 184, 0.25); }
    .wa-dual-state { font-size: 12.5px; font-weight: 600; color: var(--primary); }
    .wa-dual-state.is-selected { color: #0f766e; }
    .wa-dual-state.is-muted { color: var(--muted); font-weight: 500; }
    .wa-managed-panel { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--line); }
    .wa-quota-track { width: 100%; height: 8px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
    .wa-quota-fill { height: 100%; background: var(--primary); border-radius: 999px; transition: width 0.25s ease; }
    .wa-quota-fill.is-warn { background: #d97706; }
    .wa-quota-fill.is-full { background: #dc2626; }
    .wa-addon-promo {
      background: #f8fafc;
      border: 1px dashed var(--line);
      border-radius: 10px;
      padding: 10px 14px;
      font-size: 12.5px;
      color: var(--muted);
    }
    .test-feedback { margin-top: 10px; padding: 10px 12px; border-radius: 8px; font-size: 13px; }
    .test-feedback.ok { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
    .test-feedback.fail { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
    .wa-var-chips { display: flex; gap: 6px; flex-wrap: wrap; margin: 6px 0 8px; }
    .wa-samples-box { background: #f8fafc; border: 1px solid var(--line); border-radius: 10px; padding: 12px; margin-bottom: 14px; }
    .wa-samples-box strong { display: block; font-size: 12.5px; margin-bottom: 8px; }
    .wa-preview-box { background: #e7f8ef; border-radius: 10px; padding: 12px; }
    .wa-preview-box small { display: block; font-size: 10.5px; font-weight: 700; color: #047857; margin-bottom: 6px; }
    .tpl-preview-header { display: block; margin-bottom: 3px; font-size: 13px; }
    .tpl-preview-footer { display: block; margin-top: 4px; font-size: 11.5px; color: var(--muted); }
    .tpl-btn-chips { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 6px; }
    .tpl-btn-chip {
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 999px;
      background: #e0f2fe;
      color: #0369a1;
      font-weight: 600;
    }
    .wa-buttons-builder {
      background: #f8fafc;
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 12px;
      margin-bottom: 14px;
    }
    .wa-buttons-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 10px;
    }
    .wa-btn-row {
      display: grid;
      grid-template-columns: 140px 1fr 1fr auto;
      gap: 6px;
      align-items: center;
      margin-bottom: 8px;
    }
    .wa-btn-row select, .wa-btn-row input {
      padding: 7px 9px;
      font-size: 12.5px;
      border: 1px solid var(--line);
      border-radius: 7px;
      background: #fff;
    }
    .wa-bubble-header { display: block; margin-bottom: 6px; font-size: 13.5px; }
    .wa-bubble-footer { display: block; margin-top: 8px; color: var(--muted); font-size: 11.5px; }
    .wa-bubble-buttons { display: flex; flex-direction: column; gap: 4px; margin-top: 4px; }
    .wa-bubble-btn {
      background: #fff;
      border-radius: 8px;
      padding: 8px 10px;
      text-align: center;
      color: #0284c7;
      font-size: 13px;
      font-weight: 600;
      box-shadow: 0 1px 2px rgba(0,0,0,0.06);
    }
    .wa-bubble {
      background: #fff;
      border-radius: 8px;
      padding: 10px 12px;
      font-size: 13px;
      line-height: 1.45;
      box-shadow: 0 1px 2px rgba(0,0,0,0.06);
      white-space: pre-wrap;
    }
  `]
})
export class WhatsappSettingsPanelComponent implements OnInit, OnDestroy {
  private readonly service = inject(IntegrationsSettingsService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly testing = signal(false);
  readonly qrBusy = signal(false);
  readonly metaConnecting = signal(false);
  readonly sendingTest = signal(false);
  readonly switchingMode = signal(false);
  readonly templatesLoading = signal(false);
  readonly templatesBusy = signal(false);

  readonly mode = signal<'META_OFFICIAL' | 'EVOLUTION'>('META_OFFICIAL');
  readonly savedProviderCode = signal<string | null>(null);
  readonly enabled = signal(false);
  readonly hasSecrets = signal(false);
  readonly secretPlaceholder = signal('Informe o Access Token da Meta');
  readonly lastTestStatus = signal<string | null>(null);
  readonly lastTestMessage = signal<string | null>(null);
  readonly waStatus = signal<WhatsAppSelfServiceStatusDto | null>(null);
  readonly testPhone = signal('');
  readonly testMode = signal<'TEMPLATE' | 'TEXT'>('TEMPLATE');
  readonly testCustomMessage = signal('');
  readonly testMessageFeedback = signal<WhatsAppTestMessageResultDto | null>(null);
  readonly templatesOverview = signal<WhatsAppTemplatesOverviewDto | null>(null);
  readonly templates = computed(() => this.templatesOverview()?.templates ?? []);
  readonly isLiveMetaTemplates = computed(() => Boolean(this.templatesOverview()?.liveMetaSync));
  readonly qrUiEnabled = computed(() => this.waStatus()?.qrUiEnabled ?? true);
  readonly managedAddonEnabled = computed(() => Boolean(this.waStatus()?.managedAddonEnabled));
  readonly managedPlatformAvailable = computed(() => Boolean(this.waStatus()?.managedPlatformAvailable));
  readonly isManagedActive = computed(() => (this.waStatus()?.providerCode || this.savedProviderCode()) === 'ORDARIO_MANAGED');
  readonly ownMetaConnected = computed(() => Boolean(this.waStatus()?.ownMetaConnected) || this.metaConnected());
  readonly isSavedMetaProvider = computed(() => {
    const p = this.savedProviderCode();
    return p === 'META_CLOUD_API' || p === 'META_CLOUD';
  });
  readonly metaConnected = computed(() =>
    this.isSavedMetaProvider() &&
    Boolean(this.hasSecrets() || this.waStatus()?.metaWabaId || this.waStatus()?.metaPhoneNumberId)
  );
  readonly showMetaLastTestFeedback = computed(() =>
    this.isSavedMetaProvider() && Boolean(this.lastTestMessage()) && !this.testMessageFeedback()
  );
  readonly lastTestOk = computed(() => this.lastTestStatus() === 'SUCCESS' || this.lastTestStatus() === 'OK');
  readonly fbSdkReady = signal(false);

  environmentValue: IntegrationEnvironment = 'PRODUCTION';
  wabaIdValue = '';
  phoneNumberIdValue = '';
  accessTokenValue = '';
  enabledValue = false;
  termsAcceptedValue = false;
  receptionWhatsappValue = '';

  bindConfirmation = '';
  bindDocument = '';
  bindReturn = '';

  readonly drawerOpen = signal(false);
  readonly editingTemplateId = signal<string | null>(null);
  formName = '';
  formCategory: 'UTILITY' | 'MARKETING' = 'UTILITY';
  formBindToFlow = 'NONE';
  formHeaderText = '';
  formBodyText = '';
  formFooterText = '';
  formSamples: string[] = [];
  formButtons: WhatsAppTemplateButtonDto[] = [];

  private readonly cdr = inject(ChangeDetectorRef);
  private readonly aiSchedulingService = inject(AiSchedulingService, { optional: true });
  readonly aiSecretaryEnabled = signal(false);
  private qrPollTimer: ReturnType<typeof setInterval> | null = null;
  private fbSdkPromise: Promise<void> | null = null;
  private metaFallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private activeMetaSessionCleanup: (() => void) | null = null;

  ngOnInit(): void {
    this.loadAll();
    this.aiSchedulingService?.getSettings().subscribe({
      next: (s) => this.aiSecretaryEnabled.set(Boolean(s?.enabled)),
      error: () => {}
    });
  }

  ngOnDestroy(): void {
    this.stopQrPolling();
    this.activeMetaSessionCleanup?.();
    this.activeMetaSessionCleanup = null;
    this.clearMetaFallbackTimer();
  }

  loadAll(): void {
    this.loading.set(true);
    this.service.listIntegrations().subscribe({
      next: (items) => {
        this.loading.set(false);
        const wa = items.find((i) => i.integrationType === 'WHATSAPP');
        if (wa) {
          this.applyConfigDto(wa);
        }
      },
      error: () => {
        this.loading.set(false);
        this.toast.show('Erro ao carregar configurações do WhatsApp.');
      }
    });
    this.refreshWhatsappStatus();
    this.loadTemplates();
  }

  refreshWhatsappStatus(): void {
    this.service.getWhatsappStatus().subscribe({
      next: (status) => {
        this.waStatus.set(status);
        if (!this.savedProviderCode() && status.providerCode) {
          this.savedProviderCode.set(status.providerCode);
        }
        if (status.qrUiEnabled === false) {
          this.mode.set('META_OFFICIAL');
        }
        if (status.metaWabaId && !this.wabaIdValue) {
          this.wabaIdValue = status.metaWabaId;
        }
        if (status.metaPhoneNumberId && !this.phoneNumberIdValue) {
          this.phoneNumberIdValue = status.metaPhoneNumberId;
        }
        if (status.receptionWhatsapp && !this.receptionWhatsappValue) {
          this.receptionWhatsappValue = status.receptionWhatsapp;
        }
        if (status.metaEmbeddedSignupConfigured && status.metaAppId) {
          this.preloadFacebookSdk(status.metaAppId);
        }
        this.syncQrPolling(status);
      },
      error: () => {}
    });
  }

  loadTemplates(): void {
    this.templatesLoading.set(true);
    this.service.listWhatsappTemplates().subscribe({
      next: (ov) => {
        this.templatesLoading.set(false);
        this.applyTemplatesOverview(ov);
      },
      error: (err) => {
        this.templatesLoading.set(false);
        this.toast.show(err?.error?.detail || 'Não foi possível consultar templates.');
      }
    });
  }

  selectMode(nextMode: 'META_OFFICIAL' | 'EVOLUTION'): void {
    if (nextMode === 'EVOLUTION' && !this.qrUiEnabled()) {
      return;
    }
    this.mode.set(nextMode);
    this.testMessageFeedback.set(null);
  }

  async switchActiveMode(providerCode: 'ORDARIO_MANAGED' | 'META_CLOUD_API'): Promise<void> {
    const willDisableAi = providerCode === 'ORDARIO_MANAGED' && !this.isManagedActive() && this.aiSecretaryEnabled();
    if (willDisableAi) {
      const confirmed = await this.dialog.confirm({
        title: 'Desativar Secretária IA?',
        message: 'A Secretária IA está ativa e funciona apenas com o Número Próprio da Clínica (API Oficial da Meta). Ao mudar para o WhatsApp Oficial do Ordário, a Secretária IA será desativada automaticamente. Deseja continuar?',
        confirmText: 'Continuar e desativar IA',
        cancelText: 'Cancelar'
      });
      if (!confirmed) {
        return;
      }
    }
    this.switchingMode.set(true);
    this.testMessageFeedback.set(null);
    this.service
      .switchWhatsappActiveMode({
        providerCode,
        receptionWhatsapp: this.receptionWhatsappValue.trim() || null
      })
      .subscribe({
        next: (status) => {
          this.switchingMode.set(false);
          this.waStatus.set(status);
          this.savedProviderCode.set(status.providerCode);
          this.enabled.set(status.enabled);
          this.enabledValue = status.enabled;
          if (status.receptionWhatsapp) {
            this.receptionWhatsappValue = status.receptionWhatsapp;
          }
          if (willDisableAi) {
            this.aiSecretaryEnabled.set(false);
            this.toast.show('WhatsApp Oficial do Ordário ativado e Secretária IA desativada.');
            return;
          }
          this.toast.show(
            providerCode === 'ORDARIO_MANAGED'
              ? 'WhatsApp Oficial do Ordário ativado.'
              : 'Canal alternado para número próprio da clínica.'
          );
        },
        error: (err) => {
          this.switchingMode.set(false);
          this.toast.show(err?.error?.detail || 'Não foi possível alternar o canal WhatsApp.');
        }
      });
  }

  saveMetaConfig(): void {
    this.saving.set(true);
    const publicConfig: Record<string, unknown> = {};
    if (this.phoneNumberIdValue.trim()) {
      publicConfig['baseUrl'] = this.phoneNumberIdValue.trim();
      publicConfig['phoneNumberId'] = this.phoneNumberIdValue.trim();
    }
    if (this.wabaIdValue.trim()) {
      publicConfig['wabaId'] = this.wabaIdValue.trim();
    }
    const secrets: Record<string, string> = {};
    if (this.accessTokenValue.trim() && !this.accessTokenValue.trim().startsWith('••••')) {
      secrets['apiKey'] = this.accessTokenValue.trim();
    }

    this.service
      .upsertIntegration('WHATSAPP', {
        billingOwner: 'CLINIC_BYOC',
        providerCode: 'META_CLOUD_API',
        enabled: this.enabledValue,
        environment: this.environmentValue,
        publicConfig,
        secrets,
        termsAccepted: this.termsAcceptedValue
      })
      .subscribe({
        next: (saved) => {
          this.saving.set(false);
          this.applyConfigDto(saved);
          this.accessTokenValue = '';
          this.toast.show('Configuração do WhatsApp salva.');
          this.refreshWhatsappStatus();
          this.loadTemplates();
        },
        error: (err) => {
          this.saving.set(false);
          this.toast.show(err?.error?.detail || 'Erro ao salvar configuração.');
        }
      });
  }

  testConnection(): void {
    this.testing.set(true);
    this.service.testIntegration('WHATSAPP').subscribe({
      next: (res) => {
        this.testing.set(false);
        this.lastTestStatus.set(res.status);
        this.lastTestMessage.set(res.message);
        this.toast.show(res.message);
      },
      error: (err) => {
        this.testing.set(false);
        this.lastTestStatus.set('FAILED');
        const msg = err?.error?.detail || 'Falha ao testar conexão.';
        this.lastTestMessage.set(msg);
        this.toast.show(msg);
      }
    });
  }

  provisionDefaultTemplates(): void {
    this.templatesBusy.set(true);
    this.service.provisionDefaultWhatsappTemplates().subscribe({
      next: (ov) => {
        this.templatesBusy.set(false);
        this.applyTemplatesOverview(ov);
        if (ov.warnings?.length) {
          this.toast.show('Alguns templates padrão não puderam ser criados na Meta. Confira o aviso abaixo.');
        } else {
          this.toast.show('Templates padrão criados e vinculados com sucesso.');
        }
      },
      error: (err) => {
        this.templatesBusy.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao criar templates padrão.');
      }
    });
  }

  saveBindings(): void {
    this.templatesBusy.set(true);
    this.service
      .updateWhatsappTemplateBindings({
        templateConfirmation: this.bindConfirmation || null,
        templateDocument: this.bindDocument || null,
        templateReturn: this.bindReturn || null
      })
      .subscribe({
        next: (ov) => {
          this.templatesBusy.set(false);
          this.applyTemplatesOverview(ov);
          this.toast.show('Vínculos de templates salvos.');
        },
        error: (err) => {
          this.templatesBusy.set(false);
          this.toast.show(err?.error?.detail || 'Erro ao salvar vínculos.');
        }
      });
  }

  openCreateTemplateDrawer(): void {
    this.editingTemplateId.set(null);
    this.formName = '';
    this.formCategory = 'UTILITY';
    this.formBindToFlow = 'NONE';
    this.formHeaderText = 'Confirmação de Consulta';
    this.formBodyText = 'Olá {{1}}, confirmamos seu atendimento na *{{2}}* para {{3}} às {{4}}. Por favor, confirme sua presença abaixo.';
    this.formFooterText = 'Toque em uma opção abaixo para responder';
    this.formSamples = ['Maria Silva', 'Clínica Horizonte', '15/12/2026', '14:30'];
    this.formButtons = this.mode() === 'META_OFFICIAL'
      ? [
          { type: 'QUICK_REPLY', text: 'Confirmar presença', payload: 'CONFIRM' },
          { type: 'QUICK_REPLY', text: 'Remarcar', payload: 'RESCHEDULE' }
        ]
      : [];
    this.drawerOpen.set(true);
  }

  openEditTemplateDrawer(tpl: WhatsAppTemplateDto): void {
    this.editingTemplateId.set(tpl.id || tpl.name);
    this.formName = tpl.name;
    this.formCategory = tpl.category === 'MARKETING' ? 'MARKETING' : 'UTILITY';
    this.formBindToFlow = tpl.boundFlow || 'NONE';
    this.formHeaderText = tpl.headerText || '';
    this.formBodyText = tpl.bodyText;
    this.formFooterText = tpl.footerText || '';
    this.formSamples = [...(tpl.sampleValues || [])];
    this.formButtons = (tpl.buttons || []).map((b) => ({ ...b }));
    this.drawerOpen.set(true);
  }

  addButton(type: 'QUICK_REPLY' | 'URL'): void {
    if (this.formButtons.length >= 3) return;
    if (type === 'URL') {
      this.formButtons = [
        ...this.formButtons,
        {
          type: 'URL',
          text: 'Abrir documento',
          url: 'https://app.ordario.com.br/d/{{1}}',
          urlExample: 'https://app.ordario.com.br/d/exemplo'
        }
      ];
    } else {
      this.formButtons = [
        ...this.formButtons,
        { type: 'QUICK_REPLY', text: 'Confirmar presença', payload: 'CONFIRM' }
      ];
    }
  }

  removeButton(index: number): void {
    this.formButtons = this.formButtons.filter((_, idx) => idx !== index);
  }

  applyButtonPreset(preset: 'CONFIRMATION' | 'DOCUMENT'): void {
    if (preset === 'CONFIRMATION') {
      this.formButtons = [
        { type: 'QUICK_REPLY', text: 'Confirmar presença', payload: 'CONFIRM' },
        { type: 'QUICK_REPLY', text: 'Remarcar', payload: 'RESCHEDULE' },
        { type: 'QUICK_REPLY', text: 'Cancelar', payload: 'CANCEL' }
      ];
    } else {
      this.formButtons = [
        {
          type: 'URL',
          text: 'Abrir documento',
          url: 'https://app.ordario.com.br/d/{{1}}',
          urlExample: 'https://app.ordario.com.br/d/exemplo'
        }
      ];
    }
  }

  submitTemplate(): void {
    this.templatesBusy.set(true);
    const payload = {
      name: this.formName.trim().toLowerCase(),
      category: this.mode() === 'META_OFFICIAL' ? this.formCategory : 'UTILITY',
      language: 'pt_BR',
      headerText: this.formHeaderText.trim() || null,
      bodyText: this.formBodyText.trim(),
      footerText: this.formFooterText.trim() || null,
      sampleValues: this.detectedVariables().map((v) => this.formSamples[v - 1] || `Exemplo ${v}`),
      buttons: this.mode() === 'META_OFFICIAL' ? this.formButtons : [],
      bindToFlow: this.formBindToFlow
    };
    const editId = this.editingTemplateId();
    const obs$ = editId
      ? this.service.updateWhatsappTemplate(editId, payload)
      : this.service.createWhatsappTemplate(payload);

    obs$.subscribe({
      next: (ov) => {
        this.templatesBusy.set(false);
        this.applyTemplatesOverview(ov);
        this.drawerOpen.set(false);
        this.toast.show(editId ? 'Template atualizado.' : 'Template enviado para aprovação.');
      },
      error: (err) => {
        this.templatesBusy.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao salvar template.');
      }
    });
  }

  async deleteTemplate(tpl: WhatsAppTemplateDto): Promise<void> {
    const ok = await this.dialog.confirm({
      title: 'Excluir template',
      message: `Deseja excluir o template "${tpl.name}"?`,
      confirmText: 'Sim, excluir'
    });
    if (!ok) return;

    this.templatesBusy.set(true);
    this.service.deleteWhatsappTemplate(tpl.name).subscribe({
      next: (ov) => {
        this.templatesBusy.set(false);
        this.applyTemplatesOverview(ov);
        this.toast.show('Template excluído.');
      },
      error: (err) => {
        this.templatesBusy.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao excluir template.');
      }
    });
  }

  onTemplateNameInput(raw: string): void {
    this.formName = raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[\s-]+/g, '_')
      .replace(/[^a-z0-9_]/g, '');
  }

  flowReadiness(flow: 'CONFIRMATION' | 'DOCUMENT' | 'RETURN'): string {
    const targetName = flow === 'CONFIRMATION'
      ? (this.bindConfirmation || 'ordario_confirmacao_consulta')
      : flow === 'DOCUMENT'
        ? (this.bindDocument || 'ordario_envio_documento')
        : (this.bindReturn || 'ordario_lembrete_retorno');
    const found = this.templates().find((t) => t.name === targetName);
    if (!found) return 'MISSING';
    if (this.mode() === 'META_OFFICIAL' && !this.isLiveMetaTemplates()) {
      return 'LOCAL_DRAFT';
    }
    return found.status || 'MISSING';
  }

  readinessLabel(flow: 'CONFIRMATION' | 'DOCUMENT' | 'RETURN'): string {
    const status = this.flowReadiness(flow);
    if (status === 'LOCAL_DRAFT') return 'Rascunho local';
    if (status === 'APPROVED') return 'Aprovado';
    if (status === 'PENDING') return 'Em análise';
    if (status === 'REJECTED') return 'Rejeitado';
    return 'Não criado';
  }

  insertVariable(token: string): void {
    this.formBodyText = `${this.formBodyText}${this.formBodyText && !this.formBodyText.endsWith(' ') ? ' ' : ''}${token}`;
  }

  setSampleValue(idx: number, val: string): void {
    const copy = [...this.formSamples];
    copy[idx] = val;
    this.formSamples = copy;
  }

  detectedVariables(): number[] {
    const matches = Array.from(this.formBodyText.matchAll(/\{\{(\d+)}}/g));
    const max = matches.reduce((acc, m) => Math.max(acc, Number(m[1] || 0)), 0);
    return Array.from({ length: max }, (_, i) => i + 1);
  }

  previewMessage(): string {
    return this.formBodyText.replace(/\{\{(\d+)}}/g, (_, num) => {
      const idx = Number(num) - 1;
      return this.formSamples[idx]?.trim() || `[Variável ${num}]`;
    });
  }

  connectWhatsappQr(): void {
    this.qrBusy.set(true);
    this.service.connectWhatsappQr().subscribe({
      next: (status) => {
        this.qrBusy.set(false);
        this.waStatus.set(status);
        this.enabled.set(status.enabled);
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
        this.enabled.set(status.enabled);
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
    this.service.disconnectWhatsappQr().subscribe({
      next: (status) => {
        this.qrBusy.set(false);
        this.waStatus.set(status);
        this.enabled.set(status.enabled);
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
    const customMsg = this.testCustomMessage().trim();
    const payload = this.isSavedMetaProvider()
      ? {
          phone,
          mode: this.testMode(),
          ...(this.testMode() === 'TEXT' && customMsg ? { message: customMsg } : {})
        }
      : { phone };
    this.service.sendWhatsappTestMessage(payload).subscribe({
      next: (res) => {
        this.sendingTest.set(false);
        this.testMessageFeedback.set(res);
        this.toast.show(res.message);
      },
      error: (err) => {
        this.sendingTest.set(false);
        const msg = err?.error?.detail || 'Falha ao enviar mensagem de teste.';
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

  cancelMetaEmbeddedSignup(): void {
    this.activeMetaSessionCleanup?.();
    this.activeMetaSessionCleanup = null;
    this.metaConnecting.set(false);
  }

  connectMetaEmbeddedSignup(): void {
    if (!this.termsAcceptedValue) {
      this.toast.show('Confirme a declaração de titularidade da conta Meta antes de conectar.');
      return;
    }

    const st = this.waStatus();
    if (!st?.metaEmbeddedSignupConfigured || !st.metaAppId || !st.metaEmbeddedSignupConfigId) {
      return;
    }

    const win = window as unknown as {
      FB?: {
        init: (cfg: Record<string, unknown>) => void;
        login: (cb: (resp: { authResponse?: { code?: string } }) => void, opts: Record<string, unknown>) => void;
      };
    };

    if (!win.FB) {
      this.preloadFacebookSdk(st.metaAppId);
      this.toast.show('Preparando conexão com o Facebook... clique novamente em 1 segundo.');
      return;
    }

    this.activeMetaSessionCleanup?.();
    win.FB.init({ appId: st.metaAppId, autoLogAppEvents: true, xfbml: true, version: 'v21.0' });
    this.metaConnecting.set(true);

    let authCode = '';
    let wabaId = '';
    let phoneNumberId = '';
    let coexistence = false;
    let settled = false;

    const cleanup = () => {
      window.removeEventListener('message', sessionListener);
      this.clearMetaFallbackTimer();
      this.activeMetaSessionCleanup = null;
    };

    const tryComplete = (allowMissingWaba = false) => {
      if (settled || !authCode || (!wabaId && !allowMissingWaba)) return;
      settled = true;
      cleanup();
      this.service
        .completeMetaEmbeddedSignup({
          code: authCode,
          wabaId: wabaId || null,
          phoneNumberId: phoneNumberId || null,
          termsAccepted: this.termsAcceptedValue,
          coexistence,
          redirectUri: window.location.href.split('#')[0]
        })
        .subscribe({
          next: (updated) => {
            this.metaConnecting.set(false);
            this.savedProviderCode.set('META_CLOUD_API');
            this.lastTestStatus.set('OK');
            this.lastTestMessage.set(null);
            this.waStatus.set(updated);
            this.enabled.set(true);
            this.enabledValue = true;
            this.environmentValue = 'PRODUCTION';
            this.wabaIdValue = updated.metaWabaId || wabaId;
            this.phoneNumberIdValue = updated.metaPhoneNumberId || phoneNumberId;
            this.loadTemplates();
            this.toast.show('WhatsApp Oficial da Meta conectado com sucesso!');
          },
          error: (err) => {
            this.metaConnecting.set(false);
            this.toast.show(err?.error?.detail || 'Falha ao concluir conexão com a Meta.');
          }
        });
    };

    const sessionListener = (event: MessageEvent) => {
      if (!event.origin.endsWith('facebook.com')) return;
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (data?.type !== 'WA_EMBEDDED_SIGNUP') return;
        if (
          (data.event === 'FINISH' || data.event === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING') &&
          data.data?.waba_id
        ) {
          wabaId = String(data.data.waba_id);
          phoneNumberId = data.data.phone_number_id ? String(data.data.phone_number_id) : '';
          coexistence = data.event === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING';
          tryComplete();
        } else if (data.event === 'CANCEL') {
          if (!settled) {
            settled = true;
            cleanup();
            this.metaConnecting.set(false);
            this.toast.show('Conexão com Facebook cancelada.');
          }
        }
      } catch {
        // ignore non-JSON messages
      }
    };

    window.addEventListener('message', sessionListener);
    this.activeMetaSessionCleanup = () => {
      settled = true;
      cleanup();
    };

    try {
      win.FB.login(
        (response) => {
          const code = response?.authResponse?.code;
          if (!code) {
            if (!settled) {
              settled = true;
              cleanup();
              this.metaConnecting.set(false);
              this.toast.show('Conexão com Facebook cancelada ou incompleta.');
            }
            return;
          }
          authCode = code;
          if (wabaId) {
            tryComplete(false);
          } else {
            this.clearMetaFallbackTimer();
            this.metaFallbackTimer = setTimeout(() => tryComplete(true), 2500);
          }
        },
        {
          config_id: st.metaEmbeddedSignupConfigId,
          response_type: 'code',
          override_default_response_type: true,
          extras: {
            setup: {},
            version: 'v4',
            featureType: 'whatsapp_business_app_onboarding',
            sessionInfoVersion: '3'
          }
        }
      );
    } catch (err: unknown) {
      if (!settled) {
        settled = true;
        cleanup();
        this.metaConnecting.set(false);
        this.toast.show(err instanceof Error ? err.message : 'Erro ao abrir login do Facebook.');
      }
    }
  }

  formatQrState(state?: string | null): string {
    switch (state) {
      case 'CONNECTED': return 'Conectado';
      case 'QRCODE': return 'Aguardando leitura';
      default: return 'Desconectado';
    }
  }

  templateStatusLabel(status: string): string {
    switch (status) {
      case 'APPROVED': return 'Aprovado';
      case 'PENDING': return 'Em análise';
      case 'REJECTED': return 'Rejeitado';
      case 'PAUSED': return 'Pausado';
      case 'DISABLED': return 'Desativado';
      default: return status;
    }
  }

  flowLabel(flow?: string | null): string {
    switch (flow) {
      case 'CONFIRMATION': return 'Confirmação';
      case 'DOCUMENT': return 'Documentos';
      case 'RETURN': return 'Retornos';
      default: return '—';
    }
  }

  formatDateTime(iso?: string | null): string {
    if (!iso) return '—';
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '—';
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(dt);
  }

  private applyConfigDto(dto: IntegrationConfigResponseDto): void {
    this.savedProviderCode.set(dto.providerCode ?? null);
    const isEvo = dto.providerCode === 'ORDARIO_QR' || dto.providerCode === 'EVOLUTION_API';
    this.mode.set(isEvo && this.qrUiEnabled() ? 'EVOLUTION' : 'META_OFFICIAL');
    this.enabled.set(dto.enabled);
    this.enabledValue = dto.enabled;
    this.environmentValue = dto.environment;
    this.termsAcceptedValue = dto.termsAccepted;
    this.hasSecrets.set(dto.hasSecrets);
    this.secretPlaceholder.set(dto.maskedSecrets?.['apiKey'] || 'Informe o Access Token da Meta');
    this.lastTestStatus.set(dto.lastTestStatus ?? null);
    this.lastTestMessage.set(dto.lastTestMessage ?? null);
    this.wabaIdValue = typeof dto.publicConfig?.['wabaId'] === 'string' ? String(dto.publicConfig['wabaId']) : '';
    const phoneId = dto.publicConfig?.['phoneNumberId'] || dto.publicConfig?.['baseUrl'];
    this.phoneNumberIdValue = typeof phoneId === 'string' ? phoneId : '';
  }

  hasTemplateNamed(name: string): boolean {
    return this.templates().some((t) => t.name === name);
  }

  private applyTemplatesOverview(ov: WhatsAppTemplatesOverviewDto): void {
    this.templatesOverview.set(ov);
    this.cdr.detectChanges();
    this.bindConfirmation = ov.templateConfirmation || 'ordario_confirmacao_consulta';
    this.bindDocument = ov.templateDocument || 'ordario_envio_documento';
    this.bindReturn = ov.templateReturn || 'ordario_lembrete_retorno';
  }

  private preloadFacebookSdk(appId: string): void {
    this.loadFacebookSdk(appId).catch(() => {});
  }

  private clearMetaFallbackTimer(): void {
    if (this.metaFallbackTimer) {
      clearTimeout(this.metaFallbackTimer);
      this.metaFallbackTimer = null;
    }
  }

  private loadFacebookSdk(appId: string): Promise<void> {
    const win = window as unknown as {
      FB?: { init: (cfg: Record<string, unknown>) => void };
      fbAsyncInit?: () => void;
    };
    if (win.FB) {
      win.FB.init({ appId, autoLogAppEvents: true, xfbml: true, version: 'v21.0' });
      this.fbSdkReady.set(true);
      return Promise.resolve();
    }
    if (this.fbSdkPromise) {
      return this.fbSdkPromise;
    }
    this.fbSdkPromise = new Promise((resolve, reject) => {
      win.fbAsyncInit = () => {
        win.FB?.init({ appId, autoLogAppEvents: true, xfbml: true, version: 'v21.0' });
        this.fbSdkReady.set(true);
        resolve();
      };
      if (document.getElementById('facebook-jssdk')) {
        return;
      }
      const script = document.createElement('script');
      script.id = 'facebook-jssdk';
      script.src = 'https://connect.facebook.net/pt_BR/sdk.js';
      script.async = true;
      script.defer = true;
      script.crossOrigin = 'anonymous';
      script.onerror = () => {
        this.fbSdkPromise = null;
        reject(new Error('Não foi possível carregar o SDK do Facebook.'));
      };
      document.body.appendChild(script);
    });
    return this.fbSdkPromise;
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
}
