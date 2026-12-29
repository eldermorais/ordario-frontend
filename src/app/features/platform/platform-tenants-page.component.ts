import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { DrawerComponent } from '../../shared/components/drawer/drawer.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import {
  ClinicPlanCode,
  ClinicStatus,
  PlatformAuditLogDto,
  PlatformClinicSummaryDto,
  PlatformOverviewDto,
  PlatformWhatsAppStatusDto
} from './models/platform.models';
import {
  WhatsAppTemplateDto,
  WhatsAppTemplatesOverviewDto,
  WhatsAppTestMessageMode,
  WhatsAppTestMessageResultDto
} from '../settings/integrations-settings.service';
import { PlatformService } from './services/platform.service';

@Component({
  selector: 'app-platform-tenants-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, DrawerComponent],
  template: `
    <div class="page-heading">
      <div>
        <div class="eyebrow">GESTÃO SAAS</div>
        <h1>Gestão de clínicas</h1>
        <p>Gerencie clínicas contratantes, planos, limites operacionais e status de acesso.</p>
      </div>
      <div class="heading-actions">
        <div class="platform-tabs" role="tablist" aria-label="Seções da plataforma">
          <button
            type="button"
            role="tab"
            class="platform-tab-btn"
            [class.active]="activeTab() === 'clinics'"
            (click)="selectTab('clinics')"
          >
            Clínicas
          </button>
          <button
            type="button"
            role="tab"
            class="platform-tab-btn"
            [class.active]="activeTab() === 'whatsapp'"
            (click)="selectTab('whatsapp')"
          >
            WhatsApp da Plataforma
          </button>
        </div>
        @if (activeTab() === 'clinics') {
          <button type="button" class="button primary" (click)="openCreateDrawer()">
            <app-icon name="plus" [size]="18" />
            Nova Clínica
          </button>
        }
      </div>
    </div>

    @if (activeTab() === 'clinics') {

    <!-- KPIs Globais -->
    @if (overview(); as kpi) {
      <section class="platform-kpis" aria-label="Indicadores da plataforma">
        <article class="kpi-card">
          <span>Total de Clínicas</span>
          <strong>{{ kpi.totalClinics }}</strong>
        </article>
        <article class="kpi-card">
          <span>Clínicas Ativas</span>
          <strong style="color: var(--primary);">{{ kpi.activeClinics }}</strong>
        </article>
        <article class="kpi-card">
          <span>Em Período Trial</span>
          <strong style="color: #876219;">{{ kpi.trialClinics }}</strong>
        </article>
        <article class="kpi-card">
          <span>Suspensas</span>
          <strong style="color: #ad3d3d;">{{ kpi.suspendedClinics }}</strong>
        </article>
      </section>
    }

    <!-- Card de Filtros (Fundo Branco Padronizado) -->
    <section class="filter-card">
      <div class="platform-filters-grid">
        <label class="field" style="margin: 0; flex: 1;">
          Buscar clínica
          <div class="search-input">
            <app-icon name="search" [size]="16" />
            <input
              type="text"
              placeholder="Nome, slug ou CNPJ"
              [ngModel]="searchQuery()"
              (ngModelChange)="searchQuery.set($event)"
              (keyup.enter)="loadClinics()"
            />
          </div>
        </label>

        <label class="field" style="margin: 0; min-width: 170px;">
          Status
          <select [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); loadClinics()">
            <option value="">Todos</option>
            <option value="ACTIVE">Ativa</option>
            <option value="TRIAL">Trial</option>
            <option value="SUSPENDED">Suspensa</option>
            <option value="CANCELLED">Cancelada</option>
          </select>
        </label>

        <label class="field" style="margin: 0; min-width: 170px;">
          Plano
          <select [ngModel]="planFilter()" (ngModelChange)="planFilter.set($event); loadClinics()">
            <option value="">Todos</option>
            <option value="TRIAL">Trial</option>
            <option value="ESSENCIAL">Essencial</option>
            <option value="STARTER">Starter (Legado)</option>
            <option value="PRO">Pro</option>
            <option value="ESCALA">Escala</option>
            <option value="ENTERPRISE">Enterprise</option>
          </select>
        </label>

        <div class="filter-actions-align">
          <button type="button" class="button" (click)="clearFilters()">Limpar filtros</button>
          <button type="button" class="button primary" (click)="loadClinics()">Filtrar</button>
        </div>
      </div>
    </section>

    <!-- Tabela de Clínicas -->
    <section class="patients-card" style="margin-top: 20px;">
      @if (isLoading()) {
        <div class="patient-state" role="status">
          <div class="spinner"></div>
          <h2>Carregando clínicas da plataforma...</h2>
        </div>
      } @else if (clinics().length === 0) {
        <div class="patient-state">
          <app-icon name="clinic" [size]="40" />
          <h2>Nenhuma clínica encontrada</h2>
          <p>Ajuste os filtros ou cadastre uma nova clínica manualmente.</p>
        </div>
      } @else {
        <div class="table-scroll">
          <table class="patient-table">
            <thead>
              <tr>
                <th>Clínica / Slug</th>
                <th>CNPJ</th>
                <th>Plano</th>
                <th>Uso / Limites</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              @for (c of clinics(); track c.id) {
                <tr>
                  <td>
                    <div style="display: flex; align-items: center; gap: 10px;">
                      <span class="swatch-dot" [style.background]="c.primaryColor"></span>
                      <div>
                        <strong>{{ c.name }}</strong>
                        <small>/login?clinic={{ c.slug }}</small>
                      </div>
                    </div>
                  </td>
                  <td>{{ c.cnpj || '—' }}</td>
                  <td>
                    <span class="badge">{{ c.planCode }}</span>
                  </td>
                  <td>
                    <small>{{ c.unitsCount }}/{{ c.maxUnits }} unid. · {{ c.usersCount }}/{{ c.maxUsers }} usu.</small>
                  </td>
                  <td>
                    <span
                      class="badge"
                      [class.status-1]="c.status === 'ACTIVE'"
                      [class.status-2]="c.status === 'TRIAL'"
                      [class.status-4]="c.status === 'SUSPENDED' || c.status === 'CANCELLED'"
                    >
                      {{ getStatusLabel(c.status) }}
                    </span>
                  </td>
                  <td>
                    <div class="row-actions">
                      <button type="button" class="table-action" (click)="openManageDrawer(c)">
                        Gerenciar
                      </button>
                      @if (c.status === 'SUSPENDED' || c.status === 'CANCELLED') {
                        <button type="button" class="table-action" (click)="activateClinic(c)">
                          Reativar
                        </button>
                      } @else {
                        <button
                          type="button"
                          class="table-action"
                          [attr.id]="'btn-assisted-' + c.slug"
                          (click)="startAssistedAccess(c)"
                        >
                          Implantação Assistida
                        </button>
                        <button type="button" class="table-action" style="color: #ad3d3d;" (click)="openSuspendDrawer(c)">
                          Suspender
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
    } @else {
      <!-- Aba: WhatsApp da Plataforma (Super Admin) -->
      @if (waLoading()) {
        <section class="patients-card">
          <div class="patient-state" role="status">
            <div class="spinner"></div>
            <h2>Carregando WhatsApp da plataforma...</h2>
          </div>
        </section>
      } @else {
        <div class="platform-wa-grid">
          <section class="filter-card">
            <div class="wa-plat-head">
              <div>
                <h2 style="margin: 0 0 4px;">Conta WhatsApp Oficial do Ordário</h2>
                <p style="margin: 0; font-size: 13px; color: var(--muted);">
                  Credenciais centrais para clínicas com o Add-on ativo. Nenhuma credencial é exposta às clínicas.
                </p>
              </div>
              <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
                <span class="badge" [class.status-1]="waEnabled()" [class.status-4]="!waEnabled()">
                  {{ waEnabled() ? 'Ativo' : 'Inativo' }}
                </span>
                @if (waStatus()?.qualityRating; as qr) {
                  <span
                    class="badge"
                    [class.status-1]="qr === 'GREEN'"
                    [class.status-2]="qr === 'YELLOW'"
                    [class.status-4]="qr === 'RED'"
                  >
                    Qualidade: {{ qr }}
                  </span>
                }
              </div>
            </div>

            @if (waStatus()?.metaAppId && waStatus()?.metaEmbeddedSignupConfigId) {
              <div class="wa-fb-plat-box">
                <div>
                  <strong>Conexão rápida com Facebook para Empresas</strong>
                  <p>Autorize a WABA oficial do Ordário em poucos cliques para preencher WABA ID, Phone ID e Token automaticamente.</p>
                </div>
                <button type="button" class="button facebook-btn" [disabled]="waBusy()" (click)="connectPlatformMetaEmbeddedSignup()">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M22.675 0h-21.35c-.732 0-1.325.593-1.325 1.325v21.351c0 .731.593 1.324 1.325 1.324h11.495v-9.294h-3.128v-3.622h3.128v-2.671c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12v9.293h6.116c.73 0 1.323-.593 1.323-1.325v-21.35c0-.732-.593-1.325-1.325-1.325z"/>
                  </svg>
                  Conectar com Facebook
                </button>
              </div>
            }

            <div class="wa-plat-form" style="margin-bottom: 12px;">
              <label class="field">
                Nome de exibição (visto pelas clínicas)
                <input type="text" [ngModel]="waDisplayName()" (ngModelChange)="waDisplayName.set($event)" placeholder="Ordário · Agendamentos" />
              </label>
              <label class="field">
                Número exibido
                <input type="text" [ngModel]="waDisplayPhone()" (ngModelChange)="waDisplayPhone.set($event)" placeholder="+55 41 99999-8986" />
              </label>
            </div>

            <details class="wa-advanced-box">
              <summary>Configuração manual / System User Token (avançado)</summary>
              <div class="wa-plat-form" style="margin-top: 12px;">
                <label class="field">
                  WABA ID
                  <input type="text" [ngModel]="waWabaId()" (ngModelChange)="waWabaId.set($event)" placeholder="Ex.: 4543738792547171" />
                </label>
                <label class="field">
                  Phone Number ID
                  <input type="text" [ngModel]="waPhoneNumberId()" (ngModelChange)="waPhoneNumberId.set($event)" placeholder="Ex.: 1564129333445067" />
                </label>
                <label class="field" style="grid-column: 1 / -1;">
                  Access Token (Meta Cloud API)
                  <input
                    type="password"
                    [ngModel]="waAccessToken()"
                    (ngModelChange)="waAccessToken.set($event)"
                    [placeholder]="waStatus()?.maskedAccessToken ? 'Salvo (' + waStatus()?.maskedAccessToken + ') — deixe vazio para manter' : 'Cole o System User Token da Meta'"
                    autocomplete="new-password"
                  />
                </label>
              </div>
            </details>

            <label class="check-field" style="margin: 12px 0 16px;">
              <input type="checkbox" [ngModel]="waEnabled()" (ngModelChange)="waEnabled.set($event)" />
              <span>Ativar número oficial da plataforma para clínicas com Add-on</span>
            </label>

            <div style="display: flex; gap: 10px; flex-wrap: wrap;">
              <button type="button" class="button primary" [disabled]="waBusy()" (click)="savePlatformWhatsApp()">
                {{ waBusy() ? 'Salvando...' : 'Salvar configuração' }}
              </button>
              <button type="button" class="button" [disabled]="waBusy()" (click)="testPlatformWhatsAppConnection()">
                Testar conexão
              </button>
            </div>

            @if (waStatus()?.lastTestMessage) {
              <div class="wa-test-note" [class.is-fail]="waStatus()?.lastTestStatus === 'FAILED'">
                <strong>Último teste ({{ waStatus()?.lastTestStatus }}):</strong> {{ waStatus()?.lastTestMessage }}
              </div>
            }

            <div class="wa-plat-test-box">
              <h3 style="margin: 0 0 10px; font-size: 14px;">Enviar teste agora</h3>
              <div class="wa-plat-test-grid">
                <label class="field" style="margin: 0;">
                  Telefone de destino
                  <input
                    type="text"
                    [ngModel]="waTestPhone()"
                    (ngModelChange)="waTestPhone.set($event)"
                    placeholder="(41) 99999-8986"
                  />
                </label>
                <label class="field" style="margin: 0;">
                  Modo de envio
                  <select [ngModel]="waTestMode()" (ngModelChange)="waTestMode.set($event)">
                    <option value="TEMPLATE">Template (janela 24h+)</option>
                    <option value="TEXT">Mensagem simples (24h)</option>
                  </select>
                </label>
                @if (waTestMode() === 'TEMPLATE') {
                  <label class="field" style="margin: 0; grid-column: 1 / -1;">
                    Template para testar
                    <select [ngModel]="waTestTemplateName()" (ngModelChange)="waTestTemplateName.set($event)">
                      @for (tpl of waTemplates(); track tpl.name) {
                        <option [value]="tpl.name">{{ tpl.name }} ({{ tpl.status }})</option>
                      }
                      @if (waTemplates().length === 0) {
                        <option value="ordario_confirmacao_consulta">ordario_confirmacao_consulta</option>
                        <option value="ordario_envio_documento">ordario_envio_documento</option>
                        <option value="ordario_lembrete_retorno">ordario_lembrete_retorno</option>
                        <option value="ordario_vaga_lista_espera">ordario_vaga_lista_espera</option>
                      }
                    </select>
                  </label>
                }
              </div>
              <div class="wa-plat-test-actions">
                <label class="field" style="flex: 1; margin: 0;">
                  Mensagem (opcional)
                  <input
                    type="text"
                    [ngModel]="waTestMsg()"
                    (ngModelChange)="waTestMsg.set($event)"
                    placeholder="Texto opcional..."
                  />
                </label>
                <button type="button" class="button primary" style="min-height: 42px;" [disabled]="waBusy()" (click)="sendPlatformTestMessage()">
                  Enviar teste agora
                </button>
              </div>
              @if (waTestResult(); as tr) {
                <p style="margin: 8px 0 0; font-size: 13px;" [style.color]="tr.ok ? 'var(--primary)' : '#ad3d3d'">
                  {{ tr.message }}
                </p>
              }
            </div>
          </section>

          <section class="filter-card">
            <h2 style="margin: 0 0 8px;">Franquias Mensais por Plano</h2>
            <p style="margin: 0 0 14px; font-size: 13px; color: var(--muted);">
              Consumo global no mês atual: <strong>{{ waStatus()?.monthlyUsedCount || 0 }}</strong> disparos
            </p>
            <div class="wa-quotas-grid">
              <label class="field">TRIAL<input type="number" min="0" [ngModel]="waQuotaTrial()" (ngModelChange)="waQuotaTrial.set($event)" /></label>
              <label class="field">ESSENCIAL<input type="number" min="0" [ngModel]="waQuotaEssencial()" (ngModelChange)="waQuotaEssencial.set($event)" /></label>
              <label class="field">PRO<input type="number" min="0" [ngModel]="waQuotaPro()" (ngModelChange)="waQuotaPro.set($event)" /></label>
              <label class="field">ESCALA<input type="number" min="0" [ngModel]="waQuotaEscala()" (ngModelChange)="waQuotaEscala.set($event)" /></label>
              <label class="field">ENTERPRISE<input type="number" min="0" [ngModel]="waQuotaEnterprise()" (ngModelChange)="waQuotaEnterprise.set($event)" /></label>
            </div>
            <button type="button" class="button primary" style="margin-top: 12px;" [disabled]="waBusy()" (click)="savePlatformWhatsApp()">
              Salvar Franquias
            </button>

            <div style="margin-top: 20px;">
              <h3 style="margin: 0 0 8px; font-size: 14px;">Top Clínicas no Mês</h3>
              @if ((waStatus()?.topClinics?.length || 0) === 0) {
                <p style="font-size: 13px; color: var(--muted); margin: 0;">Nenhum disparo registrado no mês atual.</p>
              } @else {
                <ul class="wa-top-list">
                  @for (tc of waStatus()?.topClinics || []; track tc.clinicId) {
                    <li>
                      <span>{{ tc.clinicName }}</span>
                      <strong>{{ tc.usedCount }} msgs</strong>
                    </li>
                  }
                </ul>
              }
            </div>
          </section>
        </div>

        <section class="patients-card" style="margin-top: 20px;">
          <div style="padding: 16px 20px; border-bottom: 1px solid var(--line); display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;">
            <div>
              <h3 style="margin: 0 0 2px;">Templates HSM da Plataforma</h3>
              <small style="color: var(--muted);">WABA: {{ waTemplatesOverview()?.wabaId || '—' }}</small>
            </div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <button type="button" class="button" [disabled]="waBusy()" (click)="provisionPlatformTemplates()">
                Criar Templates Padrão
              </button>
              <button type="button" class="button" [disabled]="waBusy()" (click)="loadPlatformWhatsAppTemplates()">
                Atualizar Status
              </button>
            </div>
          </div>
          @if (waTemplatesOverview()?.warnings?.length) {
            <div style="margin: 14px 20px 0; padding: 10px 14px; border-radius: 8px; background: #fffbeb; border: 1px solid #fde68a; color: #92400e; font-size: 13px;">
              @for (w of waTemplatesOverview()?.warnings || []; track $index) {
                <div>{{ w }}</div>
              }
            </div>
          }
          @if (waTemplates().length === 0) {
            <div class="patient-state">
              <p>Nenhum template carregado. Configure WABA/Token e clique em "Criar Templates Padrão" ou "Atualizar Status".</p>
            </div>
          } @else {
            <div class="table-scroll">
              <table class="patient-table">
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>Categoria</th>
                    <th>Fluxo</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  @for (tpl of waTemplates(); track tpl.name) {
                    <tr>
                      <td><strong>{{ tpl.name }}</strong></td>
                      <td>{{ tpl.category }}</td>
                      <td>{{ tpl.boundFlow || '—' }}</td>
                      <td>
                        <span class="badge" [class.status-1]="tpl.status === 'APPROVED'" [class.status-2]="tpl.status === 'PENDING'" [class.status-4]="tpl.status === 'REJECTED'">
                          {{ tpl.status }}
                        </span>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      }
    }

    <!-- Drawer: Gerenciar Plano & Auditoria -->
    <app-drawer
      [isOpen]="manageDrawerOpen()"
      [title]="selectedClinic()?.name || 'Gerenciar Clínica'"
      eyebrow="PLANO E LIMITES"
      (closed)="manageDrawerOpen.set(false)"
    >
      <div class="panel-body">
        <div class="form-row">
          <label class="field">
            Plano
            <select [ngModel]="editPlanCode()" (ngModelChange)="editPlanCode.set($event)">
              <option value="TRIAL">TRIAL</option>
              <option value="ESSENCIAL">ESSENCIAL</option>
              <option value="STARTER">STARTER</option>
              <option value="PRO">PRO</option>
              <option value="ESCALA">ESCALA</option>
              <option value="ENTERPRISE">ENTERPRISE</option>
            </select>
          </label>
          <label class="field">
            Máx. Unidades
            <input type="number" min="1" [ngModel]="editMaxUnits()" (ngModelChange)="editMaxUnits.set($event)" />
          </label>
        </div>

        <label class="field">
          Máx. Usuários
          <input type="number" min="1" [ngModel]="editMaxUsers()" (ngModelChange)="editMaxUsers.set($event)" />
        </label>

        <label class="check-field" style="margin-bottom: 14px;">
          <input type="checkbox" [ngModel]="editWhiteLabel()" (ngModelChange)="editWhiteLabel.set($event)" />
          <span>Habilitar personalização White-Label (logo, marca e cores)</span>
        </label>

        <label class="check-field" style="margin-bottom: 22px;">
          <input type="checkbox" [ngModel]="editShowPoweredBy()" (ngModelChange)="editShowPoweredBy.set($event)" />
          <span>Exibir "Powered by Ordário" no rodapé da barra lateral</span>
        </label>

        <div class="addon-box">
          <h3 style="margin: 0 0 10px; font-size: 14px;">Add-on WhatsApp Oficial do Ordário</h3>
          <label class="check-field" style="margin-bottom: 12px;">
            <input type="checkbox" [ngModel]="editWaAddonEnabled()" (ngModelChange)="editWaAddonEnabled.set($event)" />
            <span>Habilitar Add-on WhatsApp Ordário para esta clínica</span>
          </label>
          <div class="form-row">
            <label class="field">
              Override franquia mensal
              <input
                type="number"
                min="0"
                placeholder="Padrão do plano"
                [ngModel]="editWaQuotaOverride()"
                (ngModelChange)="editWaQuotaOverride.set($event === '' || $event === null ? null : +$event)"
              />
            </label>
            <label class="field">
              Taxa fixa mensal (R$)
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Ex.: 119.00"
                [ngModel]="editWaPriceReais()"
                (ngModelChange)="editWaPriceReais.set($event === '' || $event === null ? null : +$event)"
              />
            </label>
          </div>
          <div style="display: flex; gap: 10px; align-items: flex-end; margin-bottom: 8px;">
            <label class="field" style="flex: 1; margin: 0;">
              Créditos extras no mês
              <input
                type="number"
                min="0"
                [ngModel]="editWaExtraCredits()"
                (ngModelChange)="editWaExtraCredits.set($event === '' || $event === null ? 0 : +$event)"
              />
            </label>
            <button type="button" class="button" (click)="addWaExtraCredits(500)">+500 créditos</button>
          </div>
          @if (selectedClinic()?.whatsappManagedUsedThisMonth !== undefined) {
            <small style="color: var(--muted);">Uso no mês atual: {{ selectedClinic()?.whatsappManagedUsedThisMonth }} mensagens</small>
          }
        </div>

        <div class="operational-history">
          <h3>Auditoria Recente</h3>
          @if (auditLogs().length === 0) {
            <p style="font-size: 13px; color: var(--muted);">Nenhum evento administrativo registrado.</p>
          } @else {
            <ol>
              @for (log of auditLogs(); track log.id) {
                <li>
                  <strong>{{ log.action }}</strong>
                  <time>{{ log.createdAt | date:'dd/MM/yyyy HH:mm' }}</time>
                  @if (log.detailsJson) {
                    <p>{{ log.detailsJson }}</p>
                  }
                </li>
              }
            </ol>
          }
        </div>
      </div>
      <div class="panel-footer">
        <button type="button" class="button" (click)="manageDrawerOpen.set(false)">Fechar</button>
        <button type="button" class="button primary" [disabled]="isSubmitting()" (click)="savePlan()">
          {{ isSubmitting() ? 'Salvando...' : 'Salvar Plano' }}
        </button>
      </div>
    </app-drawer>

    <!-- Drawer: Suspender Clínica -->
    <app-drawer
      [isOpen]="suspendDrawerOpen()"
      title="Suspender Clínica"
      eyebrow="BLOQUEIO DE ACESSO"
      (closed)="suspendDrawerOpen.set(false)"
    >
      <div class="panel-body">
        <p class="form-intro">
          Ao suspender <strong>{{ selectedClinic()?.name }}</strong>, todos os usuários da clínica terão o acesso bloqueado imediatamente com erro HTTP 403 até a reativação.
        </p>
        <label class="field">
          Motivo da suspensão <span class="required">*</span>
          <textarea
            rows="4"
            placeholder="Ex.: Fatura vencida há mais de 10 dias"
            [ngModel]="suspendReason()"
            (ngModelChange)="suspendReason.set($event)"
          ></textarea>
        </label>
      </div>
      <div class="panel-footer">
        <button type="button" class="button" (click)="suspendDrawerOpen.set(false)">Cancelar</button>
        <button type="button" class="button danger solid" [disabled]="isSubmitting()" (click)="confirmSuspend()">
          {{ isSubmitting() ? 'Suspendendo...' : 'Confirmar Suspensão' }}
        </button>
      </div>
    </app-drawer>

    <!-- Drawer: Nova Clínica Manual -->
    <app-drawer
      [isOpen]="createDrawerOpen()"
      title="Provisionar Nova Clínica"
      eyebrow="ONBOARDING ADMINISTRATIVO"
      (closed)="createDrawerOpen.set(false)"
    >
      <div class="panel-body">
        <label class="field">
          Nome da Clínica <span class="required">*</span>
          <input type="text" [ngModel]="newClinicName()" (ngModelChange)="newClinicName.set($event)" />
        </label>
        <label class="field">
          Slug <span class="required">*</span>
          <input type="text" placeholder="ex.: clinica-nova" [ngModel]="newSlug()" (ngModelChange)="newSlug.set($event)" />
        </label>
        <label class="field">
          Nome do Administrador <span class="required">*</span>
          <input type="text" [ngModel]="newAdminName()" (ngModelChange)="newAdminName.set($event)" />
        </label>
        <label class="field">
          E-mail do Administrador <span class="required">*</span>
          <input type="email" [ngModel]="newAdminEmail()" (ngModelChange)="newAdminEmail.set($event)" />
        </label>
        <label class="field">
          Senha Inicial <span class="required">*</span>
          <input type="password" [ngModel]="newAdminPassword()" (ngModelChange)="newAdminPassword.set($event)" />
        </label>
      </div>
      <div class="panel-footer">
        <button type="button" class="button" (click)="createDrawerOpen.set(false)">Cancelar</button>
        <button type="button" class="button primary" [disabled]="isSubmitting()" (click)="submitCreateClinic()">
          {{ isSubmitting() ? 'Criando...' : 'Criar Clínica' }}
        </button>
      </div>
    </app-drawer>
  `,
  styles: [`
    .platform-kpis {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
      margin-bottom: 20px;
    }
    .kpi-card {
      background: #fff;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      padding: 18px 20px;
    }
    .kpi-card span {
      font-size: 13px;
      color: var(--muted);
    }
    .kpi-card strong {
      display: block;
      font-size: 28px;
      margin-top: 8px;
      font-weight: 650;
    }
    .filter-card {
      background: #fff;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      padding: 20px;
    }
    .platform-filters-grid {
      display: flex;
      gap: 16px;
      align-items: flex-end;
      flex-wrap: wrap;
    }
    .filter-actions-align {
      display: flex;
      gap: 10px;
      align-items: center;
    }
    .filter-actions-align .button {
      min-height: 44px;
    }
    .swatch-dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .platform-tabs {
      display: inline-flex;
      background: #f1f5f9;
      padding: 4px;
      border-radius: 10px;
      gap: 4px;
    }
    .platform-tab-btn {
      border: none;
      background: transparent;
      padding: 8px 14px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 600;
      color: var(--muted);
      cursor: pointer;
    }
    .platform-tab-btn.active {
      background: #fff;
      color: var(--ink);
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
    }
    .platform-wa-grid {
      display: grid;
      grid-template-columns: 1.4fr 1fr;
      gap: 20px;
    }
    .wa-plat-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      margin-bottom: 16px;
    }
    .wa-fb-plat-box {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
      padding: 14px 16px;
      border-radius: 10px;
      border: 1px solid #bfdbfe;
      background: #eff6ff;
      margin-bottom: 16px;
    }
    .wa-fb-plat-box strong {
      display: block;
      font-size: 14px;
      margin-bottom: 2px;
    }
    .wa-fb-plat-box p {
      margin: 0;
      font-size: 12.5px;
      color: var(--muted);
    }
    .wa-advanced-box {
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 10px 14px;
      background: #f8fafc;
    }
    .wa-advanced-box summary {
      cursor: pointer;
      font-size: 13px;
      font-weight: 600;
      color: var(--muted);
    }
    .wa-plat-form {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .wa-quotas-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .wa-plat-test-box {
      margin-top: 18px;
      padding-top: 16px;
      border-top: 1px solid var(--line);
    }
    .wa-plat-test-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 12px;
    }
    .wa-plat-test-actions {
      display: flex;
      gap: 10px;
      align-items: flex-end;
      flex-wrap: wrap;
    }
    .wa-test-note {
      margin-top: 12px;
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 13px;
      background: #ecfdf5;
      color: #065f46;
    }
    .wa-test-note.is-fail {
      background: #fef2f2;
      color: #991b1b;
    }
    .wa-top-list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .wa-top-list li {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
      padding: 8px 10px;
      background: #f8fafc;
      border-radius: 8px;
    }
    .addon-box {
      background: #f8fafc;
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 14px;
      margin-bottom: 18px;
    }
    @media (max-width: 900px) {
      .platform-kpis, .platform-wa-grid, .wa-plat-form {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .platform-wa-grid {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 600px) {
      .platform-kpis {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class PlatformTenantsPageComponent implements OnInit {
  private readonly platformService = inject(PlatformService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly overview = signal<PlatformOverviewDto | null>(null);
  readonly clinics = signal<PlatformClinicSummaryDto[]>([]);
  readonly isLoading = signal<boolean>(true);
  readonly isSubmitting = signal<boolean>(false);

  readonly searchQuery = signal<string>('');
  readonly statusFilter = signal<ClinicStatus | ''>('');
  readonly planFilter = signal<ClinicPlanCode | ''>('');

  readonly selectedClinic = signal<PlatformClinicSummaryDto | null>(null);
  readonly auditLogs = signal<PlatformAuditLogDto[]>([]);

  readonly manageDrawerOpen = signal<boolean>(false);
  readonly editPlanCode = signal<ClinicPlanCode>('PRO');
  readonly editMaxUnits = signal<number>(5);
  readonly editMaxUsers = signal<number>(25);
  readonly editWhiteLabel = signal<boolean>(true);
  readonly editShowPoweredBy = signal<boolean>(true);
  readonly editWaAddonEnabled = signal<boolean>(false);
  readonly editWaQuotaOverride = signal<number | null>(null);
  readonly editWaExtraCredits = signal<number>(0);
  readonly editWaPriceReais = signal<number | null>(null);

  readonly activeTab = signal<'clinics' | 'whatsapp'>('clinics');
  readonly waLoading = signal<boolean>(false);
  readonly waBusy = signal<boolean>(false);
  readonly waStatus = signal<PlatformWhatsAppStatusDto | null>(null);
  readonly waEnabled = signal<boolean>(false);
  readonly waWabaId = signal<string>('');
  readonly waPhoneNumberId = signal<string>('');
  readonly waDisplayName = signal<string>('');
  readonly waDisplayPhone = signal<string>('');
  readonly waAccessToken = signal<string>('');
  readonly waQuotaTrial = signal<number>(100);
  readonly waQuotaStarter = signal<number>(500);
  readonly waQuotaEssencial = signal<number>(1000);
  readonly waQuotaPro = signal<number>(1500);
  readonly waQuotaEscala = signal<number>(2500);
  readonly waQuotaEnterprise = signal<number>(4000);
  readonly waTestPhone = signal<string>('');
  readonly waTestMode = signal<WhatsAppTestMessageMode>('TEMPLATE');
  readonly waTestTemplateName = signal<string>('ordario_confirmacao_consulta');
  readonly waTestMsg = signal<string>('');
  readonly waTestResult = signal<WhatsAppTestMessageResultDto | null>(null);
  readonly waTemplatesOverview = signal<WhatsAppTemplatesOverviewDto | null>(null);
  readonly waTemplates = signal<WhatsAppTemplateDto[]>([]);
  private fbSdkPromise: Promise<void> | null = null;

  readonly suspendDrawerOpen = signal<boolean>(false);
  readonly suspendReason = signal<string>('');

  readonly createDrawerOpen = signal<boolean>(false);
  readonly newClinicName = signal<string>('');
  readonly newSlug = signal<string>('');
  readonly newAdminName = signal<string>('');
  readonly newAdminEmail = signal<string>('');
  readonly newAdminPassword = signal<string>('');

  ngOnInit(): void {
    this.refreshAll();
  }

  refreshAll(): void {
    this.platformService.getOverview().subscribe({
      next: (ov) => this.overview.set(ov),
      error: () => this.toast.error('Erro ao carregar indicadores da plataforma.')
    });
    this.loadClinics();
  }

  loadClinics(): void {
    this.isLoading.set(true);
    this.platformService.listClinics(this.searchQuery(), this.statusFilter(), this.planFilter()).subscribe({
      next: (list) => {
        this.clinics.set(list);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.error('Erro ao listar clínicas.');
      }
    });
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.statusFilter.set('');
    this.planFilter.set('');
    this.loadClinics();
  }

  getStatusLabel(status: ClinicStatus): string {
    if (status === 'ACTIVE') return 'Ativa';
    if (status === 'TRIAL') return 'Trial';
    if (status === 'SUSPENDED') return 'Suspensa';
    return 'Cancelada';
  }

  openManageDrawer(clinic: PlatformClinicSummaryDto): void {
    this.selectedClinic.set(clinic);
    this.editPlanCode.set(clinic.planCode);
    this.editMaxUnits.set(clinic.maxUnits);
    this.editMaxUsers.set(clinic.maxUsers);
    this.editWhiteLabel.set(clinic.whiteLabelEnabled);
    this.editShowPoweredBy.set(clinic.showPoweredBy);
    this.editWaAddonEnabled.set(Boolean(clinic.whatsappManagedAddonEnabled));
    this.editWaQuotaOverride.set(clinic.whatsappManagedQuotaOverride ?? null);
    this.editWaExtraCredits.set(clinic.whatsappManagedExtraCredits ?? 0);
    this.editWaPriceReais.set(
      clinic.whatsappManagedAddonPriceCents != null ? clinic.whatsappManagedAddonPriceCents / 100 : null
    );
    this.auditLogs.set([]);
    this.manageDrawerOpen.set(true);

    this.platformService.getClinicDetail(clinic.id).subscribe({
      next: (detail) => this.auditLogs.set(detail.auditLogs),
      error: () => {
        // Silencioso no histórico
      }
    });
  }

  addWaExtraCredits(delta: number): void {
    this.editWaExtraCredits.set(Math.max(0, (this.editWaExtraCredits() || 0) + delta));
  }

  selectTab(tab: 'clinics' | 'whatsapp'): void {
    this.activeTab.set(tab);
    if (tab === 'whatsapp' && !this.waStatus()) {
      this.loadPlatformWhatsApp();
    }
  }

  loadPlatformWhatsApp(): void {
    this.waLoading.set(true);
    this.platformService.getPlatformWhatsApp().subscribe({
      next: (status) => {
        this.waLoading.set(false);
        this.applyPlatformWaStatus(status);
        this.loadPlatformWhatsAppTemplates();
      },
      error: () => {
        this.waLoading.set(false);
        this.toast.error('Erro ao carregar WhatsApp da plataforma.');
      }
    });
  }

  savePlatformWhatsApp(): void {
    this.waBusy.set(true);
    this.platformService.updatePlatformWhatsApp({
      enabled: this.waEnabled(),
      wabaId: this.waWabaId().trim() || null,
      phoneNumberId: this.waPhoneNumberId().trim() || null,
      displayName: this.waDisplayName().trim() || null,
      displayPhoneNumber: this.waDisplayPhone().trim() || null,
      accessToken: this.waAccessToken().trim() || null,
      quotaTrial: this.waQuotaTrial(),
      quotaStarter: this.waQuotaStarter(),
      quotaEssencial: this.waQuotaEssencial(),
      quotaPro: this.waQuotaPro(),
      quotaEscala: this.waQuotaEscala(),
      quotaEnterprise: this.waQuotaEnterprise()
    }).subscribe({
      next: (status) => {
        this.waBusy.set(false);
        this.waAccessToken.set('');
        this.applyPlatformWaStatus(status);
        this.toast.success('Configuração do WhatsApp da plataforma salva.');
      },
      error: (err) => {
        this.waBusy.set(false);
        this.toast.error(err?.error?.detail || 'Erro ao salvar WhatsApp da plataforma.');
      }
    });
  }

  testPlatformWhatsAppConnection(): void {
    this.waBusy.set(true);
    this.platformService.testPlatformWhatsAppConnection().subscribe({
      next: (status) => {
        this.waBusy.set(false);
        this.applyPlatformWaStatus(status);
        this.toast.success(status.lastTestMessage || 'Teste concluído.');
      },
      error: (err) => {
        this.waBusy.set(false);
        this.toast.error(err?.error?.detail || 'Erro ao testar conexão.');
      }
    });
  }

  sendPlatformTestMessage(): void {
    if (!this.waTestPhone().trim()) {
      this.toast.warning('Informe o telefone de destino para o teste.');
      return;
    }
    this.waBusy.set(true);
    this.platformService.sendPlatformWhatsAppTestMessage({
      phone: this.waTestPhone().trim(),
      mode: this.waTestMode(),
      templateName: this.waTestMode() === 'TEMPLATE' ? this.waTestTemplateName() : undefined,
      message: this.waTestMsg().trim() || undefined
    }).subscribe({
      next: (res) => {
        this.waBusy.set(false);
        this.waTestResult.set(res);
        if (res.ok) {
          this.toast.success(res.message);
        } else {
          this.toast.error(res.message);
        }
      },
      error: (err) => {
        this.waBusy.set(false);
        this.toast.error(err?.error?.detail || 'Erro ao enviar teste.');
      }
    });
  }

  loadPlatformWhatsAppTemplates(): void {
    this.platformService.listPlatformWhatsAppTemplates().subscribe({
      next: (ov) => {
        this.waTemplatesOverview.set(ov);
        this.waTemplates.set(ov.templates || []);
      },
      error: () => {}
    });
  }

  provisionPlatformTemplates(): void {
    this.waBusy.set(true);
    this.platformService.provisionPlatformWhatsAppDefaultTemplates().subscribe({
      next: (ov) => {
        this.waBusy.set(false);
        this.waTemplatesOverview.set(ov);
        this.waTemplates.set(ov.templates || []);
        this.toast.success('Templates padrão provisionados na WABA da plataforma.');
      },
      error: (err) => {
        this.waBusy.set(false);
        this.toast.error(err?.error?.detail || 'Erro ao provisionar templates.');
      }
    });
  }

  connectPlatformMetaEmbeddedSignup(): void {
    const status = this.waStatus();
    if (!status?.metaAppId || !status?.metaEmbeddedSignupConfigId) {
      this.toast.warning('Embedded Signup da Meta não configurado no servidor.');
      return;
    }
    const win = window as unknown as {
      FB?: { init: (cfg: Record<string, unknown>) => void; login: (cb: (r: { authResponse?: { code?: string } }) => void, opts: Record<string, unknown>) => void };
    };
    if (!win.FB) {
      this.toast.warning('SDK do Facebook ainda não carregado. Tente novamente.');
      return;
    }
    win.FB.init({ appId: status.metaAppId, autoLogAppEvents: true, xfbml: true, version: 'v21.0' });
    this.waBusy.set(true);
    win.FB.login((res) => {
      const code = res?.authResponse?.code;
      if (!code) {
        this.waBusy.set(false);
        this.toast.warning('Conexão cancelada no pop-up do Facebook.');
        return;
      }
      this.platformService.completePlatformWhatsAppEmbeddedSignup({
        code,
        termsAccepted: true,
        coexistence: false,
        redirectUri: window.location.href
      }).subscribe({
        next: (updated) => {
          this.waBusy.set(false);
          this.applyPlatformWaStatus(updated);
          this.loadPlatformWhatsAppTemplates();
          this.toast.success('Conta oficial da plataforma conectada!');
        },
        error: (err) => {
          this.waBusy.set(false);
          this.toast.error(err?.error?.detail || 'Erro ao concluir Embedded Signup da plataforma.');
        }
      });
    }, {
      config_id: status.metaEmbeddedSignupConfigId,
      response_type: 'code',
      override_default_response_type: true,
      extras: { setup: {}, featureType: 'whatsapp_business_app_onboarding', sessionInfoVersion: '3', version: 'v4' }
    });
  }

  private applyPlatformWaStatus(status: PlatformWhatsAppStatusDto): void {
    this.waStatus.set(status);
    this.waEnabled.set(status.enabled);
    this.waWabaId.set(status.wabaId || '');
    this.waPhoneNumberId.set(status.phoneNumberId || '');
    this.waDisplayName.set(status.displayName || '');
    this.waDisplayPhone.set(status.displayPhoneNumber || '');
    this.waQuotaTrial.set(status.quotaTrial);
    this.waQuotaStarter.set(status.quotaStarter);
    this.waQuotaEssencial.set(status.quotaEssencial);
    this.waQuotaPro.set(status.quotaPro);
    this.waQuotaEscala.set(status.quotaEscala);
    this.waQuotaEnterprise.set(status.quotaEnterprise);
    if (status.metaAppId && status.metaEmbeddedSignupConfigId) {
      this.loadFacebookSdk(status.metaAppId).catch(() => {});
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
    if (this.fbSdkPromise) {
      return this.fbSdkPromise;
    }
    this.fbSdkPromise = new Promise((resolve, reject) => {
      win.fbAsyncInit = () => {
        win.FB?.init({ appId, autoLogAppEvents: true, xfbml: true, version: 'v21.0' });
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

  savePlan(): void {
    const clinic = this.selectedClinic();
    if (!clinic) return;

    const priceReais = this.editWaPriceReais();
    const overrideVal = this.editWaQuotaOverride();
    this.isSubmitting.set(true);
    this.platformService.updatePlan(clinic.id, {
      planCode: this.editPlanCode(),
      maxUnits: this.editMaxUnits(),
      maxUsers: this.editMaxUsers(),
      whiteLabelEnabled: this.editWhiteLabel(),
      showPoweredBy: this.editShowPoweredBy(),
      whatsappManagedAddonEnabled: this.editWaAddonEnabled(),
      whatsappManagedQuotaOverride: overrideVal,
      clearWhatsappManagedQuotaOverride: overrideVal === null,
      whatsappManagedExtraCredits: this.editWaExtraCredits(),
      whatsappManagedAddonPriceCents: priceReais != null ? Math.round(priceReais * 100) : undefined
    }).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.manageDrawerOpen.set(false);
        this.toast.success('Plano e limites atualizados.');
        this.refreshAll();
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.toast.error(err?.error?.detail || 'Erro ao atualizar plano.');
      }
    });
  }

  openSuspendDrawer(clinic: PlatformClinicSummaryDto): void {
    this.selectedClinic.set(clinic);
    this.suspendReason.set('');
    this.suspendDrawerOpen.set(true);
  }

  confirmSuspend(): void {
    const clinic = this.selectedClinic();
    if (!clinic) return;
    if (!this.suspendReason().trim()) {
      this.toast.warning('Informe o motivo da suspensão.');
      return;
    }

    this.isSubmitting.set(true);
    this.platformService.suspendClinic(clinic.id, this.suspendReason().trim()).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.suspendDrawerOpen.set(false);
        this.toast.success('Clínica suspensa com sucesso.');
        this.refreshAll();
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.toast.error(err?.error?.detail || 'Erro ao suspender clínica.');
      }
    });
  }

  activateClinic(clinic: PlatformClinicSummaryDto): void {
    this.platformService.activateClinic(clinic.id).subscribe({
      next: () => {
        this.toast.success('Clínica reativada com sucesso.');
        this.refreshAll();
      },
      error: () => this.toast.error('Erro ao reativar clínica.')
    });
  }

  startAssistedAccess(clinic: PlatformClinicSummaryDto): void {
    this.platformService.startAssistedAccess(clinic.id, 'Implantação assistida via Painel da Plataforma').subscribe({
      next: (res) => {
        this.toast.success(`Modo Implantação Assistida iniciado para ${res.clinicName}.`);
        this.auth.enterAssistedMode({
          token: res.token,
          user: res.user,
          clinicName: res.clinicName
        });
      },
      error: (err) => {
        this.toast.error(err?.error?.detail || 'Não foi possível iniciar implantação assistida.');
      }
    });
  }

  openCreateDrawer(): void {
    this.newClinicName.set('');
    this.newSlug.set('');
    this.newAdminName.set('');
    this.newAdminEmail.set('');
    this.newAdminPassword.set('');
    this.createDrawerOpen.set(true);
  }

  submitCreateClinic(): void {
    if (!this.newClinicName().trim() || !this.newSlug().trim() || !this.newAdminName().trim()
        || !this.newAdminEmail().trim() || this.newAdminPassword().length < 8) {
      this.toast.warning('Preencha todos os campos obrigatórios (senha mínima de 8 caracteres).');
      return;
    }

    this.isSubmitting.set(true);
    this.platformService.createClinic({
      clinicName: this.newClinicName().trim(),
      slug: this.newSlug().trim(),
      adminName: this.newAdminName().trim(),
      adminEmail: this.newAdminEmail().trim(),
      adminPassword: this.newAdminPassword(),
      acceptedTerms: true
    }).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.createDrawerOpen.set(false);
        this.toast.success('Clínica provisionada com sucesso.');
        this.refreshAll();
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.toast.error(err?.error?.detail || 'Erro ao provisionar clínica.');
      }
    });
  }
}
