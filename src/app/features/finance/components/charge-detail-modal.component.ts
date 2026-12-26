import { Component, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DrawerComponent } from '../../../shared/components/drawer/drawer.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { CentsCurrencyPipe } from '../../../shared/pipes/cents-currency.pipe';
import { FinanceService } from '../services/finance.service';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { AuthService } from '../../../core/auth/auth.service';
import { ClinicContextService } from '../../../core/context/clinic-context.service';
import {
  CHARGE_STATUS_LABELS,
  ChargeResponseDto,
  PAYMENT_METHOD_LABELS,
  PaymentMethod
} from '../../../models/finance.models';

@Component({
  selector: 'app-charge-detail-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, DrawerComponent, IconComponent, CentsCurrencyPipe],
  template: `
    <app-drawer
      [isOpen]="isOpen()"
      title="Detalhes da Cobrança"
      kicker="FINANCEIRO"
      width="600px"
      (closed)="close()"
    >
      @if (charge(); as c) {
        <div class="panel-body">
          <div class="patient-summary" style="text-align: left; padding: 0 0 18px; border-bottom: 1px solid var(--line);">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px;">
              <h2 style="margin: 0; font-size: 20px;">
                <button
                  type="button"
                  class="table-action"
                  style="font-size: 20px; font-weight: 700; padding: 0; color: var(--primary);"
                  (click)="openPatientProfile(c.patientId)"
                >
                  {{ c.patientName }}
                </button>
              </h2>
              <span class="badge" [class.status-1]="c.status === 'PAID'" [class.status-2]="c.status === 'PENDING' || c.status === 'PARTIAL' || c.status === 'PARTIALLY_PAID'" [class.status-4]="c.status === 'CANCELLED'">
                {{ getStatusLabel(c.status) }}
              </span>
            </div>
            <p style="margin: 6px 0 0; color: var(--muted); font-size: 13px;">
              {{ c.procedureName || c.description || 'Consulta' }}
              @if (c.doctorName) {
                · Profissional: <strong>{{ c.doctorName }}</strong>
              }
            </p>
          </div>

          <!-- Valores em Centavos convertidos para R$ -->
          <div class="finance-values" style="margin: 20px 0;">
            <div>
              <span>Bruto</span>
              <strong>{{ getGrossCents(c) | centsCurrency }}</strong>
            </div>
            <div>
              <span>Desconto</span>
              <strong>{{ getDiscountCents(c) | centsCurrency }}</strong>
            </div>
            <div>
              <span>Líquido</span>
              <strong>{{ getNetCents(c) | centsCurrency }}</strong>
            </div>
            <div>
              <span>Pago</span>
              <strong style="color: var(--primary);">{{ getPaidCents(c) | centsCurrency }}</strong>
            </div>
            <div>
              <span>Saldo</span>
              <strong [style.color]="getRemainingCents(c) > 0 ? '#ad3d3d' : 'var(--primary)'">{{ getRemainingCents(c) | centsCurrency }}</strong>
            </div>
          </div>

          <!-- Observação Administrativa -->
          @if (c.note) {
            <div style="background: #f8faf8; border: 1px solid var(--line); border-radius: 6px; padding: 12px; font-size: 13px; color: var(--muted); margin-bottom: 20px;">
              <strong>Observação:</strong> {{ c.note }}
            </div>
          }

          <!-- Aviso se Cancelada -->
          @if (c.status === 'CANCELLED') {
            <div class="form-error" style="margin-bottom: 20px; border-radius: 8px;">
              <strong>Cobrança Cancelada</strong>
              <p style="margin: 4px 0 0; font-size: 13px;">Motivo: {{ c.cancelReason || 'Cancelamento registrado pelo operador.' }}</p>
            </div>
          }

          <!-- Ações Financeiras Operacionais (apenas para Admin ou Recepcionista) -->
          @if (canPerformFinanceActions() && c.status !== 'CANCELLED') {
            @if (getRemainingCents(c) > 0) {
              <!-- 1. Registrar Pagamento -->
              <section class="clinical-section" style="border-top: 1px solid var(--line); padding-top: 18px; margin-top: 18px;">
                <h3 style="margin: 0 0 14px; font-size: 15px;">Registrar Pagamento</h3>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
                  <label class="field" style="margin: 0;">
                    Valor a Pagar (R$) *
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      [max]="getRemainingCents(c) / 100"
                      [(ngModel)]="paymentAmountReals"
                    />
                  </label>

                  <label class="field" style="margin: 0;">
                    Forma de Pagamento *
                    <select [(ngModel)]="paymentMethod">
                      <option value="PIX">PIX</option>
                      <option value="CREDIT_CARD">Cartão de Crédito</option>
                      <option value="DEBIT_CARD">Cartão de Débito</option>
                      <option value="CASH">Dinheiro</option>
                      <option value="BANK_TRANSFER">Transferência Bancária</option>
                    </select>
                  </label>
                </div>

                <label class="field" style="margin-top: 12px;">
                  Observação do pagamento (opcional)
                  <input type="text" [(ngModel)]="paymentNote" placeholder="Ex: Comprovante arquivado..." />
                </label>

                <button
                  type="button"
                  class="button primary compact"
                  [disabled]="!paymentAmountReals || paymentAmountReals <= 0 || isProcessing()"
                  (click)="submitPayment(c)"
                  style="margin-top: 6px;"
                >
                  Confirmar Pagamento de {{ (paymentAmountReals * 100) | centsCurrency }}
                </button>
              </section>

              <!-- 1.5 Dados do Pagador (Receita Saúde) -->
              <details class="clinical-section" style="border-top: 1px solid var(--line); padding-top: 14px; margin-top: 18px;">
                <summary style="cursor: pointer; color: var(--primary); font-weight: 600; font-size: 14px;">
                  Pagador para Recibo / Receita Saúde
                  @if (c.payerName || c.payerCpf) {
                    <span class="badge neutral" style="margin-left: 8px; font-size: 11px;">{{ c.payerName || 'Responsável' }}</span>
                  }
                </summary>
                <div style="margin-top: 14px;">
                  <label style="display: flex; align-items: center; gap: 8px; font-size: 13px; margin-bottom: 12px; cursor: pointer;">
                    <input type="checkbox" [(ngModel)]="payerIsPatient" (ngModelChange)="onPayerToggle($event)" />
                    Pagador é o próprio paciente
                  </label>
                  @if (!payerIsPatient) {
                    <div style="display: grid; grid-template-columns: 1.3fr 1fr; gap: 12px; margin-bottom: 12px;">
                      <label class="field" style="margin: 0;">
                        Nome do pagador
                        <input type="text" [(ngModel)]="payerName" placeholder="Nome completo" />
                      </label>
                      <label class="field" style="margin: 0;">
                        CPF do pagador
                        <input type="text" [(ngModel)]="payerCpf" placeholder="000.000.000-00" maxlength="14" />
                      </label>
                    </div>
                  }
                  <button type="button" class="button compact" [disabled]="isProcessing()" (click)="savePayer(c)">
                    Salvar pagador no recibo
                  </button>
                </div>
              </details>

              <!-- 2. Aplicar Desconto -->
              <details class="clinical-section" style="border-top: 1px solid var(--line); padding-top: 14px; margin-top: 18px;">
                <summary style="cursor: pointer; color: var(--primary); font-weight: 600; font-size: 14px;">
                  Aplicar desconto na cobrança
                </summary>
                <div style="margin-top: 14px;">
                  <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
                    <label class="field" style="margin: 0;">
                      Valor do Desconto *
                      <input type="number" step="0.01" min="0.01" [(ngModel)]="discountAmountReals" />
                    </label>

                    <label class="field" style="margin: 0;">
                      Tipo *
                      <select [(ngModel)]="discountMode">
                        <option value="FIXED">Valor Fixo (R$)</option>
                        <option value="PERCENTAGE">Percentual (%)</option>
                      </select>
                    </label>
                  </div>

                  <label class="field" style="margin-top: 12px;">
                    Justificativa do Desconto *
                    <input type="text" [(ngModel)]="discountReason" placeholder="Ex: Cortesia da direção, parceria..." />
                  </label>

                  <button
                    type="button"
                    class="button compact"
                    [disabled]="!discountAmountReals || !discountReason.trim() || isProcessing()"
                    (click)="submitDiscount(c)"
                  >
                    Aplicar Desconto
                  </button>
                </div>
              </details>

              <!-- 3. Cancelar Cobrança -->
              <details class="clinical-section" style="border-top: 1px solid var(--line); padding-top: 14px; margin-top: 18px;">
                <summary style="cursor: pointer; color: #ad3d3d; font-weight: 600; font-size: 14px;">
                  Cancelar cobrança
                </summary>
                <div style="margin-top: 14px;">
                  @if (getPaidCents(c) > 0) {
                    <div class="form-error" style="margin-bottom: 12px; font-size: 13px;">
                      Há recebimentos líquidos. Registre o estorno explicitamente antes de cancelar a cobrança.
                    </div>
                  } @else {
                    <label class="field">
                      Justificativa do cancelamento *
                      <textarea
                        [(ngModel)]="cancelReason"
                        rows="3"
                        placeholder="Informe obrigatoriamente a justificativa para o cancelamento desta cobrança..."
                      ></textarea>
                    </label>

                    <button
                      type="button"
                      class="button danger compact"
                      [disabled]="!cancelReason.trim() || isProcessing()"
                      (click)="submitCancel(c)"
                    >
                      Confirmar Cancelamento
                    </button>
                  }
                </div>
              </details>
            }

            <!-- 4. Estorno (se houver valor pago) -->
            @if (getPaidCents(c) > 0) {
              <details class="clinical-section" style="border-top: 1px solid var(--line); padding-top: 14px; margin-top: 18px;">
                <summary style="cursor: pointer; color: #ad3d3d; font-weight: 600; font-size: 14px;">
                  Registrar estorno
                </summary>
                <div style="margin-top: 14px;">
                  <p style="font-size: 13px; color: var(--muted); margin: 0 0 10px;">
                    Disponível para estorno: <strong>{{ getPaidCents(c) | centsCurrency }}</strong>
                  </p>

                  <div class="form-row">
                    <label class="field">
                      Valor do estorno (R$) *
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        [max]="getPaidCents(c) / 100"
                        [(ngModel)]="refundAmountReals"
                      />
                    </label>

                    <label class="field">
                      Justificativa do estorno *
                      <input type="text" [(ngModel)]="refundReason" placeholder="Ex: Devolução por desistência..." />
                    </label>
                  </div>

                  <button
                    type="button"
                    class="button danger compact"
                    [disabled]="!refundAmountReals || !refundReason.trim() || isProcessing()"
                    (click)="submitRefund(c)"
                  >
                    Confirmar Estorno
                  </button>
                </div>
              </details>
            }
          }

          <!-- Histórico de Pagamentos -->
          <section class="clinical-section" style="border-top: 1px solid var(--line); padding-top: 18px; margin-top: 24px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
              <h3 style="font-size: 15px; margin: 0;">Pagamentos Registrados</h3>
              @if (getPaidCents(c) > 0) {
                <button type="button" class="button compact" (click)="downloadReceipt(c)">
                  Emitir Recibo (PDF)
                </button>
              }
            </div>
            @if (c.payments && c.payments.length > 0) {
              <div class="table-scroll">
                <table class="patient-table">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Valor</th>
                      <th>Forma</th>
                      <th>Responsável</th>
                      <th>Observação</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (p of c.payments; track p.id) {
                      <tr>
                        <td>{{ (p.receivedAt || p.occurredAt) | date:'dd/MM/yyyy HH:mm' }}</td>
                        <td><strong>{{ p.amountCents | centsCurrency }}</strong></td>
                        <td>{{ getMethodLabel(p.method) }}</td>
                        <td>{{ formatActor(p.receivedBy || p.author) }}</td>
                        <td>{{ p.notes || p.note || '—' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <p class="time-muted" style="font-size: 13px;">Nenhum pagamento registrado.</p>
            }
          </section>

          <!-- Histórico de Descontos e Estornos -->
          @if ((c.discounts && c.discounts.length > 0) || (c.refunds && c.refunds.length > 0)) {
            <section class="clinical-section" style="border-top: 1px solid var(--line); padding-top: 18px; margin-top: 18px;">
              <h3 style="font-size: 15px; margin: 0 0 12px;">Descontos e Estornos</h3>
              @if (c.discounts && c.discounts.length > 0) {
                <div style="margin-bottom: 12px;">
                  <strong style="font-size: 13px;">Descontos aplicados:</strong>
                  <ul style="list-style: none; padding: 0; margin: 6px 0 0; font-size: 13px;">
                    @for (d of c.discounts; track d.id) {
                      <li style="padding: 4px 0;">
                        {{ d.amountCents | centsCurrency }} · {{ d.reason }} ({{ (d.appliedAt || d.occurredAt) | date:'dd/MM/yyyy HH:mm' }})
                      </li>
                    }
                  </ul>
                </div>
              }
              @if (c.refunds && c.refunds.length > 0) {
                <div>
                  <strong style="font-size: 13px; color: #ad3d3d;">Estornos realizados:</strong>
                  <ul style="list-style: none; padding: 0; margin: 6px 0 0; font-size: 13px;">
                    @for (r of c.refunds; track r.id) {
                      <li style="padding: 4px 0;">
                        {{ r.amountCents | centsCurrency }} · {{ r.reason }} ({{ (r.refundedAt || r.occurredAt) | date:'dd/MM/yyyy HH:mm' }})
                      </li>
                    }
                  </ul>
                </div>
              }
            </section>
          }
        </div>

        <div class="panel-footer" style="flex-wrap: wrap;">
          @if (getPaidCents(c) > 0) {
            <button
              type="button"
              id="btn-print-receipt"
              class="button"
              (click)="openReceiptPreview()"
            >
              <app-icon [name]="'printer'" [size]="16" />
              Imprimir Comprovante
            </button>
          }
          <button type="button" class="button" [class.full]="getPaidCents(c) === 0" (click)="close()">
            Fechar
          </button>
        </div>
      }
    </app-drawer>

    <!-- Prévia e Impressão de Comprovante de Pagamento -->
    @if (showReceiptPreview() && charge(); as rc) {
      <div id="finance-receipt-backdrop" class="modal-backdrop" style="z-index: 75;" (click)="closeReceiptPreview()">
        <div
          id="finance-receipt-print-root"
          class="modal-container"
          style="width: min(680px, 100%); background: #fff; overflow: hidden;"
          (click)="$event.stopPropagation()"
        >
          <div class="receipt-sheet-body" style="padding: 24px 26px; color: var(--ink); font-size: 13px; line-height: 1.55; flex: 1; min-height: 0; overflow-y: auto;">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid var(--primary); padding-bottom: 14px; margin-bottom: 18px; gap: 16px;">
              <div>
                <div style="font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: var(--muted);">
                  {{ clinicName() }}
                </div>
                <h3 style="margin: 4px 0 0; font-size: 20px; color: var(--primary-dark);">Comprovante de Pagamento</h3>
              </div>
              <div style="text-align: right;">
                <div style="font-size: 12px; color: var(--muted);">Cobrança #{{ rc.id.slice(0, 8) }}</div>
                <div style="font-size: 12px; color: var(--muted);">Emitido em: {{ receiptGeneratedAt | date:'dd/MM/yyyy HH:mm' }}</div>
              </div>
            </div>

            <div style="background: #f8faf8; border: 1px solid var(--line); border-radius: 8px; padding: 12px 14px; margin-bottom: 18px; display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 10px;">
              <div>
                <span style="display: block; font-size: 11px; color: var(--muted); text-transform: uppercase;">Paciente</span>
                <strong>{{ rc.patientName }}</strong>
              </div>
              <div>
                <span style="display: block; font-size: 11px; color: var(--muted); text-transform: uppercase;">Atendimento / Serviço</span>
                <strong>{{ rc.procedureName || rc.description || 'Consulta clínica' }}</strong>
              </div>
              @if (rc.doctorName) {
                <div>
                  <span style="display: block; font-size: 11px; color: var(--muted); text-transform: uppercase;">Profissional</span>
                  <strong>{{ rc.doctorName }}</strong>
                </div>
              }
            </div>

            <div class="finance-values" style="margin: 0 0 18px;">
              <div>
                <span>Bruto</span>
                <strong>{{ getGrossCents(rc) | centsCurrency }}</strong>
              </div>
              <div>
                <span>Desconto</span>
                <strong>{{ getDiscountCents(rc) | centsCurrency }}</strong>
              </div>
              <div>
                <span>Líquido</span>
                <strong>{{ getNetCents(rc) | centsCurrency }}</strong>
              </div>
              <div>
                <span>Total Pago</span>
                <strong style="color: var(--primary);">{{ getPaidCents(rc) | centsCurrency }}</strong>
              </div>
              <div>
                <span>Saldo Restante</span>
                <strong>{{ getRemainingCents(rc) | centsCurrency }}</strong>
              </div>
            </div>

            @if (rc.payments && rc.payments.length > 0) {
              <div style="margin-bottom: 16px;">
                <strong style="display: block; font-size: 13px; margin-bottom: 8px;">Detalhamento dos Pagamentos</strong>
                <table class="patient-table receipt-payments-table" style="border: 1px solid var(--line);">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Forma</th>
                      <th>Valor</th>
                      <th>Observação</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (p of rc.payments; track p.id) {
                      <tr>
                        <td>{{ (p.receivedAt || p.occurredAt) | date:'dd/MM/yyyy HH:mm' }}</td>
                        <td>{{ getMethodLabel(p.method) }}</td>
                        <td><strong>{{ p.amountCents | centsCurrency }}</strong></td>
                        <td>{{ p.notes || p.note || '—' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }

            <div style="border-top: 1px solid var(--line); padding-top: 12px; font-size: 12px; color: var(--muted);">
              Recebimento registrado no módulo financeiro da clínica · {{ getStatusLabel(rc.status) }}.
            </div>
          </div>

          <div class="panel-footer no-print" style="flex-shrink: 0;">
            <button type="button" class="button" (click)="closeReceiptPreview()">
              Fechar
            </button>
            <button type="button" class="button primary" (click)="printReceipt()">
              <app-icon [name]="'printer'" [size]="16" />
              Imprimir / Salvar PDF
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class ChargeDetailModalComponent {
  private readonly financeService = inject(FinanceService);
  private readonly clinicContext = inject(ClinicContextService, { optional: true });
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly isOpen = input<boolean>(false);
  readonly charge = input<ChargeResponseDto | null>(null);

  readonly updated = output<ChargeResponseDto>();
  readonly closed = output<void>();

  readonly isProcessing = signal<boolean>(false);
  readonly showReceiptPreview = signal<boolean>(false);
  receiptGeneratedAt = new Date().toISOString();

  paymentAmountReals: number = 0;
  paymentMethod: PaymentMethod = 'PIX';
  paymentNote: string = '';

  discountAmountReals: number = 0;
  discountMode: 'FIXED' | 'PERCENTAGE' = 'FIXED';
  discountReason: string = '';

  cancelReason: string = '';

  refundAmountReals: number = 0;
  refundReason: string = '';

  payerIsPatient: boolean = true;
  payerName: string = '';
  payerCpf: string = '';

  constructor() {
    effect(() => {
      const c = this.charge();
      if (c) {
        this.paymentAmountReals = this.getRemainingCents(c) / 100;
        this.paymentMethod = 'PIX';
        this.paymentNote = '';
        this.discountAmountReals = 0;
        this.discountMode = 'FIXED';
        this.discountReason = '';
        this.cancelReason = '';
        this.refundAmountReals = 0;
        this.refundReason = '';
        this.payerIsPatient = !c.payerName && !c.payerCpf;
        this.payerName = c.payerName || '';
        this.payerCpf = c.payerCpf || '';
        this.showReceiptPreview.set(false);
      }
    });
  }

  clinicName(): string {
    return (
      this.clinicContext?.clinic()?.name ||
      this.clinicContext?.clinic()?.tradeName ||
      'AppClin Clínica Médica'
    );
  }

  openReceiptPreview(): void {
    this.receiptGeneratedAt = new Date().toISOString();
    this.showReceiptPreview.set(true);
  }

  closeReceiptPreview(): void {
    this.showReceiptPreview.set(false);
  }

  printReceipt(): void {
    window.print();
  }

  canPerformFinanceActions(): boolean {
    return !this.auth.isDoctor();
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
    if (c.status === 'CANCELLED') return 0;
    return c.remainingCents ?? c.remainingAmountCents ?? 0;
  }

  getStatusLabel(status: any): string {
    return CHARGE_STATUS_LABELS[status as keyof typeof CHARGE_STATUS_LABELS] || status;
  }

  getMethodLabel(method: PaymentMethod): string {
    return PAYMENT_METHOD_LABELS[method] || method;
  }

  openPatientProfile(patientId: string): void {
    this.close();
    this.router.navigate(['/pacientes'], { queryParams: { id: patientId } });
  }

  close(): void {
    this.showReceiptPreview.set(false);
    this.closed.emit();
  }

  submitPayment(c: ChargeResponseDto): void {
    const amountCents = Math.round(this.paymentAmountReals * 100);
    const remaining = this.getRemainingCents(c);
    if (amountCents <= 0 || amountCents > remaining) {
      this.toast.show('Valor de pagamento inválido.');
      return;
    }

    this.isProcessing.set(true);
    this.financeService.addPayment(c.id, {
      amountCents,
      method: this.paymentMethod,
      notes: this.paymentNote.trim() || undefined,
      version: c.version
    }).subscribe({
      next: (updatedCharge) => {
        this.isProcessing.set(false);
        this.toast.show('Pagamento registrado com sucesso!');
        this.updated.emit(updatedCharge);
      },
      error: (err) => {
        this.isProcessing.set(false);
        if (err?.status !== 422) {
          this.toast.show(err.error?.detail || 'Erro ao registrar pagamento.');
        }
      }
    });
  }

  submitDiscount(c: ChargeResponseDto): void {
    const amountCents = Math.round(this.discountAmountReals * 100);
    if (amountCents <= 0 || !this.discountReason.trim()) {
      this.toast.show('Informe o valor e a justificativa do desconto.');
      return;
    }

    this.isProcessing.set(true);
    this.financeService.applyDiscount(c.id, {
      amountCents,
      mode: this.discountMode,
      reason: this.discountReason.trim(),
      version: c.version
    }).subscribe({
      next: (updatedCharge) => {
        this.isProcessing.set(false);
        this.toast.show('Desconto aplicado com sucesso!');
        this.updated.emit(updatedCharge);
      },
      error: (err) => {
        this.isProcessing.set(false);
        if (err?.status !== 422) {
          this.toast.show(err.error?.detail || 'Erro ao aplicar desconto.');
        }
      }
    });
  }

  async submitCancel(c: ChargeResponseDto): Promise<void> {
    if (this.getPaidCents(c) > 0) {
      this.toast.show('Há recebimentos líquidos. Registre o estorno explicitamente antes de cancelar a cobrança.');
      return;
    }
    if (!this.cancelReason.trim()) {
      this.toast.show('Informe a justificativa do cancelamento.');
      return;
    }
    const confirmed = await this.dialog.confirm({
      title: 'Cancelar cobrança?',
      message: 'Confirmar o cancelamento desta cobrança? A operação será registrada na auditoria.',
      confirmText: 'Cancelar cobrança',
      danger: true
    });
    if (!confirmed) {
      return;
    }

    this.isProcessing.set(true);
    this.financeService.cancelCharge(c.id, this.cancelReason.trim()).subscribe({
      next: (updatedCharge) => {
        this.isProcessing.set(false);
        this.toast.show('Cobrança cancelada com sucesso.');
        this.updated.emit(updatedCharge);
      },
      error: (err) => {
        this.isProcessing.set(false);
        if (err?.status !== 422) {
          this.toast.show(err.error?.detail || 'Erro ao cancelar cobrança.');
        }
      }
    });
  }

  async submitRefund(c: ChargeResponseDto): Promise<void> {
    const amountCents = Math.round(this.refundAmountReals * 100);
    const paid = this.getPaidCents(c);
    if (amountCents <= 0 || amountCents > paid || !this.refundReason.trim()) {
      this.toast.show('Informe um valor válido e a justificativa do estorno.');
      return;
    }
    const confirmed = await this.dialog.confirm({
      title: 'Confirmar estorno?',
      message: `Confirmar estorno no valor de R$ ${(amountCents / 100).toFixed(2)}?`,
      confirmText: 'Confirmar estorno',
      danger: true
    });
    if (!confirmed) {
      return;
    }

    this.isProcessing.set(true);
    this.financeService.addRefund(c.id, {
      amountCents,
      reason: this.refundReason.trim(),
      version: c.version
    }).subscribe({
      next: (updatedCharge) => {
        this.isProcessing.set(false);
        this.toast.show('Estorno registrado com sucesso.');
        this.updated.emit(updatedCharge);
      },
      error: (err) => {
        this.isProcessing.set(false);
        if (err?.status !== 422) {
          this.toast.show(err.error?.detail || 'Erro ao registrar estorno.');
        }
      }
    });
  }

  formatActor(actor?: string | null): string {
    if (!actor) return 'Operador';
    const norm = actor.trim().toLowerCase();
    if (norm === 'system' || norm === 'sistema') return 'Sistema';
    return actor;
  }

  onPayerToggle(isPatient: boolean): void {
    if (isPatient) {
      this.payerName = '';
      this.payerCpf = '';
    }
  }

  savePayer(c: ChargeResponseDto): void {
    this.isProcessing.set(true);
    this.financeService.updateChargePayer(c.id, {
      payerName: this.payerIsPatient ? null : (this.payerName.trim() || null),
      payerCpf: this.payerIsPatient ? null : (this.payerCpf.trim() || null)
    }).subscribe({
      next: (updated) => {
        this.isProcessing.set(false);
        this.updated.emit(updated);
        this.toast.show('Dados do pagador atualizados.');
      },
      error: (err) => {
        this.isProcessing.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao atualizar pagador.');
      }
    });
  }

  downloadReceipt(c: ChargeResponseDto): void {
    this.financeService.downloadChargeReceiptPdf(c.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `recibo-${c.id}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao gerar recibo.')
    });
  }
}
