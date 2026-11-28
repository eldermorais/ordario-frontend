import { Component, OnInit, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CommissionCalculationMode,
  CommissionRuleDto,
  DreReportDto,
  ExpenseCategoryDto,
  ManagerialFinanceService,
  PayableExpenseDto,
  PayoutStatementDto
} from '../services/managerial-finance.service';
import { AgendaService } from '../../agenda/services/agenda.service';
import { ToastService } from '../../../core/services/toast.service';
import { CentsCurrencyPipe } from '../../../shared/pipes/cents-currency.pipe';
import { formatLocalDate } from '../../../shared/utils/date-utils';
import { ProfessionalResponseDto } from '../../../models/catalog.models';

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
                  <th>Procedimento</th>
                  <th>Regra</th>
                  <th>Deduções</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                @for (r of rules(); track r.id) {
                  <tr>
                    <td><strong>{{ r.doctorName }}</strong></td>
                    <td>{{ r.procedureName }}</td>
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
        <h2>Gerar Extrato de Repasse</h2>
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
                  <th>Arrecadado / Deduções</th>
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
                    <td>{{ st.grossCollectedCents | centsCurrency }} / -{{ st.deductionsCents | centsCurrency }}</td>
                    <td><strong>{{ st.netPayoutCents | centsCurrency }}</strong></td>
                    <td><span class="badge">{{ statementStatusLabel(st.status) }}</span></td>
                    <td>
                      <div style="display: flex; gap: 6px;">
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
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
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
  private readonly toast = inject(ToastService);

  readonly unitId = input<string | null>(null);

  readonly subTab = signal<'payouts' | 'expenses' | 'dre'>('payouts');
  readonly doctors = signal<ProfessionalResponseDto[]>([]);
  readonly rules = signal<CommissionRuleDto[]>([]);
  readonly statements = signal<PayoutStatementDto[]>([]);
  readonly categories = signal<ExpenseCategoryDto[]>([]);
  readonly expenses = signal<PayableExpenseDto[]>([]);
  readonly dre = signal<DreReportDto | null>(null);

  readonly savingRule = signal(false);
  readonly generatingStatement = signal(false);
  readonly savingExpense = signal(false);

  newRule = {
    doctorId: '',
    calculationMode: 'PERCENTAGE' as CommissionCalculationMode,
    percentageValue: 60,
    deductCardFeePercent: 0,
    deductTaxPercent: 0
  };
  newRuleFixedReais = 100;

  genDoctorId = '';
  genStart = formatLocalDate().slice(0, 8) + '01';
  genEnd = formatLocalDate();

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

  approveStatement(st: PayoutStatementDto): void {
    this.service.approveStatement(st.id).subscribe({
      next: (updated) => {
        this.statements.update((list) => list.map((s) => (s.id === updated.id ? updated : s)));
        this.toast.show('Extrato aprovado.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao aprovar extrato.')
    });
  }

  payStatement(st: PayoutStatementDto): void {
    this.service.payStatement(st.id, 'PIX').subscribe({
      next: (updated) => {
        this.statements.update((list) => list.map((s) => (s.id === updated.id ? updated : s)));
        this.toast.show('Repasse marcado como pago.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao baixar extrato.')
    });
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
