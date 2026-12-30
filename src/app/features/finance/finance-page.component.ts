import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { FinanceService } from './services/finance.service';
import { FiscalInvoicesService } from './services/fiscal-invoices.service';
import { AgendaService } from '../agenda/services/agenda.service';
import { ClinicContextService } from '../../core/context/clinic-context.service';
import { AuthService } from '../../core/auth/auth.service';
import { CentsCurrencyPipe } from '../../shared/pipes/cents-currency.pipe';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { UiPageHeaderComponent } from '../../shared/components/ui-page-header/ui-page-header.component';
import { UiKpiCardComponent } from '../../shared/components/ui-kpi-card/ui-kpi-card.component';
import { ChargeDetailModalComponent } from './components/charge-detail-modal.component';
import { ChargeCreateDrawerComponent } from './components/charge-create-drawer.component';
import { CashRegisterPanelComponent } from './components/cash-register-panel.component';
import { TissBillingPanelComponent } from './components/tiss-billing-panel.component';
import { FiscalInvoicesPanelComponent } from './components/fiscal-invoices-panel.component';
import { ManagerialFinancePanelComponent } from './components/managerial-finance-panel.component';
import { QuotesPackagesPanelComponent } from './components/quotes-packages-panel.component';
import {
  CHARGE_STATUS_LABELS,
  ChargeResponseDto,
  ChargeStatus,
  FinanceMetricsDto
} from '../../models/finance.models';
import { AppointmentResponseDto } from '../../models/scheduling.models';
import { ProcedureDto, ProfessionalResponseDto } from '../../models/catalog.models';
import { forkJoin } from 'rxjs';
import { formatLocalDate } from '../../shared/utils/date-utils';

interface FinanceTableRow {
  id: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  dateStr: string;
  doctorName: string;
  procedureName: string;
  charge?: ChargeResponseDto;
  appointment?: AppointmentResponseDto;
}

@Component({
  selector: 'app-finance-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    CentsCurrencyPipe,
    IconComponent,
    UiPageHeaderComponent,
    UiKpiCardComponent,
    ChargeDetailModalComponent,
    ChargeCreateDrawerComponent,
    CashRegisterPanelComponent,
    TissBillingPanelComponent,
    FiscalInvoicesPanelComponent,
    ManagerialFinancePanelComponent,
    QuotesPackagesPanelComponent
  ],
  styles: [`
    .finance-metrics > div {
      padding: 16px 20px;
      border: 1px solid var(--line);
      border-radius: 8px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      background: white;
    }
    .finance-metrics span {
      font-size: 13px;
      color: var(--muted);
    }
    .finance-metrics strong {
      font-size: 20px;
      letter-spacing: -0.5px;
      color: var(--primary);
    }
    .patient-name-btn {
      border: 0;
      background: transparent;
      padding: 0;
      font-size: 14px;
      font-weight: 600;
      text-align: left;
      line-height: 1.5;
      color: var(--ink);
      cursor: pointer;
    }
    .patient-name-btn:hover {
      text-decoration: underline;
      color: var(--primary);
    }
  `],
  template: `
    @if (auth.isDoctor()) {
      <!-- VISÃO MÉDICA RESTRITA (Sem valores monetários) -->
      <div class="page-heading">
        <div>
          <div class="eyebrow">VISÃO ADMINISTRATIVA</div>
          <h1>Situação financeira</h1>
          <p>O médico visualiza somente se existe cobrança e seu status.</p>
        </div>
      </div>

      <!-- Filtros da Visão Médica -->
      <div class="patient-list-toolbar" style="margin-bottom: 16px; align-items: flex-end; flex-wrap: wrap;">
        <label class="field" style="flex: 1; min-width: 200px; margin: 0;">
          Buscar paciente
          <input
            type="text"
            [(ngModel)]="searchPatient"
            (input)="applyFilters()"
            placeholder="Nome do paciente"
          />
        </label>
        <label class="field" style="width: 180px; margin: 0;">
          Status
          <select [(ngModel)]="filterStatus" (change)="applyFilters()">
            <option value="all">Todos os status</option>
            <option value="PENDING">Pendente</option>
            <option value="PARTIAL">Parcialmente paga</option>
            <option value="PAID">Paga</option>
            <option value="CANCELLED">Cancelada</option>
            <option value="UNBILLED">Não cobrada</option>
          </select>
        </label>
      </div>

      <!-- Tabela Médica -->
      <section class="patients-card">
        @if (isLoading()) {
          <div class="patient-state" role="status">
            <div class="spinner"></div>
            <h2>Carregando situação financeira...</h2>
          </div>
        } @else if (filteredRows().length === 0) {
          <div class="patient-state">
            <app-icon name="wallet" [size]="40" />
            <h2>Nenhuma consulta encontrada</h2>
            <p>Ajuste os filtros ou aguarde o cadastro financeiro da consulta.</p>
          </div>
        } @else {
          <div class="table-scroll">
            <table class="patient-table finance-table">
              <thead>
                <tr>
                  <th scope="col">Paciente</th>
                  <th scope="col">Consulta</th>
                  <th scope="col">Médico</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                @for (row of filteredRows(); track row.id) {
                  <tr>
                    <td>
                      <button
                        type="button"
                        class="patient-name-btn"
                        (click)="openPatientProfile(row.patientId)"
                      >
                        {{ row.patientName }}
                      </button>
                    </td>
                    <td>
                      {{ row.dateStr }}
                      <small>{{ row.procedureName }}</small>
                    </td>
                    <td>{{ row.doctorName }}</td>
                    <td>
                      @if (row.charge) {
                        <strong>{{ getStatusLabel(row.charge.status) }}</strong>
                      } @else {
                        <span class="time-muted">Não cobrada</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    } @else {
      <!-- VISÃO ADMINISTRATIVA / RECEPÇÃO COMPLETA -->
      <app-page-header
        eyebrow="GESTÃO ADMINISTRATIVA"
        title="Financeiro"
        subtitle="Gestão de cobranças particulares, pagamentos e recibos da clínica"
      >
        @if (!auth.isTissBiller() && activeTab() === 'charges') {
          <button actions type="button" class="button primary" (click)="openCreateCharge()">
            <app-icon name="plus" [size]="16" />
            Nova cobrança
          </button>
        }
      </app-page-header>

      <div class="patient-tabs finance-tabs" role="tablist" aria-label="Módulos financeiros" style="margin-bottom: 20px;">
        @if (!auth.isTissBiller()) {
          <button
            role="tab"
            id="tab-finance-charges"
            [attr.aria-selected]="activeTab() === 'charges'"
            [class.active]="activeTab() === 'charges'"
            (click)="activeTab.set('charges')"
          >
            Cobranças
          </button>
          <button
            role="tab"
            id="tab-finance-cash-register"
            [attr.aria-selected]="activeTab() === 'cash-register'"
            [class.active]="activeTab() === 'cash-register'"
            (click)="activeTab.set('cash-register')"
          >
            Caixa Diário
          </button>
        }
        <button
          role="tab"
          id="tab-finance-tiss"
          [attr.aria-selected]="activeTab() === 'tiss'"
          [class.active]="activeTab() === 'tiss'"
          (click)="activeTab.set('tiss')"
        >
          Convênios & TISS
        </button>
        <!-- Módulo NFS-e temporariamente inativado
        @if (nfseEnabled()) {
          <button
            role="tab"
            id="tab-finance-invoices"
            [attr.aria-selected]="activeTab() === 'invoices'"
            [class.active]="activeTab() === 'invoices'"
            (click)="activeTab.set('invoices')"
          >
            Notas Fiscais
          </button>
        }
        -->
        @if (!auth.isTissBiller()) {
          <button
            role="tab"
            id="tab-finance-quotes"
            [attr.aria-selected]="activeTab() === 'quotes'"
            [class.active]="activeTab() === 'quotes'"
            (click)="activeTab.set('quotes')"
          >
            Orçamentos & Pacotes
          </button>
        }
        @if (auth.canAccessManagerialFinance()) {
          <button
            role="tab"
            id="tab-finance-managerial"
            [attr.aria-selected]="activeTab() === 'managerial'"
            [class.active]="activeTab() === 'managerial'"
            (click)="activeTab.set('managerial')"
          >
            Gestão & DRE
          </button>
        }
      </div>

      @if (activeTab() === 'cash-register') {
        <app-cash-register-panel [unitId]="context.selectedUnitId()" />
      } @else if (activeTab() === 'tiss') {
        <app-tiss-billing-panel [unitId]="context.selectedUnitId()" />
      <!-- Módulo NFS-e temporariamente inativado
      } @else if (activeTab() === 'invoices' && nfseEnabled()) {
        <app-fiscal-invoices-panel [charges]="allCharges()" />
      -->
      } @else if (activeTab() === 'quotes' && !auth.isTissBiller()) {
        <app-quotes-packages-panel [unitId]="context.selectedUnitId()" />
      } @else if (activeTab() === 'managerial' && auth.canAccessManagerialFinance()) {
        <app-managerial-finance-panel [unitId]="context.selectedUnitId()" [initialSubTab]="managerialSubTab()" />
      } @else {
      <!-- Filtros Administrativos -->
      <section class="finance-filter-card" aria-label="Filtros financeiros">
        <div style="display: flex; align-items: flex-end; flex-wrap: wrap; gap: 12px;">
          <label class="field" style="flex: 1.5 1 220px; min-width: 190px;">
            Buscar paciente
            <input
              type="text"
              [(ngModel)]="searchPatient"
              (input)="applyFilters()"
              placeholder="Nome do paciente"
            />
          </label>
          <label class="field" style="flex: 0 1 165px; min-width: 145px;">
            Status
            <select [(ngModel)]="filterStatus" (change)="applyFilters()">
              <option value="all">Todos</option>
              <option value="PENDING">Pendente</option>
              <option value="PARTIAL">Parcialmente paga</option>
              <option value="PAID">Paga</option>
              <option value="CANCELLED">Cancelada</option>
              <option value="UNBILLED">Não cobrada</option>
            </select>
          </label>
          <label class="field" style="flex: 0 1 145px; min-width: 135px;">
            De
            <input type="date" [(ngModel)]="startDate" (change)="loadData()" />
          </label>
          <label class="field" style="flex: 0 1 145px; min-width: 135px;">
            Até
            <input type="date" [(ngModel)]="endDate" (change)="loadData()" />
          </label>
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <button type="button" class="button" (click)="showAdvancedFilters.set(!showAdvancedFilters())">
              {{ showAdvancedFilters() ? 'Ocultar filtros' : 'Mais filtros' }}
            </button>
            <button type="button" class="button" (click)="clearFilters()">
              Limpar filtros
            </button>
          </div>
        </div>

        @if (showAdvancedFilters()) {
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--line);">
            <label class="field">
              Médico
              <select [(ngModel)]="filterDoctor" (change)="applyFilters()">
                <option value="all">Todos</option>
                @for (doc of doctors(); track doc.id) {
                  <option [value]="doc.id">{{ doc.name }}</option>
                }
              </select>
            </label>
            <label class="field">
              Procedimento
              <select [(ngModel)]="filterProcedure" (change)="applyFilters()">
                <option value="all">Todos</option>
                @for (proc of procedures(); track proc.id) {
                  <option [value]="proc.name">{{ proc.name }}</option>
                }
              </select>
            </label>
            <label class="field">
              Forma utilizada
              <select [(ngModel)]="filterMethod" (change)="applyFilters()">
                <option value="all">Todas</option>
                <option value="PIX">PIX</option>
                <option value="CREDIT_CARD">Cartão de Crédito</option>
                <option value="DEBIT_CARD">Cartão de Débito</option>
                <option value="CASH">Dinheiro</option>
                <option value="BANK_TRANSFER">Transferência Bancária</option>
              </select>
            </label>
          </div>
        }
      </section>

      <!-- Métricas Consolidadas -->
      <p style="font-size: 12px; color: var(--muted); margin: 0 0 10px;">Totais gerais da clínica ou unidade selecionada, sem aplicar os filtros da lista. Recebidos inclui pagamentos parciais.</p>
      <div class="finance-metrics" style="margin-bottom: 24px;">
        <app-kpi-card
          label="Pendentes"
          [value]="((metrics()?.pendingAmountCents ?? metrics()?.totalPendingCents ?? 0) | centsCurrency) || 'R$ 0,00'"
          icon="clock"
          tone="warn"
        />
        <app-kpi-card
          label="Parciais"
          [value]="((metrics()?.partialAmountCents ?? 0) | centsCurrency) || 'R$ 0,00'"
          icon="wallet"
          tone="info"
        />
        <app-kpi-card
          label="Recebidos"
          [value]="((metrics()?.paidAmountCents ?? metrics()?.totalPaidCents ?? 0) | centsCurrency) || 'R$ 0,00'"
          icon="check"
          tone="primary"
        />
        <app-kpi-card
          label="Canceladas"
          [value]="metrics()?.cancelledCount ?? 0"
          icon="info"
          tone="danger"
        />
      </div>

      <!-- Tabela de Cobranças -->
      <section class="patients-card">
        @if (isLoading()) {
          <div class="patient-state" role="status">
            <div class="spinner"></div>
            <h2>Carregando financeiro...</h2>
          </div>
        } @else if (filteredRows().length === 0) {
          <div class="patient-state">
            <app-icon [name]="'wallet'" [size]="40" />
            <h2>Nenhuma cobrança encontrada</h2>
            <p>Crie uma cobrança administrativa ou ajuste os filtros.</p>
          </div>
        } @else {
          <div class="finance-filtered-summary" style="padding: 12px 20px; border-bottom: 1px solid var(--line); background: #fafcfa; font-size: 13px; color: var(--muted); display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;">
            <strong style="color: var(--ink);">{{ filteredSummaryText() }}</strong>
            <span>Os cartões acima mostram o total da unidade selecionada.</span>
          </div>
          <div class="table-scroll">
            <table class="patient-table finance-table">
              <thead>
                <tr>
                  <th scope="col">Paciente</th>
                  <th scope="col">Consulta</th>
                  <th scope="col">Médico</th>
                  <th scope="col">Valores</th>
                  <th scope="col">Saldo</th>
                  <th scope="col">Status</th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                @for (row of filteredRows(); track row.id) {
                  <tr>
                    <td>
                      <button
                        type="button"
                        class="patient-name-btn"
                        (click)="openPatientProfile(row.patientId)"
                      >
                        {{ row.patientName }}
                      </button>
                      <small>{{ row.patientPhone || 'Contato não informado' }}</small>
                    </td>
                    <td>
                      @if (row.appointment) {
                        {{ row.dateStr }}
                        <small>{{ row.procedureName }}</small>
                      } @else {
                        <span class="badge gray">Cobrança Avulsa</span>
                      }
                    </td>
                    <td>{{ row.doctorName }}</td>
                    <td>
                      @if (row.charge) {
                        <strong>{{ getGrossCents(row.charge) | centsCurrency }}</strong>
                        <small>
                          Desc.: {{ getDiscountCents(row.charge) | centsCurrency }} ·
                          Líq.: {{ getNetCents(row.charge) | centsCurrency }}<br>
                          Pago: {{ getPaidCents(row.charge) | centsCurrency }}
                        </small>
                      } @else {
                        <span>—</span>
                        <small>Sem cobrança cadastrada</small>
                      }
                    </td>
                    <td>
                      @if (row.charge) {
                        <strong>
                          {{ (['CANCELLED', 'REFUNDED'].includes(row.charge.status) ? 0 : getRemainingCents(row.charge)) | centsCurrency }}
                        </strong>
                      } @else {
                        <span>—</span>
                      }
                    </td>
                    <td>
                      @if (row.charge) {
                        <strong>{{ getStatusLabel(row.charge.status) }}</strong>
                      } @else {
                        <span class="time-muted">Não cobrada</span>
                      }
                    </td>
                    <td>
                      @if (row.charge) {
                        <button type="button" class="table-action primary-soft" (click)="openChargeDetails(row.charge)">
                          Detalhes
                        </button>
                      } @else {
                        <button type="button" class="table-action primary-soft" (click)="createChargeFor(row.appointment!)">
                          Criar cobrança
                        </button>
                      }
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

    <!-- Modais e Drawers -->
    <app-charge-detail-modal
      [isOpen]="selectedCharge() !== null"
      [charge]="selectedCharge()"
      (closed)="closeChargeDetails()"
      (updated)="onChargeUpdated($event)"
    />

    <app-charge-create-drawer
      [isOpen]="isCreateOpen()"
      [unitId]="context.selectedUnitId() || ''"
      [appointment]="appointmentToBill()"
      (closed)="closeCreateCharge()"
      (saved)="onChargeCreated()"
    />
  `
})
export class FinancePageComponent implements OnInit {
  private readonly financeService = inject(FinanceService);
  private readonly fiscalInvoicesService = inject(FiscalInvoicesService);
  private readonly agendaService = inject(AgendaService);
  readonly context = inject(ClinicContextService);
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly nfseEnabled = signal(false);
  readonly activeTab = signal<'charges' | 'cash-register' | 'tiss' | 'quotes' | 'invoices' | 'managerial'>('charges');
  readonly managerialSubTab = signal<'payouts' | 'expenses' | 'dre' | 'cashflow' | 'aging' | null>(null);
  readonly metrics = signal<FinanceMetricsDto | null>(null);
  readonly allRows = signal<FinanceTableRow[]>([]);
  readonly allCharges = computed(() =>
    this.allRows()
      .map((r) => r.charge)
      .filter((c): c is ChargeResponseDto => Boolean(c))
  );
  readonly filteredRows = signal<FinanceTableRow[]>([]);
  readonly isLoading = signal(false);

  readonly selectedCharge = signal<ChargeResponseDto | null>(null);

  // Create Drawer State
  readonly isCreateOpen = signal(false);
  readonly appointmentToBill = signal<AppointmentResponseDto | null>(null);

  // Catálogo para filtros
  readonly doctors = signal<ProfessionalResponseDto[]>([]);
  readonly procedures = signal<ProcedureDto[]>([]);

  // Filtros
  readonly showAdvancedFilters = signal(false);
  startDate = formatLocalDate();
  endDate = formatLocalDate();
  searchPatient = '';
  filterDoctor = 'all';
  filterProcedure = 'all';
  filterStatus = 'all';
  filterMethod = 'all';

  private hasInitialized = false;

  constructor() {
    effect(() => {
      const unitId = this.context.selectedUnitId();
      if (this.hasInitialized && unitId !== undefined) {
        this.loadData();
      }
    });
  }

  ngOnInit(): void {
    if (!this.auth.isTissBiller()) {
      this.loadCatalogFilters();
    }
    // Módulo NFS-e temporariamente inativado
    // this.fiscalInvoicesService.getSettings().subscribe({
    //   next: (s) => this.nfseEnabled.set(Boolean(s?.nfseIntegrationEnabled)),
    //   error: () => this.nfseEnabled.set(false)
    // });

    // Ler ?patient=, ?tab=, ?subtab= e ?status= da rota
    this.route.queryParams.subscribe((params) => {
      if (params['patient']) {
        this.searchPatient = params['patient'];
      }
      if (this.auth.isTissBiller()) {
        this.activeTab.set('tiss');
      } else if (params['tab'] && ['charges', 'cash-register', 'tiss', 'quotes', 'managerial'].includes(params['tab'])) {
        this.activeTab.set(params['tab']);
      }
      if (params['subtab'] && ['payouts', 'expenses', 'dre', 'cashflow', 'aging'].includes(params['subtab'])) {
        this.managerialSubTab.set(params['subtab']);
      }
      if (params['status']) {
        this.filterStatus = params['status'] === 'UNCHARGED' ? 'UNBILLED' : params['status'];
      }
      this.hasInitialized = true;
      if (!this.auth.isTissBiller()) {
        this.loadData();
      }
    });
  }

  loadCatalogFilters(): void {
    this.agendaService.getProfessionals(true).subscribe({
      next: (docs) => this.doctors.set(docs),
      error: () => {}
    });
    this.agendaService.getProcedures(true).subscribe({
      next: (procs) => this.procedures.set(procs),
      error: () => {}
    });
  }

  clearFilters(): void {
    const today = formatLocalDate();
    this.startDate = today;
    this.endDate = today;
    this.searchPatient = '';
    this.filterDoctor = 'all';
    this.filterProcedure = 'all';
    this.filterStatus = 'all';
    this.filterMethod = 'all';
    this.router.navigate([], { relativeTo: this.route, queryParams: {} });
    this.loadData();
  }

  loadData(): void {
    if (this.auth.isTissBiller()) {
      return;
    }
    const unitId = this.context.selectedUnitId();
    this.isLoading.set(true);

    forkJoin({
      metrics: this.financeService.getMetrics(unitId || undefined),
      charges: this.financeService.listCharges(undefined, undefined, undefined, unitId || undefined),
      appointments: this.agendaService.listAppointments(unitId || undefined, undefined, undefined, this.startDate, this.endDate)
    }).subscribe({
      next: ({ metrics, charges, appointments }) => {
        this.metrics.set(metrics);

        const rows: FinanceTableRow[] = [];

        // 1. Agendamentos no período
        for (const app of appointments) {
          const charge = charges.find(c => c.appointmentId === app.id);
          rows.push({
            id: 'app-' + app.id,
            patientId: app.patientId,
            patientName: app.patientName,
            patientPhone: app.patientPhone || '',
            dateStr: this.formatBrDate(app.date) + ' · ' + (app.time || '').slice(0, 5),
            doctorName: app.doctorName,
            procedureName: app.procedureName,
            appointment: app,
            charge: charge
          });
        }

        // 2. Cobranças avulsas (sem consulta atrelada) no período e unidade
        for (const charge of charges) {
          if (!charge.appointmentId) {
            if (unitId && charge.unitId && charge.unitId !== unitId) continue;
            const localDate = charge.createdAt
              ? new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(charge.createdAt))
              : '';
            if (this.startDate && localDate && localDate < this.startDate) continue;
            if (this.endDate && localDate && localDate > this.endDate) continue;
            rows.push({
              id: 'charge-' + charge.id,
              patientId: charge.patientId,
              patientName: charge.patientName,
              patientPhone: '',
              dateStr: this.formatBrDate(localDate || (charge.createdAt ? charge.createdAt.substring(0, 10) : '')),
              doctorName: charge.doctorName || '—',
              procedureName: charge.procedureName || charge.description || 'Cobrança Avulsa',
              charge: charge
            });
          }
        }

        // Ordenar por data/hora (DD/MM/YYYY -> YYYY-MM-DD para comparação cronológica)
        rows.sort((a, b) => {
          const ka = a.appointment ? `${a.appointment.date} ${a.appointment.time}` : a.dateStr;
          const kb = b.appointment ? `${b.appointment.date} ${b.appointment.time}` : b.dateStr;
          return ka.localeCompare(kb);
        });

        this.allRows.set(rows);
        this.applyFilters();
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  applyFilters(): void {
    let list = this.allRows();

    if (this.searchPatient.trim()) {
      const q = this.searchPatient.toLowerCase().trim();
      list = list.filter(r => r.patientName.toLowerCase().includes(q));
    }

    if (this.filterDoctor !== 'all') {
      list = list.filter(r => r.appointment?.doctorId === this.filterDoctor || r.charge?.doctorId === this.filterDoctor);
    }

    if (this.filterProcedure !== 'all') {
      list = list.filter(r => r.procedureName === this.filterProcedure);
    }

    if (this.filterStatus !== 'all') {
      if (this.filterStatus === 'UNBILLED') {
        list = list.filter(r => !r.charge);
      } else if (this.filterStatus === 'PARTIAL') {
        list = list.filter(r => r.charge?.status === 'PARTIALLY_PAID' || (r.charge?.status as any) === 'PARTIAL');
      } else {
        list = list.filter(r => r.charge?.status === this.filterStatus);
      }
    }

    if (this.filterMethod !== 'all') {
      list = list.filter(r => {
        if (!r.charge || !r.charge.payments) return false;
        return r.charge.payments.some(p => p.method === this.filterMethod);
      });
    }

    this.filteredRows.set(list);
  }

  getGrossCents(c: ChargeResponseDto): number {
    return c.grossCents ?? c.grossAmountCents ?? 0;
  }

  getDiscountCents(c: ChargeResponseDto): number {
    return c.discountCents ?? c.discountAmountCents ?? 0;
  }

  getNetCents(c: ChargeResponseDto): number {
    return c.netCents ?? c.netAmountCents ?? 0;
  }

  getPaidCents(c: ChargeResponseDto): number {
    return c.paidCents ?? c.paidAmountCents ?? 0;
  }

  getRemainingCents(c: ChargeResponseDto): number {
    return c.remainingCents ?? c.remainingAmountCents ?? 0;
  }

  filteredSummaryText(): string {
    const rows = this.filteredRows();
    const count = rows.length;
    const netCents = rows.reduce((sum, r) => sum + (r.charge ? this.getNetCents(r.charge) : 0), 0);
    const formatted = (netCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    return `${count} ${count === 1 ? 'registro no filtro atual' : 'registros no filtro atual'} · Líquido filtrado: ${formatted}`;
  }

  getStatusLabel(status: any): string {
    return CHARGE_STATUS_LABELS[status as keyof typeof CHARGE_STATUS_LABELS] || status;
  }

  openPatientProfile(patientId: string): void {
    this.router.navigate(['/pacientes'], { queryParams: { id: patientId } });
  }

  openChargeDetails(charge: ChargeResponseDto): void {
    this.selectedCharge.set(charge);
  }

  closeChargeDetails(): void {
    this.selectedCharge.set(null);
  }

  openCreateCharge(): void {
    this.appointmentToBill.set(null);
    this.isCreateOpen.set(true);
  }

  createChargeFor(appointment: AppointmentResponseDto): void {
    this.appointmentToBill.set(appointment);
    this.isCreateOpen.set(true);
  }

  closeCreateCharge(): void {
    this.isCreateOpen.set(false);
  }

  onChargeCreated(): void {
    this.loadData();
  }

  onChargeUpdated(updatedCharge?: ChargeResponseDto): void {
    if (updatedCharge) {
      this.selectedCharge.set(updatedCharge);
    }
    this.loadData();
  }

  private formatBrDate(isoDate: string): string {
    if (!isoDate) return '';
    const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return match ? `${match[3]}/${match[2]}/${match[1]}` : isoDate;
  }
}
