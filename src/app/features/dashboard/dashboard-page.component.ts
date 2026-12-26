import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DashboardService } from './services/dashboard.service';
import { AgendaService } from '../agenda/services/agenda.service';
import { AuthService } from '../../core/auth/auth.service';
import { ClinicContextService } from '../../core/context/clinic-context.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { DrawerComponent } from '../../shared/components/drawer/drawer.component';
import { OnboardingChecklistComponent } from '../../shared/components/onboarding-checklist/onboarding-checklist.component';
import { DashboardResponseDto } from '../../models/dashboard.models';
import { ProfessionalResponseDto, ProcedureDto } from '../../models/catalog.models';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [CommonModule, FormsModule, DrawerComponent, OnboardingChecklistComponent],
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
          <p>Visão executiva da operação, finanças e continuidade de cuidado.</p>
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

      <!-- Banner de Filtros Ativos -->
      <div class="dashboard-active-filters">
        <strong>Filtros ativos</strong>
        <span>{{ selectedUnitLabel() }}</span>
        <span>{{ selectedDoctorLabel() }}</span>
        <span>{{ selectedProcedureLabel() }}</span>
        @if (data(); as d) {
          <span>Período: {{ d.from | date:'dd/MM/yyyy' }} a {{ d.to | date:'dd/MM/yyyy' }}</span>
        }
      </div>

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
        <section class="dashboard-page">
          <!-- Alertas Acionáveis ("Atenção imediata") -->
          @if (hasAlerts()) {
            <section class="dashboard-section" style="margin-bottom: 24px;" aria-label="Alertas acionáveis">
              <div class="dashboard-section-title">
                <div>
                  <span class="eyebrow">ATENÇÃO IMEDIATA</span>
                  <h2>Pendências com impacto direto no caixa</h2>
                </div>
                <p>Clique em um cartão para agir diretamente</p>
              </div>

              <div class="dashboard-grid financial">
                @if ((d.alerts?.unchargedAppointmentsCount ?? 0) > 0) {
                  <button type="button" class="dashboard-card" data-dashboard-alert="uncharged" (click)="navigateToAlert('uncharged')">
                    <span>Consultas finalizadas sem cobrança</span>
                    <strong>{{ d.alerts!.unchargedAppointmentsCount }}</strong>
                    <small>Estimativa: {{ formatMoney(d.alerts!.unchargedEstimatedCents) }} · Faturar agora</small>
                  </button>
                }

                @if ((d.alerts?.overduePayablesCount ?? 0) > 0 || (d.alerts?.payablesDueNext7DaysCount ?? 0) > 0) {
                  <button type="button" class="dashboard-card" data-dashboard-alert="payables" (click)="navigateToAlert('payables')">
                    <span>Contas a pagar (vencidas / 7 dias)</span>
                    <strong>{{ (d.alerts!.overduePayablesCount) + (d.alerts!.payablesDueNext7DaysCount) }}</strong>
                    <small>
                      @if (d.alerts!.overduePayablesCount > 0) {
                        {{ d.alerts!.overduePayablesCount }} vencida(s) ({{ formatMoney(d.alerts!.overduePayablesCents) }}) ·
                      }
                      Próx. 7d: {{ formatMoney(d.alerts!.payablesDueNext7DaysCents) }}
                    </small>
                  </button>
                }

                @if ((d.alerts?.openDisallowancesCount ?? 0) > 0) {
                  <button type="button" class="dashboard-card" data-dashboard-alert="disallowances" (click)="navigateToAlert('disallowances')">
                    <span>Glosas TISS em aberto</span>
                    <strong>{{ d.alerts!.openDisallowancesCount }}</strong>
                    <small>{{ formatMoney(d.alerts!.openDisallowancesCents) }} aguardando recurso</small>
                  </button>
                }

                @if ((d.alerts?.overdueReturnsCount ?? 0) > 0) {
                  <button type="button" class="dashboard-card" data-dashboard-alert="returns" (click)="navigateToAlert('returns')">
                    <span>Retornos atrasados</span>
                    <strong>{{ d.alerts!.overdueReturnsCount }}</strong>
                    <small>Reativar pacientes na fila de retornos</small>
                  </button>
                }
              </div>
            </section>
          }

          <!-- Meta do Mês e Projeção -->
          @if (d.monthlyGoal; as goal) {
            <section class="dashboard-section" style="margin-bottom: 24px;" aria-label="Meta do mês">
              <div class="dashboard-section-title">
                <div>
                  <span class="eyebrow">METAS DO MÊS ({{ goal.yearMonth }})</span>
                  <h2>Acompanhamento e projeção de fechamento</h2>
                </div>
                <button type="button" class="button compact" (click)="openGoalDrawer()">
                  {{ goal.configured ? 'Editar meta' : 'Definir meta do mês' }}
                </button>
              </div>

              @if (!goal.configured) {
                <div class="dashboard-card static" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
                  <div>
                    <span>Nenhuma meta definida para {{ goal.yearMonth }}</span>
                    <small style="display: block; margin-top: 4px;">
                      Receita acumulada no mês: <strong>{{ formatMoney(goal.currentMonthRevenueCents) }}</strong> ·
                      Projeção atual (dia {{ goal.daysElapsed }}/{{ goal.daysInMonth }}): <strong>{{ formatMoney(goal.projectedMonthRevenueCents) }}</strong>
                    </small>
                  </div>
                  <button type="button" class="button primary compact" (click)="openGoalDrawer()">
                    Definir meta do mês
                  </button>
                </div>
              } @else {
                <div class="dashboard-grid financial" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));">
                  <div class="dashboard-card static">
                    <span>Receita do mês vs. meta</span>
                    <strong>{{ formatMoney(goal.currentMonthRevenueCents) }}</strong>
                    <small>Meta: {{ formatMoney(goal.revenueGoalCents) }} ({{ formatPercent(goal.revenueProgressPercent) }})</small>
                    <div style="margin-top: 8px; height: 8px; background: var(--line); border-radius: 999px; overflow: hidden;">
                      <div [style.width.%]="goalProgressBarPercent(goal.revenueProgressPercent)" style="height: 100%; background: var(--primary);"></div>
                    </div>
                  </div>

                  <div class="dashboard-card static">
                    <span>Projeção de fechamento</span>
                    <strong>{{ formatMoney(goal.projectedMonthRevenueCents) }}</strong>
                    <small>Ritmo atual · Dia {{ goal.daysElapsed }} de {{ goal.daysInMonth }}</small>
                  </div>

                  @if (goal.finishedAppointmentsGoal) {
                    <div class="dashboard-card static">
                      <span>Atendimentos no mês</span>
                      <strong>{{ goal.currentMonthFinished }} / {{ goal.finishedAppointmentsGoal }}</strong>
                      <small>Meta de consultas finalizadas</small>
                    </div>
                  }

                  @if (goal.maxNoshowPercent !== null && goal.maxNoshowPercent !== undefined) {
                    <div class="dashboard-card static">
                      <span>Taxa de faltas no mês</span>
                      <strong>{{ formatPercent(goal.currentMonthAbsenceRate) }}</strong>
                      <small>Limite desejado: até {{ formatPercent(goal.maxNoshowPercent) }}</small>
                    </div>
                  }
                </div>
              }
            </section>
          }

          <!-- Grade Operacional -->
          <div class="dashboard-grid operational" aria-label="Indicadores operacionais">
            <button type="button" class="dashboard-card" data-dashboard-detail="total" (click)="openDetail('total', 'Consultas previstas')">
              <span>Consultas previstas</span>
              <strong>{{ d.current.total }}</strong>
              @if (d.comparison?.totalVariation) {
                <small class="dashboard-comparison neutral">{{ d.comparison?.totalVariation }} vs. período anterior</small>
              }
            </button>

            <button type="button" class="dashboard-card" data-dashboard-detail="finished" (click)="openDetail('finished', 'Finalizadas')">
              <span>Finalizadas</span>
              <strong>{{ d.current.finished }}</strong>
              <small>{{ d.current.clinicalFinal }} com registro clínico finalizado</small>
            </button>

            <button type="button" class="dashboard-card" data-dashboard-detail="absent" (click)="openDetail('absent', 'Não compareceu')">
              <span>Não compareceu</span>
              <strong>{{ d.current.absent }}</strong>
              <small>Taxa de faltas: {{ formatPercent(d.current.absenceRate) }}</small>
              @if (d.comparison?.absenceRateDifference) {
                <small class="dashboard-comparison" [class.bad]="!d.comparison?.absenceRateDifference?.includes('Sem base')">
                  {{ d.comparison?.absenceRateDifference }} vs. período anterior
                </small>
              }
            </button>

            <button type="button" class="dashboard-card" data-dashboard-detail="cancelled" (click)="openDetail('cancelled', 'Canceladas')">
              <span>Canceladas</span>
              <strong>{{ d.current.cancelled }}</strong>
              <small>Taxa: {{ formatPercent(d.current.cancellationRate) }}</small>
            </button>
          </div>

          <!-- Indicadores Executivos (Épico 2.3) -->
          <section class="dashboard-section" style="margin-top: 24px;" aria-label="Indicadores executivos">
            <div class="dashboard-section-title">
              <div>
                <span class="eyebrow">PERFORMANCE</span>
                <h2>Indicadores executivos</h2>
              </div>
              <p>Eficiência da agenda, ticket e perfil da receita</p>
            </div>

            <div class="dashboard-grid financial" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));">
              <div class="dashboard-card static">
                <span>Ticket médio</span>
                <strong>{{ formatMoney(d.current.averageTicketCents) }}</strong>
                <small>Receita líquida por consulta finalizada</small>
              </div>

              <div class="dashboard-card static">
                <span>Aproveitamento da agenda</span>
                <strong>{{ formatPercent(d.current.occupancyRatePercent) }}</strong>
                <small>Consultas efetivas sobre total previsto</small>
              </div>

              <div class="dashboard-card static">
                <span>Mix Particular × Convênio</span>
                <strong>{{ formatPercent(d.current.privateRevenueSharePercent) }} / {{ formatPercent(d.current.insuranceRevenueSharePercent) }}</strong>
                <small>Participação particular vs. TISS no período</small>
              </div>

              <div class="dashboard-card static">
                <span>Pacientes novos × recorrentes</span>
                <strong>{{ d.current.newPatientsCount ?? 0 }} / {{ d.current.returningPatientsCount ?? 0 }}</strong>
                <small>Novos na clínica vs. retorno</small>
              </div>
            </div>
          </section>

          <!-- Grade Financeira: Movimentação -->
          <section class="dashboard-section" style="margin-top: 24px;">
            <div class="dashboard-section-title">
              <div>
                <span class="eyebrow">FINANCEIRO</span>
                <h2>Movimentação no período</h2>
              </div>
              <p>Transações pela data local de registro</p>
            </div>

            <div class="dashboard-grid financial">
              <button type="button" class="dashboard-card" data-dashboard-detail="payments" (click)="openDetail('payments', 'Pagamentos')">
                <span>Pagamentos</span>
                <strong>{{ formatMoney(d.current.paymentsCents) }}</strong>
              </button>

              <button type="button" class="dashboard-card" data-dashboard-detail="refunds" (click)="openDetail('refunds', 'Estornos')">
                <span>Estornos</span>
                <strong>{{ formatMoney(d.current.refundsCents) }}</strong>
              </button>

              <button type="button" class="dashboard-card" data-dashboard-detail="movement" (click)="openDetail('movement', 'Recebimento líquido')">
                <span>Recebimento líquido</span>
                <strong>{{ formatMoney(d.current.netMovementCents) }}</strong>
                <small>Pagamentos menos estornos</small>
              </button>
            </div>
          </section>

          <!-- Grade Financeira: Cobranças Emitidas -->
          <section class="dashboard-section" style="margin-top: 24px;">
            <div class="dashboard-section-title">
              <div>
                <span class="eyebrow">POSIÇÃO ATUAL</span>
                <h2>Cobranças emitidas no período</h2>
              </div>
              <p>Valores consolidados das faturas</p>
            </div>

            <div class="dashboard-grid financial">
              <div class="dashboard-card static">
                <span>Valor líquido cobrado</span>
                <strong>{{ formatMoney(d.current.netChargedCents) }}</strong>
              </div>

              <div class="dashboard-card static">
                <span>Pago líquido de estornos</span>
                <strong>{{ formatMoney(d.current.currentPaidCents) }}</strong>
              </div>

              <div class="dashboard-card static">
                <span>Saldo pendente atual</span>
                <strong>{{ formatMoney(d.current.pendingCents) }}</strong>
              </div>

              <div class="dashboard-card static">
                <span>Cobranças parciais</span>
                <strong>{{ d.current.partialChargesCount }}</strong>
              </div>

              <div class="dashboard-card static">
                <span>Cobranças canceladas</span>
                <strong>{{ d.current.cancelledChargesCount }}</strong>
              </div>

              <div class="dashboard-card static">
                <span>Consultas sem cobrança</span>
                <strong>{{ d.current.unchargedAppointmentsCount }}</strong>
              </div>
            </div>
          </section>

          <!-- Continuidade: Retornos -->
          <section class="dashboard-section" style="margin-top: 24px;">
            <div class="dashboard-section-title">
              <div>
                <span class="eyebrow">CONTINUIDADE</span>
                <h2>Retornos</h2>
              </div>
              <p>Pendências cujo período sugerido termina dentro do filtro.</p>
            </div>

            <div class="dashboard-grid compact">
              <button type="button" class="dashboard-card" data-dashboard-detail="returns" (click)="openDetail('returns', 'Retornos Pendentes')">
                <span>Pendentes</span>
                <strong>{{ d.current.returnPendingCount }}</strong>
              </button>

              <button type="button" class="dashboard-card" data-dashboard-detail="returnsOverdue" (click)="openDetail('returnsOverdue', 'Retornos Ultrapassados')">
                <span>Período sugerido ultrapassado</span>
                <strong>{{ d.current.returnOverdueCount }}</strong>
              </button>
            </div>
          </section>

          <!-- Gráficos e Tabelas -->
          <section class="dashboard-charts" style="margin-top: 32px;">
            @if (d.daily && d.daily.length > 0) {
              <article class="dashboard-chart wide">
                <h3>Consultas por dia</h3>
                <div>
                  @for (day of d.daily; track day.date) {
                    <div class="dashboard-bar-row">
                      <span>{{ day.date | date:'dd/MM' }} ({{ day.total }})</span>
                      <div><i [style.width.%]="barWidthPercent(day.total, maxDailyTotal())"></i></div>
                      <strong style="white-space: nowrap; min-width: 96px;">{{ formatMoney(day.netMovementCents) }}</strong>
                    </div>
                  }
                </div>
                <details>
                  <summary>Ver tabela detalhada</summary>
                  <div class="table-scroll" style="margin-top: 12px;">
                    <table class="patient-table dashboard-table">
                      <thead>
                        <tr>
                          <th>Data</th>
                          <th>Total</th>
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
              </article>
            }

            @if (d.professionals && d.professionals.length > 0) {
              <article class="dashboard-chart">
                <h3>Finalizados por profissional</h3>
                <div>
                  @for (p of d.professionals; track p.doctorId) {
                    <div class="dashboard-bar-row">
                      <span>{{ p.name }}</span>
                      <div><i [style.width.%]="barWidthPercent(p.totalFinished, maxProfessionalFinished())"></i></div>
                      <strong>{{ p.totalFinished }}</strong>
                    </div>
                  }
                </div>
              </article>
            }

            @if (d.unitsSummary && d.unitsSummary.length > 0) {
              <article class="dashboard-chart wide">
                <h3>Resumo por unidade</h3>
                <div class="table-scroll">
                  <table class="patient-table dashboard-table">
                    <thead>
                      <tr>
                        <th>Unidade</th>
                        <th>Total</th>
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
                          <td>{{ formatMoney(u.movementNetCents) }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </article>
            }
          </section>

          <footer class="patient-demo-footer dashboard-footer" style="margin-top: 32px;">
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

  readonly hasAlerts = computed(() => {
    const a = this.data()?.alerts;
    if (!a) return false;
    return (
      a.unchargedAppointmentsCount > 0 ||
      a.overduePayablesCount > 0 ||
      a.payablesDueNext7DaysCount > 0 ||
      a.openDisallowancesCount > 0 ||
      a.overdueReturnsCount > 0
    );
  });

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
    if (this.filterUnit === 'all') return 'Todas as unidades autorizadas';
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
      error: (err) => {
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

  formatMoney(cents?: number): string {
    const val = (cents || 0) / 100;
    return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  formatPercent(val?: number | null): string {
    if (val === undefined || val === null) return '0%';
    return `${val.toFixed(1).replace('.', ',')}%`;
  }
}
