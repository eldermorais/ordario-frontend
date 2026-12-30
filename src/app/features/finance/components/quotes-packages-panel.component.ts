import { Component, OnInit, computed, effect, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  QuotesPackagesService,
  SessionPackageDto,
  SessionPackageStatus,
  TreatmentQuoteDto,
  TreatmentQuoteStatus
} from '../services/quotes-packages.service';
import { AgendaService } from '../../agenda/services/agenda.service';
import { PatientsService } from '../../patients/services/patients.service';
import { ClinicContextService } from '../../../core/context/clinic-context.service';
import { ToastService } from '../../../core/services/toast.service';
import { CentsCurrencyPipe } from '../../../shared/pipes/cents-currency.pipe';
import { DrawerComponent } from '../../../shared/components/drawer/drawer.component';
import { formatLocalDate } from '../../../shared/utils/date-utils';
import { ProcedureDto, ProfessionalResponseDto } from '../../../models/catalog.models';
import { PatientSummaryDto } from '../../../models/patient.models';
import { PaymentMethod } from '../../../models/finance.models';

interface DraftQuoteItem {
  procedureId: string;
  description: string;
  quantity: number;
  unitPriceReais: number;
}

@Component({
  selector: 'app-quotes-packages-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, CentsCurrencyPipe, DrawerComponent],
  styles: [`
    .qp-subtabs {
      display: flex;
      gap: 8px;
      margin-bottom: 16px;
      flex-wrap: wrap;
    }
    .qp-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 12px;
      margin-bottom: 12px;
    }
    .qp-items-box {
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 12px;
      background: #f8fafc;
      margin-bottom: 12px;
    }
    .qp-item-row {
      display: grid;
      grid-template-columns: 1.4fr 1.6fr 80px 120px auto;
      gap: 8px;
      align-items: end;
      margin-bottom: 8px;
    }
    .qp-totals-bar {
      display: flex;
      gap: 18px;
      align-items: center;
      flex-wrap: wrap;
      padding: 10px 12px;
      background: #ffffff;
      border: 1px solid var(--line);
      border-radius: 8px;
      margin-bottom: 12px;
      font-size: 13px;
    }
    .qp-approve-box {
      margin-top: 12px;
      padding: 14px;
      border: 1px solid #99f6e4;
      background: #f0fdfa;
      border-radius: 8px;
    }
    .qp-progress-track {
      width: 110px;
      height: 8px;
      background: #e2e8f0;
      border-radius: 999px;
      overflow: hidden;
      display: inline-block;
      vertical-align: middle;
      margin-right: 6px;
    }
    .qp-progress-fill {
      height: 100%;
      background: #0f766e;
      transition: width 0.2s ease;
    }
    @media (max-width: 780px) {
      .qp-item-row {
        grid-template-columns: 1fr;
      }
    }
  `],
  template: `
    <div class="qp-subtabs">
      <button type="button" class="button compact" [class.primary]="subTab() === 'quotes'" (click)="subTab.set('quotes')">
        Orçamentos ({{ quotes().length }})
      </button>
      <button type="button" class="button compact" [class.primary]="subTab() === 'packages'" (click)="subTab.set('packages')">
        Pacotes de Sessões ({{ packages().length }})
      </button>
    </div>

    @if (subTab() === 'quotes') {
      <section class="patients-card">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; padding: 18px 20px 14px; border-bottom: 1px solid var(--line);">
          <h2 style="margin: 0;">Orçamentos Emitidos</h2>
          <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
            <label class="field" style="width: 180px; margin: 0; display: flex; align-items: center; gap: 8px; font-size: 13px;">
              <span>Status</span>
              <select [(ngModel)]="quoteStatusFilter" (change)="loadQuotes()" style="margin-top: 0;">
                <option value="ALL">Todos</option>
                <option value="DRAFT">Rascunho</option>
                <option value="SENT">Enviado</option>
                <option value="APPROVED">Aprovado</option>
                <option value="REJECTED">Recusado</option>
                <option value="EXPIRED">Expirado</option>
              </select>
            </label>
            <button type="button" class="button primary compact" (click)="openCreateQuoteDrawer()">
              Novo Orçamento
            </button>
          </div>
        </div>

        @if (quotes().length === 0) {
          <p class="time-muted">Nenhum orçamento encontrado para os filtros selecionados.</p>
        } @else {
          <div class="table-scroll">
            <table class="patient-table">
              <thead>
                <tr>
                  <th>Título</th>
                  <th>Paciente</th>
                  <th>Profissional</th>
                  <th>Itens</th>
                  <th>Líquido</th>
                  <th>Parcelas</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                @for (q of quotes(); track q.id) {
                  <tr>
                    <td>
                      <strong>{{ q.title }}</strong>
                      @if (q.validUntil) {
                        <div><small class="time-muted">Válido até {{ q.validUntil }}</small></div>
                      }
                    </td>
                    <td>{{ q.patientName }}</td>
                    <td>{{ q.doctorName }}</td>
                    <td>{{ q.items.length }}</td>
                    <td><strong>{{ q.netCents | centsCurrency }}</strong></td>
                    <td>{{ q.installmentsCount }}x</td>
                    <td>
                      <span
                        class="badge"
                        [class.status-1]="q.status === 'APPROVED'"
                        [class.status-4]="q.status === 'REJECTED'"
                        [class.status-0]="q.status === 'SENT'"
                        [class.status-3]="q.status === 'DRAFT' || q.status === 'EXPIRED'"
                      >
                        {{ quoteStatusLabel(q.status) }}
                      </span>
                    </td>
                    <td>
                      <div class="row-actions">
                        <button type="button" class="table-action" (click)="openPdf(q)">PDF</button>
                        @if (q.status === 'DRAFT') {
                          <button type="button" class="table-action" (click)="changeQuoteStatus(q, 'SENT')">Enviar</button>
                        }
                        @if (q.status === 'DRAFT' || q.status === 'SENT') {
                          <button type="button" class="table-action" (click)="startEditQuote(q)">Editar</button>
                          <button type="button" class="table-action primary-soft" (click)="startApproveQuote(q)">Aprovar</button>
                          <button type="button" class="table-action danger" (click)="changeQuoteStatus(q, 'REJECTED')">Recusar</button>
                        }
                        @if (q.status === 'DRAFT') {
                          <button type="button" class="table-action danger" (click)="deleteQuote(q)">Excluir</button>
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
        [isOpen]="isQuoteDrawerOpen()"
        [title]="editingQuoteId() ? 'Editar Orçamento / Plano de Tratamento' : 'Novo Orçamento / Plano de Tratamento'"
        kicker="ORÇAMENTOS"
        width="660px"
        (closed)="closeQuoteDrawer()"
      >
        <div class="panel-body">
          <form (ngSubmit)="createQuote()">
            <div class="qp-grid">
              @if (!unitId()) {
                <label class="field">
                  Unidade *
                  <select [(ngModel)]="newQuote.unitId" name="quoteUnit" required>
                    <option value="">Selecione...</option>
                    @for (u of context.units(); track u.id) {
                      <option [value]="u.id">{{ u.name }}</option>
                    }
                  </select>
                </label>
              }
              <label class="field">
                Paciente *
                <select [(ngModel)]="newQuote.patientId" name="quotePatient" required>
                  <option value="">Selecione...</option>
                  @for (p of patients(); track p.id) {
                    <option [value]="p.id">{{ p.name }}</option>
                  }
                </select>
              </label>
              <label class="field">
                Profissional *
                <select [(ngModel)]="newQuote.doctorId" name="quoteDoctor" required>
                  <option value="">Selecione...</option>
                  @for (doc of doctors(); track doc.id) {
                    <option [value]="doc.id">{{ doc.fullName }}</option>
                  }
                </select>
              </label>
              <label class="field">
                Título do Plano *
                <input type="text" [(ngModel)]="newQuote.title" name="quoteTitle" placeholder="Ex: Reabilitação 10 sessões" required />
              </label>
              <label class="field">
                Validade
                <input type="date" [(ngModel)]="newQuote.validUntil" name="quoteValidUntil" />
              </label>
              <label class="field">
                Parcelas previstas
                <input type="number" min="1" max="24" [(ngModel)]="newQuote.installmentsCount" name="quoteInstallments" />
              </label>
              <label class="field">
                Forma prevista
                <select [(ngModel)]="newQuote.paymentMethodPlanned" name="quoteMethod">
                  <option value="">A definir</option>
                  <option value="PIX">PIX</option>
                  <option value="CREDIT_CARD">Cartão de Crédito</option>
                  <option value="DEBIT_CARD">Cartão de Débito</option>
                  <option value="CASH">Dinheiro</option>
                  <option value="BANK_TRANSFER">Transferência</option>
                </select>
              </label>
              <label class="field">
                Desconto (R$)
                <input type="number" min="0" step="0.01" [(ngModel)]="newQuote.discountReais" name="quoteDiscount" />
              </label>
            </div>

            <div class="qp-items-box">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                <strong style="font-size: 13px;">Itens do Orçamento</strong>
                <button type="button" class="button compact" (click)="addQuoteItem()">+ Adicionar item</button>
              </div>
              @for (item of quoteItems(); track $index) {
                <div class="qp-item-row">
                  <label class="field" style="margin: 0;">
                    Procedimento (opcional)
                    <select [(ngModel)]="item.procedureId" [name]="'itemProc' + $index" (ngModelChange)="onProcedureSelected($index, $event)">
                      <option value="">Personalizado</option>
                      @for (proc of procedures(); track proc.id) {
                        <option [value]="proc.id">{{ proc.name }}</option>
                      }
                    </select>
                  </label>
                  <label class="field" style="margin: 0;">
                    Descrição *
                    <input type="text" [(ngModel)]="item.description" [name]="'itemDesc' + $index" placeholder="Descrição do procedimento" required />
                  </label>
                  <label class="field" style="margin: 0;">
                    Qtd *
                    <input type="number" min="1" [(ngModel)]="item.quantity" [name]="'itemQty' + $index" required />
                  </label>
                  <label class="field" style="margin: 0;">
                    Valor Unit. (R$) *
                    <input type="number" min="0" step="0.01" [(ngModel)]="item.unitPriceReais" [name]="'itemPrice' + $index" required />
                  </label>
                  <button
                    type="button"
                    class="button compact"
                    [disabled]="quoteItems().length <= 1"
                    (click)="removeQuoteItem($index)"
                  >
                    Remover
                  </button>
                </div>
              }
            </div>

            <div class="qp-totals-bar">
              <span>Bruto: <strong>{{ draftGrossCents() | centsCurrency }}</strong></span>
              <span>Desconto: <strong>{{ draftDiscountCents() | centsCurrency }}</strong></span>
              <span>Líquido estimado: <strong style="color: #0f766e;">{{ draftNetCents() | centsCurrency }}</strong></span>
            </div>

            <label class="field" style="margin-bottom: 14px;">
              Observações
              <input
                type="text"
                [(ngModel)]="newQuote.notes"
                name="quoteNotes"
                placeholder="Observações para o paciente (opcional)"
              />
            </label>

            <div class="panel-footer" style="padding: 0; border: 0; display: flex; gap: 10px; justify-content: flex-end;">
              <button type="button" class="button" (click)="closeQuoteDrawer()">Cancelar</button>
              <button type="submit" class="button primary" [disabled]="savingQuote()">
                {{ savingQuote() ? 'Salvando...' : (editingQuoteId() ? 'Salvar Alterações' : 'Criar Orçamento') }}
              </button>
            </div>
          </form>
        </div>
      </app-drawer>

      <app-drawer
        [isOpen]="approvingQuote() !== null"
        title="Aprovar Orçamento"
        kicker="ORÇAMENTOS"
        width="520px"
        (closed)="approvingQuote.set(null)"
      >
        @if (approvingQuote(); as target) {
          <div class="panel-body">
            <p style="margin-top: 0; font-size: 14px;">
              <strong>{{ target.title }}</strong> · Valor líquido: <strong style="color: #0f766e;">{{ target.netCents | centsCurrency }}</strong>
            </p>
            <div style="display: flex; flex-direction: column; gap: 12px;">
              <label class="field">
                Parcelas em Cobranças
                <input type="number" min="1" max="24" [(ngModel)]="approveForm.installmentsCount" name="appInstallments" />
              </label>
              <label class="field">
                1º Vencimento
                <input type="date" [(ngModel)]="approveForm.firstDueDate" name="appFirstDue" />
              </label>
              <label class="field">
                Forma de pagamento
                <select [(ngModel)]="approveForm.paymentMethodPlanned" name="appMethod">
                  <option value="">A definir</option>
                  <option value="PIX">PIX</option>
                  <option value="CREDIT_CARD">Cartão de Crédito</option>
                  <option value="DEBIT_CARD">Cartão de Débito</option>
                  <option value="CASH">Dinheiro</option>
                  <option value="BANK_TRANSFER">Transferência</option>
                </select>
              </label>
              <label style="display: flex; align-items: center; gap: 8px; font-size: 13px;">
                <input type="checkbox" [(ngModel)]="approveForm.createPackage" name="appCreatePackage" />
                Gerar pacote de sessões automaticamente ao aprovar
              </label>
              @if (approveForm.createPackage) {
                <label class="field">
                  Nome do Pacote
                  <input type="text" [(ngModel)]="approveForm.packageName" name="appPkgName" />
                </label>
                <label class="field">
                  Validade do Pacote
                  <input type="date" [(ngModel)]="approveForm.packageExpiresAt" name="appPkgExp" />
                </label>
              }
              <div class="panel-footer" style="padding: 0; border: 0; display: flex; gap: 10px; justify-content: flex-end; margin-top: 8px;">
                <button type="button" class="button" (click)="approvingQuote.set(null)">Cancelar</button>
                <button type="button" class="button primary" [disabled]="approvingBusy()" (click)="confirmApproveQuote()">
                  {{ approvingBusy() ? 'Aprovando...' : 'Confirmar Aprovação' }}
                </button>
              </div>
            </div>
          </div>
        }
      </app-drawer>
    } @else {
      <section class="patients-card">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; padding: 18px 20px 14px; border-bottom: 1px solid var(--line);">
          <h2 style="margin: 0;">Pacotes de Sessões</h2>
          <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
            <label class="field" style="width: 180px; margin: 0; display: flex; align-items: center; gap: 8px; font-size: 13px;">
              <span>Status</span>
              <select [(ngModel)]="packageStatusFilter" (change)="loadPackages()" style="margin-top: 0;">
                <option value="ALL">Todos</option>
                <option value="ACTIVE">Ativo</option>
                <option value="COMPLETED">Concluído</option>
                <option value="EXPIRED">Expirado</option>
                <option value="CANCELLED">Cancelado</option>
              </select>
            </label>
            <button type="button" class="button primary compact" (click)="openCreatePackageDrawer()">
              Novo Pacote
            </button>
          </div>
        </div>

        @if (packages().length === 0) {
          <p class="time-muted">Nenhum pacote de sessões encontrado.</p>
        } @else {
          <div class="table-scroll">
            <table class="patient-table">
              <thead>
                <tr>
                  <th>Pacote</th>
                  <th>Paciente</th>
                  <th>Progresso</th>
                  <th>Valor</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                @for (pkg of packages(); track pkg.id) {
                  <tr>
                    <td>
                      <strong>{{ pkg.name }}</strong>
                      @if (pkg.quoteTitle) {
                        <div><small class="time-muted">Orçamento: {{ pkg.quoteTitle }}</small></div>
                      }
                    </td>
                    <td>{{ pkg.patientName }}</td>
                    <td>
                      <span class="qp-progress-track">
                        <span class="qp-progress-fill" [style.width.%]="progressPercent(pkg)"></span>
                      </span>
                      <strong>{{ pkg.usedSessions }}/{{ pkg.totalSessions }}</strong>
                      <small class="time-muted"> ({{ pkg.remainingSessions }} rest.)</small>
                    </td>
                    <td>{{ pkg.totalCents | centsCurrency }}</td>
                    <td>
                      <span
                        class="badge"
                        [class.status-1]="pkg.status === 'ACTIVE' || pkg.status === 'COMPLETED'"
                        [class.status-4]="pkg.status === 'CANCELLED'"
                        [class.status-3]="pkg.status === 'EXPIRED'"
                      >
                        {{ packageStatusLabel(pkg.status) }}
                      </span>
                    </td>
                    <td>
                      <div class="row-actions">
                        @if (pkg.status === 'ACTIVE' && pkg.remainingSessions > 0) {
                          <button type="button" class="table-action primary-soft" (click)="consumeSession(pkg)">
                            Consumir 1 sessão
                          </button>
                        }
                        <button type="button" class="table-action" (click)="toggleHistory(pkg.id)">
                          {{ expandedPackageId() === pkg.id ? 'Ocultar histórico' : 'Histórico (' + pkg.consumptions.length + ')' }}
                        </button>
                        @if (pkg.status === 'ACTIVE') {
                          <button type="button" class="table-action" (click)="startEditPackage(pkg)">Editar</button>
                          <button type="button" class="table-action danger" (click)="cancelPackage(pkg)">Cancelar</button>
                        }
                        @if (pkg.usedSessions === 0) {
                          <button type="button" class="table-action danger" (click)="deletePackage(pkg)">Excluir</button>
                        }
                      </div>
                    </td>
                  </tr>
                  @if (expandedPackageId() === pkg.id) {
                    <tr>
                      <td colspan="6" style="background: #f8fafc;">
                        @if (pkg.consumptions.length === 0) {
                          <small class="time-muted">Nenhuma sessão consumida até o momento.</small>
                        } @else {
                          <ul style="margin: 4px 0; padding-left: 18px; font-size: 12px;">
                            @for (c of pkg.consumptions; track c.id) {
                              <li>
                                <strong>{{ c.consumedAt | date:'dd/MM/yyyy HH:mm' }}</strong> — {{ c.performedBy }}
                                @if (c.note) { ({{ c.note }}) }
                              </li>
                            }
                          </ul>
                        }
                      </td>
                    </tr>
                  }
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <app-drawer
        [isOpen]="isPackageDrawerOpen()"
        [title]="editingPackageId() ? 'Editar Pacote de Sessões' : 'Novo Pacote de Sessões'"
        kicker="PACOTES"
        width="540px"
        (closed)="closePackageDrawer()"
      >
        <div class="panel-body">
          <form (ngSubmit)="createPackage()" style="display: flex; flex-direction: column; gap: 12px;">
            @if (!unitId()) {
              <label class="field">
                Unidade *
                <select [(ngModel)]="newPkg.unitId" name="pkgUnit" required>
                  <option value="">Selecione...</option>
                  @for (u of context.units(); track u.id) {
                    <option [value]="u.id">{{ u.name }}</option>
                  }
                </select>
              </label>
            }
            <label class="field">
              Paciente *
              <select [(ngModel)]="newPkg.patientId" name="pkgPatient" required>
                <option value="">Selecione...</option>
                @for (p of patients(); track p.id) {
                  <option [value]="p.id">{{ p.name }}</option>
                }
              </select>
            </label>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <label class="field">
                Profissional (opcional)
                <select [(ngModel)]="newPkg.doctorId" name="pkgDoctor">
                  <option value="">Qualquer profissional</option>
                  @for (doc of doctors(); track doc.id) {
                    <option [value]="doc.id">{{ doc.fullName }}</option>
                  }
                </select>
              </label>
              <label class="field">
                Procedimento (opcional)
                <select [(ngModel)]="newPkg.procedureId" name="pkgProc">
                  <option value="">Selecione...</option>
                  @for (proc of procedures(); track proc.id) {
                    <option [value]="proc.id">{{ proc.name }}</option>
                  }
                </select>
              </label>
            </div>
            <label class="field">
              Nome do Pacote *
              <input type="text" [(ngModel)]="newPkg.name" name="pkgName" placeholder="Ex: Pacote 10 sessões Fisio" required />
            </label>
            <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px;">
              <label class="field">
                Total de Sessões *
                <input type="number" min="1" [(ngModel)]="newPkg.totalSessions" name="pkgSessions" required />
              </label>
              <label class="field">
                Valor Total (R$)
                <input type="number" min="0" step="0.01" [(ngModel)]="newPkg.totalReais" name="pkgTotal" />
              </label>
              <label class="field">
                Validade
                <input type="date" [(ngModel)]="newPkg.expiresAt" name="pkgExpires" />
              </label>
            </div>
            <div class="panel-footer" style="padding: 0; border: 0; display: flex; gap: 10px; justify-content: flex-end; margin-top: 8px;">
              <button type="button" class="button" (click)="closePackageDrawer()">Cancelar</button>
              <button type="submit" class="button primary" [disabled]="savingPkg()">
                {{ savingPkg() ? 'Salvando...' : (editingPackageId() ? 'Salvar Alterações' : 'Criar Pacote') }}
              </button>
            </div>
          </form>
        </div>
      </app-drawer>
    }
  `
})
export class QuotesPackagesPanelComponent implements OnInit {
  private readonly service = inject(QuotesPackagesService);
  private readonly agendaService = inject(AgendaService);
  private readonly patientsService = inject(PatientsService);
  readonly context = inject(ClinicContextService);
  private readonly toast = inject(ToastService);

  readonly unitId = input<string | null>(null);

  readonly subTab = signal<'quotes' | 'packages'>('quotes');
  readonly quotes = signal<TreatmentQuoteDto[]>([]);
  readonly packages = signal<SessionPackageDto[]>([]);
  readonly patients = signal<PatientSummaryDto[]>([]);
  readonly doctors = signal<ProfessionalResponseDto[]>([]);
  readonly procedures = signal<ProcedureDto[]>([]);

  readonly savingQuote = signal(false);
  readonly approvingBusy = signal(false);
  readonly savingPkg = signal(false);
  readonly isQuoteDrawerOpen = signal(false);
  readonly isPackageDrawerOpen = signal(false);
  readonly editingQuoteId = signal<string | null>(null);
  readonly editingPackageId = signal<string | null>(null);
  readonly approvingQuote = signal<TreatmentQuoteDto | null>(null);
  readonly expandedPackageId = signal<string | null>(null);

  quoteStatusFilter: TreatmentQuoteStatus | 'ALL' = 'ALL';
  packageStatusFilter: SessionPackageStatus | 'ALL' = 'ALL';

  readonly quoteItems = signal<DraftQuoteItem[]>([
    { procedureId: '', description: '', quantity: 1, unitPriceReais: 0 }
  ]);

  newQuote = {
    unitId: '',
    patientId: '',
    doctorId: '',
    title: '',
    validUntil: '',
    installmentsCount: 1,
    paymentMethodPlanned: '' as PaymentMethod | '',
    discountReais: 0,
    notes: ''
  };

  approveForm = {
    installmentsCount: 1,
    firstDueDate: formatLocalDate(),
    paymentMethodPlanned: '' as PaymentMethod | '',
    createPackage: true,
    packageName: '',
    packageExpiresAt: ''
  };

  newPkg = {
    unitId: '',
    patientId: '',
    doctorId: '',
    procedureId: '',
    name: '',
    totalSessions: 10,
    totalReais: 0,
    expiresAt: ''
  };

  readonly draftGrossCents = computed(() =>
    this.quoteItems().reduce((sum, i) => sum + Math.max(1, Number(i.quantity || 1)) * Math.round(Math.max(0, Number(i.unitPriceReais || 0)) * 100), 0)
  );
  readonly draftDiscountCents = computed(() => Math.min(this.draftGrossCents(), Math.round(Math.max(0, Number(this.newQuote.discountReais || 0)) * 100)));
  readonly draftNetCents = computed(() => Math.max(0, this.draftGrossCents() - this.draftDiscountCents()));

  constructor() {
    effect(() => {
      this.unitId();
      this.loadQuotes();
      this.loadPackages();
    });
  }

  ngOnInit(): void {
    this.patientsService.list(0, 100, true).subscribe({
      next: (res) => this.patients.set(res.content || []),
      error: () => {}
    });
    this.agendaService.getProfessionals().subscribe({
      next: (list) => this.doctors.set(list || []),
      error: () => {}
    });
    this.agendaService.getProcedures().subscribe({
      next: (list) => this.procedures.set(list || []),
      error: () => {}
    });
    this.loadQuotes();
    this.loadPackages();
  }

  loadQuotes(): void {
    this.service.listQuotes({ unitId: this.unitId(), status: this.quoteStatusFilter }).subscribe({
      next: (list) => this.quotes.set(list || []),
      error: () => {}
    });
  }

  loadPackages(): void {
    this.service.listPackages({ unitId: this.unitId(), status: this.packageStatusFilter }).subscribe({
      next: (list) => this.packages.set(list || []),
      error: () => {}
    });
  }

  addQuoteItem(): void {
    this.quoteItems.update((items) => [...items, { procedureId: '', description: '', quantity: 1, unitPriceReais: 0 }]);
  }

  removeQuoteItem(index: number): void {
    this.quoteItems.update((items) => items.filter((_, idx) => idx !== index));
  }

  onProcedureSelected(index: number, procedureId: string): void {
    if (!procedureId) return;
    const proc = this.procedures().find((p) => p.id === procedureId);
    if (!proc) return;
    this.quoteItems.update((items) =>
      items.map((item, idx) =>
        idx === index
          ? {
              ...item,
              description: proc.name,
              unitPriceReais: proc.priceCents ? proc.priceCents / 100 : item.unitPriceReais
            }
          : item
      )
    );
  }

  openCreateQuoteDrawer(): void {
    this.editingQuoteId.set(null);
    this.newQuote = {
      unitId: '',
      patientId: '',
      doctorId: '',
      title: '',
      validUntil: '',
      installmentsCount: 1,
      paymentMethodPlanned: '',
      discountReais: 0,
      notes: ''
    };
    this.quoteItems.set([{ procedureId: '', description: '', quantity: 1, unitPriceReais: 0 }]);
    this.isQuoteDrawerOpen.set(true);
  }

  startEditQuote(quote: TreatmentQuoteDto): void {
    this.editingQuoteId.set(quote.id);
    this.newQuote = {
      unitId: quote.unitId,
      patientId: quote.patientId,
      doctorId: quote.doctorId,
      title: quote.title,
      validUntil: quote.validUntil || '',
      installmentsCount: quote.installmentsCount || 1,
      paymentMethodPlanned: quote.paymentMethodPlanned || '',
      discountReais: quote.discountCents ? quote.discountCents / 100 : 0,
      notes: quote.notes || ''
    };
    this.quoteItems.set(
      quote.items.map((i) => ({
        procedureId: i.procedureId || '',
        description: i.description,
        quantity: i.quantity,
        unitPriceReais: i.unitPriceCents / 100
      }))
    );
    this.isQuoteDrawerOpen.set(true);
  }

  closeQuoteDrawer(): void {
    this.isQuoteDrawerOpen.set(false);
    this.editingQuoteId.set(null);
  }

  createQuote(): void {
    const resolvedUnitId = this.unitId() || this.newQuote.unitId || this.context.units()[0]?.id || '';
    if (!resolvedUnitId || !this.newQuote.patientId || !this.newQuote.doctorId || !this.newQuote.title.trim()) {
      this.toast.show('Preencha unidade, paciente, profissional e título.');
      return;
    }

    const itemsPayload = this.quoteItems()
      .filter((i) => i.description.trim())
      .map((i) => ({
        procedureId: i.procedureId || null,
        description: i.description.trim(),
        quantity: Math.max(1, Number(i.quantity || 1)),
        unitPriceCents: Math.round(Math.max(0, Number(i.unitPriceReais || 0)) * 100)
      }));

    if (itemsPayload.length === 0) {
      this.toast.show('Adicione ao menos um item com descrição.');
      return;
    }

    const payload = {
      unitId: resolvedUnitId,
      patientId: this.newQuote.patientId,
      doctorId: this.newQuote.doctorId,
      title: this.newQuote.title.trim(),
      discountCents: Math.round(Math.max(0, Number(this.newQuote.discountReais || 0)) * 100),
      installmentsCount: Math.max(1, Number(this.newQuote.installmentsCount || 1)),
      paymentMethodPlanned: this.newQuote.paymentMethodPlanned || null,
      validUntil: this.newQuote.validUntil || null,
      notes: this.newQuote.notes.trim() || null,
      items: itemsPayload
    };

    this.savingQuote.set(true);
    const editId = this.editingQuoteId();
    if (editId) {
      this.service.updateQuote(editId, payload).subscribe({
        next: (updated) => {
          this.savingQuote.set(false);
          this.quotes.update((list) => list.map((q) => (q.id === updated.id ? updated : q)));
          this.closeQuoteDrawer();
          this.toast.show('Orçamento atualizado com sucesso.');
        },
        error: (err) => {
          this.savingQuote.set(false);
          this.toast.show(err?.error?.detail || 'Erro ao atualizar orçamento.');
        }
      });
      return;
    }

    this.service.createQuote(payload).subscribe({
      next: (created) => {
        this.savingQuote.set(false);
        this.quotes.update((list) => [created, ...list]);
        this.newQuote.title = '';
        this.newQuote.notes = '';
        this.newQuote.discountReais = 0;
        this.quoteItems.set([{ procedureId: '', description: '', quantity: 1, unitPriceReais: 0 }]);
        this.closeQuoteDrawer();
        this.toast.show('Orçamento criado com sucesso.');
      },
      error: (err) => {
        this.savingQuote.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao criar orçamento.');
      }
    });
  }

  changeQuoteStatus(quote: TreatmentQuoteDto, status: TreatmentQuoteStatus): void {
    this.service.updateQuoteStatus(quote.id, status).subscribe({
      next: (updated) => {
        this.quotes.update((list) => list.map((q) => (q.id === updated.id ? updated : q)));
        this.toast.show(`Orçamento marcado como ${this.quoteStatusLabel(status)}.`);
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao atualizar status.')
    });
  }

  startApproveQuote(quote: TreatmentQuoteDto): void {
    this.approvingQuote.set(quote);
    this.approveForm = {
      installmentsCount: quote.installmentsCount || 1,
      firstDueDate: formatLocalDate(),
      paymentMethodPlanned: quote.paymentMethodPlanned || '',
      createPackage: true,
      packageName: quote.title,
      packageExpiresAt: ''
    };
  }

  confirmApproveQuote(): void {
    const target = this.approvingQuote();
    if (!target) return;
    this.approvingBusy.set(true);
    this.service
      .approveQuote(target.id, {
        installmentsCount: Math.max(1, Number(this.approveForm.installmentsCount || 1)),
        firstDueDate: this.approveForm.firstDueDate || null,
        paymentMethodPlanned: this.approveForm.paymentMethodPlanned || null,
        createPackage: this.approveForm.createPackage,
        packageName: this.approveForm.packageName || null,
        packageExpiresAt: this.approveForm.packageExpiresAt || null
      })
      .subscribe({
        next: (updated) => {
          this.approvingBusy.set(false);
          this.approvingQuote.set(null);
          this.quotes.update((list) => list.map((q) => (q.id === updated.id ? updated : q)));
          this.loadPackages();
          this.toast.show('Orçamento aprovado e cobranças geradas.');
        },
        error: (err) => {
          this.approvingBusy.set(false);
          this.toast.show(err?.error?.detail || 'Erro ao aprovar orçamento.');
        }
      });
  }

  deleteQuote(quote: TreatmentQuoteDto): void {
    this.service.deleteQuote(quote.id).subscribe({
      next: () => {
        this.quotes.update((list) => list.filter((q) => q.id !== quote.id));
        this.toast.show('Orçamento excluído.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao excluir orçamento.')
    });
  }

  openPdf(quote: TreatmentQuoteDto): void {
    this.service.downloadQuotePdf(quote.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
      },
      error: () => this.toast.show('Erro ao gerar PDF do orçamento.')
    });
  }

  openCreatePackageDrawer(): void {
    this.editingPackageId.set(null);
    this.newPkg = {
      unitId: '',
      patientId: '',
      doctorId: '',
      procedureId: '',
      name: '',
      totalSessions: 10,
      totalReais: 0,
      expiresAt: ''
    };
    this.isPackageDrawerOpen.set(true);
  }

  startEditPackage(pkg: SessionPackageDto): void {
    this.editingPackageId.set(pkg.id);
    this.newPkg = {
      unitId: pkg.unitId,
      patientId: pkg.patientId,
      doctorId: pkg.doctorId || '',
      procedureId: pkg.procedureId || '',
      name: pkg.name,
      totalSessions: pkg.totalSessions,
      totalReais: pkg.totalCents ? pkg.totalCents / 100 : 0,
      expiresAt: pkg.expiresAt || ''
    };
    this.isPackageDrawerOpen.set(true);
  }

  closePackageDrawer(): void {
    this.isPackageDrawerOpen.set(false);
    this.editingPackageId.set(null);
  }

  createPackage(): void {
    const resolvedUnitId = this.unitId() || this.newPkg.unitId || this.context.units()[0]?.id || '';
    if (!resolvedUnitId || !this.newPkg.patientId || !this.newPkg.name.trim()) {
      this.toast.show('Preencha unidade, paciente e nome do pacote.');
      return;
    }

    const payload = {
      unitId: resolvedUnitId,
      patientId: this.newPkg.patientId,
      doctorId: this.newPkg.doctorId || null,
      procedureId: this.newPkg.procedureId || null,
      name: this.newPkg.name.trim(),
      totalSessions: Math.max(1, Number(this.newPkg.totalSessions || 1)),
      totalCents: Math.round(Math.max(0, Number(this.newPkg.totalReais || 0)) * 100),
      expiresAt: this.newPkg.expiresAt || null
    };

    this.savingPkg.set(true);
    const editId = this.editingPackageId();
    if (editId) {
      this.service.updatePackage(editId, payload).subscribe({
        next: (updated) => {
          this.savingPkg.set(false);
          this.packages.update((list) => list.map((p) => (p.id === updated.id ? updated : p)));
          this.closePackageDrawer();
          this.toast.show('Pacote atualizado com sucesso.');
        },
        error: (err) => {
          this.savingPkg.set(false);
          this.toast.show(err?.error?.detail || 'Erro ao atualizar pacote.');
        }
      });
      return;
    }

    this.service.createPackage(payload).subscribe({
      next: (created) => {
        this.savingPkg.set(false);
        this.packages.update((list) => [created, ...list]);
        this.newPkg.name = '';
        this.closePackageDrawer();
        this.toast.show('Pacote de sessões criado.');
      },
      error: (err) => {
        this.savingPkg.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao criar pacote.');
      }
    });
  }

  deletePackage(pkg: SessionPackageDto): void {
    this.service.deletePackage(pkg.id).subscribe({
      next: () => {
        this.packages.update((list) => list.filter((p) => p.id !== pkg.id));
        this.toast.show('Pacote excluído.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao excluir pacote.')
    });
  }

  consumeSession(pkg: SessionPackageDto): void {
    this.service.consumeSession(pkg.id).subscribe({
      next: (updated) => {
        this.packages.update((list) => list.map((p) => (p.id === updated.id ? updated : p)));
        this.toast.show(`Sessão consumida (${updated.usedSessions}/${updated.totalSessions}).`);
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao consumir sessão.')
    });
  }

  cancelPackage(pkg: SessionPackageDto): void {
    this.service.cancelPackage(pkg.id).subscribe({
      next: (updated) => {
        this.packages.update((list) => list.map((p) => (p.id === updated.id ? updated : p)));
        this.toast.show('Pacote cancelado.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao cancelar pacote.')
    });
  }

  toggleHistory(packageId: string): void {
    this.expandedPackageId.set(this.expandedPackageId() === packageId ? null : packageId);
  }

  progressPercent(pkg: SessionPackageDto): number {
    if (!pkg.totalSessions) return 0;
    return Math.min(100, Math.round((pkg.usedSessions / pkg.totalSessions) * 100));
  }

  quoteStatusLabel(status: TreatmentQuoteStatus): string {
    const map: Record<TreatmentQuoteStatus, string> = {
      DRAFT: 'Rascunho',
      SENT: 'Enviado',
      APPROVED: 'Aprovado',
      REJECTED: 'Recusado',
      EXPIRED: 'Expirado'
    };
    return map[status] ?? status;
  }

  packageStatusLabel(status: SessionPackageStatus): string {
    const map: Record<SessionPackageStatus, string> = {
      ACTIVE: 'Ativo',
      COMPLETED: 'Concluído',
      EXPIRED: 'Expirado',
      CANCELLED: 'Cancelado'
    };
    return map[status] ?? status;
  }
}
