import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DashboardService } from './services/dashboard.service';
import { AgendaService } from '../agenda/services/agenda.service';
import { AuthService } from '../../core/auth/auth.service';
import { ClinicContextService } from '../../core/context/clinic-context.service';
import { ToastService } from '../../core/services/toast.service';
import { DrawerComponent } from '../../shared/components/drawer/drawer.component';
import { OnboardingChecklistComponent } from '../../shared/components/onboarding-checklist/onboarding-checklist.component';
import { DashboardResponseDto } from '../../models/dashboard.models';
import { ProfessionalResponseDto, ProcedureDto } from '../../models/catalog.models';

export interface DonutSlice {
  label: string;
  value: number;
  percent: number;
  color: string;
  dashArray: string;
  dashOffset: number;
  displayValue: string;
}

export interface DailyChartBar {
  date: string;
  label: string;
  showLabel: boolean;
  value: number;
  displayValue: string;
  tooltip: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

const DONUT_RADIUS = 64;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [CommonModule, FormsModule, DrawerComponent, OnboardingChecklistComponent],
  styles: [`
    .dash-tabs-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin: 16px 0 20px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--line);
    }
    .dash-tabs {
      display: inline-flex;
      gap: 6px;
      background: #f1f5f9;
      padding: 4px;
      border-radius: 10px;
      flex-wrap: wrap;
    }
    .dash-tab-btn {
      border: none;
      background: transparent;
      color: var(--muted);
      font-weight: 600;
      font-size: 13px;
      padding: 8px 14px;
      border-radius: 8px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: all 0.15s ease;
    }
    .dash-tab-btn:hover {
      color: var(--ink);
    }
    .dash-tab-btn.active {
      background: #fff;
      color: var(--primary);
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
    }
    .dash-tab-badge {
      background: #fef3c7;
      color: #b45309;
      font-size: 11px;
      font-weight: 700;
      padding: 1px 6px;
      border-radius: 999px;
    }
    .dash-period-pill {
      font-size: 12px;
      color: var(--muted);
      background: #fff;
      border: 1px solid var(--line);
      padding: 6px 12px;
      border-radius: 999px;
    }
    .dash-alerts-strip {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 20px;
    }
    .dash-alert-chip {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 14px;
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-radius: 999px;
      color: #92400e;
      font-size: 13px;
      cursor: pointer;
      transition: transform 0.12s ease, border-color 0.12s ease;
    }
    .dash-alert-chip:hover {
      border-color: #f59e0b;
      transform: translateY(-1px);
    }
    .dash-alert-chip strong {
      font-weight: 700;
    }
    .dash-kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
      margin-bottom: 20px;
    }
    .dash-kpi-card {
      background: #fff;
      border: 1px solid var(--line);
      border-top: 3px solid var(--primary);
      border-radius: var(--radius);
      padding: 16px;
      text-align: left;
      display: flex;
      flex-direction: column;
      gap: 6px;
      transition: box-shadow 0.15s ease, transform 0.15s ease;
    }
    .dash-kpi-card.clickable {
      cursor: pointer;
    }
    .dash-kpi-card.clickable:hover {
      box-shadow: 0 6px 16px rgba(15, 23, 42, 0.06);
      transform: translateY(-1px);
    }
    .dash-kpi-card.tone-warn {
      border-top-color: #d97706;
    }
    .dash-kpi-card.tone-danger {
      border-top-color: #dc2626;
    }
    .dash-kpi-card.tone-slate {
      border-top-color: #475569;
    }
    .dash-kpi-label {
      font-size: 12px;
      font-weight: 600;
      color: var(--muted);
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    .dash-kpi-value {
      font-size: 24px;
      font-weight: 700;
      color: var(--ink);
      line-height: 1.15;
    }
    .dash-kpi-sub {
      font-size: 12px;
      color: var(--muted);
      line-height: 1.35;
    }
    .dash-charts-split {
      display: grid;
      grid-template-columns: minmax(0, 1.65fr) minmax(0, 1fr);
      gap: 16px;
      margin-bottom: 20px;
      align-items: stretch;
    }
    .dash-charts-even {
      display: grid;
      grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
      gap: 16px;
      margin-bottom: 20px;
      align-items: stretch;
    }
    .dash-panel-card {
      background: #fff;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .dash-card-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .dash-card-head h3 {
      margin: 0;
      font-size: 15px;
      font-weight: 700;
      color: var(--ink);
    }
    .dash-card-head small {
      display: block;
      color: var(--muted);
      font-size: 12px;
      margin-top: 2px;
    }
    .dash-svg-wrap {
      width: 100%;
      overflow-x: auto;
    }
    .dash-svg-chart {
      width: 100%;
      height: auto;
      display: block;
    }
    .dash-donut-layout {
      display: flex;
      align-items: center;
      gap: 18px;
      flex-wrap: wrap;
      justify-content: center;
      margin: auto 0;
    }
    .dash-donut-svg {
      width: 164px;
      height: 164px;
      flex-shrink: 0;
    }
    .dash-donut-legend {
      flex: 1;
      min-width: 160px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .dash-legend-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 13px;
    }
    .dash-legend-left {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      color: var(--ink);
    }
    .dash-legend-dot {
      width: 10px;
      height: 10px;
      border-radius: 999px;
      flex-shrink: 0;
    }
    .dash-goal-bar-track {
      position: relative;
      height: 10px;
      background: #e2e8f0;
      border-radius: 999px;
      overflow: visible;
      margin: 6px 0;
    }
    .dash-goal-bar-fill {
      height: 100%;
      background: var(--primary);
      border-radius: 999px;
      transition: width 0.25s ease;
    }
    .dash-goal-pace-marker {
      position: absolute;
      top: -3px;
      width: 2px;
      height: 16px;
      background: #0f172a;
      border-radius: 1px;
    }
    .dash-funnel-list {
      display: flex;
      flex-direction: column;
      gap: 14px;
      margin: auto 0;
    }
    .dash-funnel-row {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .dash-funnel-meta {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
      color: var(--ink);
    }
    .dash-funnel-track {
      height: 10px;
      background: #f1f5f9;
      border-radius: 999px;
      overflow: hidden;
    }
    .dash-funnel-fill {
      height: 100%;
      border-radius: 999px;
    }
    .dash-prof-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .dash-prof-row {
      display: grid;
      grid-template-columns: 32px minmax(110px, 1fr) minmax(80px, 1.4fr) auto;
      align-items: center;
      gap: 10px;
      font-size: 13px;
    }
    .dash-prof-avatar {
      width: 32px;
      height: 32px;
      border-radius: 999px;
      background: #e6f4f1;
      color: var(--primary);
      font-weight: 700;
      font-size: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .dash-mini-stats {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }
    .dash-mini-stat {
      padding: 12px 14px;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: #f8fafc;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-size: 13px;
    }
    @media (max-width: 1024px) {
      .dash-kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .dash-charts-split,
      .dash-charts-even {
        grid-template-columns: 1fr;
      }
      .dash-mini-stats {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 640px) {
      .dash-kpi-grid {
        grid-template-columns: 1fr;
      }
      .dash-prof-row {
        grid-template-columns: 28px 1fr auto;
      }
      .dash-prof-bar-cell {
        display: none;
      }
    }
  `],
  template: `
    @if (!isAdmin()) {
      <section class="patient-state" role="alert">
        <h2>Acesso indisponível</h2>
        <p>O painel gerencial completo está disponível somente ao administrador da clínica.</p>
      </section>
    } @else {
      <!-- Cabeçalho -->
      <div class="page-heading">
        <div>
          <div class="eyebrow">GESTÃO E INDICADORES</div>
          <h1>Painel gerencial</h1>
          <p>Visão executiva organizada por foco: resumo, financeiro e operação.</p>
        </div>
        <div class="heading-actions">
          <button type="button" class="button" id="dashboard-goals-btn" (click)="openGoalDrawer()">
            Metas do mês
          </button>
          <button type="button" class="button" id="dashboard-refresh" (click)="refresh()">
            Atualizar dados
          </button>
          <button type="button" class="button primary" id="dashboard-export" (click)="exportCsv()">
            Exportar CSV
          </button>
        </div>
      </div>

      @if (isStrictAdmin()) {
        <app-onboarding-checklist />
      }

      <!-- Filtros -->
      <section class="dashboard-filters" aria-label="Filtros do painel">
        <label class="field">
          Unidade
          <select id="dashboard-unit" [(ngModel)]="filterUnit" (ngModelChange)="onFilterChange()">
            <option value="all">Todas autorizadas</option>
            @for (unit of authorizedUnits(); track unit.id) {
              <option [value]="unit.id">{{ unit.name }}</option>
            }
          </select>
        </label>

        <label class="field">
          Profissional
          <select id="dashboard-doctor" [(ngModel)]="filterDoctor" (ngModelChange)="onFilterChange()">
            <option value="all">Todos</option>
            @for (doc of professionals(); track doc.id) {
              <option [value]="doc.id">{{ doc.name }}</option>
            }
          </select>
        </label>

        <label class="field">
          Procedimento
          <select id="dashboard-procedure" [(ngModel)]="filterProcedure" (ngModelChange)="onFilterChange()">
            <option value="all">Todos</option>
            @for (proc of procedures(); track proc.id) {
              <option [value]="proc.id">{{ proc.name }}</option>
            }
          </select>
        </label>

        <div class="dashboard-period">
          <span>Período</span>
          <div class="segmented">
            <button
              type="button"
              data-dashboard-preset="today"
              [class.selected]="filterPreset === 'today'"
              [attr.aria-pressed]="filterPreset === 'today'"
              (click)="setPreset('today')"
            >
              Hoje
            </button>
            <button
              type="button"
              data-dashboard-preset="last7"
              [class.selected]="filterPreset === 'last7'"
              [attr.aria-pressed]="filterPreset === 'last7'"
              (click)="setPreset('last7')"
            >
              Últimos 7 dias
            </button>
            <button
              type="button"
              data-dashboard-preset="month"
              [class.selected]="filterPreset === 'month'"
              [attr.aria-pressed]="filterPreset === 'month'"
              (click)="setPreset('month')"
            >
              Mês atual
            </button>
            <button
              type="button"
              data-dashboard-preset="custom"
              [class.selected]="filterPreset === 'custom'"
              [attr.aria-pressed]="filterPreset === 'custom'"
              (click)="setPreset('custom')"
            >
              Personalizado
            </button>
          </div>
        </div>

        @if (filterPreset === 'custom') {
          <label class="field">
            De
            <input id="dashboard-from" type="date" [(ngModel)]="filterFrom" (ngModelChange)="onFilterChange()" />
          </label>
          <label class="field">
            Até
            <input id="dashboard-to" type="date" [(ngModel)]="filterTo" (ngModelChange)="onFilterChange()" />
          </label>
        }
      </section>

      <!-- Conteúdo do Painel -->
      @if (scenario === 'loading' || isLoading()) {
        <section class="patient-state" role="status">
          <div class="spinner"></div>
          <h2>Atualizando indicadores...</h2>
        </section>
      } @else if (isEmpty()) {
        <section class="patient-state">
          <h2>Nenhum registro corresponde aos filtros</h2>
          <p>Nenhum número foi inventado para preencher o painel. Ajuste o período ou os filtros.</p>
          <button type="button" class="button primary" id="dashboard-reset-filters" (click)="resetFilters()">
            Limpar filtros
          </button>
        </section>
      } @else if (data(); as d) {
        <!-- Abas Temáticas + Período ativo -->
        <div class="dash-tabs-bar">
          <div class="dash-tabs" role="tablist" aria-label="Visões do painel gerencial">
            <button
              type="button"
              role="tab"
              id="dash-tab-overview"
              class="dash-tab-btn"
              [class.active]="activeTab() === 'overview'"
              [attr.aria-selected]="activeTab() === 'overview'"
              (click)="setActiveTab('overview')"
            >
              Visão Geral
              @if (alertsCount() > 0) {
                <span class="dash-tab-badge">{{ alertsCount() }}</span>
              }
            </button>
            <button
              type="button"
              role="tab"
              id="dash-tab-finance"
              class="dash-tab-btn"
              [class.active]="activeTab() === 'finance'"
              [attr.aria-selected]="activeTab() === 'finance'"
              (click)="setActiveTab('finance')"
            >
              Financeiro
            </button>
            <button
              type="button"
              role="tab"
              id="dash-tab-operation"
              class="dash-tab-btn"
              [class.active]="activeTab() === 'operation'"
              [attr.aria-selected]="activeTab() === 'operation'"
              (click)="setActiveTab('operation')"
            >
              Operação &amp; Equipe
            </button>
          </div>

          <span class="dash-period-pill">
            {{ selectedUnitLabel() }} · {{ selectedDoctorLabel() }} · {{ d.from | date:'dd/MM/yyyy' }} a {{ d.to | date:'dd/MM/yyyy' }}
          </span>
        </div>

        <section class="dashboard-page">
          <!-- ABA 1: VISÃO GERAL -->
          @if (activeTab() === 'overview') {
            @if (hasAlerts()) {
              <div class="dash-alerts-strip" aria-label="Alertas acionáveis">
                @if ((d.alerts?.unchargedAppointmentsCount ?? 0) > 0) {
                  <button type="button" class="dash-alert-chip" data-dashboard-alert="uncharged" (click)="navigateToAlert('uncharged')">
                    <span>Sem cobrança: <strong>{{ d.alerts!.unchargedAppointmentsCount }}</strong> ({{ formatMoney(d.alerts!.unchargedEstimatedCents) }})</span>
                    <span>→</span>
                  </button>
                }
                @if ((d.alerts?.overduePayablesCount ?? 0) > 0 || (d.alerts?.payablesDueNext7DaysCount ?? 0) > 0) {
                  <button type="button" class="dash-alert-chip" data-dashboard-alert="payables" (click)="navigateToAlert('payables')">
                    <span>Contas a pagar: <strong>{{ (d.alerts!.overduePayablesCount) + (d.alerts!.payablesDueNext7DaysCount) }}</strong></span>
                    <span>→</span>
                  </button>
                }
                @if ((d.alerts?.openDisallowancesCount ?? 0) > 0) {
                  <button type="button" class="dash-alert-chip" data-dashboard-alert="disallowances" (click)="navigateToAlert('disallowances')">
                    <span>Glosas TISS: <strong>{{ d.alerts!.openDisallowancesCount }}</strong> ({{ formatMoney(d.alerts!.openDisallowancesCents) }})</span>
                    <span>→</span>
                  </button>
                }
                @if ((d.alerts?.overdueReturnsCount ?? 0) > 0) {
                  <button type="button" class="dash-alert-chip" data-dashboard-alert="returns" (click)="navigateToAlert('returns')">
                    <span>Retornos atrasados: <strong>{{ d.alerts!.overdueReturnsCount }}</strong></span>
                    <span>→</span>
                  </button>
                }
              </div>
            }

            <!-- 4 KPIs Hero -->
            <div class="dash-kpi-grid" aria-label="Indicadores principais">
              <button type="button" class="dash-kpi-card clickable" data-dashboard-detail="movement" (click)="openDetail('movement', 'Recebimento líquido')">
                <span class="dash-kpi-label">Recebimento líquido</span>
                <strong class="dash-kpi-value">{{ formatMoney(d.current.netMovementCents) }}</strong>
                <span class="dash-kpi-sub">Cobrado: {{ formatMoney(d.current.netChargedCents) }} · Pendente: {{ formatMoney(d.current.pendingCents) }}</span>
              </button>

              <button type="button" class="dash-kpi-card clickable" data-dashboard-detail="total" (click)="openDetail('total', 'Consultas previstas')">
                <span class="dash-kpi-label">Consultas no período</span>
                <strong class="dash-kpi-value">{{ d.current.total }}</strong>
                <span class="dash-kpi-sub">
                  {{ d.current.finished }} finalizadas · Aproveitamento {{ formatPercent(d.current.occupancyRatePercent) }}
                </span>
              </button>

              <button type="button" class="dash-kpi-card clickable tone-warn" data-dashboard-detail="absent" (click)="openDetail('absent', 'Não compareceu')">
                <span class="dash-kpi-label">Taxa de faltas</span>
                <strong class="dash-kpi-value">{{ formatPercent(d.current.absenceRate) }}</strong>
                <span class="dash-kpi-sub">
                  {{ d.current.absent }} ausência(s) · Canceladas: {{ d.current.cancelled }}
                </span>
              </button>

              <div class="dash-kpi-card tone-slate">
                <span class="dash-kpi-label">Ticket médio</span>
                <strong class="dash-kpi-value">{{ formatMoney(d.current.averageTicketCents) }}</strong>
                <span class="dash-kpi-sub">
                  Particular {{ formatPercent(d.current.privateRevenueSharePercent) }} · Convênio {{ formatPercent(d.current.insuranceRevenueSharePercent) }}
                </span>
              </div>
            </div>

            <!-- 2 Gráficos SVG Hero -->
            <div class="dash-charts-split">
              <article class="dash-panel-card">
                <div class="dash-card-head">
                  <div>
                    <h3>Evolução diária</h3>
                    <small>{{ dailyMetricMode() === 'revenue' ? 'Recebimento líquido por dia (R$)' : 'Volume de consultas por dia' }}</small>
                  </div>
                  <div class="segmented">
                    <button
                      type="button"
                      id="dash-daily-mode-revenue"
                      [class.selected]="dailyMetricMode() === 'revenue'"
                      (click)="dailyMetricMode.set('revenue')"
                    >
                      Receita (R$)
                    </button>
                    <button
                      type="button"
                      id="dash-daily-mode-appointments"
                      [class.selected]="dailyMetricMode() === 'appointments'"
                      (click)="dailyMetricMode.set('appointments')"
                    >
                      Consultas
                    </button>
                  </div>
                </div>

                @if (dailyChartBars().length > 0) {
                  <div class="dash-svg-wrap">
                    <svg viewBox="0 0 560 220" class="dash-svg-chart" role="img" aria-label="Gráfico de evolução diária">
                      <!-- Grid lines -->
                      <line x1="24" y1="30" x2="544" y2="30" stroke="#e2e8f0" stroke-dasharray="3 3" />
                      <line x1="24" y1="80" x2="544" y2="80" stroke="#e2e8f0" stroke-dasharray="3 3" />
                      <line x1="24" y1="130" x2="544" y2="130" stroke="#e2e8f0" stroke-dasharray="3 3" />
                      <line x1="24" y1="180" x2="544" y2="180" stroke="#cbd5e1" />

                      @for (bar of dailyChartBars(); track bar.date) {
                        <g>
                          <title>{{ bar.tooltip }}</title>
                          <rect
                            [attr.x]="bar.x"
                            [attr.y]="bar.y"
                            [attr.width]="bar.width"
                            [attr.height]="bar.height"
                            rx="5"
                            fill="#17665b"
                            opacity="0.9"
                          />
                          @if (bar.value > 0 && dailyChartBars().length <= 16) {
                            <text
                              [attr.x]="bar.x + (bar.width / 2)"
                              [attr.y]="bar.y - 6"
                              text-anchor="middle"
                              font-size="10"
                              font-weight="600"
                              fill="#334155"
                            >
                              {{ bar.displayValue }}
                            </text>
                          }
                          @if (bar.showLabel) {
                            <text
                              [attr.x]="bar.x + (bar.width / 2)"
                              y="198"
                              text-anchor="middle"
                              font-size="10"
                              fill="#64748b"
                            >
                              {{ bar.label }}
                            </text>
                          }
                        </g>
                      }
                    </svg>
                  </div>

                  <details>
                    <summary style="font-size: 12px; color: var(--muted); cursor: pointer;">Ver tabela detalhada</summary>
                    <div class="table-scroll" style="margin-top: 10px;">
                      <table class="patient-table dashboard-table">
                        <thead>
                          <tr>
                            <th>Data</th>
                            <th>Consultas</th>
                            <th>Recebimento Líquido</th>
                          </tr>
                        </thead>
                        <tbody>
                          @for (day of d.daily; track day.date) {
                            <tr>
                              <td>{{ day.date | date:'dd/MM/yyyy' }}</td>
                              <td><strong>{{ day.total }}</strong></td>
                              <td>{{ formatMoney(day.netMovementCents) }}</td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  </details>
                } @else {
                  <p style="margin: 24px 0; color: var(--muted); font-size: 13px;">Sem movimentação diária no período selecionado.</p>
                }
              </article>

              <article class="dash-panel-card">
                <div class="dash-card-head">
                  <div>
                    <h3>Distribuição das consultas</h3>
                    <small>Desfecho dos agendamentos no período</small>
                  </div>
                </div>

                <div class="dash-donut-layout">
                  <svg viewBox="0 0 180 180" class="dash-donut-svg" role="img" aria-label="Gráfico de rosca da distribuição de consultas">
                    <circle cx="90" cy="90" r="64" fill="none" stroke="#f1f5f9" stroke-width="22" />
                    @for (slice of appointmentDonutSlices(); track slice.label) {
                      <circle
                        cx="90"
                        cy="90"
                        r="64"
                        fill="none"
                        [attr.stroke]="slice.color"
                        stroke-width="22"
                        [attr.stroke-dasharray]="slice.dashArray"
                        [attr.stroke-dashoffset]="slice.dashOffset"
                        transform="rotate(-90 90 90)"
                      >
                        <title>{{ slice.label }}: {{ slice.displayValue }} ({{ formatPercent(slice.percent) }})</title>
                      </circle>
                    }
                    <text x="90" y="86" text-anchor="middle" font-size="22" font-weight="700" fill="#0f172a">{{ d.current.total }}</text>
                    <text x="90" y="104" text-anchor="middle" font-size="11" fill="#64748b">previstas</text>
                  </svg>

                  <div class="dash-donut-legend">
                    @for (slice of appointmentDonutSlices(); track slice.label) {
                      <div class="dash-legend-row">
                        <span class="dash-legend-left">
                          <i class="dash-legend-dot" [style.background]="slice.color"></i>
                          {{ slice.label }}
                        </span>
                        <strong>{{ slice.displayValue }} ({{ formatPercent(slice.percent) }})</strong>
                      </div>
                    }
                  </div>
                </div>
              </article>
            </div>

            <!-- Meta do Mês Compacta -->
            @if (d.monthlyGoal; as goal) {
              <article class="dash-panel-card" aria-label="Meta do mês">
                <div class="dash-card-head">
                  <div>
                    <h3>Meta de {{ formatYearMonthPt(goal.yearMonth) }} e projeção de fechamento</h3>
                    @if (goal.configured) {
                      <small>
                        Acumulado: <strong>{{ formatMoney(goal.currentMonthRevenueCents) }}</strong> de
                        <strong>{{ formatMoney(goal.revenueGoalCents) }}</strong> ({{ formatPercent(goal.revenueProgressPercent) }}) ·
                        Projeção: <strong>{{ formatMoney(goal.projectedMonthRevenueCents) }}</strong>
                      </small>
                    } @else {
                      <small>
                        Acumulado no mês: <strong>{{ formatMoney(goal.currentMonthRevenueCents) }}</strong> ·
                        Projeção atual: <strong>{{ formatMoney(goal.projectedMonthRevenueCents) }}</strong>
                      </small>
                    }
                  </div>
                  <button type="button" class="button compact" (click)="openGoalDrawer()">
                    {{ goal.configured ? 'Editar meta' : 'Definir meta do mês' }}
                  </button>
                </div>

                @if (goal.configured) {
                  <div class="dash-goal-bar-track">
                    <div class="dash-goal-bar-fill" [style.width.%]="goalProgressBarPercent(goal.revenueProgressPercent)"></div>
                    <div
                      class="dash-goal-pace-marker"
                      [style.left.%]="goalPacePercent(goal.daysElapsed, goal.daysInMonth)"
                      title="Ritmo esperado até hoje"
                    ></div>
                  </div>
                  <div style="display: flex; justify-content: space-between; font-size: 12px; color: var(--muted); flex-wrap: wrap; gap: 8px;">
                    <span>Dia {{ goal.daysElapsed }} de {{ goal.daysInMonth }} (ritmo esperado: {{ formatPercent(goalPacePercent(goal.daysElapsed, goal.daysInMonth)) }})</span>
                    @if (goal.finishedAppointmentsGoal) {
                      <span>Atendimentos: {{ goal.currentMonthFinished }} / {{ goal.finishedAppointmentsGoal }}</span>
                    }
                    @if (goal.maxNoshowPercent !== null && goal.maxNoshowPercent !== undefined) {
                      <span>Faltas no mês: {{ formatPercent(goal.currentMonthAbsenceRate) }} (limite {{ formatPercent(goal.maxNoshowPercent) }})</span>
                    }
                  </div>
                }
              </article>
            }
          }

          <!-- ABA 2: FINANCEIRO -->
          @if (activeTab() === 'finance') {
            <div class="dash-kpi-grid" aria-label="Indicadores financeiros">
              <button type="button" class="dash-kpi-card clickable" data-dashboard-detail="movement" (click)="openDetail('movement', 'Recebimento líquido')">
                <span class="dash-kpi-label">Recebimento líquido</span>
                <strong class="dash-kpi-value">{{ formatMoney(d.current.netMovementCents) }}</strong>
                <span class="dash-kpi-sub">Pagamentos menos estornos no período</span>
              </button>

              <button type="button" class="dash-kpi-card clickable" data-dashboard-detail="payments" (click)="openDetail('payments', 'Pagamentos')">
                <span class="dash-kpi-label">Valor líquido cobrado</span>
                <strong class="dash-kpi-value">{{ formatMoney(d.current.netChargedCents) }}</strong>
                <span class="dash-kpi-sub">Pago líquido: {{ formatMoney(d.current.currentPaidCents) }}</span>
              </button>

              <div class="dash-kpi-card tone-warn">
                <span class="dash-kpi-label">Saldo pendente atual</span>
                <strong class="dash-kpi-value">{{ formatMoney(d.current.pendingCents) }}</strong>
                <span class="dash-kpi-sub">Cobranças em aberto ou parciais</span>
              </div>

              <button type="button" class="dash-kpi-card clickable tone-danger" data-dashboard-detail="refunds" (click)="openDetail('refunds', 'Estornos')">
                <span class="dash-kpi-label">Estornos</span>
                <strong class="dash-kpi-value">{{ formatMoney(d.current.refundsCents) }}</strong>
                <span class="dash-kpi-sub">Pagamentos brutos: {{ formatMoney(d.current.paymentsCents) }}</span>
              </button>
            </div>

            <div class="dash-charts-even">
              <article class="dash-panel-card">
                <div class="dash-card-head">
                  <div>
                    <h3>Funil de faturamento e recebimento</h3>
                    <small>Conversão do valor cobrado em caixa efetivo</small>
                  </div>
                  <strong style="color: var(--primary); font-size: 13px;">
                    {{ formatPercent(collectionRatePercent()) }} recebido
                  </strong>
                </div>

                <div class="dash-funnel-list">
                  @for (row of billingFunnelRows(); track row.label) {
                    <div class="dash-funnel-row">
                      <div class="dash-funnel-meta">
                        <span>{{ row.label }}</span>
                        <strong>{{ row.displayValue }} ({{ formatPercent(row.percent) }})</strong>
                      </div>
                      <div class="dash-funnel-track">
                        <div class="dash-funnel-fill" [style.width.%]="row.percent" [style.background]="row.color"></div>
                      </div>
                    </div>
                  }
                </div>
              </article>

              <article class="dash-panel-card">
                <div class="dash-card-head">
                  <div>
                    <h3>Mix de receita</h3>
                    <small>Particular vs. Convênios TISS no período</small>
                  </div>
                </div>

                <div class="dash-donut-layout">
                  <svg viewBox="0 0 180 180" class="dash-donut-svg" role="img" aria-label="Gráfico de rosca do mix de receita">
                    <circle cx="90" cy="90" r="64" fill="none" stroke="#f1f5f9" stroke-width="22" />
                    @for (slice of revenueMixSlices(); track slice.label) {
                      <circle
                        cx="90"
                        cy="90"
                        r="64"
                        fill="none"
                        [attr.stroke]="slice.color"
                        stroke-width="22"
                        [attr.stroke-dasharray]="slice.dashArray"
                        [attr.stroke-dashoffset]="slice.dashOffset"
                        transform="rotate(-90 90 90)"
                      >
                        <title>{{ slice.label }}: {{ formatPercent(slice.percent) }}</title>
                      </circle>
                    }
                    <text x="90" y="86" text-anchor="middle" font-size="14" font-weight="700" fill="#0f172a">{{ formatMoney(d.current.averageTicketCents) }}</text>
                    <text x="90" y="104" text-anchor="middle" font-size="11" fill="#64748b">ticket médio</text>
                  </svg>

                  <div class="dash-donut-legend">
                    @for (slice of revenueMixSlices(); track slice.label) {
                      <div class="dash-legend-row">
                        <span class="dash-legend-left">
                          <i class="dash-legend-dot" [style.background]="slice.color"></i>
                          {{ slice.label }}
                        </span>
                        <strong>{{ formatPercent(slice.percent) }}</strong>
                      </div>
                    }
                  </div>
                </div>
              </article>
            </div>

            <article class="dash-panel-card">
              <div class="dash-card-head">
                <div>
                  <h3>Controle de faturas</h3>
                  <small>Situação operacional das cobranças no período</small>
                </div>
                @if (d.current.unchargedAppointmentsCount > 0) {
                  <button type="button" class="button compact primary" (click)="navigateToAlert('uncharged')">
                    Faturar pendentes
                  </button>
                }
              </div>

              <div class="dash-mini-stats">
                <div class="dash-mini-stat">
                  <span>Cobranças parciais</span>
                  <strong>{{ d.current.partialChargesCount }}</strong>
                </div>
                <div class="dash-mini-stat">
                  <span>Cobranças canceladas</span>
                  <strong>{{ d.current.cancelledChargesCount }}</strong>
                </div>
                <div class="dash-mini-stat">
                  <span>Consultas sem cobrança</span>
                  <strong>{{ d.current.unchargedAppointmentsCount }}</strong>
                </div>
              </div>
            </article>
          }

          <!-- ABA 3: OPERAÇÃO & EQUIPE -->
          @if (activeTab() === 'operation') {
            <div class="dash-kpi-grid" aria-label="Indicadores operacionais e de equipe">
              <div class="dash-kpi-card">
                <span class="dash-kpi-label">Aproveitamento da agenda</span>
                <strong class="dash-kpi-value">{{ formatPercent(d.current.occupancyRatePercent) }}</strong>
                <span class="dash-kpi-sub">{{ d.current.finished }} finalizadas de {{ d.current.total }} previstas</span>
              </div>

              <div class="dash-kpi-card tone-slate">
                <span class="dash-kpi-label">Tempo médio de espera</span>
                <strong class="dash-kpi-value">{{ formatWaitTime(d.current.waitMeanSeconds) }}</strong>
                <span class="dash-kpi-sub">Base: {{ d.current.waitValidCount }} atendimento(s)</span>
              </div>

              <button type="button" class="dash-kpi-card clickable tone-warn" data-dashboard-detail="returns" (click)="openDetail('returns', 'Retornos Pendentes')">
                <span class="dash-kpi-label">Retornos pendentes</span>
                <strong class="dash-kpi-value">{{ d.current.returnPendingCount }}</strong>
                <span class="dash-kpi-sub">Previstos dentro do período filtrado</span>
              </button>

              <button type="button" class="dash-kpi-card clickable tone-danger" data-dashboard-detail="returnsOverdue" (click)="openDetail('returnsOverdue', 'Retornos Ultrapassados')">
                <span class="dash-kpi-label">Retornos ultrapassados</span>
                <strong class="dash-kpi-value">{{ d.current.returnOverdueCount }}</strong>
                <span class="dash-kpi-sub">Pacientes aguardando recontato</span>
              </button>
            </div>

            <div class="dash-charts-even">
              <article class="dash-panel-card">
                <div class="dash-card-head">
                  <div>
                    <h3>Atendimentos por profissional</h3>
                    <small>Consultas finalizadas no período</small>
                  </div>
                </div>

                @if (d.professionals && d.professionals.length > 0) {
                  <div class="dash-prof-list">
                    @for (p of d.professionals; track p.doctorId) {
                      <div class="dash-prof-row">
                        <span class="dash-prof-avatar">{{ initials(p.name) }}</span>
                        <span style="font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">{{ p.name }}</span>
                        <div class="dash-funnel-track dash-prof-bar-cell">
                          <div class="dash-funnel-fill" [style.width.%]="barWidthPercent(p.totalFinished, maxProfessionalFinished())" style="background: var(--primary);"></div>
                        </div>
                        <strong>{{ p.totalFinished }}</strong>
                      </div>
                    }
                  </div>
                } @else {
                  <p style="margin: 16px 0; color: var(--muted); font-size: 13px;">Nenhum atendimento finalizado por profissional neste período.</p>
                }
              </article>

              <article class="dash-panel-card">
                <div class="dash-card-head">
                  <div>
                    <h3>Perfil de pacientes</h3>
                    <small>Primeira consulta vs. pacientes recorrentes</small>
                  </div>
                </div>

                <div class="dash-donut-layout">
                  <svg viewBox="0 0 180 180" class="dash-donut-svg" role="img" aria-label="Gráfico de rosca de perfil de pacientes">
                    <circle cx="90" cy="90" r="64" fill="none" stroke="#f1f5f9" stroke-width="22" />
                    @for (slice of patientMixSlices(); track slice.label) {
                      <circle
                        cx="90"
                        cy="90"
                        r="64"
                        fill="none"
                        [attr.stroke]="slice.color"
                        stroke-width="22"
                        [attr.stroke-dasharray]="slice.dashArray"
                        [attr.stroke-dashoffset]="slice.dashOffset"
                        transform="rotate(-90 90 90)"
                      >
                        <title>{{ slice.label }}: {{ slice.displayValue }} ({{ formatPercent(slice.percent) }})</title>
                      </circle>
                    }
                    <text x="90" y="86" text-anchor="middle" font-size="22" font-weight="700" fill="#0f172a">
                      {{ (d.current.newPatientsCount ?? 0) + (d.current.returningPatientsCount ?? 0) }}
                    </text>
                    <text x="90" y="104" text-anchor="middle" font-size="11" fill="#64748b">pacientes</text>
                  </svg>

                  <div class="dash-donut-legend">
                    @for (slice of patientMixSlices(); track slice.label) {
                      <div class="dash-legend-row">
                        <span class="dash-legend-left">
                          <i class="dash-legend-dot" [style.background]="slice.color"></i>
                          {{ slice.label }}
                        </span>
                        <strong>{{ slice.displayValue }} ({{ formatPercent(slice.percent) }})</strong>
                      </div>
                    }
                  </div>
                </div>
              </article>
            </div>

            @if (d.unitsSummary && d.unitsSummary.length > 0) {
              <article class="dash-panel-card">
                <div class="dash-card-head">
                  <div>
                    <h3>Resumo comparativo por unidade</h3>
                    <small>Volume, aproveitamento e receita líquida por filial</small>
                  </div>
                </div>

                <div class="table-scroll">
                  <table class="patient-table dashboard-table">
                    <thead>
                      <tr>
                        <th>Unidade</th>
                        <th>Previstas</th>
                        <th>Finalizadas</th>
                        <th>Faltas</th>
                        <th>Canceladas</th>
                        <th>Recebimento Líquido</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (u of d.unitsSummary; track u.unitId) {
                        <tr>
                          <td><strong>{{ u.unitName }}</strong></td>
                          <td>{{ u.total }}</td>
                          <td>{{ u.finished }}</td>
                          <td>{{ u.absent }}</td>
                          <td>{{ u.cancelled }}</td>
                          <td><strong>{{ formatMoney(u.movementNetCents) }}</strong></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </article>
            }
          }

          <footer class="patient-demo-footer dashboard-footer" style="margin-top: 24px;">
            <span>Dados consolidados · sem conteúdo clínico individual</span>
          </footer>
        </section>
      }

      <!-- Painel de Detalhamento Reconciliado -->
      @if (isDetailOpen()) {
        <app-drawer
          [isOpen]="isDetailOpen()"
          [title]="detailTitle"
          kicker="PAINEL GERENCIAL"
          width="560px"
          (closed)="closeDetail()"
        >
          <div class="panel-body" id="panel">
            <p class="info-note" style="margin-bottom: 16px;">
              Os registros abaixo usam exatamente os filtros ativos do cartão selecionado.
            </p>

            <div class="table-scroll">
              <table class="patient-table dashboard-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Valor</th>
                  </tr>
                </thead>
                <tbody>
                  @for (item of detailRows(); track item.label) {
                    <tr>
                      <td>{{ item.label }}</td>
                      <td><strong>{{ item.value }}</strong></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>

          <div class="panel-footer" style="padding: 16px; border-top: 1px solid var(--line);">
            <button type="button" class="button primary full" id="dashboard-detail-close" (click)="closeDetail()">
              Voltar ao painel
            </button>
          </div>
        </app-drawer>
      }

      <!-- Drawer de Metas Mensais -->
      @if (isGoalDrawerOpen()) {
        <app-drawer
          [isOpen]="isGoalDrawerOpen()"
          title="Metas do mês"
          kicker="GESTÃO E INDICADORES"
          width="460px"
          (closed)="closeGoalDrawer()"
        >
          <form class="panel-body" (ngSubmit)="saveGoal()" style="display: flex; flex-direction: column; gap: 14px;">
            <p class="info-note" style="margin: 0;">
              Defina os objetivos para acompanhar o ritmo de faturamento e ocupação no painel.
            </p>

            <label class="field">
              Mês de referência *
              <input type="month" [(ngModel)]="goalForm.yearMonth" name="goalYearMonth" required />
            </label>

            <label class="field">
              Meta de receita líquida (R$) *
              <input type="number" [(ngModel)]="goalForm.revenueGoalReais" name="goalRevenue" min="0" step="100" required />
            </label>

            <label class="field">
              Meta de atendimentos finalizados (opcional)
              <input type="number" [(ngModel)]="goalForm.finishedAppointmentsGoal" name="goalFinished" min="0" step="1" />
            </label>

            <label class="field">
              Limite máximo de faltas (%) (opcional)
              <input type="number" [(ngModel)]="goalForm.maxNoshowPercent" name="goalNoshow" min="0" max="100" step="0.5" />
            </label>

            <div class="panel-footer" style="display: flex; gap: 8px; padding-top: 12px; border-top: 1px solid var(--line);">
              <button type="button" class="button" (click)="closeGoalDrawer()">Cancelar</button>
              <button type="submit" class="button primary" [disabled]="savingGoal()">
                {{ savingGoal() ? 'Salvando...' : 'Salvar meta' }}
              </button>
            </div>
          </form>
        </app-drawer>
      }
    }
  `
})
export class DashboardPageComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  private readonly agendaService = inject(AgendaService);
  private readonly authService = inject(AuthService);
  private readonly contextService = inject(ClinicContextService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly data = signal<DashboardResponseDto | null>(null);
  readonly professionals = signal<ProfessionalResponseDto[]>([]);
  readonly procedures = signal<ProcedureDto[]>([]);
  readonly isLoading = signal<boolean>(true);
  readonly activeTab = signal<'overview' | 'finance' | 'operation'>('overview');
  readonly dailyMetricMode = signal<'revenue' | 'appointments'>('revenue');

  // Filters
  filterUnit = 'all';
  filterDoctor = 'all';
  filterProcedure = 'all';
  filterPreset = 'last7';
  filterFrom = '';
  filterTo = '';
  scenario: 'normal' | 'loading' | 'empty' | 'error' = 'normal';
  private readonly filterRevision = signal(0);

  // Detail Drawer
  readonly isDetailOpen = signal<boolean>(false);
  detailTitle = '';
  readonly detailRows = signal<{ label: string; value: string }[]>([]);

  // Goal Drawer
  readonly isGoalDrawerOpen = signal<boolean>(false);
  readonly savingGoal = signal<boolean>(false);
  goalForm = {
    yearMonth: new Date().toISOString().slice(0, 7),
    revenueGoalReais: 0,
    finishedAppointmentsGoal: null as number | null,
    maxNoshowPercent: null as number | null
  };

  readonly alertsCount = computed(() => {
    const a = this.data()?.alerts;
    if (!a) return 0;
    let count = 0;
    if (a.unchargedAppointmentsCount > 0) count++;
    if (a.overduePayablesCount > 0 || a.payablesDueNext7DaysCount > 0) count++;
    if (a.openDisallowancesCount > 0) count++;
    if (a.overdueReturnsCount > 0) count++;
    return count;
  });

  readonly hasAlerts = computed(() => this.alertsCount() > 0);

  readonly isAdmin = computed(() => {
    const user = this.authService.currentUser();
    return user?.role === 'ADMIN' || user?.role === 'FINANCE_MANAGER';
  });

  readonly isStrictAdmin = computed(() => this.authService.isAdmin());

  readonly authorizedUnits = computed(() => {
    return this.contextService.units();
  });

  readonly selectedUnitLabel = computed(() => {
    this.filterRevision();
    if (this.filterUnit === 'all') return 'Todas as unidades';
    const u = this.authorizedUnits().find(x => x.id === this.filterUnit);
    return u ? u.name : 'Unidade selecionada';
  });

  readonly selectedDoctorLabel = computed(() => {
    this.filterRevision();
    if (this.filterDoctor === 'all') return 'Todos os profissionais';
    const d = this.professionals().find(x => x.id === this.filterDoctor);
    return d ? d.name : 'Profissional selecionado';
  });

  readonly selectedProcedureLabel = computed(() => {
    this.filterRevision();
    if (this.filterProcedure === 'all') return 'Todos os procedimentos';
    const p = this.procedures().find(x => x.id === this.filterProcedure);
    return p ? p.name : 'Procedimento selecionado';
  });

  readonly isEmpty = computed(() => {
    this.filterRevision();
    if (this.scenario === 'empty') return true;
    const d = this.data();
    if (!d) return true;
    return d.current.total === 0 && d.current.netMovementCents === 0 && d.current.netChargedCents === 0;
  });

  readonly maxDailyTotal = computed(() => {
    const daily = this.data()?.daily || [];
    return Math.max(1, ...daily.map(d => d.total || 0));
  });

  readonly maxProfessionalFinished = computed(() => {
    const profs = this.data()?.professionals || [];
    return Math.max(1, ...profs.map(p => p.totalFinished || 0));
  });

  readonly dailyChartBars = computed<DailyChartBar[]>(() => {
    const daily = this.data()?.daily || [];
    if (daily.length === 0) return [];
    const mode = this.dailyMetricMode();
    const values = daily.map(day => mode === 'revenue'
      ? Math.max(0, (day.netMovementCents || 0) / 100)
      : Math.max(0, day.total || 0));
    const maxVal = Math.max(1, ...values);

    const chartLeft = 28;
    const chartWidth = 512;
    const baselineY = 180;
    const maxBarHeight = 142;
    const slotWidth = chartWidth / daily.length;
    const barWidth = Math.max(10, Math.min(34, slotWidth * 0.62));

    return daily.map((day, idx) => {
      const val = values[idx];
      const barH = val > 0 ? Math.max(4, Math.round((val / maxVal) * maxBarHeight)) : 2;
      const x = Math.round(chartLeft + idx * slotWidth + (slotWidth - barWidth) / 2);
      const y = baselineY - barH;
      const parts = (day.date || '').split('-');
      const label = parts.length === 3 ? `${parts[2]}/${parts[1]}` : day.date;
      const step = daily.length > 12 ? Math.ceil(daily.length / 8) : 1;
      const showLabel = daily.length <= 12 || idx === 0 || idx === daily.length - 1 || (idx % step === 0 && idx < daily.length - 2);
      const displayValue = mode === 'revenue'
        ? (val >= 1000 ? `${(val / 1000).toFixed(1).replace('.', ',')}k` : `${Math.round(val)}`)
        : `${val}`;
      const tooltip = mode === 'revenue'
        ? `${label}: ${this.formatMoney(day.netMovementCents)} (${day.total} consultas)`
        : `${label}: ${day.total} consulta(s) · ${this.formatMoney(day.netMovementCents)}`;

      return {
        date: day.date,
        label,
        showLabel,
        value: val,
        displayValue,
        tooltip,
        x,
        y,
        width: Math.round(barWidth),
        height: barH
      };
    });
  });

  readonly appointmentDonutSlices = computed<DonutSlice[]>(() => {
    const c = this.data()?.current;
    if (!c) return [];
    const remaining = Math.max(0, c.total - c.finished - c.absent - c.cancelled);
    return this.buildDonutSlices([
      { label: 'Finalizadas', value: c.finished, color: '#17665b', displayValue: String(c.finished) },
      { label: 'Faltas', value: c.absent, color: '#d97706', displayValue: String(c.absent) },
      { label: 'Canceladas', value: c.cancelled, color: '#dc2626', displayValue: String(c.cancelled) },
      { label: 'Em aberto', value: remaining, color: '#64748b', displayValue: String(remaining) }
    ]);
  });

  readonly revenueMixSlices = computed<DonutSlice[]>(() => {
    const c = this.data()?.current;
    if (!c) return [];
    const priv = c.privateRevenueSharePercent ?? 0;
    const ins = c.insuranceRevenueSharePercent ?? 0;
    return this.buildDonutSlices([
      { label: 'Particular', value: priv, color: '#17665b', displayValue: this.formatPercent(priv) },
      { label: 'Convênio TISS', value: ins, color: '#0284c7', displayValue: this.formatPercent(ins) }
    ]);
  });

  readonly patientMixSlices = computed<DonutSlice[]>(() => {
    const c = this.data()?.current;
    if (!c) return [];
    const newCount = c.newPatientsCount ?? 0;
    const retCount = c.returningPatientsCount ?? 0;
    return this.buildDonutSlices([
      { label: 'Novos', value: newCount, color: '#0284c7', displayValue: String(newCount) },
      { label: 'Recorrentes', value: retCount, color: '#17665b', displayValue: String(retCount) }
    ]);
  });

  readonly collectionRatePercent = computed(() => {
    const c = this.data()?.current;
    if (!c || c.netChargedCents <= 0) return 0;
    return Math.min(100, Math.max(0, (c.currentPaidCents / c.netChargedCents) * 100));
  });

  readonly billingFunnelRows = computed(() => {
    const c = this.data()?.current;
    if (!c) return [];
    const base = Math.max(1, c.netChargedCents);
    const paidPct = c.netChargedCents > 0 ? Math.min(100, (c.currentPaidCents / base) * 100) : 0;
    const pendPct = c.netChargedCents > 0 ? Math.min(100, (c.pendingCents / base) * 100) : 0;
    return [
      { label: 'Cobrado líquido', displayValue: this.formatMoney(c.netChargedCents), percent: c.netChargedCents > 0 ? 100 : 0, color: '#334155' },
      { label: 'Pago líquido de estornos', displayValue: this.formatMoney(c.currentPaidCents), percent: paidPct, color: '#17665b' },
      { label: 'Saldo pendente', displayValue: this.formatMoney(c.pendingCents), percent: pendPct, color: '#d97706' }
    ];
  });

  setActiveTab(tab: 'overview' | 'finance' | 'operation'): void {
    this.activeTab.set(tab);
  }

  ngOnInit(): void {
    if (!this.isAdmin()) return;
    this.loadCatalog();
    this.loadDashboard();
  }

  loadCatalog(): void {
    this.agendaService.getProfessionals(false).subscribe({
      next: (docs) => this.professionals.set(docs),
      error: () => {}
    });
    this.agendaService.getProcedures(false).subscribe({
      next: (procs) => this.procedures.set(procs),
      error: () => {}
    });
  }

  loadDashboard(): void {
    this.isLoading.set(true);
    this.dashboardService.getDashboardData({
      unitId: this.filterUnit,
      doctorId: this.filterDoctor,
      procedureId: this.filterProcedure,
      preset: this.filterPreset,
      from: this.filterPreset === 'custom' ? this.filterFrom : undefined,
      to: this.filterPreset === 'custom' ? this.filterTo : undefined
    }).subscribe({
      next: (res) => {
        this.data.set(res);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.toast.show(err.error?.detail || 'Erro ao carregar dados do painel.');
      }
    });
  }

  onFilterChange(): void {
    this.filterRevision.update(v => v + 1);
    this.loadDashboard();
  }

  setPreset(preset: string): void {
    this.filterRevision.update(v => v + 1);
    this.filterPreset = preset;
    if (preset === 'custom' && (!this.filterFrom || !this.filterTo)) {
      const today = new Date().toISOString().slice(0, 10);
      this.filterFrom = today;
      this.filterTo = today;
    }
    this.loadDashboard();
  }

  refresh(): void {
    this.loadDashboard();
    this.toast.show('Painel atualizado.');
  }

  resetFilters(): void {
    this.filterUnit = 'all';
    this.filterDoctor = 'all';
    this.filterProcedure = 'all';
    this.filterPreset = 'last7';
    this.filterFrom = '';
    this.filterTo = '';
    this.scenario = 'normal';
    this.filterRevision.update(v => v + 1);
    this.loadDashboard();
  }

  barWidthPercent(value: number, max: number): number {
    if (!value || value <= 0) return 0;
    return Math.max(4, Math.min(100, Math.round((value / Math.max(1, max)) * 100)));
  }

  exportCsv(): void {
    this.dashboardService.exportCsv({
      unitId: this.filterUnit,
      doctorId: this.filterDoctor,
      procedureId: this.filterProcedure,
      preset: this.filterPreset,
      from: this.filterPreset === 'custom' ? this.filterFrom : undefined,
      to: this.filterPreset === 'custom' ? this.filterTo : undefined
    }).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `painel-gerencial-${this.filterPreset}-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        this.toast.show('CSV gerado com sucesso.');
      },
      error: () => {
        this.toast.show('Erro ao exportar CSV.');
      }
    });
  }

  openDetail(kind: string, title: string): void {
    const d = this.data();
    if (!d) return;
    this.detailTitle = title;

    const rows: { label: string; value: string }[] = [];
    const c = d.current;

    switch (kind) {
      case 'total':
        for (let i = 1; i <= c.total; i++) {
          rows.push({ label: `Consulta #${i}`, value: 'Prevista' });
        }
        break;
      case 'finished':
        for (let i = 1; i <= c.finished; i++) {
          rows.push({ label: `Consulta finalizada #${i}`, value: 'Concluída' });
        }
        break;
      case 'absent':
        for (let i = 1; i <= c.absent; i++) {
          rows.push({ label: `Ausência #${i}`, value: 'Não compareceu' });
        }
        break;
      case 'cancelled':
        for (let i = 1; i <= c.cancelled; i++) {
          rows.push({ label: `Cancelamento #${i}`, value: 'Cancelada' });
        }
        break;
      case 'payments':
        rows.push({ label: 'Total de pagamentos', value: this.formatMoney(c.paymentsCents) });
        break;
      case 'refunds':
        rows.push({ label: 'Total de estornos', value: this.formatMoney(c.refundsCents) });
        break;
      case 'movement':
        rows.push({ label: 'Recebimento líquido', value: this.formatMoney(c.netMovementCents) });
        break;
      case 'returns':
        rows.push({ label: 'Pendências de retorno', value: `${c.returnPendingCount} paciente(s)` });
        break;
      case 'returnsOverdue':
        rows.push({ label: 'Retornos ultrapassados', value: `${c.returnOverdueCount} paciente(s)` });
        break;
    }

    this.detailRows.set(rows);
    this.isDetailOpen.set(true);
  }

  closeDetail(): void {
    this.isDetailOpen.set(false);
  }

  openGoalDrawer(): void {
    const goal = this.data()?.monthlyGoal;
    const ym = goal?.yearMonth || new Date().toISOString().slice(0, 7);
    this.goalForm = {
      yearMonth: ym,
      revenueGoalReais: goal?.revenueGoalCents ? Math.round(goal.revenueGoalCents / 100) : 0,
      finishedAppointmentsGoal: goal?.finishedAppointmentsGoal ?? null,
      maxNoshowPercent: goal?.maxNoshowPercent ?? null
    };
    this.isGoalDrawerOpen.set(true);
  }

  closeGoalDrawer(): void {
    this.isGoalDrawerOpen.set(false);
  }

  saveGoal(): void {
    this.savingGoal.set(true);
    const unitId = this.filterUnit !== 'all' ? this.filterUnit : null;
    this.dashboardService.saveMonthlyGoal({
      unitId,
      yearMonth: this.goalForm.yearMonth,
      revenueGoalCents: Math.round((this.goalForm.revenueGoalReais || 0) * 100),
      finishedAppointmentsGoal: this.goalForm.finishedAppointmentsGoal,
      maxNoshowPercent: this.goalForm.maxNoshowPercent
    }).subscribe({
      next: () => {
        this.savingGoal.set(false);
        this.closeGoalDrawer();
        this.toast.show('Meta mensal salva com sucesso.');
        this.loadDashboard();
      },
      error: (err) => {
        this.savingGoal.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao salvar meta mensal.');
      }
    });
  }

  navigateToAlert(kind: 'uncharged' | 'payables' | 'disallowances' | 'returns'): void {
    switch (kind) {
      case 'uncharged':
        this.router.navigate(['/financeiro'], { queryParams: { tab: 'charges', status: 'UNBILLED' } });
        break;
      case 'payables':
        this.router.navigate(['/financeiro'], { queryParams: { tab: 'managerial', subtab: 'expenses' } });
        break;
      case 'disallowances':
        this.router.navigate(['/financeiro'], { queryParams: { tab: 'tiss' } });
        break;
      case 'returns':
        this.router.navigate(['/retornos']);
        break;
    }
  }

  goalProgressBarPercent(val?: number | null): number {
    if (!val || val <= 0) return 0;
    return Math.min(100, Math.max(0, Math.round(val)));
  }

  goalPacePercent(elapsed?: number, totalDays?: number): number {
    if (!elapsed || !totalDays || totalDays <= 0) return 0;
    return Math.min(100, Math.max(0, (elapsed / totalDays) * 100));
  }

  formatWaitTime(seconds?: number | null): string {
    if (seconds === undefined || seconds === null || seconds <= 0) return '—';
    const totalSec = Math.round(seconds);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return min > 0 ? `${min} min ${sec.toString().padStart(2, '0')}s` : `${sec}s`;
  }

  initials(name: string): string {
    const parts = (name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  formatYearMonthPt(ym?: string | null): string {
    if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym || '';
    const [year, month] = ym.split('-');
    const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    const idx = Number(month) - 1;
    return idx >= 0 && idx < 12 ? `${months[idx]} de ${year}` : ym;
  }

  formatMoney(cents?: number): string {
    const val = (cents || 0) / 100;
    return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  formatPercent(val?: number | null): string {
    if (val === undefined || val === null) return '0%';
    return `${val.toFixed(1).replace('.', ',')}%`;
  }

  private buildDonutSlices(
    items: { label: string; value: number; color: string; displayValue: string }[]
  ): DonutSlice[] {
    const total = items.reduce((sum, item) => sum + Math.max(0, item.value || 0), 0);
    let accumulated = 0;

    return items.map(item => {
      const val = Math.max(0, item.value || 0);
      const ratio = total > 0 ? val / total : 0;
      const segmentLen = ratio * DONUT_CIRCUMFERENCE;
      const slice: DonutSlice = {
        label: item.label,
        value: val,
        percent: ratio * 100,
        color: item.color,
        dashArray: `${segmentLen.toFixed(2)} ${(DONUT_CIRCUMFERENCE - segmentLen).toFixed(2)}`,
        dashOffset: -accumulated,
        displayValue: item.displayValue
      };
      accumulated += segmentLen;
      return slice;
    });
  }
}
