import { Component, OnInit, effect, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CashFlowReportDto,
  CommissionBasisMode,
  CommissionBillingSource,
  CommissionCalculationMode,
  CommissionRuleDto,
  DelinquentChargeDto,
  DreByUnitReportDto,
  DreComparativeReportDto,
  DreReportDto,
  ExpenseCategoryDto,
  ExpenseRecurrenceType,
  FinanceAuditLogDto,
  ManagerialFinanceService,
  PayableExpenseDto,
  PaymentMethodConfigDto,
  PayoutAdjustmentType,
  PayoutStatementDto,
  ReceivablesAgingReportDto
} from '../services/managerial-finance.service';
import { HealthInsurerDto, TissBillingService } from '../services/tiss-billing.service';
import { AgendaService } from '../../agenda/services/agenda.service';
import { ToastService } from '../../../core/services/toast.service';
import { CentsCurrencyPipe } from '../../../shared/pipes/cents-currency.pipe';
import { DrawerComponent } from '../../../shared/components/drawer/drawer.component';
import { formatLocalDate } from '../../../shared/utils/date-utils';
import { ProcedureDto, ProfessionalResponseDto } from '../../../models/catalog.models';

@Component({
  selector: 'app-managerial-finance-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, CentsCurrencyPipe, DrawerComponent],
  template: `
    <div class="mgr-subtabs">
      <button type="button" class="button compact" [class.primary]="subTab() === 'payouts'" (click)="subTab.set('payouts')">
        Repasses Médicos ({{ rules().length }})
      </button>
      <button type="button" class="button compact" [class.primary]="subTab() === 'expenses'" (click)="subTab.set('expenses')">
        Contas a Pagar ({{ expenses().length }})
      </button>
      <button type="button" class="button compact" [class.primary]="subTab() === 'dre'" (click)="openDreTab()">
        DRE Gerencial
      </button>
      <button type="button" class="button compact" [class.primary]="subTab() === 'cashflow'" (click)="openCashFlowTab()">
        Fluxo de Caixa
      </button>
      <button type="button" class="button compact" [class.primary]="subTab() === 'aging'" (click)="openAgingTab()">
        Inadimplência
      </button>
      <button type="button" class="button compact" [class.primary]="subTab() === 'audit'" (click)="openAuditTab()">
        Auditoria
      </button>
    </div>

    @if (subTab() === 'payouts') {
      <section class="patients-card" style="margin-bottom: 18px;">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 12px;">
          <h2 style="margin: 0;">Regras de Repasse Médico</h2>
          <button type="button" class="button primary compact" (click)="openCreateRuleDrawer()">
            Nova Regra
          </button>
        </div>

        @if (rules().length === 0) {
          <p class="empty-note">Nenhuma regra de repasse cadastrada.</p>
        } @else {
          <div class="table-scroll">
            <table class="patient-table">
              <thead>
                <tr>
                  <th>Profissional</th>
                  <th>Procedimento / Origem</th>
                  <th>Regime</th>
                  <th>Regra</th>
                  <th>Deduções</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                @for (r of rules(); track r.id) {
                  <tr>
                    <td><strong>{{ r.doctorName }}</strong></td>
                    <td>
                      {{ r.procedureName }}<br>
                      <small style="color: var(--muted);">
                        {{ billingSourceLabel(r.billingSource) }}
                        @if (r.insurerName) { · {{ r.insurerName }} }
                      </small>
                    </td>
                    <td>{{ basisModeLabel(r.basisMode) }}</td>
                    <td>
                      @if (r.calculationMode === 'PERCENTAGE') {
                        {{ r.percentageValue }}%
                      } @else {
                        {{ (r.fixedCents || 0) | centsCurrency }}
                      }
                    </td>
                    <td>Cartão {{ r.deductCardFeePercent }}% · Imp. {{ r.deductTaxPercent }}%</td>
                    <td>
                      <div class="row-actions">
                        <button type="button" class="table-action" (click)="startEditRule(r)">Editar</button>
                        <button type="button" class="table-action danger" (click)="deleteRule(r)">Remover</button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <section class="patients-card">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 12px;">
          <h2 style="margin: 0;">Extratos de Repasse</h2>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button type="button" class="button primary compact" (click)="isGenerateDrawerOpen.set(true)">
              Gerar Extrato
            </button>
            <button type="button" class="button compact" [disabled]="generatingBatch()" (click)="generateBatch()">
              {{ generatingBatch() ? 'Gerando lote...' : 'Gerar em Lote (Todos os Profissionais)' }}
            </button>
          </div>
        </div>

        @if (statements().length === 0) {
          <p class="empty-note">Nenhum extrato de repasse gerado.</p>
        } @else {
          <div class="table-scroll">
            <table class="patient-table">
              <thead>
                <tr>
                  <th>Profissional</th>
                  <th>Período</th>
                  <th>Arrecadado / Deduções / Ajustes</th>
                  <th>Repasse Líquido</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                @for (st of statements(); track st.id) {
                  <tr>
                    <td><strong>{{ st.doctorName }}</strong></td>
                    <td>{{ st.periodStart | date:'dd/MM/yyyy' }} – {{ st.periodEnd | date:'dd/MM/yyyy' }}</td>
                    <td>
                      {{ st.grossCollectedCents | centsCurrency }} / {{ st.deductionsCents > 0 ? '-' : '' }}{{ st.deductionsCents | centsCurrency }}
                      @if ((st.adjustmentsCents || 0) !== 0) {
                        <span> / {{ (st.adjustmentsCents || 0) | centsCurrency }}</span>
                      }
                    </td>
                    <td><strong>{{ st.netPayoutCents | centsCurrency }}</strong></td>
                    <td>
                      <span
                        class="badge"
                        [class.status-1]="st.status === 'PAID'"
                        [class.status-0]="st.status === 'APPROVED'"
                        [class.status-3]="st.status === 'DRAFT'"
                      >
                        {{ statementStatusLabel(st.status) }}
                      </span>
                    </td>
                    <td>
                      <div class="row-actions">
                        <button type="button" class="table-action" (click)="openStatementDetail(st)">Detalhes</button>
                        <button type="button" class="table-action" (click)="downloadPdf(st)">PDF</button>
                        @if (st.status === 'DRAFT') {
                          <button type="button" class="table-action primary-soft" (click)="approveStatement(st)">Aprovar</button>
                          <button type="button" class="table-action danger" (click)="deleteStatement(st)">Excluir</button>
                        }
                        @if (st.status === 'APPROVED') {
                          <button type="button" class="table-action primary-soft" (click)="payStatement(st)">Marcar Pago</button>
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

      <app-drawer
        [isOpen]="isRuleDrawerOpen()"
        [title]="editingRuleId() ? 'Editar Regra de Repasse' : 'Nova Regra de Repasse'"
        kicker="REPASSES MÉDICOS"
        width="540px"
        (closed)="closeRuleDrawer()"
      >
        <div class="panel-body">
          <form (ngSubmit)="createRule()" style="display: flex; flex-direction: column; gap: 12px;">
            <label class="field">
              Profissional (padrão clínica)
              <select [(ngModel)]="newRule.doctorId" name="ruleDoctor">
                <option value="">Padrão da Clínica</option>
                @for (doc of doctors(); track doc.id) {
                  <option [value]="doc.id">{{ doc.fullName }}</option>
                }
              </select>
            </label>
            <label class="field">
              Procedimento
              <select [(ngModel)]="newRule.procedureId" name="ruleProcedure">
                <option value="">Todos os procedimentos</option>
                @for (proc of procedures(); track proc.id) {
                  <option [value]="proc.id">{{ proc.name }}</option>
                }
              </select>
            </label>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <label class="field">
                Origem
                <select [(ngModel)]="newRule.billingSource" name="ruleSource">
                  <option value="ALL">Todas as origens</option>
                  <option value="PRIVATE">Somente Particular</option>
                  <option value="INSURANCE">Somente Convênio</option>
                </select>
              </label>
              <label class="field">
                Regime
                <select [(ngModel)]="newRule.basisMode" name="ruleBasis">
                  <option value="CASH">Caixa (Pago)</option>
                  <option value="ACCRUAL">Competência (Atendimento)</option>
                </select>
              </label>
            </div>
            @if (newRule.billingSource === 'INSURANCE') {
              <label class="field">
                Convênio (opcional)
                <select [(ngModel)]="newRule.insurerId" name="ruleInsurer">
                  <option value="">Todos os convênios</option>
                  @for (ins of insurers(); track ins.id) {
                    <option [value]="ins.id">{{ ins.tradeName }}</option>
                  }
                </select>
              </label>
            }
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <label class="field">
                Modo de Cálculo
                <select [(ngModel)]="newRule.calculationMode" name="ruleMode">
                  <option value="PERCENTAGE">Percentual (%)</option>
                  <option value="FIXED_CENTS">Valor Fixo (R$)</option>
                </select>
              </label>
              @if (newRule.calculationMode === 'PERCENTAGE') {
                <label class="field">
                  Percentual (%) *
                  <input type="number" [(ngModel)]="newRule.percentageValue" name="rulePct" min="1" max="100" step="0.5" required />
                </label>
              } @else {
                <label class="field">
                  Valor Fixo (R$) *
                  <input type="number" [(ngModel)]="newRuleFixedReais" name="ruleFixed" min="1" step="0.01" required />
                </label>
              }
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <label class="field">
                Descontar Taxa Cartão (%)
                <input type="number" [(ngModel)]="newRule.deductCardFeePercent" name="ruleCard" min="0" max="20" step="0.1" />
              </label>
              <label class="field">
                Descontar Imposto (%)
                <input type="number" [(ngModel)]="newRule.deductTaxPercent" name="ruleTax" min="0" max="30" step="0.1" />
              </label>
            </div>
            <div class="panel-footer" style="margin-top: 8px; padding: 0; border: 0; display: flex; gap: 10px; justify-content: flex-end;">
              <button type="button" class="button" (click)="closeRuleDrawer()">Cancelar</button>
              <button type="submit" class="button primary" [disabled]="savingRule()">
                {{ savingRule() ? 'Salvando...' : (editingRuleId() ? 'Salvar Alterações' : 'Cadastrar Regra') }}
              </button>
            </div>
          </form>
        </div>
      </app-drawer>

      <app-drawer
        [isOpen]="isGenerateDrawerOpen()"
        title="Gerar Extrato de Repasse"
        kicker="REPASSES MÉDICOS"
        width="480px"
        (closed)="isGenerateDrawerOpen.set(false)"
      >
        <div class="panel-body">
          <form (ngSubmit)="generateStatement()" style="display: flex; flex-direction: column; gap: 12px;">
            <label class="field">
              Profissional *
              <select [(ngModel)]="genDoctorId" name="genDoctor" required>
                <option value="">Selecione...</option>
                @for (doc of doctors(); track doc.id) {
                  <option [value]="doc.id">{{ doc.fullName }}</option>
                }
              </select>
            </label>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <label class="field">
                Período De *
                <input type="date" [(ngModel)]="genStart" name="genStart" required />
              </label>
              <label class="field">
                Período Até *
                <input type="date" [(ngModel)]="genEnd" name="genEnd" required />
              </label>
            </div>
            <div class="panel-footer" style="margin-top: 8px; padding: 0; border: 0; display: flex; gap: 10px; justify-content: flex-end;">
              <button type="button" class="button" (click)="isGenerateDrawerOpen.set(false)">Cancelar</button>
              <button type="submit" class="button primary" [disabled]="generatingStatement()">
                {{ generatingStatement() ? 'Calculando...' : 'Gerar Extrato' }}
              </button>
            </div>
          </form>
        </div>
      </app-drawer>

      <app-drawer
        [isOpen]="selectedStatement() !== null"
        [title]="'Extrato: ' + (selectedStatement()?.doctorName || '')"
        kicker="DETALHES DO REPASSE"
        width="680px"
        (closed)="selectedStatement.set(null)"
      >
        @if (selectedStatement(); as detail) {
          <div class="panel-body">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 14px;">
              <small style="color: var(--muted);">
                {{ detail.periodStart | date:'dd/MM/yyyy' }} a {{ detail.periodEnd | date:'dd/MM/yyyy' }} ·
                Status: <strong>{{ statementStatusLabel(detail.status) }}</strong>
                @if (detail.payableExpenseId) { · Integrado em Contas a Pagar }
              </small>
              <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                <button type="button" class="button compact" (click)="downloadPdf(detail)">Baixar PDF</button>
                <button type="button" class="button compact" (click)="notifyStatement(detail, 'EMAIL')">Enviar E-mail</button>
                <button type="button" class="button compact" (click)="notifyStatement(detail, 'WHATSAPP')">Enviar WhatsApp</button>
              </div>
            </div>

            <div class="mgr-summary-strip">
              <div><small>Bruto</small><strong>{{ detail.grossCollectedCents | centsCurrency }}</strong></div>
              <div><small>Deduções</small><strong>{{ detail.deductionsCents > 0 ? '-' : '' }}{{ detail.deductionsCents | centsCurrency }}</strong></div>
              <div><small>Ajustes</small><strong>{{ (detail.adjustmentsCents || 0) | centsCurrency }}</strong></div>
              <div><small>Líquido a Pagar</small><strong style="color: #0f766e;">{{ detail.netPayoutCents | centsCurrency }}</strong></div>
            </div>

            @if (detail.status === 'DRAFT') {
              <div style="margin: 14px 0; padding: 12px; background: #f8fafc; border-radius: 8px; border: 1px solid var(--line);">
                <h3 style="margin: 0 0 8px; font-size: 14px;">Adicionar Ajuste Manual</h3>
                <form class="mgr-form-grid" (ngSubmit)="addAdjustment(detail)">
                  <label class="field">
                    Tipo
                    <select [(ngModel)]="newAdj.adjustmentType" name="adjType">
                      <option value="BONUS">Bonificação (+)</option>
                      <option value="ADVANCE">Adiantamento / Vale (-)</option>
                      <option value="ROOM_FEE">Taxa de Sala (-)</option>
                      <option value="DISALLOWANCE_CLAWBACK">Estorno de Glosa (-)</option>
                      <option value="DEDUCTION">Outro Desconto (-)</option>
                    </select>
                  </label>
                  <label class="field">
                    Descrição *
                    <input type="text" [(ngModel)]="newAdj.description" name="adjDesc" required />
                  </label>
                  <label class="field">
                    Valor (R$) *
                    <input type="number" [(ngModel)]="newAdjReais" name="adjVal" min="0.01" step="0.01" required />
                  </label>
                  <button type="submit" class="button primary" [disabled]="savingAdj()">
                    {{ savingAdj() ? 'Aplicando...' : 'Aplicar Ajuste' }}
                  </button>
                </form>
              </div>
            }

            @if ((detail.adjustments?.length ?? 0) > 0) {
              <h3 style="font-size: 14px; margin: 12px 0 6px;">Ajustes Aplicados</h3>
              <div class="table-scroll" style="margin-bottom: 14px;">
                <table class="patient-table">
                  <thead>
                    <tr>
                      <th>Tipo</th>
                      <th>Descrição</th>
                      <th>Valor</th>
                      @if (detail.status === 'DRAFT') { <th>Ação</th> }
                    </tr>
                  </thead>
                  <tbody>
                    @for (adj of detail.adjustments ?? []; track adj.id) {
                      <tr>
                        <td>{{ adjustmentLabel(adj.adjustmentType) }}</td>
                        <td>{{ adj.description }}</td>
                        <td><strong>{{ adj.amountCents | centsCurrency }}</strong></td>
                        @if (detail.status === 'DRAFT') {
                          <td>
                            <button type="button" class="button compact danger" (click)="removeAdjustment(detail, adj.id)">Remover</button>
                          </td>
                        }
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }

            @if ((detail.items?.length ?? 0) > 0) {
              <h3 style="font-size: 14px; margin: 12px 0 6px;">Atendimentos Incluídos ({{ detail.items?.length }})</h3>
              <div class="table-scroll">
                <table class="patient-table">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Paciente</th>
                      <th>Procedimento</th>
                      <th>Arrecadado</th>
                      <th>Regra</th>
                      <th>Repasse</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (item of detail.items ?? []; track item.id) {
                      <tr>
                        <td>{{ item.serviceDate | date:'dd/MM/yyyy' }}</td>
                        <td>{{ item.patientName }}</td>
                        <td>{{ item.procedureName }}</td>
                        <td>{{ item.collectedCents | centsCurrency }}</td>
                        <td>{{ item.ruleSummary }}</td>
                        <td><strong>{{ item.payoutCents | centsCurrency }}</strong></td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }

            @if (detail.status === 'DRAFT') {
              <div style="display: flex; gap: 12px; align-items: end; flex-wrap: wrap; margin-top: 14px; padding-top: 12px; border-top: 1px solid #e2e8f0;">
                <label style="display: flex; align-items: center; gap: 6px; font-size: 13px;">
                  <input type="checkbox" [(ngModel)]="approveCreatePayable" name="approveCreatePayable" />
                  Lançar automaticamente em Contas a Pagar
                </label>
                @if (approveCreatePayable) {
                  <label class="field" style="margin: 0;">
                    Vencimento
                    <input type="date" [(ngModel)]="approveDueDate" name="approveDueDate" />
                  </label>
                }
                <button type="button" class="button primary" (click)="approveStatement(detail)">
                  Aprovar Extrato
                </button>
              </div>
            }
          </div>
        }
      </app-drawer>
    }

    @if (subTab() === 'expenses') {
      <section class="patients-card">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 12px;">
          <h2 style="margin: 0;">Contas a Pagar</h2>
          <button type="button" class="button primary compact" (click)="openCreateExpenseDrawer()">
            Nova Despesa
          </button>
        </div>
        @if (expenses().length === 0) {
          <p class="empty-note">Nenhuma despesa cadastrada.</p>
        } @else {
          <div class="table-scroll">
            <table class="patient-table">
              <thead>
                <tr>
                  <th>Vencimento</th>
                  <th>Categoria / Fornecedor</th>
                  <th>Descrição</th>
                  <th>Valor</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                @for (exp of expenses(); track exp.id) {
                  <tr>
                    <td>
                      {{ exp.dueDate | date:'dd/MM/yyyy' }}
                      @if (exp.overdue) {
                        <span class="badge status-4" style="margin-left: 4px;">Vencida</span>
                      }
                    </td>
                    <td><strong>{{ exp.categoryName }}</strong><br><small>{{ exp.supplierName }}</small></td>
                    <td>{{ exp.description }}</td>
                    <td><strong>{{ exp.amountCents | centsCurrency }}</strong></td>
                    <td>
                      <span class="badge" [class.status-1]="exp.status === 'PAID'" [class.status-4]="exp.status === 'CANCELLED'">
                        {{ expenseStatusLabel(exp.status) }}
                      </span>
                    </td>
                    <td>
                      @if (exp.status === 'OPEN') {
                        <div class="row-actions">
                          @if (exp.sourceType !== 'DOCTOR_PAYOUT') {
                            <button type="button" class="table-action" (click)="startEditExpense(exp)">Editar</button>
                          }
                          <button type="button" class="table-action primary-soft" (click)="payExpense(exp)">Pagar</button>
                          <button type="button" class="table-action danger" (click)="cancelExpense(exp)">Cancelar</button>
                        </div>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <app-drawer
        [isOpen]="isExpenseDrawerOpen()"
        [title]="editingExpenseId() ? 'Editar Conta a Pagar / Despesa' : 'Nova Conta a Pagar / Despesa'"
        kicker="CONTAS A PAGAR"
        width="540px"
        (closed)="closeExpenseDrawer()"
      >
        <div class="panel-body">
          <form (ngSubmit)="createExpense()" style="display: flex; flex-direction: column; gap: 12px;">
            <label class="field">
              Categoria *
              <select [(ngModel)]="newExpense.categoryId" name="expCat" required>
                <option value="">Selecione...</option>
                @for (cat of categories(); track cat.id) {
                  <option [value]="cat.id">{{ cat.name }}</option>
                }
              </select>
            </label>
            <label class="field">
              Fornecedor *
              <input type="text" [(ngModel)]="newExpense.supplierName" name="expSup" required />
            </label>
            <label class="field">
              Descrição *
              <input type="text" [(ngModel)]="newExpense.description" name="expDesc" required />
            </label>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <label class="field">
                Vencimento *
                <input type="date" [(ngModel)]="newExpense.dueDate" name="expDue" required />
              </label>
              <label class="field">
                Valor (R$) *
                <input type="number" [(ngModel)]="newExpenseReais" name="expVal" min="1" step="0.01" required />
              </label>
            </div>
            @if (!editingExpenseId()) {
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                <label class="field">
                  Parcelas / Repetições
                  <input type="number" [(ngModel)]="newExpense.installments" name="expInst" min="1" max="36" />
                </label>
                <label class="field">
                  Recorrência
                  <select [(ngModel)]="newExpense.recurrenceType" name="expRecurrence">
                    <option value="NONE">Única / Parcelamento mensal</option>
                    <option value="WEEKLY">Semanal</option>
                    <option value="MONTHLY">Mensal</option>
                    <option value="ANNUAL">Anual</option>
                  </select>
                </label>
              </div>
            }
            <div class="panel-footer" style="margin-top: 8px; padding: 0; border: 0; display: flex; gap: 10px; justify-content: flex-end;">
              <button type="button" class="button" (click)="closeExpenseDrawer()">Cancelar</button>
              <button type="submit" class="button primary" [disabled]="savingExpense()">
                {{ savingExpense() ? 'Salvando...' : (editingExpenseId() ? 'Salvar Alterações' : 'Lançar Despesa') }}
              </button>
            </div>
          </form>
        </div>
      </app-drawer>
    }

    @if (subTab() === 'dre') {
      <section class="patients-card">
        <div style="display: flex; justify-content: space-between; align-items: end; gap: 12px; flex-wrap: wrap; margin-bottom: 16px;">
          <div>
            <h2 style="margin: 0;">DRE Gerencial da Clínica</h2>
            <p style="margin: 4px 0 0; font-size: 13px; color: var(--muted);">
              Consolidado de receitas, deduções, repasses médicos e despesas operacionais (exclusivo ADMIN).
            </p>
            <div style="display: flex; gap: 6px; margin-top: 10px; flex-wrap: wrap;">
              <button type="button" class="button compact" [class.primary]="dreMode() === 'single'" (click)="setDreMode('single')">
                Período Único
              </button>
              <button type="button" class="button compact" [class.primary]="dreMode() === 'comparative'" (click)="setDreMode('comparative')">
                Evolução 6/12 Meses
              </button>
              <button type="button" class="button compact" [class.primary]="dreMode() === 'by-unit'" (click)="setDreMode('by-unit')">
                Por Unidade
              </button>
            </div>
          </div>

          @if (dreMode() === 'comparative') {
            <div style="display: flex; gap: 8px; align-items: end; flex-wrap: wrap;">
              <button type="button" class="button compact" [class.primary]="dreMonths === 6" (click)="loadComparativeDre(6)">6 meses</button>
              <button type="button" class="button compact" [class.primary]="dreMonths === 12" (click)="loadComparativeDre(12)">12 meses</button>
            </div>
          } @else {
            <div style="display: flex; gap: 8px; align-items: end; flex-wrap: wrap;">
              <label class="field" style="margin: 0;">
                De
                <input type="date" [(ngModel)]="dreFrom" name="dreFrom" />
              </label>
              <label class="field" style="margin: 0;">
                Até
                <input type="date" [(ngModel)]="dreTo" name="dreTo" />
              </label>
              <button type="button" class="button primary compact" (click)="dreMode() === 'by-unit' ? loadDreByUnit() : loadDre()">
                Atualizar DRE
              </button>
            </div>
          }
        </div>

        @if (dreMode() === 'single' && dre(); as report) {
          <div class="table-scroll">
            <table class="patient-table dre-table">
              <tbody>
                <tr>
                  <td><strong>(+) Receita Bruta Total</strong> (Particulares + TISS Aprovado)</td>
                  <td style="text-align: right; white-space: nowrap;"><strong>{{ report.grossRevenueCents | centsCurrency }}</strong></td>
                </tr>
                <tr>
                  <td style="padding-left: 24px; color: var(--muted);">Receita Particular</td>
                  <td style="text-align: right; white-space: nowrap;">{{ report.grossPrivateRevenueCents | centsCurrency }}</td>
                </tr>
                <tr>
                  <td style="padding-left: 24px; color: var(--muted);">Receita Convênios (TISS)</td>
                  <td style="text-align: right; white-space: nowrap;">{{ report.grossTissRevenueCents | centsCurrency }}</td>
                </tr>
                <tr>
                  <td><strong>(-) Deduções, Estornos e Glosas</strong></td>
                  <td style="text-align: right; white-space: nowrap; color: #b91c1c;">
                    {{ report.deductionsAndRefundsCents > 0 ? '-' : '' }}{{ report.deductionsAndRefundsCents | centsCurrency }}
                  </td>
                </tr>
                <tr class="dre-subtotal">
                  <td><strong>(=) Receita Líquida</strong></td>
                  <td style="text-align: right; white-space: nowrap;"><strong>{{ report.netRevenueCents | centsCurrency }}</strong></td>
                </tr>
                <tr>
                  <td><strong>(-) Repasses Médicos Apurados</strong></td>
                  <td style="text-align: right; white-space: nowrap; color: #b91c1c;">
                    {{ report.doctorPayoutsCents > 0 ? '-' : '' }}{{ report.doctorPayoutsCents | centsCurrency }}
                  </td>
                </tr>
                <tr>
                  <td><strong>(-) Despesas Operacionais (Contas a Pagar)</strong></td>
                  <td style="text-align: right; white-space: nowrap; color: #b91c1c;">
                    {{ report.operationalExpensesCents > 0 ? '-' : '' }}{{ report.operationalExpensesCents | centsCurrency }}
                  </td>
                </tr>
                @for (line of report.expenseBreakdown; track line.categoryName) {
                  <tr>
                    <td style="padding-left: 24px; color: var(--muted);">{{ line.categoryName }} ({{ expenseGroupLabel(line.expenseGroup) }})</td>
                    <td style="text-align: right; white-space: nowrap;">
                      {{ line.totalCents > 0 ? '-' : '' }}{{ line.totalCents | centsCurrency }}
                    </td>
                  </tr>
                }
                <tr class="dre-result" [class.dre-negative]="report.operatingResultCents < 0">
                  <td><strong>(=) Resultado Operacional (Margem {{ formatPercent(report.operatingMarginPercent) }}%)</strong></td>
                  <td style="text-align: right; white-space: nowrap;"><strong>{{ report.operatingResultCents | centsCurrency }}</strong></td>
                </tr>
              </tbody>
            </table>
          </div>
        }

        @if (dreMode() === 'comparative' && dreComparative(); as comp) {
          <div class="table-scroll">
            <table class="patient-table">
              <thead>
                <tr>
                  <th>Mês</th>
                  <th>Receita Bruta</th>
                  <th>Receita Líquida</th>
                  <th>Repasses</th>
                  <th>Despesas</th>
                  <th>Resultado</th>
                  <th>Margem</th>
                </tr>
              </thead>
              <tbody>
                @for (p of comp.periods; track p.yearMonth) {
                  <tr>
                    <td><strong>{{ p.label }}</strong></td>
                    <td>{{ p.grossRevenueCents | centsCurrency }}</td>
                    <td>{{ p.netRevenueCents | centsCurrency }}</td>
                    <td>-{{ p.doctorPayoutsCents | centsCurrency }}</td>
                    <td>-{{ p.operationalExpensesCents | centsCurrency }}</td>
                    <td>
                      <strong [style.color]="p.operatingResultCents < 0 ? '#991b1b' : '#0f766e'">
                        {{ p.operatingResultCents | centsCurrency }}
                      </strong>
                    </td>
                    <td>{{ formatPercent(p.operatingMarginPercent) }}%</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

        @if (dreMode() === 'by-unit' && dreByUnit(); as unitRep) {
          <div class="table-scroll">
            <table class="patient-table">
              <thead>
                <tr>
                  <th>Unidade</th>
                  <th>Receita Bruta</th>
                  <th>Receita Líquida</th>
                  <th>Repasses</th>
                  <th>Despesas</th>
                  <th>Resultado</th>
                  <th>Margem</th>
                </tr>
              </thead>
              <tbody>
                @for (u of unitRep.units; track u.unitId) {
                  <tr>
                    <td><strong>{{ u.unitName }}</strong></td>
                    <td>{{ u.grossRevenueCents | centsCurrency }}</td>
                    <td>{{ u.netRevenueCents | centsCurrency }}</td>
                    <td>-{{ u.doctorPayoutsCents | centsCurrency }}</td>
                    <td>-{{ u.operationalExpensesCents | centsCurrency }}</td>
                    <td>
                      <strong [style.color]="u.operatingResultCents < 0 ? '#991b1b' : '#0f766e'">
                        {{ u.operatingResultCents | centsCurrency }}
                      </strong>
                    </td>
                    <td>{{ formatPercent(u.operatingMarginPercent) }}%</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <app-drawer
        [isOpen]="isExpenseDrawerOpen()"
        [title]="editingExpenseId() ? 'Editar Conta a Pagar / Despesa' : 'Nova Conta a Pagar / Despesa'"
        kicker="CONTAS A PAGAR"
        width="540px"
        (closed)="closeExpenseDrawer()"
      >
        <div class="panel-body">
          <form (ngSubmit)="createExpense()" style="display: flex; flex-direction: column; gap: 12px;">
            <label class="field">
              Categoria *
              <select [(ngModel)]="newExpense.categoryId" name="expCat" required>
                <option value="">Selecione...</option>
                @for (cat of categories(); track cat.id) {
                  <option [value]="cat.id">{{ cat.name }}</option>
                }
              </select>
            </label>
            <label class="field">
              Fornecedor *
              <input type="text" [(ngModel)]="newExpense.supplierName" name="expSup" required />
            </label>
            <label class="field">
              Descrição *
              <input type="text" [(ngModel)]="newExpense.description" name="expDesc" required />
            </label>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <label class="field">
                Vencimento *
                <input type="date" [(ngModel)]="newExpense.dueDate" name="expDue" required />
              </label>
              <label class="field">
                Valor (R$) *
                <input type="number" [(ngModel)]="newExpenseReais" name="expVal" min="1" step="0.01" required />
              </label>
            </div>
            @if (!editingExpenseId()) {
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                <label class="field">
                  Parcelas / Repetições
                  <input type="number" [(ngModel)]="newExpense.installments" name="expInst" min="1" max="36" />
                </label>
                <label class="field">
                  Recorrência
                  <select [(ngModel)]="newExpense.recurrenceType" name="expRecurrence">
                    <option value="NONE">Única / Parcelamento mensal</option>
                    <option value="WEEKLY">Semanal</option>
                    <option value="MONTHLY">Mensal</option>
                    <option value="ANNUAL">Anual</option>
                  </select>
                </label>
              </div>
            }
            <div class="panel-footer" style="margin-top: 8px; padding: 0; border: 0; display: flex; gap: 10px; justify-content: flex-end;">
              <button type="button" class="button" (click)="closeExpenseDrawer()">Cancelar</button>
              <button type="submit" class="button primary" [disabled]="savingExpense()">
                {{ savingExpense() ? 'Salvando...' : (editingExpenseId() ? 'Salvar Alterações' : 'Lançar Despesa') }}
              </button>
            </div>
          </form>
        </div>
      </app-drawer>
    }

    @if (subTab() === 'cashflow') {
      <section class="patients-card" style="margin-bottom: 18px;">
        <div style="display: flex; justify-content: space-between; align-items: end; gap: 12px; flex-wrap: wrap; margin-bottom: 16px;">
          <div>
            <h2 style="margin: 0;">Fluxo de Caixa Realizado vs. Projetado</h2>
            <p style="margin: 4px 0 0; font-size: 13px; color: var(--muted);">
              Cruza recebimentos líquidos, cobranças abertas, previsão TISS e contas a pagar futuras.
            </p>
          </div>
          <div style="display: flex; gap: 8px; align-items: end; flex-wrap: wrap;">
            <button type="button" class="button compact" [class.primary]="cashFlowHorizon === 30" (click)="setCashFlowHorizon(30)">30 dias</button>
            <button type="button" class="button compact" [class.primary]="cashFlowHorizon === 60" (click)="setCashFlowHorizon(60)">60 dias</button>
            <button type="button" class="button compact" [class.primary]="cashFlowHorizon === 90" (click)="setCashFlowHorizon(90)">90 dias</button>
            <label class="field" style="margin: 0;">
              De
              <input type="date" [(ngModel)]="cashFlowFrom" name="cfFrom" />
            </label>
            <label class="field" style="margin: 0;">
              Até
              <input type="date" [(ngModel)]="cashFlowTo" name="cfTo" />
            </label>
            <label class="field" style="margin: 0;">
              Visão
              <select [(ngModel)]="cashFlowGranularity" name="cfGran">
                <option value="DAILY">Diária</option>
                <option value="WEEKLY">Semanal</option>
              </select>
            </label>
            <button type="button" class="button primary compact" (click)="loadCashFlow()">Atualizar</button>
          </div>
        </div>

        @if (cashFlow(); as cf) {
          @if (cf.negativeBalanceBucketsCount > 0) {
            <div style="padding: 12px 14px; border-radius: 8px; background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; margin-bottom: 14px; font-size: 13px;">
              <strong>Alerta de caixa:</strong> {{ cf.negativeBalanceBucketsCount }} período(s) com saldo projetado negativo.
              Menor saldo previsto: <strong>{{ cf.lowestProjectedBalanceCents | centsCurrency }}</strong>.
            </div>
          }

          <div class="mgr-summary-strip" style="margin-bottom: 16px;">
            <div><small>Entradas Realizadas</small><strong>{{ cf.totalRealizedInflowsCents | centsCurrency }}</strong></div>
            <div><small>Entradas Projetadas</small><strong>{{ cf.totalProjectedInflowsCents | centsCurrency }}</strong></div>
            <div><small>Saídas (Real. + Proj.)</small><strong style="color: #b91c1c;">-{{ (cf.totalRealizedOutflowsCents + cf.totalProjectedOutflowsCents) | centsCurrency }}</strong></div>
            <div>
              <small>Saldo Projetado Final</small>
              <strong [style.color]="cf.finalProjectedBalanceCents < 0 ? '#991b1b' : '#0f766e'">
                {{ cf.finalProjectedBalanceCents | centsCurrency }}
              </strong>
            </div>
          </div>

          <div class="table-scroll">
            <table class="patient-table">
              <thead>
                <tr>
                  <th>Período</th>
                  <th>Entradas Real.</th>
                  <th>Entradas Proj.</th>
                  <th>Saídas Real.</th>
                  <th>Saídas Proj.</th>
                  <th>Saldo Acumulado</th>
                </tr>
              </thead>
              <tbody>
                @for (b of cf.buckets; track b.startDate) {
                  <tr>
                    <td><strong>{{ b.label }}</strong></td>
                    <td>{{ b.realizedInflowsCents | centsCurrency }}</td>
                    <td>{{ b.projectedInflowsCents | centsCurrency }}</td>
                    <td>{{ b.realizedOutflowsCents | centsCurrency }}</td>
                    <td>{{ b.projectedOutflowsCents | centsCurrency }}</td>
                    <td>
                      <strong [style.color]="b.negativeBalance ? '#991b1b' : '#0f766e'">
                        {{ b.cumulativeBalanceCents | centsCurrency }}
                      </strong>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <section class="patients-card">
        <h2 style="margin: 0 0 6px;">Taxas de Maquininha e Prazos de Liquidação (D+)</h2>
        <p style="margin: 0 0 14px; font-size: 13px; color: var(--muted);">
          Usados automaticamente para calcular o valor líquido e a data prevista de entrada no Fluxo de Caixa.
        </p>

        @if (paymentConfigs().length > 0) {
          <div class="table-scroll">
            <table class="patient-table">
              <thead>
                <tr>
                  <th>Forma de Pagamento</th>
                  <th>Taxa (%)</th>
                  <th>Prazo (dias)</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                @for (cfg of paymentConfigs(); track cfg.id) {
                  <tr>
                    <td><strong>{{ paymentMethodLabel(cfg.paymentMethod) }}</strong></td>
                    <td>
                      <input type="number" [(ngModel)]="cfg.feePercent" [name]="'fee-' + cfg.id" min="0" max="30" step="0.1" style="width: 90px;" />
                    </td>
                    <td>
                      <input type="number" [(ngModel)]="cfg.settlementDays" [name]="'days-' + cfg.id" min="0" max="120" step="1" style="width: 90px;" />
                    </td>
                    <td>
                      <div class="row-actions">
                        <button type="button" class="table-action primary-soft" (click)="savePaymentConfig(cfg)">Salvar</button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <app-drawer
        [isOpen]="isExpenseDrawerOpen()"
        [title]="editingExpenseId() ? 'Editar Conta a Pagar / Despesa' : 'Nova Conta a Pagar / Despesa'"
        kicker="CONTAS A PAGAR"
        width="540px"
        (closed)="closeExpenseDrawer()"
      >
        <div class="panel-body">
          <form (ngSubmit)="createExpense()" style="display: flex; flex-direction: column; gap: 12px;">
            <label class="field">
              Categoria *
              <select [(ngModel)]="newExpense.categoryId" name="expCat" required>
                <option value="">Selecione...</option>
                @for (cat of categories(); track cat.id) {
                  <option [value]="cat.id">{{ cat.name }}</option>
                }
              </select>
            </label>
            <label class="field">
              Fornecedor *
              <input type="text" [(ngModel)]="newExpense.supplierName" name="expSup" required />
            </label>
            <label class="field">
              Descrição *
              <input type="text" [(ngModel)]="newExpense.description" name="expDesc" required />
            </label>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <label class="field">
                Vencimento *
                <input type="date" [(ngModel)]="newExpense.dueDate" name="expDue" required />
              </label>
              <label class="field">
                Valor (R$) *
                <input type="number" [(ngModel)]="newExpenseReais" name="expVal" min="1" step="0.01" required />
              </label>
            </div>
            @if (!editingExpenseId()) {
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                <label class="field">
                  Parcelas / Repetições
                  <input type="number" [(ngModel)]="newExpense.installments" name="expInst" min="1" max="36" />
                </label>
                <label class="field">
                  Recorrência
                  <select [(ngModel)]="newExpense.recurrenceType" name="expRecurrence">
                    <option value="NONE">Única / Parcelamento mensal</option>
                    <option value="WEEKLY">Semanal</option>
                    <option value="MONTHLY">Mensal</option>
                    <option value="ANNUAL">Anual</option>
                  </select>
                </label>
              </div>
            }
            <div class="panel-footer" style="margin-top: 8px; padding: 0; border: 0; display: flex; gap: 10px; justify-content: flex-end;">
              <button type="button" class="button" (click)="closeExpenseDrawer()">Cancelar</button>
              <button type="submit" class="button primary" [disabled]="savingExpense()">
                {{ savingExpense() ? 'Salvando...' : (editingExpenseId() ? 'Salvar Alterações' : 'Lançar Despesa') }}
              </button>
            </div>
          </form>
        </div>
      </app-drawer>
    }

    @if (subTab() === 'aging') {
      <section class="patients-card">
        <div style="display: flex; justify-content: space-between; align-items: end; gap: 12px; flex-wrap: wrap; margin-bottom: 16px;">
          <div>
            <h2 style="margin: 0;">Inadimplência (Aging) e Régua de Cobrança</h2>
            <p style="margin: 4px 0 0; font-size: 13px; color: var(--muted);">
              Cobranças vencidas por faixa de atraso com disparo de lembrete amigável via WhatsApp ou E-mail.
            </p>
          </div>
          <button type="button" class="button compact primary" (click)="loadAging()">Atualizar</button>
        </div>

        @if (aging(); as ag) {
          <div class="mgr-summary-strip" style="margin-bottom: 16px;">
            <div style="cursor: pointer;" (click)="agingBucketFilter.set('ALL')">
              <small>Total em Atraso ({{ ag.totalDelinquentCount }})</small>
              <strong style="color: #991b1b;">{{ ag.totalDelinquentCents | centsCurrency }}</strong>
            </div>
            @for (b of ag.buckets; track b.key) {
              <div style="cursor: pointer;" (click)="agingBucketFilter.set(agingBucketFilter() === b.key ? 'ALL' : b.key)">
                <small>{{ b.label }} ({{ b.count }})</small>
                <strong>{{ b.totalCents | centsCurrency }}</strong>
              </div>
            }
          </div>

          @if (filteredAgingItems().length === 0) {
            <p class="empty-note">Nenhuma cobrança vencida encontrada para o filtro selecionado.</p>
          } @else {
            <div class="table-scroll">
              <table class="patient-table">
                <thead>
                  <tr>
                    <th>Paciente</th>
                    <th>Procedimento</th>
                    <th>Vencimento / Atraso</th>
                    <th>Saldo Devedor</th>
                    <th>Último Lembrete</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  @for (item of filteredAgingItems(); track item.chargeId) {
                    <tr>
                      <td>
                        <strong>{{ item.patientName }}</strong><br>
                        <small style="color: var(--muted);">{{ item.patientPhone || item.patientEmail || 'Sem contato' }}</small>
                      </td>
                      <td>{{ item.procedureName }}</td>
                      <td>
                        {{ item.dueDate | date:'dd/MM/yyyy' }}<br>
                        <span class="badge status-4">{{ item.daysOverdue }} dia(s)</span>
                      </td>
                      <td><strong style="color: #991b1b;">{{ item.remainingCents | centsCurrency }}</strong></td>
                      <td>
                        @if (item.lastReminderAt) {
                          <small>{{ item.lastReminderChannel }} · {{ item.lastReminderAt | date:'dd/MM/yyyy HH:mm' }}</small>
                        } @else {
                          <small style="color: var(--muted);">Nunca enviado</small>
                        }
                      </td>
                      <td>
                        <div class="row-actions">
                          <button
                            type="button"
                            class="table-action"
                            style="color: var(--primary); font-weight: 600;"
                            [disabled]="item.remindedToday || !item.patientPhone"
                            (click)="sendReminder(item, 'WHATSAPP')"
                          >
                            {{ item.remindedToday ? 'Enviado hoje' : 'Lembrar WhatsApp' }}
                          </button>
                          <button
                            type="button"
                            class="table-action"
                            [disabled]="item.remindedToday || !item.patientEmail"
                            (click)="sendReminder(item, 'EMAIL')"
                          >
                            E-mail
                          </button>
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        }
      </section>
    }

    @if (subTab() === 'audit') {
      <section class="patients-card">
        <div style="display: flex; justify-content: space-between; align-items: end; gap: 12px; flex-wrap: wrap; margin-bottom: 16px;">
          <div>
            <h2 style="margin: 0;">Trilha de Auditoria Financeira</h2>
            <p style="margin: 4px 0 0; font-size: 13px; color: var(--muted);">
              Registro de descontos, cancelamentos, estornos, ajustes, aprovações de repasses e baixas de despesas.
            </p>
          </div>
          <div style="display: flex; gap: 8px; align-items: end; flex-wrap: wrap;">
            <label class="field" style="margin: 0;">
              De
              <input type="date" [(ngModel)]="auditFrom" name="auditFrom" />
            </label>
            <label class="field" style="margin: 0;">
              Até
              <input type="date" [(ngModel)]="auditTo" name="auditTo" />
            </label>
            <label class="field" style="margin: 0;">
              Origem
              <select [(ngModel)]="auditEntityType" name="auditEntity">
                <option value="ALL">Todas</option>
                <option value="CHARGE">Cobrança</option>
                <option value="PAYOUT_STATEMENT">Repasse Médico</option>
                <option value="PAYABLE_EXPENSE">Conta a Pagar</option>
                <option value="QUOTE">Orçamentos</option>
                <option value="PACKAGE">Pacotes</option>
              </select>
            </label>
            <label class="field" style="margin: 0;">
              Operador
              <input type="text" [(ngModel)]="auditAuthor" name="auditAuthor" placeholder="Nome..." />
            </label>
            <button type="button" class="button primary compact" (click)="loadAuditLogs()">Filtrar</button>
          </div>
        </div>

        @if (auditLogs().length === 0) {
          <p class="empty-note">Nenhum evento de auditoria encontrado para os filtros informados.</p>
        } @else {
          <div class="table-scroll">
            <table class="patient-table">
              <thead>
                <tr>
                  <th>Data / Hora</th>
                  <th>Origem</th>
                  <th>Ação</th>
                  <th>Valor</th>
                  <th>Operador</th>
                  <th>Detalhes</th>
                </tr>
              </thead>
              <tbody>
                @for (log of auditLogs(); track log.id) {
                  <tr>
                    <td>{{ log.occurredAt | date:'dd/MM/yyyy HH:mm' }}</td>
                    <td><span class="badge">{{ auditEntityLabel(log.entityType) }}</span></td>
                    <td><strong>{{ log.action }}</strong></td>
                    <td>
                      @if (log.amountCents !== null && log.amountCents !== undefined) {
                        {{ log.amountCents | centsCurrency }}
                      } @else {
                        —
                      }
                    </td>
                    <td>{{ log.author }}</td>
                    <td>{{ log.reason || log.note || '—' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <app-drawer
        [isOpen]="isExpenseDrawerOpen()"
        [title]="editingExpenseId() ? 'Editar Conta a Pagar / Despesa' : 'Nova Conta a Pagar / Despesa'"
        kicker="CONTAS A PAGAR"
        width="540px"
        (closed)="closeExpenseDrawer()"
      >
        <div class="panel-body">
          <form (ngSubmit)="createExpense()" style="display: flex; flex-direction: column; gap: 12px;">
            <label class="field">
              Categoria *
              <select [(ngModel)]="newExpense.categoryId" name="expCat" required>
                <option value="">Selecione...</option>
                @for (cat of categories(); track cat.id) {
                  <option [value]="cat.id">{{ cat.name }}</option>
                }
              </select>
            </label>
            <label class="field">
              Fornecedor *
              <input type="text" [(ngModel)]="newExpense.supplierName" name="expSup" required />
            </label>
            <label class="field">
              Descrição *
              <input type="text" [(ngModel)]="newExpense.description" name="expDesc" required />
            </label>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <label class="field">
                Vencimento *
                <input type="date" [(ngModel)]="newExpense.dueDate" name="expDue" required />
              </label>
              <label class="field">
                Valor (R$) *
                <input type="number" [(ngModel)]="newExpenseReais" name="expVal" min="1" step="0.01" required />
              </label>
            </div>
            @if (!editingExpenseId()) {
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                <label class="field">
                  Parcelas / Repetições
                  <input type="number" [(ngModel)]="newExpense.installments" name="expInst" min="1" max="36" />
                </label>
                <label class="field">
                  Recorrência
                  <select [(ngModel)]="newExpense.recurrenceType" name="expRecurrence">
                    <option value="NONE">Única / Parcelamento mensal</option>
                    <option value="WEEKLY">Semanal</option>
                    <option value="MONTHLY">Mensal</option>
                    <option value="ANNUAL">Anual</option>
                  </select>
                </label>
              </div>
            }
            <div class="panel-footer" style="margin-top: 8px; padding: 0; border: 0; display: flex; gap: 10px; justify-content: flex-end;">
              <button type="button" class="button" (click)="closeExpenseDrawer()">Cancelar</button>
              <button type="submit" class="button primary" [disabled]="savingExpense()">
                {{ savingExpense() ? 'Salvando...' : (editingExpenseId() ? 'Salvar Alterações' : 'Lançar Despesa') }}
              </button>
            </div>
          </form>
        </div>
      </app-drawer>
    }
  `,
  styles: [`
    .mgr-subtabs {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .mgr-form-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 12px;
      align-items: end;
    }
    .mgr-form-grid .field {
      margin-bottom: 0;
    }
    .mgr-form-grid > button {
      height: 44px;
      min-height: 44px;
      white-space: nowrap;
    }
    .mgr-summary-strip {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 10px;
      padding: 12px;
      background: #f8fafc;
      border-radius: 8px;
    }
    .mgr-summary-strip > div {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .mgr-summary-strip small {
      color: var(--muted);
      font-size: 11px;
      text-transform: uppercase;
    }
    .patients-card {
      padding: 20px;
    }
    .dre-table {
      min-width: 0;
    }
    .dre-subtotal td {
      background: #f8fafc;
    }
    .dre-result td {
      background: #ecfdf5;
    }
    .dre-result.dre-negative td {
      background: #fef2f2;
      color: #991b1b;
    }
    .empty-note {
      color: var(--muted);
      font-size: 13px;
      margin: 8px 0 0;
    }
  `]
})
export class ManagerialFinancePanelComponent implements OnInit {
  private readonly service = inject(ManagerialFinanceService);
  private readonly agendaService = inject(AgendaService, { optional: true });
  private readonly tissService = inject(TissBillingService, { optional: true });
  private readonly toast = inject(ToastService);

  readonly unitId = input<string | null>(null);
  readonly initialSubTab = input<'payouts' | 'expenses' | 'dre' | 'cashflow' | 'aging' | null>(null);

  readonly subTab = signal<'payouts' | 'expenses' | 'dre' | 'cashflow' | 'aging' | 'audit'>('payouts');
  readonly doctors = signal<ProfessionalResponseDto[]>([]);
  readonly procedures = signal<ProcedureDto[]>([]);
  readonly insurers = signal<HealthInsurerDto[]>([]);
  readonly rules = signal<CommissionRuleDto[]>([]);
  readonly statements = signal<PayoutStatementDto[]>([]);
  readonly selectedStatement = signal<PayoutStatementDto | null>(null);
  readonly categories = signal<ExpenseCategoryDto[]>([]);
  readonly expenses = signal<PayableExpenseDto[]>([]);
  readonly dre = signal<DreReportDto | null>(null);
  readonly dreMode = signal<'single' | 'comparative' | 'by-unit'>('single');
  readonly dreComparative = signal<DreComparativeReportDto | null>(null);
  readonly dreByUnit = signal<DreByUnitReportDto | null>(null);
  readonly cashFlow = signal<CashFlowReportDto | null>(null);
  readonly paymentConfigs = signal<PaymentMethodConfigDto[]>([]);
  readonly aging = signal<ReceivablesAgingReportDto | null>(null);
  readonly agingBucketFilter = signal<string>('ALL');
  readonly auditLogs = signal<FinanceAuditLogDto[]>([]);

  auditFrom = formatLocalDate().slice(0, 8) + '01';
  auditTo = formatLocalDate();
  auditEntityType = 'ALL';
  auditAuthor = '';

  readonly savingRule = signal(false);
  readonly editingRuleId = signal<string | null>(null);
  readonly editingExpenseId = signal<string | null>(null);
  readonly isRuleDrawerOpen = signal(false);
  readonly isGenerateDrawerOpen = signal(false);
  readonly isExpenseDrawerOpen = signal(false);
  readonly generatingStatement = signal(false);
  readonly generatingBatch = signal(false);
  readonly savingAdj = signal(false);
  readonly savingExpense = signal(false);

  newRule = {
    doctorId: '',
    procedureId: '',
    billingSource: 'ALL' as CommissionBillingSource,
    insurerId: '',
    basisMode: 'CASH' as CommissionBasisMode,
    calculationMode: 'PERCENTAGE' as CommissionCalculationMode,
    percentageValue: 60,
    deductCardFeePercent: 0,
    deductTaxPercent: 0
  };
  newRuleFixedReais = 100;

  genDoctorId = '';
  genStart = formatLocalDate().slice(0, 8) + '01';
  genEnd = formatLocalDate();

  newAdj = {
    adjustmentType: 'BONUS' as PayoutAdjustmentType,
    description: ''
  };
  newAdjReais = 100;

  approveCreatePayable = true;
  approveDueDate = formatLocalDate();

  newExpense = {
    categoryId: '',
    supplierName: '',
    description: '',
    dueDate: formatLocalDate(),
    installments: 1,
    recurrenceType: 'NONE' as ExpenseRecurrenceType
  };
  newExpenseReais = 500;

  dreFrom = formatLocalDate().slice(0, 8) + '01';
  dreTo = formatLocalDate();
  dreMonths = 6;

  cashFlowHorizon = 30;
  cashFlowFrom = formatLocalDate(new Date(Date.now() - 7 * 86400000));
  cashFlowTo = formatLocalDate(new Date(Date.now() + 30 * 86400000));
  cashFlowGranularity = 'DAILY';

  constructor() {
    effect(() => {
      const target = this.initialSubTab();
      if (target) {
        if (target === 'dre') {
          this.openDreTab();
        } else if (target === 'cashflow') {
          this.openCashFlowTab();
        } else if (target === 'aging') {
          this.openAgingTab();
        } else {
          this.subTab.set(target);
        }
      }
    });
  }

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.service.listRules().subscribe({ next: (list) => this.rules.set(list), error: () => {} });
    this.service.listStatements().subscribe({ next: (list) => this.statements.set(list), error: () => {} });
    this.service.listCategories().subscribe({
      next: (cats) => {
        this.categories.set(cats);
        if (!this.newExpense.categoryId && cats.length > 0) {
          this.newExpense.categoryId = cats[0].id;
        }
      },
      error: () => {}
    });
    this.service.listExpenses().subscribe({ next: (list) => this.expenses.set(list), error: () => {} });
    if (this.agendaService) {
      this.agendaService.getProfessionals(true).subscribe({
        next: (docs) => {
          this.doctors.set(docs || []);
          if (!this.genDoctorId && docs?.length > 0) {
            this.genDoctorId = docs[0].id;
          }
        },
        error: () => {}
      });
      this.agendaService.getProcedures(true).subscribe({
        next: (procs) => this.procedures.set(procs || []),
        error: () => {}
      });
    }
    if (this.tissService) {
      this.tissService.listInsurers().subscribe({
        next: (ins) => this.insurers.set(ins || []),
        error: () => {}
      });
    }
  }

  openDreTab(): void {
    this.subTab.set('dre');
    if (this.dreMode() === 'comparative') {
      this.loadComparativeDre(this.dreMonths);
    } else if (this.dreMode() === 'by-unit') {
      this.loadDreByUnit();
    } else {
      this.loadDre();
    }
  }

  setDreMode(mode: 'single' | 'comparative' | 'by-unit'): void {
    this.dreMode.set(mode);
    if (mode === 'comparative') {
      this.loadComparativeDre(this.dreMonths);
    } else if (mode === 'by-unit') {
      this.loadDreByUnit();
    } else {
      this.loadDre();
    }
  }

  loadComparativeDre(months: number): void {
    this.dreMonths = months;
    this.service.getComparativeDre(months, this.unitId()).subscribe({
      next: (rep) => this.dreComparative.set(rep),
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao carregar DRE comparativa.')
    });
  }

  loadDreByUnit(): void {
    this.service.getDreByUnit(this.dreFrom, this.dreTo).subscribe({
      next: (rep) => this.dreByUnit.set(rep),
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao carregar DRE por unidade.')
    });
  }

  openCashFlowTab(): void {
    this.subTab.set('cashflow');
    this.loadCashFlow();
    this.service.listPaymentMethodConfigs().subscribe({
      next: (list) => this.paymentConfigs.set(list),
      error: () => {}
    });
  }

  openAgingTab(): void {
    this.subTab.set('aging');
    this.loadAging();
  }

  openAuditTab(): void {
    this.subTab.set('audit');
    this.loadAuditLogs();
  }

  loadAuditLogs(): void {
    this.service.listAuditLogs({
      from: this.auditFrom,
      to: this.auditTo,
      entityType: this.auditEntityType,
      author: this.auditAuthor
    }).subscribe({
      next: (logs) => this.auditLogs.set(logs),
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao carregar auditoria financeira.')
    });
  }

  auditEntityLabel(entityType: string): string {
    const map: Record<string, string> = {
      CHARGE: 'Cobrança',
      PAYOUT_STATEMENT: 'Repasse Médico',
      PAYABLE_EXPENSE: 'Conta a Pagar',
      QUOTE: 'Orçamento',
      PACKAGE: 'Pacote de Sessões'
    };
    return map[entityType] ?? entityType;
  }

  loadAging(): void {
    this.service.getReceivablesAging(this.unitId()).subscribe({
      next: (report) => this.aging.set(report),
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao carregar inadimplência.')
    });
  }

  filteredAgingItems(): DelinquentChargeDto[] {
    const report = this.aging();
    if (!report) return [];
    const bucket = this.agingBucketFilter();
    if (bucket === 'ALL') return report.items;
    return report.items.filter((i) => i.agingBucket === bucket);
  }

  sendReminder(item: DelinquentChargeDto, channel: 'WHATSAPP' | 'EMAIL'): void {
    this.service.sendCollectionReminder(item.chargeId, channel).subscribe({
      next: (res) => {
        this.toast.show(res.message);
        this.loadAging();
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao enviar lembrete de cobrança.')
    });
  }

  setCashFlowHorizon(days: number): void {
    this.cashFlowHorizon = days;
    this.cashFlowFrom = formatLocalDate(new Date(Date.now() - 7 * 86400000));
    this.cashFlowTo = formatLocalDate(new Date(Date.now() + days * 86400000));
    this.cashFlowGranularity = days > 35 ? 'WEEKLY' : 'DAILY';
    this.loadCashFlow();
  }

  loadCashFlow(): void {
    this.service.getCashFlow(this.cashFlowFrom, this.cashFlowTo, this.unitId(), this.cashFlowGranularity).subscribe({
      next: (report) => this.cashFlow.set(report),
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao carregar fluxo de caixa.')
    });
  }

  savePaymentConfig(cfg: PaymentMethodConfigDto): void {
    this.service.savePaymentMethodConfig({
      paymentMethod: cfg.paymentMethod,
      feePercent: Number(cfg.feePercent) || 0,
      settlementDays: Number(cfg.settlementDays) || 0,
      active: cfg.active
    }).subscribe({
      next: (updated) => {
        this.paymentConfigs.update((list) => list.map((c) => (c.id === updated.id ? updated : c)));
        this.toast.show('Taxa e prazo atualizados.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao salvar taxa.')
    });
  }

  paymentMethodLabel(method: string): string {
    const map: Record<string, string> = {
      PIX: 'PIX',
      CASH: 'Dinheiro',
      DEBIT_CARD: 'Cartão de Débito',
      CREDIT_CARD: 'Cartão de Crédito',
      BANK_TRANSFER: 'Transferência',
      BOLETO: 'Boleto',
      INSURANCE: 'Convênio',
      OTHER: 'Outro'
    };
    return map[method] ?? method;
  }

  openCreateRuleDrawer(): void {
    this.cancelEditRule();
    this.isRuleDrawerOpen.set(true);
  }

  closeRuleDrawer(): void {
    this.isRuleDrawerOpen.set(false);
    this.cancelEditRule();
  }

  startEditRule(rule: CommissionRuleDto): void {
    this.editingRuleId.set(rule.id);
    this.newRule = {
      doctorId: rule.doctorId ?? '',
      procedureId: rule.procedureId ?? '',
      billingSource: rule.billingSource ?? 'ALL',
      insurerId: rule.insurerId ?? '',
      basisMode: rule.basisMode ?? 'CASH',
      calculationMode: rule.calculationMode,
      percentageValue: rule.percentageValue ?? 60,
      deductCardFeePercent: rule.deductCardFeePercent ?? 0,
      deductTaxPercent: rule.deductTaxPercent ?? 0
    };
    this.newRuleFixedReais = rule.fixedCents ? rule.fixedCents / 100 : 100;
    this.isRuleDrawerOpen.set(true);
  }

  cancelEditRule(): void {
    this.editingRuleId.set(null);
    this.newRule = {
      doctorId: '',
      procedureId: '',
      billingSource: 'ALL' as CommissionBillingSource,
      insurerId: '',
      basisMode: 'CASH' as CommissionBasisMode,
      calculationMode: 'PERCENTAGE' as CommissionCalculationMode,
      percentageValue: 60,
      deductCardFeePercent: 0,
      deductTaxPercent: 0
    };
    this.newRuleFixedReais = 100;
  }

  createRule(): void {
    this.savingRule.set(true);
    const payload = {
      doctorId: this.newRule.doctorId || null,
      procedureId: this.newRule.procedureId || null,
      billingSource: this.newRule.billingSource,
      insurerId: this.newRule.billingSource === 'INSURANCE' && this.newRule.insurerId ? this.newRule.insurerId : null,
      basisMode: this.newRule.basisMode,
      calculationMode: this.newRule.calculationMode,
      percentageValue: this.newRule.calculationMode === 'PERCENTAGE' ? this.newRule.percentageValue : undefined,
      fixedCents: this.newRule.calculationMode === 'FIXED_CENTS' ? Math.round((this.newRuleFixedReais || 0) * 100) : undefined,
      deductCardFeePercent: this.newRule.deductCardFeePercent,
      deductTaxPercent: this.newRule.deductTaxPercent
    };

    const editId = this.editingRuleId();
    if (editId) {
      this.service.updateRule(editId, payload).subscribe({
        next: (updated) => {
          this.savingRule.set(false);
          this.rules.update((list) => list.map((r) => (r.id === updated.id ? updated : r)));
          this.closeRuleDrawer();
          this.toast.show('Regra de repasse atualizada.');
        },
        error: (err) => {
          this.savingRule.set(false);
          this.toast.show(err?.error?.detail || 'Erro ao atualizar regra de repasse.');
        }
      });
      return;
    }

    this.service.createRule(payload).subscribe({
      next: (created) => {
        this.savingRule.set(false);
        this.rules.update((list) => [created, ...list]);
        this.closeRuleDrawer();
        this.toast.show('Regra de repasse cadastrada.');
      },
      error: (err) => {
        this.savingRule.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao cadastrar regra de repasse.');
      }
    });
  }

  deleteRule(rule: CommissionRuleDto): void {
    this.service.deleteRule(rule.id).subscribe({
      next: () => {
        if (this.editingRuleId() === rule.id) {
          this.cancelEditRule();
        }
        this.rules.update((list) => list.filter((r) => r.id !== rule.id));
        this.toast.show('Regra removida.');
      },
      error: () => this.toast.show('Erro ao remover regra.')
    });
  }

  generateStatement(): void {
    if (!this.genDoctorId) return;
    this.generatingStatement.set(true);
    this.service.generateStatement({
      doctorId: this.genDoctorId,
      unitId: this.unitId(),
      periodStart: this.genStart,
      periodEnd: this.genEnd
    }).subscribe({
      next: (st) => {
        this.generatingStatement.set(false);
        this.statements.update((list) => [st, ...list]);
        this.isGenerateDrawerOpen.set(false);
        this.toast.show('Extrato de repasse gerado.');
      },
      error: (err) => {
        this.generatingStatement.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao gerar extrato.');
      }
    });
  }

  generateBatch(): void {
    this.generatingBatch.set(true);
    this.service.generateBatch({
      unitId: this.unitId(),
      periodStart: this.genStart,
      periodEnd: this.genEnd
    }).subscribe({
      next: (res) => {
        this.generatingBatch.set(false);
        if (res.statements?.length > 0) {
          this.statements.update((list) => [...res.statements, ...list]);
        }
        this.toast.show(`${res.generatedCount} extrato(s) gerado(s); ${res.skippedCount} profissional(is) sem lançamentos.`);
      },
      error: (err) => {
        this.generatingBatch.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao gerar extratos em lote.');
      }
    });
  }

  openStatementDetail(st: PayoutStatementDto): void {
    this.selectedStatement.set(st);
  }

  addAdjustment(st: PayoutStatementDto): void {
    if (!this.newAdj.description?.trim()) return;
    this.savingAdj.set(true);
    const rawCents = Math.round(Math.abs(this.newAdjReais || 0) * 100);
    const signedCents = this.newAdj.adjustmentType === 'BONUS' ? rawCents : -rawCents;

    this.service.addAdjustment(st.id, {
      adjustmentType: this.newAdj.adjustmentType,
      description: this.newAdj.description.trim(),
      amountCents: signedCents
    }).subscribe({
      next: (updated) => {
        this.savingAdj.set(false);
        this.newAdj.description = '';
        this.syncUpdatedStatement(updated);
        this.toast.show('Ajuste aplicado ao extrato.');
      },
      error: (err) => {
        this.savingAdj.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao aplicar ajuste.');
      }
    });
  }

  removeAdjustment(st: PayoutStatementDto, adjId: string): void {
    this.service.removeAdjustment(st.id, adjId).subscribe({
      next: (updated) => {
        this.syncUpdatedStatement(updated);
        this.toast.show('Ajuste removido.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao remover ajuste.')
    });
  }

  approveStatement(st: PayoutStatementDto): void {
    this.service.approveStatement(st.id, {
      createPayableExpense: this.approveCreatePayable,
      dueDate: this.approveCreatePayable ? this.approveDueDate : null
    }).subscribe({
      next: (updated) => {
        this.syncUpdatedStatement(updated);
        if (updated.payableExpenseId) {
          this.service.listExpenses().subscribe({ next: (list) => this.expenses.set(list), error: () => {} });
        }
        this.toast.show(updated.payableExpenseId
          ? 'Extrato aprovado e lançado em Contas a Pagar.'
          : 'Extrato aprovado.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao aprovar extrato.')
    });
  }

  payStatement(st: PayoutStatementDto): void {
    this.service.payStatement(st.id, 'PIX').subscribe({
      next: (updated) => {
        this.syncUpdatedStatement(updated);
        this.service.listExpenses().subscribe({ next: (list) => this.expenses.set(list), error: () => {} });
        this.toast.show('Repasse marcado como pago.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao baixar extrato.')
    });
  }

  downloadPdf(st: PayoutStatementDto): void {
    this.service.downloadPayoutPdf(st.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `repasse-${st.periodStart}-a-${st.periodEnd}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.toast.show('Erro ao gerar PDF do extrato.')
    });
  }

  notifyStatement(st: PayoutStatementDto, channel: 'EMAIL' | 'WHATSAPP'): void {
    this.service.notifyStatement(st.id, channel).subscribe({
      next: (res) => this.toast.show(res.message),
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao enviar demonstrativo ao profissional.')
    });
  }

  deleteStatement(st: PayoutStatementDto): void {
    this.service.deleteStatement(st.id).subscribe({
      next: () => {
        if (this.selectedStatement()?.id === st.id) {
          this.selectedStatement.set(null);
        }
        this.statements.update((list) => list.filter((s) => s.id !== st.id));
        this.toast.show('Extrato em rascunho excluído.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao excluir extrato.')
    });
  }

  private syncUpdatedStatement(updated: PayoutStatementDto): void {
    this.statements.update((list) => list.map((s) => (s.id === updated.id ? updated : s)));
    if (this.selectedStatement()?.id === updated.id) {
      this.selectedStatement.set(updated);
    }
  }

  openCreateExpenseDrawer(): void {
    this.editingExpenseId.set(null);
    this.newExpense = {
      categoryId: this.categories()[0]?.id || '',
      supplierName: '',
      description: '',
      dueDate: formatLocalDate(),
      installments: 1,
      recurrenceType: 'NONE' as ExpenseRecurrenceType
    };
    this.newExpenseReais = 100;
    this.isExpenseDrawerOpen.set(true);
  }

  startEditExpense(exp: PayableExpenseDto): void {
    this.editingExpenseId.set(exp.id);
    this.newExpense = {
      categoryId: exp.categoryId,
      supplierName: exp.supplierName,
      description: exp.description,
      dueDate: exp.dueDate,
      installments: 1,
      recurrenceType: 'NONE' as ExpenseRecurrenceType
    };
    this.newExpenseReais = exp.amountCents / 100;
    this.isExpenseDrawerOpen.set(true);
  }

  closeExpenseDrawer(): void {
    this.isExpenseDrawerOpen.set(false);
    this.editingExpenseId.set(null);
  }

  createExpense(): void {
    this.savingExpense.set(true);
    const editId = this.editingExpenseId();
    if (editId) {
      this.service.updateExpense(editId, {
        unitId: this.unitId(),
        categoryId: this.newExpense.categoryId,
        supplierName: this.newExpense.supplierName,
        description: this.newExpense.description,
        dueDate: this.newExpense.dueDate,
        amountCents: Math.round((this.newExpenseReais || 0) * 100)
      }).subscribe({
        next: (updated) => {
          this.savingExpense.set(false);
          this.expenses.update((list) => list.map((e) => (e.id === updated.id ? updated : e)));
          this.closeExpenseDrawer();
          this.toast.show('Conta a pagar atualizada.');
        },
        error: (err) => {
          this.savingExpense.set(false);
          this.toast.show(err?.error?.detail || 'Erro ao atualizar despesa.');
        }
      });
      return;
    }

    this.service.createExpense({
      unitId: this.unitId(),
      categoryId: this.newExpense.categoryId,
      supplierName: this.newExpense.supplierName,
      description: this.newExpense.description,
      dueDate: this.newExpense.dueDate,
      amountCents: Math.round((this.newExpenseReais || 0) * 100),
      installments: this.newExpense.installments,
      recurrenceType: this.newExpense.recurrenceType
    }).subscribe({
      next: (created) => {
        this.savingExpense.set(false);
        this.expenses.update((list) => [...created, ...list]);
        this.newExpense.supplierName = '';
        this.newExpense.description = '';
        this.closeExpenseDrawer();
        this.toast.show(`${created.length} conta(s) a pagar lançada(s).`);
      },
      error: (err) => {
        this.savingExpense.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao lançar despesa.');
      }
    });
  }

  payExpense(exp: PayableExpenseDto): void {
    this.service.payExpense(exp.id, 'PIX').subscribe({
      next: (updated) => {
        this.expenses.update((list) => list.map((e) => (e.id === updated.id ? updated : e)));
        this.service.listStatements().subscribe({ next: (list) => this.statements.set(list), error: () => {} });
        this.toast.show('Despesa paga.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao pagar despesa.')
    });
  }

  cancelExpense(exp: PayableExpenseDto): void {
    this.service.cancelExpense(exp.id).subscribe({
      next: (updated) => {
        this.expenses.update((list) => list.map((e) => (e.id === updated.id ? updated : e)));
        this.toast.show('Despesa cancelada.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao cancelar despesa.')
    });
  }

  loadDre(): void {
    this.service.getDre(this.dreFrom, this.dreTo, this.unitId()).subscribe({
      next: (report) => this.dre.set(report),
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao carregar DRE.')
    });
  }

  statementStatusLabel(status: string): string {
    const map: Record<string, string> = { DRAFT: 'Rascunho', APPROVED: 'Aprovado', PAID: 'Pago' };
    return map[status] ?? status;
  }

  billingSourceLabel(source?: string): string {
    const map: Record<string, string> = { ALL: 'Todas as origens', PRIVATE: 'Particular', INSURANCE: 'Convênio' };
    return (source && map[source]) || 'Todas as origens';
  }

  basisModeLabel(mode?: string): string {
    const map: Record<string, string> = { CASH: 'Caixa', ACCRUAL: 'Competência' };
    return (mode && map[mode]) || 'Caixa';
  }

  adjustmentLabel(type: PayoutAdjustmentType): string {
    const map: Record<PayoutAdjustmentType, string> = {
      BONUS: 'Bonificação',
      DEDUCTION: 'Desconto',
      ADVANCE: 'Adiantamento',
      ROOM_FEE: 'Taxa de Sala',
      DISALLOWANCE_CLAWBACK: 'Estorno de Glosa'
    };
    return map[type] ?? type;
  }

  expenseStatusLabel(status: string): string {
    const map: Record<string, string> = { OPEN: 'Em Aberto', PAID: 'Pago', CANCELLED: 'Cancelada' };
    return map[status] ?? status;
  }

  expenseGroupLabel(group: string): string {
    const map: Record<string, string> = { FIXED: 'Fixo', VARIABLE: 'Variável', TAX: 'Imposto', PAYROLL: 'Folha' };
    return map[group] ?? group;
  }

  formatPercent(value: number): string {
    return value.toFixed(2).replace('.', ',');
  }
}
