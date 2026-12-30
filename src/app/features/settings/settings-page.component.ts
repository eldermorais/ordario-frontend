import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SettingsService } from './services/settings.service';
import { ClinicContextService } from '../../core/context/clinic-context.service';
import { ToastService } from '../../core/services/toast.service';
import { DialogService } from '../../core/services/dialog.service';
import {
  UserCreateDto,
  UserResponseDto,
  UserRole,
  UserUpdateDto
} from '../../models/auth.models';
import {
  ClinicResponseDto,
  ClinicUpdateDto,
  UnitRequestDto,
  UnitResponseDto
} from '../../models/clinic.models';
import {
  ProcedureDto,
  ProfessionalResponseDto,
  ProfessionalUpsertDto,
  SpecialtyDto
} from '../../models/catalog.models';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { DrawerComponent } from '../../shared/components/drawer/drawer.component';
import { IntegrationsSettingsPanelComponent } from './integrations-settings-panel.component';
import { WhatsappSettingsPanelComponent } from './whatsapp-settings-panel.component';
import { BrandingSettingsPanelComponent } from './branding-settings-panel.component';
import { ImportMigrationPanelComponent } from './import-migration-panel.component';
import { BillingSubscriptionPanelComponent } from './billing-subscription-panel.component';
import { AiSchedulingSettingsPanelComponent } from './ai-scheduling-settings-panel.component';
import { OnboardingChecklistComponent } from '../../shared/components/onboarding-checklist/onboarding-checklist.component';

export type SettingsTab = 'clinic' | 'branding' | 'units' | 'professionals' | 'procedures' | 'users' | 'whatsapp' | 'ai-assistant' | 'integrations' | 'import' | 'billing';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IconComponent,
    AvatarComponent,
    DrawerComponent,
    IntegrationsSettingsPanelComponent,
    WhatsappSettingsPanelComponent,
    BrandingSettingsPanelComponent,
    ImportMigrationPanelComponent,
    BillingSubscriptionPanelComponent,
    AiSchedulingSettingsPanelComponent,
    OnboardingChecklistComponent
  ],
  template: `
    <!-- Cabeçalho da Página -->
    <div class="page-heading">
      <div>
        <div class="eyebrow">ADMINISTRAÇÃO</div>
        <h1>Configurações da Clínica</h1>
        <p>Dados cadastrais, unidades de atendimento, catálogo clínico e controle de operadores RBAC.</p>
      </div>
      <div class="heading-actions">
        @if (activeTab() === 'clinic') {
          <button type="button" class="button primary" aria-label="Editar Dados da Clínica" (click)="openEditClinicDrawer()">
            <app-icon [name]="'edit'" [size]="18" />
            Editar Dados da Clínica
          </button>
        } @else if (activeTab() === 'units') {
          <button type="button" class="button primary" aria-label="Nova Unidade" (click)="openCreateUnitDrawer()">
            <app-icon [name]="'plus'" [size]="18" />
            Nova Unidade
          </button>
        } @else if (activeTab() === 'professionals') {
          <button type="button" class="button primary" aria-label="Novo Profissional" (click)="openCreateDoctorDrawer()">
            <app-icon [name]="'plus'" [size]="18" />
            Novo Profissional
          </button>
        } @else if (activeTab() === 'procedures') {
          <button type="button" class="button secondary" aria-label="Nova Especialidade" (click)="openCreateSpecialtyDrawer()">
            <app-icon [name]="'plus'" [size]="18" />
            Nova Especialidade
          </button>
          <button type="button" class="button primary" aria-label="Novo Procedimento" (click)="openCreateProcedureDrawer()">
            <app-icon [name]="'plus'" [size]="18" />
            Novo Procedimento
          </button>
        } @else if (activeTab() === 'users') {
          <button type="button" class="button primary" aria-label="Novo Operador" (click)="openCreateUserDrawer()">
            <app-icon [name]="'plus'" [size]="18" />
            Novo Operador
          </button>
        }
      </div>
    </div>

    @if (activeTab() === 'clinic') {
      <app-onboarding-checklist />
    }

    <!-- Layout de Configurações: Barra Lateral Agrupada + Conteúdo -->
    <div class="settings-layout">
      <nav class="settings-tabs" role="tablist" aria-label="Configurações da clínica">
        <div class="settings-nav-group">
          <small class="settings-nav-label">CLÍNICA</small>
          <button
            type="button"
            role="tab"
            class="settings-tab-btn"
            [attr.aria-selected]="activeTab() === 'clinic'"
            [class.active]="activeTab() === 'clinic'"
            (click)="setTab('clinic')"
          >
            <app-icon [name]="'clinic'" [size]="18" />
            Dados da Clínica
          </button>

          <button
            type="button"
            role="tab"
            class="settings-tab-btn"
            [attr.aria-selected]="activeTab() === 'branding'"
            [class.active]="activeTab() === 'branding'"
            (click)="setTab('branding')"
          >
            <app-icon [name]="'edit'" [size]="18" />
            Identidade Visual
          </button>

          <button
            type="button"
            role="tab"
            class="settings-tab-btn"
            [attr.aria-selected]="activeTab() === 'units'"
            [class.active]="activeTab() === 'units'"
            (click)="setTab('units')"
          >
            <app-icon [name]="'clinic'" [size]="18" />
            Unidades
            <span class="tab-badge">{{ units().length }}</span>
          </button>
        </div>

        <div class="settings-nav-group">
          <small class="settings-nav-label">OPERAÇÃO</small>
          <button
            type="button"
            role="tab"
            class="settings-tab-btn"
            [attr.aria-selected]="activeTab() === 'professionals'"
            [class.active]="activeTab() === 'professionals'"
            (click)="setTab('professionals')"
          >
            <app-icon [name]="'user-doctor'" [size]="18" />
            Profissionais
            <span class="tab-badge">{{ professionals().length }}</span>
          </button>

          <button
            type="button"
            role="tab"
            class="settings-tab-btn"
            [attr.aria-selected]="activeTab() === 'procedures'"
            [class.active]="activeTab() === 'procedures'"
            (click)="setTab('procedures')"
          >
            <app-icon [name]="'clipboard'" [size]="18" />
            Procedimentos
            <span class="tab-badge">{{ procedures().length }}</span>
          </button>

          <button
            type="button"
            role="tab"
            class="settings-tab-btn"
            [attr.aria-selected]="activeTab() === 'users'"
            [class.active]="activeTab() === 'users'"
            (click)="setTab('users')"
          >
            <app-icon [name]="'users'" [size]="18" />
            Operadores
            <span class="tab-badge">{{ users().length }}</span>
          </button>
        </div>

        <div class="settings-nav-group">
          <small class="settings-nav-label">CANAIS &amp; CONTA</small>
          <button
            type="button"
            role="tab"
            id="tab-settings-whatsapp"
            class="settings-tab-btn"
            [attr.aria-selected]="activeTab() === 'whatsapp'"
            [class.active]="activeTab() === 'whatsapp'"
            (click)="setTab('whatsapp')"
          >
            <app-icon [name]="'message'" [size]="18" />
            WhatsApp
          </button>

          <button
            type="button"
            role="tab"
            id="tab-settings-ai-assistant"
            class="settings-tab-btn"
            [attr.aria-selected]="activeTab() === 'ai-assistant'"
            [class.active]="activeTab() === 'ai-assistant'"
            (click)="setTab('ai-assistant')"
          >
            <app-icon [name]="'sparkles'" [size]="18" />
            Secretária IA
          </button>

          <button
            type="button"
            role="tab"
            class="settings-tab-btn"
            [attr.aria-selected]="activeTab() === 'integrations'"
            [class.active]="activeTab() === 'integrations'"
            (click)="setTab('integrations')"
          >
            <app-icon [name]="'lock'" [size]="18" />
            Integrações e SNCR
          </button>

          <button
            type="button"
            role="tab"
            class="settings-tab-btn"
            [attr.aria-selected]="activeTab() === 'import'"
            [class.active]="activeTab() === 'import'"
            (click)="setTab('import')"
          >
            <app-icon [name]="'upload'" [size]="18" />
            Importação
          </button>

          <button
            type="button"
            role="tab"
            id="tab-settings-billing"
            class="settings-tab-btn"
            [attr.aria-selected]="activeTab() === 'billing'"
            [class.active]="activeTab() === 'billing'"
            (click)="setTab('billing')"
          >
            <app-icon [name]="'receipt'" [size]="18" />
            Meu Plano
          </button>
        </div>
      </nav>

      <div class="settings-content">

    <!-- CONTEÚDO DAS ABAS -->

    <!-- ========================================== -->
    <!-- ABA 1: DADOS DA CLÍNICA                     -->
    <!-- ========================================== -->
    @if (activeTab() === 'clinic') {
      <div class="settings-card">
        <div class="card-header-row">
          <div>
            <h2>Identificação e Informações Cadastrais</h2>
            <p class="section-desc">Dados oficiais utilizados para faturamento, receitas e documentos clínicos.</p>
          </div>
        </div>

        @if (isLoadingClinic()) {
          <div class="patient-state" role="status">
            <div class="spinner"></div>
            <h2>Carregando informações da clínica...</h2>
          </div>
        } @else if (clinicData()) {
          <dl class="settings-summary-grid">
            <div class="summary-item">
              <dt>Nome Fantasia</dt>
              <dd><strong>{{ clinicData()?.name }}</strong></dd>
            </div>
            <div class="summary-item">
              <dt>Razão Social</dt>
              <dd>{{ clinicData()?.legalName || clinicData()?.tradeName || 'Não informada' }}</dd>
            </div>
            <div class="summary-item">
              <dt>CNPJ</dt>
              <dd>{{ clinicData()?.cnpj || 'Não cadastrado' }}</dd>
            </div>
            <div class="summary-item">
              <dt>Telefone Geral</dt>
              <dd>{{ clinicData()?.phone || 'Não informado' }}</dd>
            </div>
            <div class="summary-item">
              <dt>E-mail Oficial</dt>
              <dd>{{ clinicData()?.email || 'Não informado' }}</dd>
            </div>
          </dl>

          <div class="clinic-info-banner">
            <app-icon [name]="'check'" [size]="20" />
            <div>
              <strong>Configurações ativas e em conformidade</strong>
              <p>Os dados acima são exibidos automaticamente nos cabeçalhos de receitas, atestados e faturas da clínica.</p>
            </div>
          </div>
        } @else {
          <div class="patient-state">
            <app-icon [name]="'clinic'" [size]="40" />
            <h2>Dados da clínica não encontrados</h2>
            <p>Não foi possível recuperar os dados da clínica atual.</p>
          </div>
        }
      </div>
    }

    <!-- ========================================== -->
    <!-- ABA 2: UNIDADES DE ATENDIMENTO             -->
    <!-- ========================================== -->
    @if (activeTab() === 'units') {
      <section class="patients-card">
        <div class="patient-list-toolbar">
          <label class="field patient-search-field">
            Buscar unidade
            <div class="search-input">
              <app-icon [name]="'search'" [size]="18" />
              <input
                type="search"
                [(ngModel)]="searchUnitQuery"
                placeholder="Buscar por nome ou código curto..."
                autocomplete="off"
              />
            </div>
          </label>

          <label class="field" style="max-width: 180px;">
            Situação
            <select [(ngModel)]="unitStatusFilter">
              <option value="ALL">Todas as situações</option>
              <option value="ACTIVE">Apenas ativas</option>
              <option value="INACTIVE">Apenas inativas</option>
            </select>
          </label>

          <div class="patient-total">
            <strong>{{ filteredUnits().length }}</strong>
            <span>{{ filteredUnits().length === 1 ? 'unidade exibida' : 'unidades exibidas' }}</span>
          </div>
        </div>

        @if (isLoadingUnits()) {
          <div class="patient-state" role="status">
            <div class="spinner"></div>
            <h2>Carregando unidades...</h2>
          </div>
        } @else if (filteredUnits().length === 0) {
          <div class="patient-state">
            <app-icon [name]="'clinic'" [size]="40" />
            <h2>Nenhuma unidade encontrada</h2>
            <p>Tente ajustar os filtros ou cadastre uma nova unidade.</p>
            <button type="button" class="button primary" (click)="openCreateUnitDrawer()">
              Nova Unidade
            </button>
          </div>
        } @else {
          <div class="table-scroll">
            <table class="patient-table settings-table">
              <caption class="sr-only">Unidades de Atendimento</caption>
              <thead>
                <tr>
                  <th scope="col">Unidade</th>
                  <th scope="col">Código</th>
                  <th scope="col">Cidade / UF</th>
                  <th scope="col">Fuso Horário</th>
                  <th scope="col">Telefone</th>
                  <th scope="col">Situação</th>
                  <th scope="col" style="text-align: right;">Ações</th>
                </tr>
              </thead>
              <tbody>
                @for (u of filteredUnits(); track u.id) {
                  <tr>
                    <td>
                      <strong>{{ u.name }}</strong>
                    </td>
                    <td>
                      <span class="unit-code-badge">{{ u.code }}</span>
                    </td>
                    <td>
                      @if (u.address?.city) {
                        {{ u.address?.city }} / {{ u.address?.state }}
                      } @else {
                        <span style="color: var(--muted);">—</span>
                      }
                    </td>
                    <td>
                      <code>{{ u.timeZone }}</code>
                    </td>
                    <td>{{ u.phone || '—' }}</td>
                    <td>
                      <span class="settings-status" [class.active]="u.active" [class.inactive]="!u.active">
                        {{ u.active ? 'Ativa' : 'Inativa' }}
                      </span>
                    </td>
                    <td style="text-align: right;">
                      <div class="row-actions" style="justify-content: flex-end;">
                        <button type="button" class="table-action" (click)="openEditUnitDrawer(u)">
                          Editar
                        </button>
                        <button
                          type="button"
                          class="table-action"
                          [style.color]="u.active ? 'var(--danger)' : 'var(--primary)'"
                          (click)="toggleUnitStatus(u)"
                        >
                          {{ u.active ? 'Inativar' : 'Reativar' }}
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

    <!-- ========================================== -->
    <!-- ABA 3: PROFISSIONAIS DE SAÚDE               -->
    <!-- ========================================== -->
    @if (activeTab() === 'professionals') {
      <section class="patients-card">
        <div class="patient-list-toolbar">
          <label class="field patient-search-field">
            Buscar profissional
            <div class="search-input">
              <app-icon [name]="'search'" [size]="18" />
              <input
                type="search"
                [(ngModel)]="searchDoctorQuery"
                placeholder="Buscar por nome, CRM ou especialidade..."
                autocomplete="off"
              />
            </div>
          </label>

          <label class="field" style="max-width: 180px;">
            Situação
            <select [(ngModel)]="doctorStatusFilter">
              <option value="ALL">Todos os status</option>
              <option value="ACTIVE">Ativos</option>
              <option value="INACTIVE">Inativos</option>
            </select>
          </label>

          <div class="patient-total">
            <strong>{{ filteredProfessionals().length }}</strong>
            <span>{{ filteredProfessionals().length === 1 ? 'profissional' : 'profissionais' }}</span>
          </div>
        </div>

        @if (isLoadingDoctors()) {
          <div class="patient-state" role="status">
            <div class="spinner"></div>
            <h2>Carregando corpo clínico...</h2>
          </div>
        } @else if (filteredProfessionals().length === 0) {
          <div class="patient-state">
            <app-icon [name]="'user-doctor'" [size]="40" />
            <h2>Nenhum profissional encontrado</h2>
            <p>Verifique os filtros de busca informados.</p>
          </div>
        } @else {
          <div class="table-scroll">
            <table class="patient-table settings-table">
              <caption class="sr-only">Corpo Clínico e Profissionais</caption>
              <thead>
                <tr>
                  <th scope="col">Profissional</th>
                  <th scope="col">Conselho / Registro</th>
                  <th scope="col">Especialidade Principal</th>
                  <th scope="col">Situação</th>
                  <th scope="col" style="text-align: right;">Ações</th>
                </tr>
              </thead>
              <tbody>
                @for (doc of filteredProfessionals(); track doc.id) {
                  <tr>
                    <td>
                      <div class="table-patient">
                        <app-avatar
                          [initials]="doc.initials || getInitials(doc.name)"
                          [color]="doc.color || 'blue'"
                          size="small"
                        />
                        <div>
                          <strong>{{ doc.name }}</strong>
                        </div>
                      </div>
                    </td>
                    <td>
                      <code>{{ doc.professionalCouncil }} {{ doc.registrationNumber }}</code>
                    </td>
                    <td>
                      <span class="specialty-badge">{{ doc.specialtyName }}</span>
                    </td>
                    <td>
                      <span class="settings-status" [class.active]="doc.active" [class.inactive]="!doc.active">
                        {{ doc.active ? 'Ativo' : 'Inativo' }}
                      </span>
                    </td>
                    <td style="text-align: right;">
                      <div class="row-actions" style="justify-content: flex-end;">
                        <button type="button" class="table-action" (click)="openEditDoctorDrawer(doc)">
                          Editar
                        </button>
                        <button
                          type="button"
                          class="table-action"
                          [style.color]="doc.active ? 'var(--danger)' : 'var(--primary)'"
                          (click)="toggleDoctorStatus(doc)"
                        >
                          {{ doc.active ? 'Inativar' : 'Reativar' }}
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

    <!-- ========================================== -->
    <!-- ABA 4: PROCEDIMENTOS E ESPECIALIDADES       -->
    <!-- ========================================== -->
    @if (activeTab() === 'procedures') {
      <div class="dual-catalog-grid">
        <!-- Procedimentos -->
        <section class="patients-card">
          <div class="patient-list-toolbar">
            <div>
              <h2 style="font-size: 1.15rem; margin: 0;">Procedimentos Clínicos</h2>
              <p style="margin: 0; color: var(--muted); font-size: 0.85rem;">
                Tipos de consultas, exames e durações padrão.
              </p>
            </div>
            <div class="patient-total">
              <strong>{{ procedures().length }}</strong>
              <span>itens</span>
            </div>
          </div>

          @if (isLoadingProcedures()) {
            <div class="patient-state" role="status">
              <div class="spinner"></div>
              <h2>Carregando procedimentos...</h2>
            </div>
          } @else {
            <div class="table-scroll">
              <table class="patient-table">
                <thead>
                  <tr>
                    <th scope="col">Procedimento</th>
                    <th scope="col">Código</th>
                    <th scope="col">Duração</th>
                    <th scope="col">Valor Base</th>
                    <th scope="col">Situação</th>
                    <th scope="col" style="text-align: right;">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  @for (p of procedures(); track p.id) {
                    <tr>
                      <td><strong>{{ p.name }}</strong></td>
                      <td><code>{{ p.code }}</code></td>
                      <td>{{ p.defaultDurationMinutes || p.durationMinutes || 30 }} min</td>
                      <td>{{ formatMoney(p.priceCents) }}</td>
                      <td>
                        <span class="settings-status" [class.active]="p.active" [class.inactive]="!p.active">
                          {{ p.active ? 'Ativo' : 'Inativo' }}
                        </span>
                      </td>
                      <td style="text-align: right;">
                        <div class="row-actions" style="justify-content: flex-end;">
                          <button type="button" class="table-action" (click)="openEditProcedureDrawer(p)">
                            Editar
                          </button>
                          <button
                            type="button"
                            class="table-action"
                            [style.color]="p.active ? '#ad3d3d' : 'var(--primary)'"
                            (click)="toggleProcedureStatus(p)"
                          >
                            {{ p.active ? 'Inativar' : 'Reativar' }}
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

        <!-- Especialidades -->
        <section class="patients-card">
          <div class="patient-list-toolbar">
            <div>
              <h2 style="font-size: 1.15rem; margin: 0;">Especialidades</h2>
              <p style="margin: 0; color: var(--muted); font-size: 0.85rem;">
                Áreas de atuação médica habilitadas.
              </p>
            </div>
            <div class="patient-total">
              <strong>{{ specialties().length }}</strong>
              <span>especialidades</span>
            </div>
          </div>

          <div class="table-scroll">
            <table class="patient-table settings-table">
              <thead>
                <tr>
                  <th scope="col">Nome</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                @for (spec of specialties(); track spec.id || spec.name) {
                  <tr>
                    <td><strong>{{ spec.name }}</strong></td>
                    <td>
                      <span class="settings-status" [class.active]="spec.active !== false" [class.inactive]="spec.active === false">
                        {{ spec.active !== false ? 'Ativa' : 'Inativa' }}
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      </div>
    }

    @if (activeTab() === 'branding') {
      <app-branding-settings-panel />
    }

    @if (activeTab() === 'billing') {
      <app-billing-subscription-panel />
    }

    @if (activeTab() === 'whatsapp') {
      <app-whatsapp-settings-panel />
    }

    @if (activeTab() === 'ai-assistant') {
      <app-ai-scheduling-settings-panel (openWhatsappTab)="setTab('whatsapp')" />
    }

    @if (activeTab() === 'integrations') {
      <app-integrations-settings-panel (openWhatsappTab)="setTab('whatsapp')" />
    }

    @if (activeTab() === 'import') {
      <app-import-migration-panel />
    }

    <!-- ========================================== -->
    <!-- ABA 5: USUÁRIOS E OPERADORES (RBAC)         -->
    <!-- ========================================== -->
    @if (activeTab() === 'users') {
      <section class="patients-card">
        <div class="patient-list-toolbar">
          <label class="field patient-search-field">
            Buscar operador
            <div class="search-input">
              <app-icon [name]="'search'" [size]="18" />
              <input
                type="search"
                [(ngModel)]="searchUserQuery"
                placeholder="Buscar por nome ou e-mail..."
                autocomplete="off"
              />
            </div>
          </label>

          <label class="field" style="max-width: 200px;">
            Perfil de acesso
            <select [(ngModel)]="roleFilter" (ngModelChange)="loadUsers()">
              <option value="ALL">Todos os perfis</option>
              <option value="ADMIN">Administrador</option>
              <option value="FINANCE_MANAGER">Gerente Financeiro</option>
              <option value="TISS_BILLER">Faturista TISS</option>
              <option value="DOCTOR">Médico / Especialista</option>
              <option value="RECEPTIONIST">Recepção</option>
            </select>
          </label>

          <div class="patient-total">
            <strong>{{ filteredUsers().length }}</strong>
            <span>{{ filteredUsers().length === 1 ? 'operador cadastrado' : 'operadores cadastrados' }}</span>
          </div>
        </div>

        @if (isLoadingUsers()) {
          <div class="patient-state" role="status">
            <div class="spinner"></div>
            <h2>Carregando operadores...</h2>
          </div>
        } @else if (filteredUsers().length === 0) {
          <div class="patient-state">
            <app-icon [name]="'users'" [size]="40" />
            <h2>Nenhum operador encontrado</h2>
            <p>Tente ajustar os filtros ou crie um novo operador.</p>
            <button type="button" class="button primary" (click)="openCreateUserDrawer()">
              Cadastrar Operador
            </button>
          </div>
        } @else {
          <div class="table-scroll">
            <table class="patient-table settings-table">
              <caption class="sr-only">Lista de Operadores e Usuários</caption>
              <thead>
                <tr>
                  <th scope="col">Operador</th>
                  <th scope="col">Perfil</th>
                  <th scope="col">Vínculo Profissional</th>
                  <th scope="col">Unidades</th>
                  <th scope="col">Status</th>
                  <th scope="col" style="text-align: right;">Ações</th>
                </tr>
              </thead>
              <tbody>
                @for (user of filteredUsers(); track user.id) {
                  <tr>
                    <td>
                      <div class="table-patient">
                        <app-avatar
                          [initials]="getInitials(user.name)"
                          [color]="user.role === 'DOCTOR' ? 'blue' : (user.role === 'ADMIN' ? 'violet' : 'teal')"
                          size="small"
                        />
                        <div>
                          <strong>{{ user.name }}</strong>
                          <small style="display: block; color: var(--muted);">{{ user.email }}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span class="role-pill" [class]="'role-' + user.role.toLowerCase()">
                        {{ getRoleLabel(user.role) }}
                      </span>
                    </td>
                    <td>
                      @if (user.professionalName) {
                        <span>{{ user.professionalName }}</span>
                      } @else {
                        <span style="color: var(--muted);">—</span>
                      }
                    </td>
                    <td>
                      <div class="unit-tags">
                        @for (unitId of user.assignedUnitIds; track unitId) {
                          <span class="unit-tag">{{ getUnitCode(unitId) }}</span>
                        }
                        @if (user.assignedUnitIds.length === 0) {
                          <span style="color: var(--muted); font-size: 0.85rem;">Todas</span>
                        }
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        class="patient-status"
                        [class.is-active]="user.active"
                        [class.is-inactive]="!user.active"
                        [title]="user.active ? 'Clique para inativar' : 'Clique para ativar'"
                        (click)="toggleUserStatus(user)"
                        style="cursor: pointer; border: none; background: transparent;"
                      >
                        <app-icon [name]="user.active ? 'check' : 'close'" [size]="14" />
                        {{ user.active ? 'Ativo' : 'Inativo' }}
                      </button>
                    </td>
                    <td style="text-align: right;">
                      <div class="row-actions" style="justify-content: flex-end;">
                        <button
                          type="button"
                          class="table-action"
                          (click)="openEditUserDrawer(user)"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          class="table-action primary-soft"
                          (click)="openResetPasswordModal(user)"
                        >
                          Redefinir Senha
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
    </div>

    <!-- ========================================== -->
    <!-- DRAWER: EDITAR DADOS DA CLÍNICA             -->
    <!-- ========================================== -->
    <app-drawer
      [isOpen]="isClinicDrawerOpen()"
      title="Editar Dados da Clínica"
      (closed)="closeClinicDrawer()"
    >
      <form class="drawer-form" (ngSubmit)="saveClinic()">
        <fieldset>
          <legend>Identificação Oficial</legend>
          <div class="form-grid">
            <label class="field full-width">
              Nome Fantasia *
              <input
                type="text"
                [(ngModel)]="clinicForm.name"
                name="clinicName"
                required
                placeholder="Ex: Clínica Saúde Integrada"
              />
            </label>
            <label class="field">
              Razão Social
              <input
                type="text"
                [(ngModel)]="clinicForm.legalName"
                name="legalName"
                placeholder="Ex: Saúde Integrada Serviços Médicos LTDA"
              />
            </label>
            <label class="field">
              CNPJ
              <input
                type="text"
                [(ngModel)]="clinicForm.cnpj"
                name="clinicCnpj"
                placeholder="00.000.000/0000-00"
              />
            </label>
          </div>
        </fieldset>

        <fieldset>
          <legend>Contato Institucional</legend>
          <div class="form-grid">
            <label class="field">
              Telefone
              <input
                type="tel"
                [(ngModel)]="clinicForm.phone"
                name="clinicPhone"
                placeholder="(83) 3333-0000"
              />
            </label>
            <label class="field">
              E-mail
              <input
                type="email"
                [(ngModel)]="clinicForm.email"
                name="clinicEmail"
                placeholder="contato@clinica.com.br"
              />
            </label>
          </div>
        </fieldset>

        <div class="drawer-actions">
          <button type="button" class="button secondary" (click)="closeClinicDrawer()">
            Cancelar
          </button>
          <button type="submit" class="button primary" [disabled]="isSavingClinic()">
            {{ isSavingClinic() ? 'Salvando...' : 'Salvar Alterações' }}
          </button>
        </div>
      </form>
    </app-drawer>

    <!-- ========================================== -->
    <!-- DRAWER: CRIAR/EDITAR UNIDADE               -->
    <!-- ========================================== -->
    <app-drawer
      [isOpen]="isUnitDrawerOpen()"
      [title]="editingUnitId() ? 'Editar Unidade' : 'Nova Unidade de Atendimento'"
      (closed)="closeUnitDrawer()"
    >
      <form class="drawer-form" (ngSubmit)="saveUnit()">
        <fieldset>
          <legend>Identificação da Unidade</legend>
          <div class="form-grid">
            <label class="field full-width">
              Nome da Unidade *
              <input
                type="text"
                [(ngModel)]="unitForm.name"
                name="unitName"
                required
                placeholder="Ex: Unidade Centro ou Matriz"
              />
            </label>
            <label class="field">
              Código Curto *
              <input
                type="text"
                [(ngModel)]="unitForm.code"
                name="unitCode"
                required
                maxlength="10"
                placeholder="Ex: CENTRO, MTZ"
              />
            </label>
            <label class="field">
              Fuso Horário *
              <select [(ngModel)]="unitForm.timeZone" name="timeZone" required>
                <option value="America/Sao_Paulo">Brasília (America/Sao_Paulo)</option>
                <option value="America/Manaus">Manaus (America/Manaus)</option>
                <option value="America/Belem">Belém (America/Belem)</option>
                <option value="America/Fortaleza">Fortaleza (America/Fortaleza)</option>
                <option value="America/Recife">Recife (America/Recife)</option>
                <option value="America/Cuiaba">Cuiabá (America/Cuiaba)</option>
              </select>
            </label>
            <label class="field full-width">
              Telefone de Contato
              <input
                type="tel"
                [(ngModel)]="unitForm.phone"
                name="unitPhone"
                placeholder="(83) 3333-1111"
              />
            </label>
          </div>
        </fieldset>

        <fieldset>
          <legend>Endereço</legend>
          <div class="form-grid">
            <label class="field">
              CEP
              <input
                type="text"
                [(ngModel)]="unitAddressForm.postalCode"
                name="unitCep"
                placeholder="58000-000"
              />
            </label>
            <label class="field full-width">
              Logradouro (Rua, Av.)
              <input
                type="text"
                [(ngModel)]="unitAddressForm.street"
                name="unitStreet"
                placeholder="Av. Epitácio Pessoa"
              />
            </label>
            <label class="field">
              Número
              <input
                type="text"
                [(ngModel)]="unitAddressForm.number"
                name="unitNumber"
                placeholder="1000"
              />
            </label>
            <label class="field">
              Complemento
              <input
                type="text"
                [(ngModel)]="unitAddressForm.complement"
                name="unitComplement"
                placeholder="Sala 204"
              />
            </label>
            <label class="field">
              Bairro
              <input
                type="text"
                [(ngModel)]="unitAddressForm.neighborhood"
                name="unitNeighborhood"
                placeholder="Tambauzinho"
              />
            </label>
            <label class="field">
              Cidade
              <input
                type="text"
                [(ngModel)]="unitAddressForm.city"
                name="unitCity"
                placeholder="João Pessoa"
              />
            </label>
            <label class="field">
              UF
              <input
                type="text"
                [(ngModel)]="unitAddressForm.state"
                name="unitState"
                maxlength="2"
                placeholder="PB"
              />
            </label>
          </div>
        </fieldset>

        <div class="drawer-actions">
          <button type="button" class="button secondary" (click)="closeUnitDrawer()">
            Cancelar
          </button>
          <button type="submit" class="button primary" [disabled]="isSavingUnit()">
            {{ isSavingUnit() ? 'Salvando...' : (editingUnitId() ? 'Atualizar Unidade' : 'Criar Unidade') }}
          </button>
        </div>
      </form>
    </app-drawer>

    <!-- ========================================== -->
    <!-- DRAWER: CRIAR/EDITAR OPERADOR (RBAC)        -->
    <!-- ========================================== -->
    <app-drawer
      [isOpen]="isUserDrawerOpen()"
      [title]="editingUserId() ? 'Editar Operador' : 'Novo Operador'"
      (closed)="closeUserDrawer()"
    >
      <form class="drawer-form" (ngSubmit)="saveUser()">
        <fieldset>
          <legend>Informações Pessoais e Acesso</legend>
          <div class="form-grid">
            <label class="field full-width">
              Nome Completo *
              <input
                type="text"
                [(ngModel)]="userForm.name"
                name="userName"
                required
                placeholder="Ex: Dra. Maria Santos ou Ana Secretária"
              />
            </label>
            <label class="field full-width">
              E-mail de Login *
              <input
                type="email"
                [(ngModel)]="userForm.email"
                name="userEmail"
                required
                placeholder="usuario@clinica.com.br"
              />
            </label>
            @if (!editingUserId()) {
              <label class="field full-width">
                Senha Provisória *
                <input
                  type="password"
                  [(ngModel)]="userForm.password"
                  name="userPassword"
                  required
                  placeholder="Mínimo 6 caracteres"
                />
              </label>
            }
            <label class="field full-width">
              Perfil de Acesso (RBAC) *
              <select [(ngModel)]="userForm.role" name="userRole" required>
                <option value="ADMIN">Administrador (Gestão total, relatórios e usuários)</option>
                <option value="FINANCE_MANAGER">Gerente Financeiro (Financeiro, DRE, relatórios e metas)</option>
                <option value="TISS_BILLER">Faturista TISS (Convênios, guias, lotes XML e glosas)</option>
                <option value="DOCTOR">Médico / Especialista (Prontuário, atendimentos, receitas)</option>
                <option value="RECEPTIONIST">Recepção (Agendamentos, check-in, cobranças)</option>
              </select>
            </label>
          </div>
        </fieldset>

        @if (userForm.role === 'DOCTOR') {
          <fieldset>
            <legend>Vínculo Profissional Médico</legend>
            <label class="field full-width">
              Profissional de Saúde Correspondente
              <select [(ngModel)]="userForm.professionalId" name="userDoctorId">
                <option [ngValue]="null">Nenhum vínculo direto</option>
                @for (doc of professionals(); track doc.id) {
                  <option [value]="doc.id">
                    {{ doc.name }} ({{ doc.professionalCouncil }} {{ doc.registrationNumber }})
                  </option>
                }
              </select>
            </label>
          </fieldset>
        }

        <fieldset>
          <legend>Unidades Autorizadas</legend>
          <p class="field-hint">
            Selecione as unidades onde o operador pode registrar ou visualizar atendimentos. Se nenhuma for marcada, terá acesso a todas.
          </p>
          <div class="units-checkbox-list">
            @for (unit of units(); track unit.id) {
              <label class="checkbox-label">
                <input
                  type="checkbox"
                  [checked]="isUnitSelected(unit.id)"
                  (change)="toggleUnitSelection(unit.id)"
                />
                <span>{{ unit.name }} ({{ unit.code }})</span>
              </label>
            }
          </div>
        </fieldset>

        <div class="drawer-actions">
          <button type="button" class="button secondary" (click)="closeUserDrawer()">
            Cancelar
          </button>
          <button type="submit" class="button primary" [disabled]="isSavingUser()">
            {{ isSavingUser() ? 'Salvando...' : (editingUserId() ? 'Atualizar Operador' : 'Criar Operador') }}
          </button>
        </div>
      </form>
    </app-drawer>

    <!-- ========================================== -->
    <!-- DRAWER: CRIAR/EDITAR PROFISSIONAL (C03)    -->
    <!-- ========================================== -->
    <app-drawer
      [isOpen]="isDoctorDrawerOpen()"
      [title]="editingDoctorId() ? 'Editar Profissional' : 'Novo Profissional'"
      (closed)="closeDoctorDrawer()"
    >
      <form class="drawer-form" (ngSubmit)="saveDoctor()">
        <fieldset>
          <legend>Identificação e Registro Profissional</legend>
          <div class="form-grid">
            <label class="field full-width">
              Nome Completo *
              <input
                type="text"
                [(ngModel)]="doctorForm.fullName"
                name="docFullName"
                required
                placeholder="Ex: Dra. Camila Ferreira"
              />
            </label>
            <label class="field full-width">
              Nome de Exibição na Agenda
              <input
                type="text"
                [(ngModel)]="doctorForm.displayName"
                name="docDisplayName"
                placeholder="Ex: Dra. Camila Ferreira"
              />
            </label>
            <label class="field">
              Conselho
              <select [(ngModel)]="doctorForm.council" name="docCouncil">
                <option value="CRM">CRM</option>
                <option value="CRO">CRO</option>
                <option value="CRP">CRP</option>
                <option value="CREFITO">CREFITO</option>
                <option value="COREN">COREN</option>
                <option value="CRN">CRN</option>
              </select>
            </label>
            <label class="field">
              Número do Registro
              <input
                type="text"
                [(ngModel)]="doctorForm.licenseNumber"
                name="docLicenseNumber"
                placeholder="Ex: 123456"
              />
            </label>
            <label class="field">
              UF do Conselho
              <input
                type="text"
                [(ngModel)]="doctorForm.licenseState"
                name="docLicenseState"
                maxlength="2"
                placeholder="SP"
              />
            </label>
            <label class="field">
              Cor na Agenda
              <select [(ngModel)]="doctorForm.color" name="docColor">
                <option value="teal">Verde-água (Teal)</option>
                <option value="blue">Azul (Blue)</option>
                <option value="violet">Violeta (Violet)</option>
              </select>
            </label>
            <label class="field">
              Telefone
              <input
                type="tel"
                [(ngModel)]="doctorForm.phone"
                name="docPhone"
                placeholder="(11) 99999-0000"
              />
            </label>
            <label class="field">
              E-mail Profissional
              <input
                type="email"
                [(ngModel)]="doctorForm.email"
                name="docEmail"
                placeholder="medico@clinica.com.br"
              />
            </label>
            <label class="field full-width">
              Observações (opcional)
              <input
                type="text"
                [(ngModel)]="doctorForm.note"
                name="docNote"
                placeholder="Observações administrativas..."
              />
            </label>
          </div>
        </fieldset>

        @if (specialties().length > 0) {
          <fieldset>
            <legend>Especialidades</legend>
            <div class="units-checkbox-list">
              @for (spec of specialties(); track spec.id || spec.name) {
                @if (spec.id) {
                  <label class="checkbox-label">
                    <input
                      type="checkbox"
                      [checked]="isDoctorSpecialtySelected(spec.id)"
                      (change)="toggleDoctorSpecialty(spec.id)"
                    />
                    <span>{{ spec.name }}</span>
                  </label>
                }
              }
            </div>
          </fieldset>
        }

        <fieldset>
          <legend>Unidades de Atendimento</legend>
          <div class="units-checkbox-list">
            @for (unit of units(); track unit.id) {
              <label class="checkbox-label">
                <input
                  type="checkbox"
                  [checked]="isDoctorUnitSelected(unit.id)"
                  (change)="toggleDoctorUnit(unit.id)"
                />
                <span>{{ unit.name }} ({{ unit.code }})</span>
              </label>
            }
          </div>
        </fieldset>

        <div class="drawer-actions">
          <button type="button" class="button secondary" (click)="closeDoctorDrawer()">
            Cancelar
          </button>
          <button type="submit" class="button primary" [disabled]="isSavingDoctor()">
            {{ isSavingDoctor() ? 'Salvando...' : (editingDoctorId() ? 'Atualizar Profissional' : 'Cadastrar Profissional') }}
          </button>
        </div>
      </form>
    </app-drawer>

    <!-- ========================================== -->
    <!-- DRAWER: CRIAR/EDITAR PROCEDIMENTO (C04)    -->
    <!-- ========================================== -->
    <app-drawer
      [isOpen]="isProcedureDrawerOpen()"
      [title]="editingProcedureId() ? 'Editar Procedimento' : 'Novo Procedimento'"
      (closed)="closeProcedureDrawer()"
    >
      <form class="drawer-form" (ngSubmit)="saveProcedure()">
        <fieldset>
          <legend>Dados do Procedimento</legend>
          <div class="form-grid">
            <label class="field">
              Código *
              <input
                type="text"
                [(ngModel)]="procedureForm.code"
                name="procCode"
                maxlength="24"
                required
                placeholder="Ex: CONS-CLM"
              />
            </label>
            <label class="field">
              Duração Padrão (min) *
              <input
                type="number"
                [(ngModel)]="procedureForm.durationMinutes"
                name="procDuration"
                min="1"
                required
              />
            </label>
            <label class="field full-width">
              Nome do Procedimento *
              <input
                type="text"
                [(ngModel)]="procedureForm.name"
                name="procName"
                required
                placeholder="Ex: Consulta em Clínica Médica"
              />
            </label>
            <label class="field full-width">
              Valor Base (R$)
              <input
                type="number"
                step="0.01"
                min="0"
                [(ngModel)]="procedureForm.priceReals"
                name="procPrice"
                placeholder="0,00"
              />
            </label>
            <label class="field full-width">
              Descrição (opcional)
              <input
                type="text"
                [(ngModel)]="procedureForm.description"
                name="procDesc"
                placeholder="Descrição ou preparo administrativo..."
              />
            </label>
            <label class="checkbox-label full-width">
              <input type="checkbox" [(ngModel)]="procedureForm.active" name="procActive" />
              <span>Procedimento ativo para agendamentos e cobranças</span>
            </label>
          </div>
        </fieldset>

        <div class="drawer-actions">
          <button type="button" class="button secondary" (click)="closeProcedureDrawer()">
            Cancelar
          </button>
          <button type="submit" class="button primary" [disabled]="isSavingProcedure()">
            {{ isSavingProcedure() ? 'Salvando...' : (editingProcedureId() ? 'Atualizar Procedimento' : 'Cadastrar Procedimento') }}
          </button>
        </div>
      </form>
    </app-drawer>

    <!-- ========================================== -->
    <!-- DRAWER: NOVA ESPECIALIDADE (C04)           -->
    <!-- ========================================== -->
    <app-drawer
      [isOpen]="isSpecialtyDrawerOpen()"
      title="Nova Especialidade"
      (closed)="closeSpecialtyDrawer()"
    >
      <form class="drawer-form" (ngSubmit)="saveSpecialty()">
        <fieldset>
          <legend>Área de Atuação Médica</legend>
          <div class="form-grid">
            <label class="field full-width">
              Nome da Especialidade *
              <input
                type="text"
                [(ngModel)]="specialtyNameInput"
                name="specName"
                required
                placeholder="Ex: Dermatologia, Pediatria, Cardiologia"
              />
            </label>
          </div>
        </fieldset>

        <div class="drawer-actions">
          <button type="button" class="button secondary" (click)="closeSpecialtyDrawer()">
            Cancelar
          </button>
          <button type="submit" class="button primary" [disabled]="isSavingSpecialty()">
            {{ isSavingSpecialty() ? 'Salvando...' : 'Cadastrar Especialidade' }}
          </button>
        </div>
      </form>
    </app-drawer>

    <!-- MODAL DE REDEFINIÇÃO DE SENHA -->
    @if (userToResetPassword()) {
      <div class="dialog-backdrop" (click)="closeResetPasswordModal()">
        <dialog
          class="confirmation"
          open
          aria-modal="true"
          (click)="$event.stopPropagation()"
          style="max-width: 440px;"
        >
          <div class="confirmation-body">
            <h2>Redefinir Senha</h2>
            <p>
              Defina uma nova senha para <strong>{{ userToResetPassword()?.name }}</strong> ({{ userToResetPassword()?.email }}).
            </p>

            <label class="field" style="margin-top: 16px; text-align: left;">
              Nova Senha
              <input
                type="password"
                [(ngModel)]="newPasswordInput"
                placeholder="Mínimo de 6 caracteres"
                minlength="6"
                required
                autocomplete="new-password"
              />
            </label>
          </div>

          <div class="drawer-actions" style="border-top: 1px solid var(--border-color, #e2e8f0); padding-top: 1rem;">
            <button type="button" class="button secondary" (click)="closeResetPasswordModal()">
              Cancelar
            </button>
            <button
              type="button"
              class="button primary"
              [disabled]="isResettingPassword() || !newPasswordInput || newPasswordInput.length < 6"
              (click)="confirmPasswordReset()"
            >
              {{ isResettingPassword() ? 'Redefinindo...' : 'Confirmar Nova Senha' }}
            </button>
          </div>
        </dialog>
      </div>
    }
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
    }

    .dialog-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.45);
      backdrop-filter: blur(2px);
      z-index: 60;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1rem;
    }

    .confirmation {
      background: #ffffff;
      border: 1px solid var(--border-color, #e2e8f0);
      border-radius: 12px;
      padding: 1.5rem;
      width: 100%;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1);
    }

    .confirmation-body h2 {
      margin: 0 0 0.5rem;
      font-size: 1.25rem;
      color: var(--text-color, #0f172a);
    }

    .confirmation-body p {
      margin: 0;
      color: var(--muted, #64748b);
      font-size: 0.9rem;
    }

    .page-heading {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 1.5rem;
      gap: 1rem;
    }

    .page-heading h1 {
      font-size: 1.75rem;
      margin: 0.25rem 0 0.5rem;
      color: var(--text-color, #0f172a);
    }

    .page-heading p {
      margin: 0;
      color: var(--muted, #64748b);
      font-size: 0.95rem;
    }

    .eyebrow {
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      color: var(--primary, #0284c7);
      text-transform: uppercase;
    }

    .heading-actions {
      display: flex;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    .heading-actions .button {
      white-space: nowrap;
    }

    .settings-layout {
      display: grid;
      grid-template-columns: 230px minmax(0, 1fr);
      gap: 20px;
      align-items: start;
    }

    .settings-tabs {
      display: flex;
      flex-direction: column;
      gap: 14px;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: 12px;
      padding: 14px 10px;
      position: sticky;
      top: 16px;
    }

    .settings-nav-group {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .settings-nav-label {
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: var(--muted);
      padding: 2px 10px 4px;
    }

    .settings-content {
      min-width: 0;
    }

    .settings-tab-btn {
      display: flex;
      align-items: center;
      justify-content: flex-start;
      gap: 0.55rem;
      width: 100%;
      padding: 0.6rem 0.75rem;
      font-size: 0.88rem;
      font-weight: 500;
      color: var(--muted);
      background: transparent;
      border: 1px solid transparent;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.15s ease-in-out;
      white-space: nowrap;
      text-align: left;
    }

    .settings-tab-btn .tab-badge {
      margin-left: auto;
    }

    @media (max-width: 960px) {
      .settings-layout {
        grid-template-columns: 1fr;
      }
      .settings-tabs {
        position: static;
        flex-direction: row;
        flex-wrap: wrap;
        gap: 6px;
        padding: 10px;
      }
      .settings-nav-group {
        flex-direction: row;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px;
      }
      .settings-nav-label {
        display: none;
      }
      .settings-tab-btn {
        width: auto;
      }
    }

    .settings-tab-btn:hover {
      background: var(--bg-hover);
      color: var(--ink);
    }

    .settings-tab-btn.active {
      background: var(--teal);
      color: var(--primary);
      border-color: var(--primary);
      font-weight: 600;
    }

    .tab-badge {
      font-size: 0.75rem;
      padding: 0.15rem 0.5rem;
      border-radius: 999px;
      background: #e2e9e6;
      color: var(--ink);
      font-weight: 600;
    }

    .settings-tab-btn.active .tab-badge {
      background: var(--primary);
      color: #ffffff;
    }

    .settings-card {
      background: #ffffff;
      border: 1px solid var(--border-color, #e2e8f0);
      border-radius: 12px;
      padding: 1.5rem;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
    }

    .card-header-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 1.5rem;
      border-bottom: 1px solid var(--border-color, #e2e8f0);
      padding-bottom: 1rem;
    }

    .card-header-row h2 {
      font-size: 1.25rem;
      margin: 0 0 0.25rem;
      color: var(--text-color, #0f172a);
    }

    .section-desc {
      margin: 0;
      color: var(--muted, #64748b);
      font-size: 0.9rem;
    }

    .settings-summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 1.5rem;
      margin-bottom: 1.5rem;
    }

    .summary-item dt {
      font-size: 0.8rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--muted, #64748b);
      margin-bottom: 0.35rem;
    }

    .summary-item dd {
      margin: 0;
      font-size: 1rem;
      color: var(--text-color, #0f172a);
    }

    .clinic-info-banner {
      display: flex;
      gap: 1rem;
      align-items: flex-start;
      padding: 1rem 1.25rem;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 8px;
      color: #166534;
      font-size: 0.9rem;
    }

    .clinic-info-banner p {
      margin: 0.25rem 0 0;
      color: #15803d;
    }

    .patients-card {
      background: #ffffff;
      border: 1px solid var(--border-color, #e2e8f0);
      border-radius: 12px;
      padding: 1.5rem;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
    }

    .patient-list-toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 1rem;
      margin-bottom: 1.25rem;
    }

    .patient-search-field {
      flex: 1;
      min-width: 250px;
    }

    .search-input {
      position: relative;
      display: flex;
      align-items: center;
      margin-top: 0.35rem;
    }

    .search-input app-icon {
      position: absolute;
      left: 0.75rem;
      color: var(--muted, #64748b);
      pointer-events: none;
    }

    .field .search-input input {
      width: 100%;
      margin-top: 0;
      padding: 0.6rem 0.75rem 0.6rem 2.4rem;
      border: 1px solid var(--border-color, #cbd5e1);
      border-radius: 6px;
      font-size: 0.9rem;
    }

    .field {
      display: flex;
      flex-direction: column;
      font-size: 0.85rem;
      font-weight: 500;
      color: var(--text-color, #0f172a);
    }

    .field select, .field input {
      margin-top: 0.35rem;
      padding: 0.6rem 0.75rem;
      border: 1px solid var(--border-color, #cbd5e1);
      border-radius: 6px;
      font-size: 0.9rem;
    }

    .patient-total {
      margin-left: auto;
      text-align: right;
    }

    .patient-total strong {
      display: block;
      font-size: 1.25rem;
      color: var(--text-color, #0f172a);
    }

    .patient-total span {
      font-size: 0.8rem;
      color: var(--muted, #64748b);
    }

    .table-scroll {
      overflow-x: auto;
      border: 1px solid var(--border-color, #e2e8f0);
      border-radius: 8px;
    }

    .patient-table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
      font-size: 0.9rem;
    }

    .patient-table th {
      background: #f8fafc;
      padding: 0.75rem 1rem;
      font-weight: 600;
      color: var(--muted, #64748b);
      border-bottom: 1px solid var(--border-color, #e2e8f0);
    }

    .patient-table td {
      padding: 0.85rem 1rem;
      border-bottom: 1px solid var(--border-color, #f1f5f9);
      vertical-align: middle;
    }

    .patient-table tr:last-child td {
      border-bottom: none;
    }

    .table-patient {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .unit-code-badge {
      display: inline-block;
      padding: 0.2rem 0.5rem;
      font-family: monospace;
      font-size: 0.85rem;
      background: #f1f5f9;
      color: #334155;
      border-radius: 4px;
      font-weight: 600;
    }

    .specialty-badge {
      display: inline-block;
      padding: 0.25rem 0.6rem;
      background: #eff6ff;
      color: #1d4ed8;
      border-radius: 6px;
      font-size: 0.85rem;
      font-weight: 500;
    }

    .settings-status {
      display: inline-flex;
      align-items: center;
      padding: 0.25rem 0.6rem;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 600;
    }

    .settings-status.active {
      background: #dcfce7;
      color: #15803d;
    }

    .settings-status.inactive {
      background: #fee2e2;
      color: #b91c1c;
    }

    .role-pill {
      display: inline-block;
      padding: 0.25rem 0.6rem;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 600;
    }

    .role-admin { background: #f3e8ff; color: #7e22ce; }
    .role-doctor { background: #dbeafe; color: #1d4ed8; }
    .role-receptionist { background: #ccfbf1; color: #0f766e; }

    .unit-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
    }

    .unit-tag {
      padding: 0.15rem 0.4rem;
      background: #f1f5f9;
      color: #475569;
      border-radius: 4px;
      font-size: 0.75rem;
      font-weight: 600;
    }

    .patient-status {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      font-size: 0.85rem;
      font-weight: 500;
      padding: 0.2rem 0.5rem;
      border-radius: 4px;
    }

    .patient-status.is-active { color: #15803d; background: #f0fdf4; }
    .patient-status.is-inactive { color: #b91c1c; background: #fef2f2; }

    .row-actions {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .table-action {
      background: transparent;
      border: none;
      padding: 0.35rem 0.6rem;
      font-size: 0.85rem;
      font-weight: 500;
      color: var(--primary, #0284c7);
      cursor: pointer;
      border-radius: 4px;
    }

    .table-action:hover {
      background: var(--bg-hover, #f1f5f9);
    }

    .dual-catalog-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.5rem;
    }

    @media (max-width: 1380px) {
      .dual-catalog-grid {
        grid-template-columns: 1fr;
      }
    }

    .patient-state {
      text-align: center;
      padding: 3rem 1rem;
      color: var(--muted, #64748b);
    }

    .patient-state h2 {
      font-size: 1.15rem;
      margin: 1rem 0 0.5rem;
      color: var(--text-color, #0f172a);
    }

    .spinner {
      width: 32px;
      height: 32px;
      border: 3px solid #e2e8f0;
      border-top-color: var(--primary, #0284c7);
      border-radius: 50%;
      animation: spin 1s linear infinite;
      margin: 0 auto;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .drawer-form {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
      padding: 1.25rem 1.5rem;
    }

    .drawer-form fieldset {
      border: 1px solid var(--border-color, #e2e8f0);
      border-radius: 8px;
      padding: 1.25rem;
      margin: 0;
    }

    .drawer-form legend {
      font-weight: 600;
      font-size: 0.95rem;
      color: var(--text-color, #0f172a);
      padding: 0 0.5rem;
    }

    .form-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }
    @media (max-width: 700px) {
      .form-grid {
        grid-template-columns: 1fr;
      }
    }

    .full-width {
      grid-column: 1 / -1;
    }

    .field-hint {
      font-size: 0.8rem;
      color: var(--muted, #64748b);
      margin: 0 0 0.75rem;
    }

    .units-checkbox-list {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .checkbox-label {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.9rem;
      cursor: pointer;
    }

    .drawer-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      padding-top: 1rem;
      border-top: 1px solid var(--border-color, #e2e8f0);
    }

    .button {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.6rem 1.15rem;
      font-size: 0.9rem;
      font-weight: 600;
      border-radius: 6px;
      border: 1px solid transparent;
      cursor: pointer;
      transition: all 0.15s ease-in-out;
    }

    .button.primary {
      background: var(--primary, #0284c7);
      color: #ffffff;
    }

    .button.primary:hover:not(:disabled) {
      background: var(--primary-hover, #0369a1);
    }

    .button.secondary {
      background: #ffffff;
      border-color: var(--border-color, #cbd5e1);
      color: var(--text-color, #0f172a);
    }

    .button.secondary:hover:not(:disabled) {
      background: var(--bg-hover, #f1f5f9);
    }

    .button:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }
  `]
})
export class SettingsPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly settingsService = inject(SettingsService);
  private readonly clinicContext = inject(ClinicContextService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);

  // Aba Ativa
  readonly activeTab = signal<SettingsTab>('clinic');

  // Dados da Clínica
  readonly clinicData = signal<ClinicResponseDto | null>(null);
  readonly isLoadingClinic = signal(false);
  readonly isClinicDrawerOpen = signal(false);
  readonly isSavingClinic = signal(false);
  clinicForm: ClinicUpdateDto = {
    name: '',
    legalName: '',
    cnpj: '',
    phone: '',
    email: ''
  };

  // Dados das Unidades
  readonly units = signal<UnitResponseDto[]>([]);
  readonly isLoadingUnits = signal(false);
  readonly isUnitDrawerOpen = signal(false);
  readonly isSavingUnit = signal(false);
  readonly editingUnitId = signal<string | null>(null);
  searchUnitQuery = signal('');
  unitStatusFilter = signal<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  unitForm: UnitRequestDto = {
    name: '',
    code: '',
    timeZone: 'America/Sao_Paulo',
    phone: ''
  };
  unitAddressForm = {
    postalCode: '',
    street: '',
    number: '',
    complement: '',
    neighborhood: '',
    city: '',
    state: ''
  };

  // Catálogo: Profissionais
  readonly professionals = signal<ProfessionalResponseDto[]>([]);
  readonly isLoadingDoctors = signal(false);
  readonly isDoctorDrawerOpen = signal(false);
  readonly isSavingDoctor = signal(false);
  readonly editingDoctorId = signal<string | null>(null);
  searchDoctorQuery = signal('');
  doctorStatusFilter = signal<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  doctorForm: {
    fullName: string;
    displayName: string;
    council: string;
    licenseNumber: string;
    licenseState: string;
    phone: string;
    email: string;
    color: string;
    note: string;
    specialtyIds: string[];
    unitIds: string[];
  } = {
    fullName: '',
    displayName: '',
    council: 'CRM',
    licenseNumber: '',
    licenseState: '',
    phone: '',
    email: '',
    color: 'teal',
    note: '',
    specialtyIds: [],
    unitIds: []
  };

  // Catálogo: Procedimentos e Especialidades
  readonly procedures = signal<ProcedureDto[]>([]);
  readonly specialties = signal<SpecialtyDto[]>([]);
  readonly isLoadingProcedures = signal(false);
  readonly isProcedureDrawerOpen = signal(false);
  readonly isSavingProcedure = signal(false);
  readonly editingProcedureId = signal<string | null>(null);
  procedureForm: {
    code: string;
    name: string;
    durationMinutes: number;
    priceReals: number;
    description: string;
    active: boolean;
  } = {
    code: '',
    name: '',
    durationMinutes: 30,
    priceReals: 0,
    description: '',
    active: true
  };
  readonly isSpecialtyDrawerOpen = signal(false);
  readonly isSavingSpecialty = signal(false);
  specialtyNameInput = '';

  // Usuários / RBAC
  readonly users = signal<UserResponseDto[]>([]);
  readonly isLoadingUsers = signal(false);
  readonly isUserDrawerOpen = signal(false);
  readonly isSavingUser = signal(false);
  readonly editingUserId = signal<string | null>(null);
  readonly editingUserVersion = signal<number>(0);
  readonly userToResetPassword = signal<UserResponseDto | null>(null);
  newPasswordInput = '';
  readonly isResettingPassword = signal(false);
  searchUserQuery = signal('');
  roleFilter = signal<string>('ALL');

  userForm: {
    name: string;
    email: string;
    password?: string;
    role: UserRole;
    professionalId?: string | null;
    assignedUnitIds: string[];
  } = {
    name: '',
    email: '',
    password: '',
    role: 'RECEPTIONIST',
    professionalId: null,
    assignedUnitIds: []
  };

  // Filtro computado de Unidades
  readonly filteredUnits = computed(() => {
    const q = this.searchUnitQuery().toLowerCase().trim();
    const status = this.unitStatusFilter();
    return this.units().filter((u) => {
      const matchQuery =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.code.toLowerCase().includes(q) ||
        (u.address?.city && u.address.city.toLowerCase().includes(q));
      const matchStatus =
        status === 'ALL' ||
        (status === 'ACTIVE' && u.active) ||
        (status === 'INACTIVE' && !u.active);
      return matchQuery && matchStatus;
    });
  });

  // Filtro computado de Profissionais
  readonly filteredProfessionals = computed(() => {
    const q = this.searchDoctorQuery().toLowerCase().trim();
    const status = this.doctorStatusFilter();
    return this.professionals().filter((d) => {
      const matchQuery =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.registrationNumber.toLowerCase().includes(q) ||
        (d.specialtyName && d.specialtyName.toLowerCase().includes(q));
      const matchStatus =
        status === 'ALL' ||
        (status === 'ACTIVE' && d.active) ||
        (status === 'INACTIVE' && !d.active);
      return matchQuery && matchStatus;
    });
  });

  // Filtro computado de Usuários
  readonly filteredUsers = computed(() => {
    const q = this.searchUserQuery().toLowerCase().trim();
    return this.users().filter((user) => {
      return (
        !q ||
        user.name.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q)
      );
    });
  });

  ngOnInit(): void {
    if (this.router.url.includes('usuarios')) {
      this.activeTab.set('users');
    }

    // Ler queryParams para ver se deve iniciar na aba de usuários ou outra aba
    let isFirstQueryEmit = true;
    this.route.queryParams.subscribe((params) => {
      const tab = params['tab'] as SettingsTab;
      if (tab && ['clinic', 'branding', 'units', 'professionals', 'procedures', 'users', 'whatsapp', 'ai-assistant', 'integrations', 'import', 'billing'].includes(tab)) {
        this.activeTab.set(tab);
        if (!isFirstQueryEmit && tab === 'procedures') {
          this.loadProceduresAndSpecialties();
        }
      }
      isFirstQueryEmit = false;
    });

    this.loadClinic();
    this.loadUnits();
    this.loadProfessionals();
    this.loadProceduresAndSpecialties();
    this.loadUsers();
  }

  setTab(tab: SettingsTab): void {
    this.activeTab.set(tab);
    if (tab === 'procedures') {
      this.loadProceduresAndSpecialties();
    }
  }

  // --- DADOS DA CLÍNICA ---
  loadClinic(): void {
    this.isLoadingClinic.set(true);
    this.settingsService.getClinic().subscribe({
      next: (clinic) => {
        this.clinicData.set(clinic);
        this.isLoadingClinic.set(false);
      },
      error: () => {
        this.isLoadingClinic.set(false);
      }
    });
  }

  openEditClinicDrawer(): void {
    const c = this.clinicData();
    if (!c) return;
    this.clinicForm = {
      name: c.name,
      legalName: c.legalName || c.tradeName || '',
      cnpj: c.cnpj || '',
      phone: c.phone || '',
      email: c.email || ''
    };
    this.isClinicDrawerOpen.set(true);
  }

  closeClinicDrawer(): void {
    this.isClinicDrawerOpen.set(false);
  }

  saveClinic(): void {
    const c = this.clinicData();
    if (!c || !this.clinicForm.name.trim()) {
      this.toast.error('O nome da clínica é obrigatório.');
      return;
    }

    const emailTrimmed = this.clinicForm.email?.trim() || '';
    if (emailTrimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      this.toast.error('Informe um e-mail institucional válido.');
      return;
    }

    const cnpjRaw = this.clinicForm.cnpj?.trim() || '';
    const cnpjDigits = cnpjRaw.replace(/\D/g, '');
    if (cnpjRaw && cnpjDigits.length !== 14) {
      this.toast.error('CNPJ inválido. Informe 14 dígitos.');
      return;
    }

    const payload: ClinicUpdateDto = {
      name: this.clinicForm.name.trim(),
      legalName: this.clinicForm.legalName?.trim() || undefined,
      cnpj: cnpjRaw || undefined,
      phone: this.clinicForm.phone?.trim() || undefined,
      email: emailTrimmed || undefined
    };

    this.isSavingClinic.set(true);
    this.settingsService.updateClinic(c.id, payload).subscribe({
      next: (updated) => {
        this.clinicData.set(updated);
        this.clinicContext.clinic?.set(updated);
        this.isSavingClinic.set(false);
        this.isClinicDrawerOpen.set(false);
        this.toast.success('Dados da clínica atualizados com sucesso!');
      },
      error: (err) => {
        this.isSavingClinic.set(false);
        if (err?.status !== 422) {
          this.toast.error(err?.error?.detail || 'Erro ao salvar os dados da clínica.');
        }
      }
    });
  }

  // --- UNIDADES ---
  loadUnits(): void {
    this.isLoadingUnits.set(true);
    this.settingsService.listUnits(false).subscribe({
      next: (res) => {
        this.units.set(res);
        this.isLoadingUnits.set(false);
      },
      error: () => {
        this.isLoadingUnits.set(false);
      }
    });
  }

  openCreateUnitDrawer(): void {
    this.editingUnitId.set(null);
    this.unitForm = {
      name: '',
      code: '',
      timeZone: 'America/Sao_Paulo',
      phone: ''
    };
    this.unitAddressForm = {
      postalCode: '',
      street: '',
      number: '',
      complement: '',
      neighborhood: '',
      city: '',
      state: ''
    };
    this.isUnitDrawerOpen.set(true);
  }

  openEditUnitDrawer(u: UnitResponseDto): void {
    this.editingUnitId.set(u.id);
    this.unitForm = {
      name: u.name,
      code: u.code,
      timeZone: u.timeZone || 'America/Sao_Paulo',
      phone: u.phone || ''
    };
    this.unitAddressForm = {
      postalCode: u.address?.postalCode || u.address?.zipCode || '',
      street: u.address?.street || '',
      number: u.address?.number || '',
      complement: u.address?.complement || '',
      neighborhood: u.address?.neighborhood || '',
      city: u.address?.city || '',
      state: u.address?.state || ''
    };
    this.isUnitDrawerOpen.set(true);
  }

  closeUnitDrawer(): void {
    this.isUnitDrawerOpen.set(false);
  }

  saveUnit(): void {
    if (!this.unitForm.name.trim() || !this.unitForm.code.trim()) {
      this.toast.error('Nome e código da unidade são obrigatórios.');
      return;
    }

    const payload: UnitRequestDto = {
      name: this.unitForm.name.trim(),
      code: this.unitForm.code.trim(),
      timeZone: this.unitForm.timeZone,
      phone: this.unitForm.phone?.trim() || undefined,
      address: {
        postalCode: this.unitAddressForm.postalCode?.trim() || undefined,
        street: this.unitAddressForm.street?.trim() || undefined,
        number: this.unitAddressForm.number?.trim() || undefined,
        complement: this.unitAddressForm.complement?.trim() || undefined,
        neighborhood: this.unitAddressForm.neighborhood?.trim() || undefined,
        city: this.unitAddressForm.city?.trim() || undefined,
        state: this.unitAddressForm.state?.trim() || undefined
      }
    };

    this.isSavingUnit.set(true);
    const unitId = this.editingUnitId();

    const request$ = unitId
      ? this.settingsService.updateUnit(unitId, payload)
      : this.settingsService.createUnit(payload);

    request$.subscribe({
      next: () => {
        this.isSavingUnit.set(false);
        this.isUnitDrawerOpen.set(false);
        this.toast.success(unitId ? 'Unidade atualizada!' : 'Unidade criada com sucesso!');
        this.loadUnits();
        this.clinicContext.loadContext?.().subscribe({ error: () => {} });
      },
      error: (err) => {
        this.isSavingUnit.set(false);
        if (err?.status !== 422) {
          this.toast.error(err?.error?.detail || 'Erro ao salvar unidade.');
        }
      }
    });
  }

  toggleUnitStatus(u: UnitResponseDto): void {
    const action = u.active ? 'inativar' : 'reativar';
    this.dialog.confirm({
      title: `${u.active ? 'Inativar' : 'Reativar'} Unidade`,
      message: `Tem certeza que deseja ${action} a unidade "${u.name}"? Novos agendamentos podem ser bloqueados nesta filial.`,
      confirmText: u.active ? 'Inativar' : 'Reativar',
      cancelText: 'Cancelar'
    }).then((confirmed) => {
      if (!confirmed) return;
      this.settingsService.toggleUnitActive(u.id).subscribe({
        next: () => {
          this.toast.success(`Unidade ${u.name} ${u.active ? 'inativada' : 'reativada'}!`);
          this.loadUnits();
          this.clinicContext.loadContext?.().subscribe({ error: () => {} });
        },
        error: (err) => {
          if (err?.status !== 422) {
            this.toast.error(err?.error?.detail || 'Erro ao alterar status da unidade.');
          }
        }
      });
    });
  }

  // --- PROFISSIONAIS ---
  loadProfessionals(): void {
    this.isLoadingDoctors.set(true);
    this.settingsService.listProfessionals().subscribe({
      next: (docs) => {
        this.professionals.set(docs);
        this.isLoadingDoctors.set(false);
      },
      error: () => {
        this.isLoadingDoctors.set(false);
      }
    });
  }

  openCreateDoctorDrawer(): void {
    this.editingDoctorId.set(null);
    this.doctorForm = {
      fullName: '',
      displayName: '',
      council: 'CRM',
      licenseNumber: '',
      licenseState: '',
      phone: '',
      email: '',
      color: 'teal',
      note: '',
      specialtyIds: [],
      unitIds: []
    };
    this.isDoctorDrawerOpen.set(true);
  }

  openEditDoctorDrawer(doc: ProfessionalResponseDto): void {
    this.editingDoctorId.set(doc.id);
    const specIds = doc.specialties?.map(s => s.id!).filter(Boolean) || (doc.specialtyId ? [doc.specialtyId] : []);
    this.doctorForm = {
      fullName: doc.fullName || doc.name || '',
      displayName: doc.displayName || doc.name || '',
      council: doc.council || doc.professionalCouncil || 'CRM',
      licenseNumber: doc.licenseNumber || '',
      licenseState: doc.licenseState || '',
      phone: doc.phone || '',
      email: doc.email || '',
      color: doc.color || 'teal',
      note: doc.note || '',
      specialtyIds: [...specIds],
      unitIds: [...(doc.unitIds || [])]
    };
    this.isDoctorDrawerOpen.set(true);
  }

  closeDoctorDrawer(): void {
    this.isDoctorDrawerOpen.set(false);
  }

  isDoctorSpecialtySelected(specId: string): boolean {
    return this.doctorForm.specialtyIds.includes(specId);
  }

  toggleDoctorSpecialty(specId: string): void {
    const idx = this.doctorForm.specialtyIds.indexOf(specId);
    if (idx > -1) this.doctorForm.specialtyIds.splice(idx, 1);
    else this.doctorForm.specialtyIds.push(specId);
  }

  isDoctorUnitSelected(unitId: string): boolean {
    return this.doctorForm.unitIds.includes(unitId);
  }

  toggleDoctorUnit(unitId: string): void {
    const idx = this.doctorForm.unitIds.indexOf(unitId);
    if (idx > -1) this.doctorForm.unitIds.splice(idx, 1);
    else this.doctorForm.unitIds.push(unitId);
  }

  saveDoctor(): void {
    const fullName = this.doctorForm.fullName.trim();
    if (!fullName) {
      this.toast.error('O nome completo do profissional é obrigatório.');
      return;
    }

    const emailTrimmed = this.doctorForm.email.trim();
    if (emailTrimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      this.toast.error('Informe um e-mail profissional válido.');
      return;
    }

    const ufTrimmed = this.doctorForm.licenseState.trim().toUpperCase();
    if (ufTrimmed && ufTrimmed.length !== 2) {
      this.toast.error('A UF do conselho deve conter 2 letras (ex: SP).');
      return;
    }

    const payload: ProfessionalUpsertDto = {
      fullName,
      displayName: this.doctorForm.displayName.trim() || fullName,
      council: this.doctorForm.council.trim() || 'CRM',
      licenseNumber: this.doctorForm.licenseNumber.trim() || undefined,
      licenseState: ufTrimmed || undefined,
      phone: this.doctorForm.phone.trim() || undefined,
      email: emailTrimmed || undefined,
      color: this.doctorForm.color || 'teal',
      note: this.doctorForm.note.trim() || undefined,
      specialtyIds: this.doctorForm.specialtyIds,
      unitIds: this.doctorForm.unitIds
    };

    const docId = this.editingDoctorId();
    this.isSavingDoctor.set(true);
    const req$ = docId
      ? this.settingsService.updateProfessional(docId, payload)
      : this.settingsService.createProfessional(payload);

    req$.subscribe({
      next: () => {
        this.isSavingDoctor.set(false);
        this.isDoctorDrawerOpen.set(false);
        this.toast.success(docId ? 'Profissional atualizado com sucesso!' : 'Profissional cadastrado com sucesso!');
        this.loadProfessionals();
      },
      error: (err) => {
        this.isSavingDoctor.set(false);
        if (err?.status !== 422) {
          this.toast.error(err?.error?.detail || 'Erro ao salvar profissional.');
        }
      }
    });
  }

  toggleDoctorStatus(doc: ProfessionalResponseDto): void {
    const action = doc.active ? 'inativar' : 'reativar';
    this.dialog.confirm({
      title: `${doc.active ? 'Inativar' : 'Reativar'} Profissional`,
      message: `Deseja realmente ${action} ${doc.name}?`,
      confirmText: doc.active ? 'Inativar' : 'Reativar',
      cancelText: 'Cancelar'
    }).then((confirmed) => {
      if (!confirmed) return;
      this.settingsService.toggleProfessionalActive(doc.id).subscribe({
        next: () => {
          this.toast.success(`Profissional ${doc.name} ${doc.active ? 'inativado' : 'reativado'}!`);
          this.loadProfessionals();
        },
        error: () => {
          this.toast.error('Erro ao alternar status do profissional.');
        }
      });
    });
  }

  // --- PROCEDIMENTOS E ESPECIALIDADES ---
  loadProceduresAndSpecialties(): void {
    this.isLoadingProcedures.set(true);
    this.settingsService.listProcedures().subscribe({
      next: (procs) => {
        this.procedures.set(procs);
        this.isLoadingProcedures.set(false);
      },
      error: () => {
        this.isLoadingProcedures.set(false);
      }
    });

    this.settingsService.listSpecialties().subscribe({
      next: (specs) => {
        this.specialties.set(specs);
      },
      error: () => {}
    });
  }

  openCreateProcedureDrawer(): void {
    this.editingProcedureId.set(null);
    this.procedureForm = {
      code: '',
      name: '',
      durationMinutes: 30,
      priceReals: 0,
      description: '',
      active: true
    };
    this.isProcedureDrawerOpen.set(true);
  }

  openEditProcedureDrawer(p: ProcedureDto): void {
    this.editingProcedureId.set(p.id || null);
    this.procedureForm = {
      code: p.code || '',
      name: p.name || '',
      durationMinutes: p.durationMinutes || p.defaultDurationMinutes || 30,
      priceReals: p.priceCents ? Number((p.priceCents / 100).toFixed(2)) : 0,
      description: p.description || '',
      active: p.active !== false
    };
    this.isProcedureDrawerOpen.set(true);
  }

  closeProcedureDrawer(): void {
    this.isProcedureDrawerOpen.set(false);
  }

  saveProcedure(): void {
    const code = this.procedureForm.code.trim().toUpperCase();
    const name = this.procedureForm.name.trim();
    const durationMinutes = Number(this.procedureForm.durationMinutes);

    if (!code || !name) {
      this.toast.error('Código e nome do procedimento são obrigatórios.');
      return;
    }
    if (!Number.isFinite(durationMinutes) || durationMinutes < 1) {
      this.toast.error('A duração padrão deve ser de pelo menos 1 minuto.');
      return;
    }

    const priceCents = Math.max(0, Math.round(Number(this.procedureForm.priceReals || 0) * 100));
    const payload: ProcedureDto = {
      code,
      name,
      description: this.procedureForm.description.trim() || undefined,
      durationMinutes,
      priceCents,
      active: this.procedureForm.active
    };

    const procId = this.editingProcedureId();
    this.isSavingProcedure.set(true);
    const req$ = procId
      ? this.settingsService.updateProcedure(procId, payload)
      : this.settingsService.createProcedure(payload);

    req$.subscribe({
      next: () => {
        this.isSavingProcedure.set(false);
        this.isProcedureDrawerOpen.set(false);
        this.toast.success(procId ? 'Procedimento atualizado com sucesso!' : 'Procedimento cadastrado com sucesso!');
        this.loadProceduresAndSpecialties();
      },
      error: (err) => {
        this.isSavingProcedure.set(false);
        if (err?.status !== 422) {
          this.toast.error(err?.error?.detail || 'Erro ao salvar procedimento.');
        }
      }
    });
  }

  toggleProcedureStatus(p: ProcedureDto): void {
    if (!p.id) return;
    const nextActive = !p.active;
    const action = nextActive ? 'reativar' : 'inativar';
    this.dialog.confirm({
      title: `${nextActive ? 'Reativar' : 'Inativar'} Procedimento`,
      message: `Deseja realmente ${action} o procedimento "${p.name}"?`,
      confirmText: nextActive ? 'Reativar' : 'Inativar',
      cancelText: 'Cancelar'
    }).then((confirmed) => {
      if (!confirmed || !p.id) return;
      this.settingsService.updateProcedure(p.id, {
        code: p.code,
        name: p.name,
        description: p.description,
        durationMinutes: p.durationMinutes || p.defaultDurationMinutes || 30,
        priceCents: p.priceCents,
        active: nextActive
      }).subscribe({
        next: () => {
          this.toast.success(`Procedimento "${p.name}" ${nextActive ? 'reativado' : 'inativado'}!`);
          this.loadProceduresAndSpecialties();
        },
        error: (err) => {
          if (err?.status !== 422) {
            this.toast.error(err?.error?.detail || 'Erro ao atualizar status do procedimento.');
          }
        }
      });
    });
  }

  openCreateSpecialtyDrawer(): void {
    this.specialtyNameInput = '';
    this.isSpecialtyDrawerOpen.set(true);
  }

  closeSpecialtyDrawer(): void {
    this.isSpecialtyDrawerOpen.set(false);
  }

  saveSpecialty(): void {
    const name = this.specialtyNameInput.trim();
    if (!name) {
      this.toast.error('Informe o nome da especialidade.');
      return;
    }

    const exists = this.specialties().some(s => s.name.trim().toLowerCase() === name.toLowerCase());
    if (exists) {
      this.toast.error('Já existe uma especialidade cadastrada com este nome.');
      return;
    }

    this.isSavingSpecialty.set(true);
    this.settingsService.createSpecialty({ name, active: true }).subscribe({
      next: () => {
        this.isSavingSpecialty.set(false);
        this.isSpecialtyDrawerOpen.set(false);
        this.toast.success('Especialidade cadastrada com sucesso!');
        this.loadProceduresAndSpecialties();
      },
      error: (err) => {
        this.isSavingSpecialty.set(false);
        if (err?.status !== 422) {
          this.toast.error(err?.error?.detail || 'Erro ao cadastrar especialidade.');
        }
      }
    });
  }

  // --- USUÁRIOS ---
  loadUsers(): void {
    this.isLoadingUsers.set(true);
    const role = this.roleFilter() === 'ALL' ? undefined : (this.roleFilter() as UserRole);
    this.settingsService.listUsers(undefined, role).subscribe({
      next: (res) => {
        this.users.set(res);
        this.isLoadingUsers.set(false);
      },
      error: () => {
        this.isLoadingUsers.set(false);
      }
    });
  }

  openCreateUserDrawer(): void {
    this.editingUserId.set(null);
    this.userForm = {
      name: '',
      email: '',
      password: '',
      role: 'RECEPTIONIST',
      professionalId: null,
      assignedUnitIds: []
    };
    this.isUserDrawerOpen.set(true);
  }

  openEditUserDrawer(user: UserResponseDto): void {
    this.editingUserId.set(user.id);
    this.editingUserVersion.set(user.version);
    this.userForm = {
      name: user.name,
      email: user.email,
      role: user.role,
      professionalId: user.professionalId || null,
      assignedUnitIds: [...user.assignedUnitIds]
    };
    this.isUserDrawerOpen.set(true);
  }

  closeUserDrawer(): void {
    this.isUserDrawerOpen.set(false);
  }

  isUnitSelected(unitId: string): boolean {
    return this.userForm.assignedUnitIds.includes(unitId);
  }

  toggleUnitSelection(unitId: string): void {
    const idx = this.userForm.assignedUnitIds.indexOf(unitId);
    if (idx > -1) {
      this.userForm.assignedUnitIds.splice(idx, 1);
    } else {
      this.userForm.assignedUnitIds.push(unitId);
    }
  }

  saveUser(): void {
    if (!this.userForm.name.trim() || !this.userForm.email.trim()) {
      this.toast.error('Preencha os campos obrigatórios.');
      return;
    }

    const userId = this.editingUserId();
    this.isSavingUser.set(true);

    if (userId) {
      const updateDto: UserUpdateDto = {
        name: this.userForm.name.trim(),
        email: this.userForm.email.trim(),
        role: this.userForm.role,
        professionalId: this.userForm.role === 'DOCTOR' ? (this.userForm.professionalId || undefined) : undefined,
        assignedUnitIds: this.userForm.assignedUnitIds
      };

      this.settingsService.updateUser(userId, updateDto).subscribe({
        next: () => {
          this.isSavingUser.set(false);
          this.isUserDrawerOpen.set(false);
          this.toast.success('Operador atualizado com sucesso!');
          this.loadUsers();
        },
        error: (err) => {
          this.isSavingUser.set(false);
          if (err?.status !== 422) {
            this.toast.error(err?.error?.detail || 'Erro ao atualizar operador.');
          }
        }
      });
    } else {
      if (!this.userForm.password || this.userForm.password.length < 6) {
        this.toast.error('A senha deve ter pelo menos 6 caracteres.');
        this.isSavingUser.set(false);
        return;
      }

      const createDto: UserCreateDto = {
        name: this.userForm.name.trim(),
        email: this.userForm.email.trim(),
        password: this.userForm.password,
        role: this.userForm.role,
        professionalId: this.userForm.role === 'DOCTOR' ? (this.userForm.professionalId || undefined) : undefined,
        assignedUnitIds: this.userForm.assignedUnitIds
      };

      this.settingsService.createUser(this.clinicContext.currentClinic()?.id, createDto).subscribe({
        next: () => {
          this.isSavingUser.set(false);
          this.isUserDrawerOpen.set(false);
          this.toast.success('Operador criado com sucesso!');
          this.loadUsers();
        },
        error: (err) => {
          this.isSavingUser.set(false);
          if (err?.status !== 422) {
            this.toast.error(err?.error?.detail || 'Erro ao criar operador.');
          }
        }
      });
    }
  }

  toggleUserStatus(user: UserResponseDto): void {
    const nextStatus = !user.active;
    const action = nextStatus ? 'ativar' : 'inativar';

    this.dialog.confirm({
      title: `${nextStatus ? 'Ativar' : 'Inativar'} Operador`,
      message: `Deseja realmente ${action} o acesso de ${user.name}?`,
      confirmText: nextStatus ? 'Ativar' : 'Inativar',
      cancelText: 'Cancelar'
    }).then((confirmed) => {
      if (!confirmed) return;
      this.settingsService.setStatus(user.id, nextStatus).subscribe({
        next: () => {
          this.toast.success(`Operador ${user.name} ${nextStatus ? 'ativado' : 'inativado'}!`);
          this.loadUsers();
        },
        error: (err) => {
          if (err?.status !== 422) {
            this.toast.error(err?.error?.detail || 'Erro ao alterar status do operador.');
          }
        }
      });
    });
  }

  openResetPasswordModal(user: UserResponseDto): void {
    this.userToResetPassword.set(user);
    this.newPasswordInput = '';
  }

  closeResetPasswordModal(): void {
    this.userToResetPassword.set(null);
    this.newPasswordInput = '';
  }

  confirmPasswordReset(): void {
    const user = this.userToResetPassword();
    if (!user || !this.newPasswordInput || this.newPasswordInput.length < 6) return;

    this.isResettingPassword.set(true);
    this.settingsService.resetPassword(user.id, this.newPasswordInput).subscribe({
      next: () => {
        this.toast.success(`Senha de ${user.name} redefinida com sucesso!`);
        this.isResettingPassword.set(false);
        this.closeResetPasswordModal();
      },
      error: () => {
        this.toast.error('Erro ao redefinir a senha do operador.');
        this.isResettingPassword.set(false);
      }
    });
  }

  // --- HELPERS ---
  getInitials(name: string): string {
    if (!name) return '??';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  getRoleLabel(role: UserRole): string {
    switch (role) {
      case 'ADMIN': return 'Administrador';
      case 'DOCTOR': return 'Médico';
      case 'RECEPTIONIST': return 'Recepção';
      default: return role;
    }
  }

  getUnitCode(unitId: string): string {
    const unit = this.units().find((u) => u.id === unitId);
    return unit ? unit.code : unitId.substring(0, 4).toUpperCase();
  }

  formatMoney(cents?: number): string {
    if (cents === undefined || cents === null) return 'R$ 0,00';
    return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
}
