import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CreateSncrBatchRequestDto,
  IntegrationConfigResponseDto,
  IntegrationEnvironment,
  IntegrationType,
  IntegrationsSettingsService,
  SncrBatchResponseDto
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
          Cada clínica conecta suas próprias contas de Assinatura ICP-Brasil, WhatsApp, E-mail e NFS-e.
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
                    [class.is-selected]="whatsappMode(card) === 'ORDARIO_MANAGED'"
                    (click)="selectWhatsappMode(card, 'ORDARIO_MANAGED')"
                  >
                    <div class="wa-mode-top">
                      <strong>Ordário Oficial</strong>
                      <span class="wa-pill wa-pill-pro">Plano Pro · Plug &amp; Play</span>
                    </div>
                    <small>Envio automático via API Oficial da Meta gerenciada pelo Ordário. Sem cadastro externo.</small>
                  </button>

                  <button
                    type="button"
                    class="wa-mode-option"
                    [class.is-selected]="whatsappMode(card) === 'WA_ME'"
                    (click)="selectWhatsappMode(card, 'WA_ME')"
                  >
                    <div class="wa-mode-top">
                      <strong>1-Clique (wa.me)</strong>
                      <span class="wa-pill wa-pill-free">Grátis · Zero Config</span>
                    </div>
                    <small>Abre o WhatsApp da clínica já preenchido com a mensagem e o link seguro.</small>
                  </button>

                  <button
                    type="button"
                    class="wa-mode-option"
                    [class.is-selected]="whatsappMode(card) === 'BYOC'"
                    (click)="selectWhatsappMode(card, 'BYOC')"
                  >
                    <div class="wa-mode-top">
                      <strong>API Própria (BYOC)</strong>
                      <span class="wa-pill">Avançado</span>
                    </div>
                    <small>Conecte sua própria conta Meta Cloud API (HSM), Evolution API ou Z-API.</small>
                  </button>
                </div>

                @if (whatsappMode(card) === 'ORDARIO_MANAGED') {
                  <div class="wa-managed-box">
                    <strong>Modo Plug &amp; Play ativado — zero configuração externa</strong>
                    <ul>
                      <li>Número oficial verificado do Ordário (Meta Cloud API)</li>
                      <li>3 Templates HSM pré-aprovados (Confirmação, Receitas e Retornos)</li>
                      <li>Franquia inclusa: 300 disparos/mês (Pro) · 1.000/mês (Enterprise)</li>
                    </ul>
                  </div>

                  <label class="check-field toggle-field">
                    <input type="checkbox" [(ngModel)]="card.enabled" [name]="'enabled-' + card.integrationType" />
                    <span>Envio automático gerenciado habilitado</span>
                  </label>
                } @else if (whatsappMode(card) === 'WA_ME') {
                  <div class="wa-simple-box">
                    <strong>Modo WhatsApp Web 1-Clique pronto para uso</strong>
                    <p>Não exige token, conta Meta ou cadastro externo. Ao clicar em enviar receita ou retorno, o WhatsApp abre com a mensagem pronta.</p>
                  </div>

                  <label class="check-field toggle-field">
                    <input type="checkbox" [(ngModel)]="card.enabled" [name]="'enabled-' + card.integrationType" />
                    <span>Integração habilitada</span>
                  </label>
                }
              }

              @if (!isZeroConfigWhatsapp(card)) {
                <label class="field">
                  Provedor
                  <select [(ngModel)]="card.providerCode" [name]="'prov-' + card.integrationType">
                    @for (opt of card.providerOptions; track opt.code) {
                      <option [value]="opt.code">{{ opt.label }}</option>
                    }
                  </select>
                </label>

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

                <label class="field">
                  {{ card.publicFieldLabel }}
                  <input
                    type="text"
                    [(ngModel)]="card.publicFieldValue"
                    [name]="'pub-' + card.integrationType"
                    [placeholder]="card.integrationType === 'EMAIL' ? 'Ex.: Clínica Horizonte' : 'Opcional em Sandbox'"
                  />
                </label>
              }

              @if (card.integrationType === 'EMAIL') {
                <label class="field">
                  E-mail Remetente *
                  <input
                    type="email"
                    [(ngModel)]="card.fromEmail"
                    [name]="'fromEmail-' + card.integrationType"
                    placeholder="Ex.: atendimento@clinica.com.br"
                  />
                </label>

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
                }
              }

              @if (!isZeroConfigWhatsapp(card)) {
                <label class="field">
                  <span>
                    {{ card.secretFieldLabel }}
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

              @if (card.lastTestMessage) {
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
      grid-template-columns: repeat(3, minmax(0, 1fr));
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
export class IntegrationsSettingsPanelComponent implements OnInit {
  private readonly service = inject(IntegrationsSettingsService);
  private readonly toast = inject(ToastService);

  readonly loading = signal(false);
  readonly cards = signal<IntegrationCardForm[]>([]);
  readonly batches = signal<SncrBatchResponseDto[]>([]);
  readonly creatingBatch = signal(false);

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

  loadAll(): void {
    this.loading.set(true);
    this.service.listIntegrations().subscribe({
      next: (items) => {
        this.loading.set(false);
        this.cards.set(items.map((item) => this.toCardForm(item)));
      },
      error: () => {
        this.loading.set(false);
        this.toast.show('Erro ao carregar configurações de integrações.');
      }
    });

    this.service.listSncrBatches().subscribe({
      next: (list) => this.batches.set(list),
      error: () => {}
    });
  }

  whatsappMode(card: IntegrationCardForm): 'ORDARIO_MANAGED' | 'WA_ME' | 'BYOC' {
    if (card.providerCode === 'ORDARIO_MANAGED') return 'ORDARIO_MANAGED';
    if (card.providerCode === 'WA_ME') return 'WA_ME';
    return 'BYOC';
  }

  selectWhatsappMode(card: IntegrationCardForm, mode: 'ORDARIO_MANAGED' | 'WA_ME' | 'BYOC'): void {
    if (mode === 'ORDARIO_MANAGED') {
      card.providerCode = 'ORDARIO_MANAGED';
      card.environment = 'PRODUCTION';
      card.enabled = true;
    } else if (mode === 'WA_ME') {
      card.providerCode = 'WA_ME';
      card.enabled = true;
    } else if (card.providerCode === 'ORDARIO_MANAGED' || card.providerCode === 'WA_ME') {
      card.providerCode = 'META_CLOUD_API';
    }
    this.cards.update((list) => [...list]);
  }

  isZeroConfigWhatsapp(card: IntegrationCardForm): boolean {
    return card.integrationType === 'WHATSAPP'
      && (card.providerCode === 'ORDARIO_MANAGED' || card.providerCode === 'WA_ME');
  }

  saveCard(card: IntegrationCardForm): void {
    card.saving = true;
    const publicConfig: Record<string, unknown> = {};
    if (!this.isZeroConfigWhatsapp(card) && card.publicFieldValue.trim()) {
      publicConfig[card.publicFieldKey] = card.publicFieldValue.trim();
    }
    if (card.integrationType === 'EMAIL') {
      if (card.fromEmail?.trim()) publicConfig['fromEmail'] = card.fromEmail.trim();
      if (card.smtpHost?.trim()) publicConfig['smtpHost'] = card.smtpHost.trim();
      if (card.smtpPort?.trim()) publicConfig['smtpPort'] = card.smtpPort.trim();
      if (card.smtpUsername?.trim()) publicConfig['smtpUsername'] = card.smtpUsername.trim();
      publicConfig['smtpStartTls'] = card.smtpStartTls ?? true;
    }
    if (card.integrationType === 'WHATSAPP' && !this.isZeroConfigWhatsapp(card)) {
      if (card.templateDocument?.trim()) publicConfig['templateDocument'] = card.templateDocument.trim();
      if (card.templateConfirmation?.trim()) publicConfig['templateConfirmation'] = card.templateConfirmation.trim();
      if (card.templateReturn?.trim()) publicConfig['templateReturn'] = card.templateReturn.trim();
    }
    const secrets: Record<string, string> = {};
    if (!this.isZeroConfigWhatsapp(card) && card.secretFieldValue.trim() && !card.secretFieldValue.trim().startsWith('••••')) {
      secrets[card.secretFieldKey] = card.secretFieldValue.trim();
    }

    const billingOwner = card.integrationType === 'WHATSAPP' && card.providerCode === 'ORDARIO_MANAGED'
      ? 'PLATFORM_MANAGED'
      : 'CLINIC_BYOC';

    this.service.upsertIntegration(card.integrationType, {
      billingOwner,
      providerCode: card.providerCode,
      enabled: card.enabled,
      environment: card.environment,
      publicConfig,
      secrets,
      termsAccepted: card.termsAccepted
    }).subscribe({
      next: (saved) => {
        card.saving = false;
        card.hasSecrets = saved.hasSecrets;
        card.termsAccepted = saved.termsAccepted;
        card.secretFieldValue = '';
        card.secretPlaceholder = saved.maskedSecrets[card.secretFieldKey] || 'Informe a chave de API';
        this.cards.update((list) => [...list]);
        this.toast.show(`Configuração de ${card.title} salva.`);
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
            { code: 'SANDBOX_PADES', label: 'Sandbox PAdES (Homologação Local)' },
            { code: 'BIRD_ID', label: 'Soluti BirdID (Nuvem ICP-Brasil)' },
            { code: 'VIDAAS', label: 'Valid VidaaS (Nuvem ICP-Brasil)' }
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
            { code: 'EVOLUTION_API', label: 'Evolution API (Self-hosted / Instância)' },
            { code: 'Z_API', label: 'Z-API' }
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
            { code: 'FOCUS_NFE', label: 'Focus NFe' },
            { code: 'E_NOTAS', label: 'eNotas' },
            { code: 'PLUG_NOTAS', label: 'PlugNotas' }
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
