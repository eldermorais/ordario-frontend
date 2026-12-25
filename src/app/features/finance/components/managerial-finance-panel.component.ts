import { Component, OnInit, effect, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CommissionBasisMode,
  CommissionBillingSource,
  CommissionCalculationMode,
  CommissionRuleDto,
  DreReportDto,
  ExpenseCategoryDto,
  ManagerialFinanceService,
  PayableExpenseDto,
  PayoutAdjustmentType,
  PayoutStatementDto
} from '../services/managerial-finance.service';
import { HealthInsurerDto, TissBillingService } from '../services/tiss-billing.service';
import { AgendaService } from '../../agenda/services/agenda.service';
import { ToastService } from '../../../core/services/toast.service';
import { CentsCurrencyPipe } from '../../../shared/pipes/cents-currency.pipe';
import { formatLocalDate } from '../../../shared/utils/date-utils';
import { ProcedureDto, ProfessionalResponseDto } from '../../../models/catalog.models';

@Component({
  selector: 'app-managerial-finance-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, CentsCurrencyPipe],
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
    </div>

    @if (subTab() === 'payouts') {
      <section class="patients-card" style="margin-bottom: 18px;">
        <h2>Nova Regra de Repasse Médico</h2>
        <form class="mgr-form-grid" (ngSubmit)="createRule()">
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
          <label class="field">
            Origem
            <select [(ngModel)]="newRule.billingSource" name="ruleSource">
              <option value="ALL">Todas as origens</option>
              <option value="PRIVATE">Somente Particular</option>
              <option value="INSURANCE">Somente Convênio</option>
            </select>
          </label>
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
          <label class="field">
            Regime
            <select [(ngModel)]="newRule.basisMode" name="ruleBasis">
              <option value="CASH">Caixa (Pago)</option>
              <option value="ACCRUAL">Competência (Atendimento)</option>
            </select>
          </label>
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
          <label class="field">
            Descontar Taxa Cartão (%)
            <input type="number" [(ngModel)]="newRule.deductCardFeePercent" name="ruleCard" min="0" max="20" step="0.1" />
          </label>
          <label class="field">
            Descontar Imposto (%)
            <input type="number" [(ngModel)]="newRule.deductTaxPercent" name="ruleTax" min="0" max="30" step="0.1" />
          </label>
          <button type="submit" class="button primary" [disabled]="savingRule()">
            {{ savingRule() ? 'Salvando...' : 'Cadastrar Regra' }}
          </button>
        </form>

        @if (rules().length > 0) {
          <div class="table-scroll" style="margin-top: 14px;">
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
                      <button type="button" class="button compact danger" (click)="deleteRule(r)">Remover</button>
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
          <button type="button" class="button compact" [disabled]="generatingBatch()" (click)="generateBatch()">
            {{ generatingBatch() ? 'Gerando lote...' : 'Gerar em Lote (Todos os Profissionais)' }}
          </button>
        </div>

        <form class="mgr-form-grid" (ngSubmit)="generateStatement()" style="margin-bottom: 16px;">
          <label class="field">
            Profissional *
            <select [(ngModel)]="genDoctorId" name="genDoctor" required>
              <option value="">Selecione...</option>
              @for (doc of doctors(); track doc.id) {
                <option [value]="doc.id">{{ doc.fullName }}</option>
              }
            </select>
          </label>
          <label class="field">
            Período De *
            <input type="date" [(ngModel)]="genStart" name="genStart" required />
          </label>
          <label class="field">
            Período Até *
            <input type="date" [(ngModel)]="genEnd" name="genEnd" required />
          </label>
          <button type="submit" class="button primary" [disabled]="generatingStatement()">
            {{ generatingStatement() ? 'Calculando...' : 'Gerar Extrato' }}
          </button>
        </form>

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
                      {{ st.grossCollectedCents | centsCurrency }} / -{{ st.deductionsCents | centsCurrency }}
                      @if ((st.adjustmentsCents || 0) !== 0) {
                        <span> / {{ (st.adjustmentsCents || 0) | centsCurrency }}</span>
                      }
                    </td>
                    <td><strong>{{ st.netPayoutCents | centsCurrency }}</strong></td>
                    <td><span class="badge">{{ statementStatusLabel(st.status) }}</span></td>
                    <td>
                      <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                        <button type="button" class="button compact" (click)="openStatementDetail(st)">Detalhes</button>
                        <button type="button" class="button compact" (click)="downloadPdf(st)">PDF</button>
                        @if (st.status === 'DRAFT') {
                          <button type="button" class="button compact" (click)="approveStatement(st)">Aprovar</button>
                        }
                        @if (st.status === 'APPROVED') {
                          <button type="button" class="button compact primary" (click)="payStatement(st)">Marcar Pago</button>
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

      @if (selectedStatement(); as detail) {
        <section class="patients-card" style="margin-top: 18px; border: 1px solid #cbd5e1;">
          <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 14px;">
            <div>
              <h2 style="margin: 0;">Extrato: {{ detail.doctorName }}</h2>
              <small style="color: var(--muted);">
                {{ detail.periodStart | date:'dd/MM/yyyy' }} a {{ detail.periodEnd | date:'dd/MM/yyyy' }} ·
                Status: {{ statementStatusLabel(detail.status) }}
                @if (detail.payableExpenseId) { · Integrado em Contas a Pagar }
              </small>
            </div>
            <div style="display: flex; gap: 6px; flex-wrap: wrap;">
              <button type="button" class="button compact" (click)="downloadPdf(detail)">Baixar PDF</button>
              <button type="button" class="button compact" (click)="notifyStatement(detail, 'EMAIL')">Enviar E-mail</button>
              <button type="button" class="button compact" (click)="notifyStatement(detail, 'WHATSAPP')">Enviar WhatsApp</button>
              <button type="button" class="button compact" (click)="selectedStatement.set(null)">Fechar</button>
            </div>
          </div>

          <div class="mgr-summary-strip">
            <div><small>Bruto</small><strong>{{ detail.grossCollectedCents | centsCurrency }}</strong></div>
            <div><small>Deduções</small><strong>-{{ detail.deductionsCents | centsCurrency }}</strong></div>
            <div><small>Ajustes</small><strong>{{ (detail.adjustmentsCents || 0) | centsCurrency }}</strong></div>
            <div><small>Líquido a Pagar</small><strong style="color: #0f766e;">{{ detail.netPayoutCents | centsCurrency }}</strong></div>
          </div>

          @if (detail.status === 'DRAFT') {
            <div style="margin: 14px 0; padding: 12px; background: #f8fafc; border-radius: 8px;">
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
        </section>
      }
    }

    @if (subTab() === 'expenses') {
      <section class="patients-card" style="margin-bottom: 18px;">
        <h2>Nova Conta a Pagar / Despesa</h2>
        <form class="mgr-form-grid" (ngSubmit)="createExpense()">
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
          <label class="field">
            Vencimento *
            <input type="date" [(ngModel)]="newExpense.dueDate" name="expDue" required />
          </label>
          <label class="field">
            Valor (R$) *
            <input type="number" [(ngModel)]="newExpenseReais" name="expVal" min="1" step="0.01" required />
          </label>
          <label class="field">
            Parcelas
            <input type="number" [(ngModel)]="newExpense.installments" name="expInst" min="1" max="36" />
          </label>
          <button type="submit" class="button primary" [disabled]="savingExpense()">
            {{ savingExpense() ? 'Lançando...' : 'Lançar Despesa' }}
          </button>
        </form>
      </section>

      <section class="patients-card">
        <h2>Contas a Pagar</h2>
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
                        <div style="display: flex; gap: 6px;">
                          <button type="button" class="button compact primary" (click)="payExpense(exp)">Pagar</button>
                          <button type="button" class="button compact danger" (click)="cancelExpense(exp)">Cancelar</button>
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
    }

    @if (subTab() === 'dre') {
      <section class="patients-card">
        <div style="display: flex; justify-content: space-between; align-items: end; gap: 12px; flex-wrap: wrap; margin-bottom: 16px;">
          <div>
            <h2 style="margin: 0;">DRE Gerencial da Clínica</h2>
            <p style="margin: 4px 0 0; font-size: 13px; color: var(--muted);">
              Consolidado de receitas, deduções, repasses médicos e despesas operacionais (exclusivo ADMIN).
            </p>
          </div>
          <div style="display: flex; gap: 8px; align-items: end; flex-wrap: wrap;">
            <label class="field" style="margin: 0;">
              De
              <input type="date" [(ngModel)]="dreFrom" name="dreFrom" />
            </label>
            <label class="field" style="margin: 0;">
              Até
              <input type="date" [(ngModel)]="dreTo" name="dreTo" />
            </label>
            <button type="button" class="button primary compact" (click)="loadDre()">Atualizar DRE</button>
          </div>
        </div>

        @if (dre(); as report) {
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
      </section>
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
  readonly initialSubTab = input<'payouts' | 'expenses' | 'dre' | null>(null);

  readonly subTab = signal<'payouts' | 'expenses' | 'dre'>('payouts');
  readonly doctors = signal<ProfessionalResponseDto[]>([]);
  readonly procedures = signal<ProcedureDto[]>([]);
  readonly insurers = signal<HealthInsurerDto[]>([]);
  readonly rules = signal<CommissionRuleDto[]>([]);
  readonly statements = signal<PayoutStatementDto[]>([]);
  readonly selectedStatement = signal<PayoutStatementDto | null>(null);
  readonly categories = signal<ExpenseCategoryDto[]>([]);
  readonly expenses = signal<PayableExpenseDto[]>([]);
  readonly dre = signal<DreReportDto | null>(null);

  readonly savingRule = signal(false);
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
    installments: 1
  };
  newExpenseReais = 500;

  dreFrom = formatLocalDate().slice(0, 8) + '01';
  dreTo = formatLocalDate();

  constructor() {
    effect(() => {
      const target = this.initialSubTab();
      if (target) {
        if (target === 'dre') {
          this.openDreTab();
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
    this.loadDre();
  }

  createRule(): void {
    this.savingRule.set(true);
    this.service.createRule({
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
    }).subscribe({
      next: (created) => {
        this.savingRule.set(false);
        this.rules.update((list) => [created, ...list]);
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

  private syncUpdatedStatement(updated: PayoutStatementDto): void {
    this.statements.update((list) => list.map((s) => (s.id === updated.id ? updated : s)));
    if (this.selectedStatement()?.id === updated.id) {
      this.selectedStatement.set(updated);
    }
  }

  createExpense(): void {
    this.savingExpense.set(true);
    this.service.createExpense({
      unitId: this.unitId(),
      categoryId: this.newExpense.categoryId,
      supplierName: this.newExpense.supplierName,
      description: this.newExpense.description,
      dueDate: this.newExpense.dueDate,
      amountCents: Math.round((this.newExpenseReais || 0) * 100),
      installments: this.newExpense.installments
    }).subscribe({
      next: (created) => {
        this.savingExpense.set(false);
        this.expenses.update((list) => [...created, ...list]);
        this.newExpense.supplierName = '';
        this.newExpense.description = '';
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
