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
  PlatformOverviewDto
} from './models/platform.models';
import { PlatformService } from './services/platform.service';

@Component({
  selector: 'app-platform-tenants-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, DrawerComponent],
  template: `
    <div class="page-heading">
      <div>
        <div class="eyebrow">GESTÃO SAAS</div>
        <h1>Painel da Plataforma</h1>
        <p>Gerencie clínicas contratantes, planos, limites operacionais e status de acesso.</p>
      </div>
      <div class="heading-actions">
        <button type="button" class="button primary" (click)="openCreateDrawer()">
          <app-icon name="plus" [size]="18" />
          Nova Clínica
        </button>
      </div>
    </div>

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
    @media (max-width: 900px) {
      .platform-kpis {
        grid-template-columns: repeat(2, minmax(0, 1fr));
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
    this.auditLogs.set([]);
    this.manageDrawerOpen.set(true);

    this.platformService.getClinicDetail(clinic.id).subscribe({
      next: (detail) => this.auditLogs.set(detail.auditLogs),
      error: () => {
        // Silencioso no histórico
      }
    });
  }

  savePlan(): void {
    const clinic = this.selectedClinic();
    if (!clinic) return;

    this.isSubmitting.set(true);
    this.platformService.updatePlan(clinic.id, {
      planCode: this.editPlanCode(),
      maxUnits: this.editMaxUnits(),
      maxUsers: this.editMaxUsers(),
      whiteLabelEnabled: this.editWhiteLabel(),
      showPoweredBy: this.editShowPoweredBy()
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
