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
  imports: [CommonModule, FormsModule, CentsCurrencyPipe],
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
      <section class="patients-card" style="margin-bottom: 18px;">
        <h2>Novo Orçamento / Plano de Tratamento</h2>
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

          <div style="display: flex; gap: 10px; align-items: end; flex-wrap: wrap;">
            <label class="field" style="flex: 1; min-width: 240px; margin: 0;">
              Observações
              <input
                type="text"
                [(ngModel)]="newQuote.notes"
                name="quoteNotes"
                placeholder="Observações para o paciente (opcional)"
              />
            </label>
            <button type="submit" class="button primary" [disabled]="savingQuote()">
              {{ savingQuote() ? 'Salvando...' : 'Criar Orçamento' }}
            </button>
          </div>
        </form>
      </section>

      <section class="patients-card">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 12px;">
          <h2 style="margin: 0;">Orçamentos Emitidos</h2>
          <label class="field" style="width: 190px; margin: 0;">
            Status
            <select [(ngModel)]="quoteStatusFilter" (change)="loadQuotes()">
              <option value="ALL">Todos</option>
              <option value="DRAFT">Rascunho</option>
              <option value="SENT">Enviado</option>
              <option value="APPROVED">Aprovado</option>
              <option value="REJECTED">Recusado</option>
              <option value="EXPIRED">Expirado</option>
            </select>
          </label>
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
                      <span class="badge">{{ quoteStatusLabel(q.status) }}</span>
                    </td>
                    <td style="display: flex; gap: 6px; flex-wrap: wrap;">
                      <button type="button" class="button compact" (click)="openPdf(q)">PDF</button>
                      @if (q.status === 'DRAFT') {
                        <button type="button" class="button compact" (click)="changeQuoteStatus(q, 'SENT')">Enviar</button>
                      }
                      @if (q.status === 'DRAFT' || q.status === 'SENT') {
                        <button type="button" class="button compact primary" (click)="startApproveQuote(q)">Aprovar</button>
                        <button type="button" class="button compact" (click)="changeQuoteStatus(q, 'REJECTED')">Recusar</button>
                      }
                      @if (q.status === 'DRAFT') {
                        <button type="button" class="button compact" (click)="deleteQuote(q)">Excluir</button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

        @if (approvingQuote(); as target) {
          <div class="qp-approve-box">
            <h3 style="margin-top: 0;">Aprovar Orçamento: {{ target.title }} ({{ target.netCents | centsCurrency }})</h3>
            <div class="qp-grid">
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
            </div>
            <label style="display: flex; align-items: center; gap: 8px; margin-bottom: 10px; font-size: 13px;">
              <input type="checkbox" [(ngModel)]="approveForm.createPackage" name="appCreatePackage" />
              Gerar pacote de sessões automaticamente ao aprovar
            </label>
            @if (approveForm.createPackage) {
              <div class="qp-grid">
                <label class="field">
                  Nome do Pacote
                  <input type="text" [(ngModel)]="approveForm.packageName" name="appPkgName" />
                </label>
                <label class="field">
                  Validade do Pacote
                  <input type="date" [(ngModel)]="approveForm.packageExpiresAt" name="appPkgExp" />
                </label>
              </div>
            }
            <div style="display: flex; gap: 8px;">
              <button type="button" class="button primary" [disabled]="approvingBusy()" (click)="confirmApproveQuote()">
                {{ approvingBusy() ? 'Aprovando...' : 'Confirmar Aprovação e Gerar Cobranças' }}
              </button>
              <button type="button" class="button" (click)="approvingQuote.set(null)">Cancelar</button>
            </div>
          </div>
        }
      </section>
    } @else {
      <section class="patients-card" style="margin-bottom: 18px;">
        <h2>Novo Pacote de Sessões</h2>
        <form class="qp-grid" (ngSubmit)="createPackage()">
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
          <label class="field">
            Nome do Pacote *
            <input type="text" [(ngModel)]="newPkg.name" name="pkgName" placeholder="Ex: Pacote 10 sessões Fisio" required />
          </label>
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
          <div style="display: flex; align-items: end;">
            <button type="submit" class="button primary" [disabled]="savingPkg()">
              {{ savingPkg() ? 'Criando...' : 'Criar Pacote' }}
            </button>
          </div>
        </form>
      </section>

      <section class="patients-card">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 12px;">
          <h2 style="margin: 0;">Pacotes de Sessões</h2>
          <label class="field" style="width: 190px; margin: 0;">
            Status
            <select [(ngModel)]="packageStatusFilter" (change)="loadPackages()">
              <option value="ALL">Todos</option>
              <option value="ACTIVE">Ativo</option>
              <option value="COMPLETED">Concluído</option>
              <option value="EXPIRED">Expirado</option>
              <option value="CANCELLED">Cancelado</option>
            </select>
          </label>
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
                    <td><span class="badge">{{ packageStatusLabel(pkg.status) }}</span></td>
                    <td style="display: flex; gap: 6px; flex-wrap: wrap;">
                      @if (pkg.status === 'ACTIVE' && pkg.remainingSessions > 0) {
                        <button type="button" class="button compact primary" (click)="consumeSession(pkg)">
                          Consumir 1 sessão
                        </button>
                      }
                      <button type="button" class="button compact" (click)="toggleHistory(pkg.id)">
                        {{ expandedPackageId() === pkg.id ? 'Ocultar histórico' : 'Histórico (' + pkg.consumptions.length + ')' }}
                      </button>
                      @if (pkg.status === 'ACTIVE') {
                        <button type="button" class="button compact" (click)="cancelPackage(pkg)">Cancelar</button>
                      }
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

    this.savingQuote.set(true);
    this.service
      .createQuote({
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
      })
      .subscribe({
        next: (created) => {
          this.savingQuote.set(false);
          this.quotes.update((list) => [created, ...list]);
          this.newQuote.title = '';
          this.newQuote.notes = '';
          this.newQuote.discountReais = 0;
          this.quoteItems.set([{ procedureId: '', description: '', quantity: 1, unitPriceReais: 0 }]);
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

  createPackage(): void {
    const resolvedUnitId = this.unitId() || this.newPkg.unitId || this.context.units()[0]?.id || '';
    if (!resolvedUnitId || !this.newPkg.patientId || !this.newPkg.name.trim()) {
      this.toast.show('Preencha unidade, paciente e nome do pacote.');
      return;
    }

    this.savingPkg.set(true);
    this.service
      .createPackage({
        unitId: resolvedUnitId,
        patientId: this.newPkg.patientId,
        doctorId: this.newPkg.doctorId || null,
        procedureId: this.newPkg.procedureId || null,
        name: this.newPkg.name.trim(),
        totalSessions: Math.max(1, Number(this.newPkg.totalSessions || 1)),
        totalCents: Math.round(Math.max(0, Number(this.newPkg.totalReais || 0)) * 100),
        expiresAt: this.newPkg.expiresAt || null
      })
      .subscribe({
        next: (created) => {
          this.savingPkg.set(false);
          this.packages.update((list) => [created, ...list]);
          this.newPkg.name = '';
          this.toast.show('Pacote de sessões criado.');
        },
        error: (err) => {
          this.savingPkg.set(false);
          this.toast.show(err?.error?.detail || 'Erro ao criar pacote.');
        }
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
