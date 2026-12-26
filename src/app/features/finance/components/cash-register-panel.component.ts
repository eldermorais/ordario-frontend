import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { catchError, forkJoin, of } from 'rxjs';
import { FinanceService } from '../services/finance.service';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { CentsCurrencyPipe } from '../../../shared/pipes/cents-currency.pipe';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { DrawerComponent } from '../../../shared/components/drawer/drawer.component';
import {
  CashRegisterMovementType,
  CashRegisterResponseDto
} from '../../../models/finance.models';

@Component({
  selector: 'app-cash-register-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, CentsCurrencyPipe, IconComponent, DrawerComponent],
  styles: [`
    .cash-grid-2 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 18px;
      margin-bottom: 24px;
    }
    .cash-card {
      background: #fff;
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 20px;
    }
    .cash-card h3 {
      margin: 0 0 12px;
      font-size: 16px;
    }
    .cash-summary-list {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 10px;
      margin-top: 12px;
    }
    .cash-summary-item {
      background: #f8faf9;
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 10px 12px;
    }
    .cash-summary-item span {
      display: block;
      font-size: 12px;
      color: var(--muted);
    }
    .cash-summary-item strong {
      display: block;
      font-size: 15px;
      margin-top: 4px;
      color: var(--ink);
    }
    .cash-diff-ok {
      color: #166534;
      font-weight: 700;
    }
    .cash-diff-warn {
      color: #b45309;
      font-weight: 700;
    }
    .cash-diff-bad {
      color: #ad3d3d;
      font-weight: 700;
    }
  `],
  template: `
    @if (isLoading()) {
      <section class="patients-card">
        <div class="patient-state" role="status">
          <div class="spinner"></div>
          <h2>Carregando caixa diário...</h2>
        </div>
      </section>
    } @else {
      @if (currentRegister(); as reg) {
        <!-- Caixa Aberto -->
        <section class="cash-card" style="margin-bottom: 20px;" id="cash-register-active-card">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap;">
            <div>
              <span class="badge status-1">Caixa Aberto</span>
              <h2 style="margin: 8px 0 4px; font-size: 20px;">
                {{ reg.unitName }} · Operador: {{ reg.operatorName }}
              </h2>
              <small style="color: var(--muted);">
                Aberto em {{ reg.openedAt | date:'dd/MM/yyyy HH:mm' }}
              </small>
            </div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <button type="button" class="button compact" (click)="isMovementDrawerOpen.set(true)">
                Movimentação Manual
              </button>
              <button type="button" class="button primary compact" (click)="isCloseDrawerOpen.set(true)">
                Fechar Caixa
              </button>
              <button type="button" class="button compact" (click)="loadData()">
                <app-icon name="refresh" [size]="15" />
                Atualizar
              </button>
            </div>
          </div>

          <div class="finance-metrics" style="margin-top: 18px; margin-bottom: 12px;">
            <div>
              <span>Saldo Inicial</span>
              <strong>{{ reg.openingBalanceCents | centsCurrency }}</strong>
            </div>
            <div>
              <span>Dinheiro Recebido</span>
              <strong>{{ reg.cashPaymentsCents | centsCurrency }}</strong>
            </div>
            <div>
              <span>Total Recebido (Todos os Meios)</span>
              <strong>{{ reg.totalPaymentsCents | centsCurrency }}</strong>
            </div>
            <div>
              <span>Esperado em Espécie</span>
              <strong id="cash-expected-amount">{{ reg.expectedCashCents | centsCurrency }}</strong>
            </div>
          </div>

          <div class="cash-summary-list">
            <div class="cash-summary-item">
              <span>PIX</span>
              <strong>{{ reg.pixPaymentsCents | centsCurrency }}</strong>
            </div>
            <div class="cash-summary-item">
              <span>Cartão de Débito</span>
              <strong>{{ reg.debitCardPaymentsCents | centsCurrency }}</strong>
            </div>
            <div class="cash-summary-item">
              <span>Cartão de Crédito</span>
              <strong>{{ reg.creditCardPaymentsCents | centsCurrency }}</strong>
            </div>
            <div class="cash-summary-item">
              <span>Transferência / Outros</span>
              <strong>{{ (reg.bankTransferPaymentsCents + reg.otherPaymentsCents) | centsCurrency }}</strong>
            </div>
            <div class="cash-summary-item">
              <span>Suprimentos (+)</span>
              <strong>{{ reg.suppliesCents | centsCurrency }}</strong>
            </div>
            <div class="cash-summary-item">
              <span>Sangrias (-)</span>
              <strong>{{ reg.withdrawalsCents | centsCurrency }}</strong>
            </div>
            <div class="cash-summary-item">
              <span>Estornos (-)</span>
              <strong>{{ reg.refundsCents | centsCurrency }}</strong>
            </div>
          </div>
        </section>

        <!-- Movimentações do turno (quando houver) -->
        @if (reg.movements.length > 0) {
          <section class="cash-card" style="margin-bottom: 20px;">
            <h3>Movimentações do turno</h3>
            <div style="display: flex; flex-direction: column; gap: 8px;">
              @for (mov of reg.movements; track mov.id) {
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 13px; padding-bottom: 6px; border-bottom: 1px solid #eef2ef;">
                  <div>
                    <strong>{{ mov.movementType === 'SUPPLY' ? 'Suprimento (+)' : 'Sangria (-)' }}</strong>
                    <span> · {{ mov.reason }}</span>
                    <small style="display: block; color: var(--muted);">
                      {{ mov.authorName }} · {{ mov.occurredAt | date:'dd/MM HH:mm' }}
                    </small>
                  </div>
                  <strong [class.cash-diff-ok]="mov.movementType === 'SUPPLY'" [class.cash-diff-bad]="mov.movementType === 'WITHDRAWAL'">
                    {{ (mov.movementType === 'SUPPLY' ? mov.amountCents : -mov.amountCents) | centsCurrency }}
                  </strong>
                </div>
              }
            </div>
          </section>
        }

        <app-drawer
          [isOpen]="isMovementDrawerOpen()"
          title="Movimentação Manual (Suprimento / Sangria)"
          kicker="CAIXA DIÁRIO"
          width="480px"
          (closed)="isMovementDrawerOpen.set(false)"
        >
          <div class="panel-body">
            <form (ngSubmit)="submitMovement(reg)" style="display: flex; flex-direction: column; gap: 12px;">
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                <label class="field" for="cash-movement-type" style="margin: 0;">
                  Tipo *
                  <select id="cash-movement-type" name="movementType" [(ngModel)]="movementType" [disabled]="isSubmittingMovement()">
                    <option value="SUPPLY">Suprimento (+)</option>
                    <option value="WITHDRAWAL">Sangria (-)</option>
                  </select>
                </label>
                <label class="field" for="cash-movement-amount" style="margin: 0;">
                  Valor (R$) *
                  <input
                    id="cash-movement-amount"
                    name="movementAmount"
                    type="text"
                    [(ngModel)]="movementAmountText"
                    placeholder="50,00"
                    [disabled]="isSubmittingMovement()"
                  />
                </label>
              </div>
              <label class="field" for="cash-movement-reason" style="margin: 0;">
                Motivo *
                <input
                  id="cash-movement-reason"
                  name="movementReason"
                  type="text"
                  maxlength="300"
                  [(ngModel)]="movementReason"
                  placeholder="Ex: Reforço de troco / Depósito bancário"
                  [disabled]="isSubmittingMovement()"
                />
              </label>
              <div class="panel-footer" style="margin-top: 8px; padding: 0; border: 0; display: flex; gap: 10px; justify-content: flex-end;">
                <button type="button" class="button" (click)="isMovementDrawerOpen.set(false)">Cancelar</button>
                <button
                  type="submit"
                  id="btn-add-cash-movement"
                  class="button primary"
                  [disabled]="isSubmittingMovement() || !movementReason.trim() || parseBrlToCents(movementAmountText) <= 0"
                >
                  {{ isSubmittingMovement() ? 'Registrando...' : 'Registrar movimentação' }}
                </button>
              </div>
            </form>
          </div>
        </app-drawer>

        <app-drawer
          [isOpen]="isCloseDrawerOpen()"
          title="Fechamento e Conferência do Caixa"
          kicker="CAIXA DIÁRIO"
          width="500px"
          (closed)="isCloseDrawerOpen.set(false)"
        >
          <div class="panel-body">
            <p style="margin: 0 0 12px; font-size: 13px; color: var(--muted);">
              Conte o valor físico em gaveta e informe abaixo. Após o fechamento, o caixa torna-se imutável.
            </p>
            <form (ngSubmit)="submitClose(reg)" style="display: flex; flex-direction: column; gap: 12px;">
              <label class="field" for="cash-counted-amount" style="margin: 0;">
                Valor conferido em espécie (R$) *
                <input
                  id="cash-counted-amount"
                  name="countedAmount"
                  type="text"
                  [(ngModel)]="countedAmountText"
                  placeholder="0,00"
                  [disabled]="isClosing()"
                />
              </label>

              <div style="background: #f8faf9; border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; font-size: 13px; display: flex; justify-content: space-between; align-items: center;">
                <span>Diferença prevista:</span>
                <strong
                  [class.cash-diff-ok]="previewDifferenceCents() === 0"
                  [class.cash-diff-warn]="previewDifferenceCents() > 0"
                  [class.cash-diff-bad]="previewDifferenceCents() < 0"
                >
                  {{ previewDifferenceCents() | centsCurrency }}
                  ({{ previewDifferenceCents() === 0 ? 'Batido' : (previewDifferenceCents() > 0 ? 'Sobra' : 'Falta') }})
                </strong>
              </div>

              <label class="field" for="cash-closing-note" style="margin: 0;">
                Observação de fechamento (opcional)
                <textarea
                  id="cash-closing-note"
                  name="closingNote"
                  rows="2"
                  maxlength="500"
                  [(ngModel)]="closingNote"
                  placeholder="Ex: Conferido sem divergências..."
                  [disabled]="isClosing()"
                ></textarea>
              </label>

              <div class="panel-footer" style="margin-top: 8px; padding: 0; border: 0; display: flex; gap: 10px; justify-content: flex-end;">
                <button type="button" class="button" (click)="isCloseDrawerOpen.set(false)">Cancelar</button>
                <button
                  type="submit"
                  id="btn-close-cash-register"
                  class="button primary"
                  [disabled]="isClosing() || parseBrlToCents(countedAmountText) < 0"
                >
                  {{ isClosing() ? 'Fechando...' : 'Fechar caixa' }}
                </button>
              </div>
            </form>
          </div>
        </app-drawer>
      } @else {
        <!-- Sem Caixa Aberto -->
        <section class="cash-card" style="margin-bottom: 24px;" id="cash-register-open-card">
          <h3>Abrir Caixa Diário</h3>
          <p style="margin: 0 0 14px; font-size: 13px; color: var(--muted);">
            Inicie sua sessão de caixa nesta unidade para vincular automaticamente recebimentos e estornos do turno.
          </p>
          <form (ngSubmit)="submitOpen()" style="display: flex; gap: 12px; align-items: flex-end; flex-wrap: wrap;">
            <label class="field" for="cash-opening-amount" style="margin: 0; min-width: 220px;">
              Saldo inicial em espécie (R$) *
              <input
                id="cash-opening-amount"
                name="openingAmount"
                type="text"
                [(ngModel)]="openingAmountText"
                placeholder="0,00"
                [disabled]="isOpening()"
              />
            </label>
            <button
              type="submit"
              id="btn-open-cash-register"
              class="button primary"
              [disabled]="isOpening()"
            >
              {{ isOpening() ? 'Abrindo...' : 'Abrir caixa' }}
            </button>
          </form>
        </section>
      }

      <!-- Histórico de Caixas -->
      <section class="patients-card">
        <div style="padding: 16px 20px; border-bottom: 1px solid var(--line); display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap;">
          <h3 style="margin: 0; font-size: 16px;">Histórico de Caixas Diários</h3>
          <small style="color: var(--muted);">{{ history().length }} {{ history().length === 1 ? 'registro' : 'registros' }}</small>
        </div>

        @if (history().length === 0) {
          <div class="patient-state">
            <app-icon name="wallet" [size]="36" />
            <h2>Nenhum caixa registrado</h2>
            <p>Abra um caixa acima para iniciar o controle diário.</p>
          </div>
        } @else {
          <div class="table-scroll">
            <table class="patient-table finance-table">
              <thead>
                <tr>
                  <th scope="col">Abertura / Fechamento</th>
                  <th scope="col">Operador / Unidade</th>
                  <th scope="col">Recebido Total</th>
                  <th scope="col">Esperado Espécie</th>
                  <th scope="col">Conferido</th>
                  <th scope="col">Diferença</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                @for (item of history(); track item.id) {
                  <tr>
                    <td>
                      <strong>{{ item.openedAt | date:'dd/MM/yyyy HH:mm' }}</strong>
                      <small>{{ item.closedAt ? ('Fechado em ' + (item.closedAt | date:'dd/MM HH:mm')) : 'Em andamento' }}</small>
                    </td>
                    <td>
                      {{ item.operatorName }}
                      <small>{{ item.unitName }}</small>
                    </td>
                    <td><strong>{{ item.totalPaymentsCents | centsCurrency }}</strong></td>
                    <td>{{ item.expectedCashCents | centsCurrency }}</td>
                    <td>
                      @if (item.countedCashCents != null) {
                        {{ item.countedCashCents | centsCurrency }}
                      } @else {
                        <span>—</span>
                      }
                    </td>
                    <td>
                      @if (item.differenceCents != null) {
                        <span
                          [class.cash-diff-ok]="item.differenceCents === 0"
                          [class.cash-diff-warn]="item.differenceCents > 0"
                          [class.cash-diff-bad]="item.differenceCents < 0"
                        >
                          {{ item.differenceCents | centsCurrency }}
                        </span>
                      } @else {
                        <span>—</span>
                      }
                    </td>
                    <td>
                      <span class="badge" [class.status-1]="item.status === 'OPEN'" [class.gray]="item.status === 'CLOSED'">
                        {{ item.status === 'OPEN' ? 'Aberto' : 'Fechado' }}
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    }
  `
})
export class CashRegisterPanelComponent {
  readonly unitId = input<string | null>(null);

  private readonly financeService = inject(FinanceService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);

  readonly isLoading = signal<boolean>(true);
  readonly currentRegister = signal<CashRegisterResponseDto | null>(null);
  readonly history = signal<CashRegisterResponseDto[]>([]);

  readonly isOpening = signal<boolean>(false);
  readonly isSubmittingMovement = signal<boolean>(false);
  readonly isClosing = signal<boolean>(false);
  readonly isMovementDrawerOpen = signal<boolean>(false);
  readonly isCloseDrawerOpen = signal<boolean>(false);

  openingAmountText = '0,00';
  movementType: CashRegisterMovementType = 'SUPPLY';
  movementAmountText = '';
  movementReason = '';
  countedAmountText = '0,00';
  closingNote = '';

  readonly previewDifferenceCents = computed(() => {
    const reg = this.currentRegister();
    if (!reg) return 0;
    const counted = this.parseBrlToCents(this.countedAmountText);
    return counted - (reg.expectedCashCents || 0);
  });

  constructor() {
    effect(() => {
      this.unitId();
      this.loadData();
    });
  }

  loadData(): void {
    const uid = this.unitId() || undefined;
    this.isLoading.set(true);
    forkJoin({
      current: this.financeService.getCurrentCashRegister(uid).pipe(catchError(() => of(null))),
      history: this.financeService.listCashRegisters(uid).pipe(catchError(() => of([])))
    }).subscribe({
      next: ({ current, history }) => {
        this.currentRegister.set(current);
        this.history.set(history || []);
        if (current) {
          this.countedAmountText = this.formatCentsInput(current.expectedCashCents);
        }
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  submitOpen(): void {
    if (this.isOpening()) return;
    const openingBalanceCents = Math.max(0, this.parseBrlToCents(this.openingAmountText));
    this.isOpening.set(true);
    this.financeService.openCashRegister({
      unitId: this.unitId() || undefined,
      openingBalanceCents
    }).subscribe({
      next: (opened) => {
        this.isOpening.set(false);
        this.currentRegister.set(opened);
        this.history.update(prev => [opened, ...prev.filter(item => item.id !== opened.id)]);
        this.countedAmountText = this.formatCentsInput(opened.expectedCashCents);
        this.toast.success('Caixa aberto com sucesso.');
      },
      error: (err) => {
        this.isOpening.set(false);
        this.toast.error(err.error?.detail || 'Não foi possível abrir o caixa.');
      }
    });
  }

  submitMovement(reg: CashRegisterResponseDto): void {
    if (this.isSubmittingMovement()) return;
    const amountCents = this.parseBrlToCents(this.movementAmountText);
    const reason = this.movementReason.trim();
    if (amountCents <= 0 || !reason) return;

    this.isSubmittingMovement.set(true);
    this.financeService.addCashRegisterMovement(reg.id, {
      movementType: this.movementType,
      amountCents,
      reason
    }).subscribe({
      next: (updated) => {
        this.isSubmittingMovement.set(false);
        this.currentRegister.set(updated);
        this.history.update(prev => prev.map(item => item.id === updated.id ? updated : item));
        this.countedAmountText = this.formatCentsInput(updated.expectedCashCents);
        this.movementAmountText = '';
        this.movementReason = '';
        this.isMovementDrawerOpen.set(false);
        this.toast.success('Movimentação registrada no caixa.');
      },
      error: (err) => {
        this.isSubmittingMovement.set(false);
        this.toast.error(err.error?.detail || 'Erro ao registrar movimentação.');
      }
    });
  }

  async submitClose(reg: CashRegisterResponseDto): Promise<void> {
    if (this.isClosing()) return;
    const countedCashCents = Math.max(0, this.parseBrlToCents(this.countedAmountText));
    const diff = countedCashCents - (reg.expectedCashCents || 0);
    const diffFormatted = (diff / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    const ok = await this.dialog.confirm({
      title: 'Fechar caixa diário?',
      message: `Valor esperado em espécie: ${(reg.expectedCashCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}. Diferença apurada: ${diffFormatted}. Após o fechamento, o caixa não poderá ser alterado.`,
      confirmText: 'Confirmar fechamento',
      danger: diff !== 0
    });
    if (!ok) return;

    this.isClosing.set(true);
    this.financeService.closeCashRegister(reg.id, {
      countedCashCents,
      closingNote: this.closingNote.trim() || undefined
    }).subscribe({
      next: (closed) => {
        this.isClosing.set(false);
        this.closingNote = '';
        this.isCloseDrawerOpen.set(false);
        this.currentRegister.set(null);
        this.history.update(prev => {
          const exists = prev.some(item => item.id === closed.id);
          return exists ? prev.map(item => item.id === closed.id ? closed : item) : [closed, ...prev];
        });
        this.toast.success('Caixa fechado e auditado com sucesso.');
      },
      error: (err) => {
        this.isClosing.set(false);
        this.toast.error(err.error?.detail || 'Erro ao fechar caixa.');
      }
    });
  }

  parseBrlToCents(raw: string): number {
    if (!raw) return 0;
    const cleaned = raw.replace(/\s+/g, '').replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
    const num = Number(cleaned);
    if (!Number.isFinite(num) || num < 0) return 0;
    return Math.round(num * 100);
  }

  private formatCentsInput(cents?: number | null): string {
    const val = (cents ?? 0) / 100;
    return val.toFixed(2).replace('.', ',');
  }
}
