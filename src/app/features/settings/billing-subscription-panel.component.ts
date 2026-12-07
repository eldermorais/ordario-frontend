import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogService } from '../../core/services/dialog.service';
import { ToastService } from '../../core/services/toast.service';
import { CentsCurrencyPipe } from '../../shared/pipes/cents-currency.pipe';

export type BillingPlanCode = 'TRIAL' | 'STARTER' | 'ESSENCIAL' | 'PRO' | 'ESCALA' | 'ENTERPRISE';
export type SubscriptionBillingCycle = 'MONTHLY' | 'YEARLY';
export type SubscriptionBillingType = 'UNDEFINED' | 'PIX' | 'BOLETO' | 'CREDIT_CARD';
export type SubscriptionStatus = 'PENDING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED';

export interface PlanCatalogItemDto {
  code: BillingPlanCode;
  name: string;
  tagline: string;
  monthlyPriceCents: number;
  annualMonthlyPriceCents: number;
  annualTotalCents: number;
  maxUnits: number;
  maxUsers: number;
  whiteLabelEnabled: boolean;
  featured: boolean;
  customPricing: boolean;
  features: string[];
}

export interface SubscriptionSummaryDto {
  id: string;
  planCode: BillingPlanCode;
  billingCycle: SubscriptionBillingCycle;
  billingType: SubscriptionBillingType;
  status: SubscriptionStatus;
  priceCents: number;
  asaasSubscriptionId: string | null;
  latestInvoiceUrl: string | null;
  nextDueDate: string | null;
  currentPeriodEnd: string | null;
  overdueSince: string | null;
  graceUntil: string | null;
}

export interface BillingInvoiceDto {
  id: string;
  status: string;
  valueCents: number;
  dueDate: string | null;
  paymentDate: string | null;
  billingType: string;
  invoiceUrl: string | null;
  bankSlipUrl: string | null;
  description: string | null;
}

export interface BillingSubscriptionOverviewDto {
  gatewayConfigured: boolean;
  environment: string;
  currentPlanCode: BillingPlanCode;
  clinicStatus: 'TRIAL' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
  clinicCnpj: string | null;
  clinicEmail: string | null;
  clinicPhone: string | null;
  trialEndsAt: string | null;
  trialDaysRemaining: number;
  maxUnits: number;
  maxUsers: number;
  currentUnits: number;
  currentUsers: number;
  subscription: SubscriptionSummaryDto | null;
  availablePlans: PlanCatalogItemDto[];
}

@Component({
  selector: 'app-billing-subscription-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, CentsCurrencyPipe],
  template: `
    <div class="billing-stack">
      @if (loading()) {
        <section class="settings-card"><p>Carregando informações do plano e assinatura...</p></section>
      } @else if (overview(); as ov) {
        @if (!ov.gatewayConfigured) {
          <div class="billing-notice warn">
            <strong>Gateway Asaas aguardando configuração no servidor</strong>
            <p>Defina <code>ASAAS_API_KEY</code> e <code>ASAAS_WEBHOOK_TOKEN</code> nas variáveis de ambiente para habilitar assinaturas online.</p>
          </div>
        }

        @if (ov.subscription?.status === 'PAST_DUE') {
          <div class="billing-notice err">
            <strong>Fatura em atraso — regularize para manter sua clínica ativa</strong>
            <p>
              Identificamos uma pendência na sua assinatura. Você ainda tem acesso normalmente durante o período de carência
              @if (ov.subscription?.graceUntil) {
                (até {{ ov.subscription!.graceUntil | date:'dd/MM/yyyy' }}).
              }
            </p>
          </div>
        }

        <!-- Resumo do Plano Atual -->
        <section class="settings-card">
          <div class="card-header-row">
            <div>
              <h2>Meu Plano &amp; Assinatura (Asaas)</h2>
              <p class="section-desc">
                Gerencie o plano da clínica, forma de pagamento (PIX, Cartão ou Boleto) e acompanhe suas faturas.
              </p>
            </div>
            <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
              <span class="badge" [class.status-1]="ov.clinicStatus === 'ACTIVE'" [class.status-2]="ov.clinicStatus === 'TRIAL'" [class.status-4]="ov.clinicStatus === 'SUSPENDED'">
                {{ statusLabel(ov) }}
              </span>
              @if (ov.subscription?.latestInvoiceUrl) {
                <a
                  class="button primary compact"
                  id="btn-open-asaas-invoice"
                  [href]="ov.subscription!.latestInvoiceUrl!"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Abrir Fatura / Pagar no Asaas
                </a>
              }
            </div>
          </div>

          <div class="billing-summary-grid">
            <div class="billing-kpi">
              <small>PLANO ATUAL</small>
              <strong>{{ ov.currentPlanCode }}</strong>
              @if (ov.clinicStatus === 'TRIAL') {
                <span>{{ ov.trialDaysRemaining }} dia(s) restante(s) de teste grátis</span>
              } @else if (ov.subscription) {
                <span>{{ ov.subscription.billingCycle === 'YEARLY' ? 'Ciclo Anual' : 'Ciclo Mensal' }} · {{ subscriptionStatusLabel(ov.subscription.status) }}</span>
              }
            </div>

            <div class="billing-kpi">
              <small>UNIDADES</small>
              <strong>{{ ov.currentUnits }} / {{ ov.maxUnits >= 999 ? 'Ilimitado' : ov.maxUnits }}</strong>
              <span>Unidades operacionais em uso</span>
            </div>

            <div class="billing-kpi">
              <small>USUÁRIOS</small>
              <strong>{{ ov.currentUsers }} / {{ ov.maxUsers >= 999 ? 'Ilimitado' : ov.maxUsers }}</strong>
              <span>Equipe cadastrada na clínica</span>
            </div>
          </div>

          <!-- Dados de Faturamento & Ciclo -->
          <div class="billing-controls-box">
            <div class="billing-cycle-toggle" role="group" aria-label="Ciclo de cobrança">
              <button
                type="button"
                class="button compact"
                [class.primary]="billingCycle() === 'MONTHLY'"
                [class.secondary]="billingCycle() !== 'MONTHLY'"
                id="btn-cycle-monthly"
                (click)="billingCycle.set('MONTHLY')"
              >
                Mensal
              </button>
              <button
                type="button"
                class="button compact"
                [class.primary]="billingCycle() === 'YEARLY'"
                [class.secondary]="billingCycle() !== 'YEARLY'"
                id="btn-cycle-yearly"
                (click)="billingCycle.set('YEARLY')"
              >
                Anual (-20%)
              </button>
            </div>

            <label class="field" style="margin: 0; min-width: 210px;">
              Forma de pagamento
              <select id="billing-type-select" [ngModel]="billingType()" (ngModelChange)="billingType.set($event)">
                <option value="UNDEFINED">Escolher na fatura (PIX / Cartão / Boleto)</option>
                <option value="PIX">PIX recorrente</option>
                <option value="CREDIT_CARD">Cartão de Crédito</option>
                <option value="BOLETO">Boleto Bancário</option>
              </select>
            </label>

            <label class="field" style="margin: 0; min-width: 200px;">
              CNPJ ou CPF de faturamento
              <input
                id="billing-cpf-cnpj"
                type="text"
                placeholder="00.000.000/0001-00"
                [ngModel]="cpfCnpj()"
                (ngModelChange)="cpfCnpj.set($event)"
              />
            </label>
          </div>
        </section>

        <!-- Planos Disponíveis -->
        <section class="billing-plans-grid">
          @for (plan of ov.availablePlans; track plan.code) {
            <article class="settings-card billing-plan-card" [class.is-featured]="plan.featured" [class.is-current]="ov.currentPlanCode === plan.code">
              <div class="plan-head">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                  <h3>{{ plan.name }}</h3>
                  @if (ov.currentPlanCode === plan.code) {
                    <span class="badge status-1">Atual</span>
                  } @else if (plan.featured) {
                    <span class="badge status-2">Mais escolhido</span>
                  }
                </div>
                <p class="section-desc">{{ plan.tagline }}</p>
              </div>

              <div class="plan-price">
                @if (plan.customPricing) {
                  <strong>Sob consulta</strong>
                } @else {
                  <strong>
                    {{ (billingCycle() === 'YEARLY' ? plan.annualMonthlyPriceCents : plan.monthlyPriceCents) | centsCurrency }}
                  </strong>
                  <span>/mês</span>
                }
              </div>

              <ul class="plan-features">
                @for (feat of plan.features; track feat) {
                  <li>{{ feat }}</li>
                }
              </ul>

              @if (plan.customPricing) {
                <a
                  class="button secondary"
                  style="text-align: center;"
                  href="mailto:contato@ordario.com.br?subject=Plano%20Enterprise%20-%20Ord%C3%A1rio"
                >
                  Falar com especialista
                </a>
              } @else {
                <button
                  type="button"
                  class="button"
                  [class.primary]="plan.featured || ov.currentPlanCode !== plan.code"
                  [class.secondary]="!plan.featured && ov.currentPlanCode === plan.code"
                  [attr.id]="'btn-subscribe-' + plan.code.toLowerCase()"
                  [disabled]="submitting() || !ov.gatewayConfigured"
                  (click)="subscribePlan(plan.code)"
                >
                  {{ submitting() ? 'Processando...' : (ov.subscription && ov.subscription.status !== 'CANCELLED' ? 'Selecionar ' + plan.name : 'Assinar ' + plan.name) }}
                </button>
              }
            </article>
          }
        </section>

        <!-- Histórico de Faturas -->
        <section class="settings-card">
          <div class="card-header-row">
            <div>
              <h2>Faturas da Assinatura</h2>
              <p class="section-desc">Cobranças geradas automaticamente pelo Asaas para a sua clínica.</p>
            </div>
            @if (ov.subscription && ov.subscription.status !== 'CANCELLED') {
              <button
                type="button"
                class="button secondary compact"
                id="btn-cancel-subscription"
                style="color: #b91c1c;"
                [disabled]="submitting()"
                (click)="cancelSubscription()"
              >
                Cancelar Assinatura
              </button>
            }
          </div>

          @if (invoices().length === 0) {
            <p class="section-desc">Nenhuma fatura gerada até o momento.</p>
          } @else {
            <div style="overflow-x: auto;">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Vencimento</th>
                    <th>Descrição</th>
                    <th>Forma</th>
                    <th>Valor</th>
                    <th>Status</th>
                    <th>Fatura</th>
                  </tr>
                </thead>
                <tbody>
                  @for (inv of invoices(); track inv.id) {
                    <tr>
                      <td>{{ inv.dueDate || '—' }}</td>
                      <td>{{ inv.description || 'Assinatura Ordário' }}</td>
                      <td>{{ inv.billingType }}</td>
                      <td><strong>{{ inv.valueCents | centsCurrency }}</strong></td>
                      <td>
                        <span class="badge" [class.status-1]="inv.status === 'RECEIVED' || inv.status === 'CONFIRMED'" [class.status-4]="inv.status === 'OVERDUE'">
                          {{ inv.status }}
                        </span>
                      </td>
                      <td>
                        @if (inv.invoiceUrl) {
                          <a [href]="inv.invoiceUrl" target="_blank" rel="noopener noreferrer" class="button secondary compact">
                            Visualizar
                          </a>
                        } @else {
                          —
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
    </div>
  `,
  styles: [`
    .billing-stack {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .billing-notice {
      border-radius: 12px;
      padding: 14px 16px;
      font-size: 13px;
      border: 1px solid var(--line);
    }
    .billing-notice p { margin: 4px 0 0; }
    .billing-notice.warn { background: #fffbeb; border-color: #fde68a; color: #92400e; }
    .billing-notice.err { background: #fef2f2; border-color: #fecaca; color: #991b1b; }
    .billing-summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 12px;
      margin: 14px 0;
    }
    .billing-kpi {
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 12px 14px;
      background: #fafcfb;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .billing-kpi small { font-size: 11px; font-weight: 700; color: var(--muted); }
    .billing-kpi strong { font-size: 20px; color: var(--ink); }
    .billing-kpi span { font-size: 12px; color: var(--muted); }
    .billing-controls-box {
      display: flex;
      gap: 14px;
      align-items: flex-end;
      flex-wrap: wrap;
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
    .billing-cycle-toggle {
      display: flex;
      gap: 6px;
    }
    .billing-plans-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 14px;
    }
    .billing-plan-card {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 12px;
    }
    .billing-plan-card.is-featured {
      border-color: var(--primary);
      box-shadow: 0 6px 20px rgba(15, 118, 110, 0.08);
    }
    .plan-head h3 { margin: 0 0 4px; font-size: 17px; }
    .plan-price { display: flex; align-items: baseline; gap: 4px; }
    .plan-price strong { font-size: 24px; color: var(--primary); }
    .plan-price span { font-size: 13px; color: var(--muted); }
    .plan-features {
      margin: 0;
      padding-left: 18px;
      font-size: 13px;
      color: var(--ink);
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex: 1;
    }
  `]
})
export class BillingSubscriptionPanelComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);

  readonly loading = signal(true);
  readonly submitting = signal(false);
  readonly overview = signal<BillingSubscriptionOverviewDto | null>(null);
  readonly invoices = signal<BillingInvoiceDto[]>([]);
  readonly billingCycle = signal<SubscriptionBillingCycle>('MONTHLY');
  readonly billingType = signal<SubscriptionBillingType>('UNDEFINED');
  readonly cpfCnpj = signal('');

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loading.set(true);
    this.http.get<BillingSubscriptionOverviewDto>('/api/billing/overview').subscribe({
      next: (ov) => {
        this.loading.set(false);
        this.overview.set(ov);
        if (!this.cpfCnpj() && ov.clinicCnpj) {
          this.cpfCnpj.set(ov.clinicCnpj);
        }
        if (ov.subscription) {
          this.billingCycle.set(ov.subscription.billingCycle);
          this.billingType.set(ov.subscription.billingType);
          this.loadInvoices();
        } else {
          this.invoices.set([]);
        }
      },
      error: () => {
        this.loading.set(false);
        this.toast.error('Erro ao carregar informações de assinatura.');
      }
    });
  }

  loadInvoices(): void {
    this.http.get<BillingInvoiceDto[]>('/api/billing/invoices').subscribe({
      next: (list) => this.invoices.set(list),
      error: () => this.invoices.set([])
    });
  }

  subscribePlan(planCode: BillingPlanCode): void {
    this.submitting.set(true);
    this.http.post<BillingSubscriptionOverviewDto>('/api/billing/subscription', {
      planCode,
      billingCycle: this.billingCycle(),
      billingType: this.billingType(),
      cpfCnpj: this.cpfCnpj().trim() || null
    }).subscribe({
      next: (ov) => {
        this.submitting.set(false);
        this.overview.set(ov);
        this.loadInvoices();
        this.toast.success('Assinatura gerada no Asaas! Abra a fatura para concluir o pagamento.');
      },
      error: (err) => {
        this.submitting.set(false);
        this.toast.error(err?.error?.detail || 'Não foi possível criar/atualizar a assinatura.');
      }
    });
  }

  async cancelSubscription(): Promise<void> {
    const confirmed = await this.dialog.confirm({
      title: 'Cancelar assinatura',
      message: 'Deseja cancelar a recorrência automática da clínica no Asaas?',
      confirmText: 'Sim, cancelar'
    });
    if (!confirmed) return;

    this.submitting.set(true);
    this.http.delete<BillingSubscriptionOverviewDto>('/api/billing/subscription').subscribe({
      next: (ov) => {
        this.submitting.set(false);
        this.overview.set(ov);
        this.toast.success('Assinatura cancelada.');
      },
      error: (err) => {
        this.submitting.set(false);
        this.toast.error(err?.error?.detail || 'Falha ao cancelar assinatura.');
      }
    });
  }

  statusLabel(ov: BillingSubscriptionOverviewDto): string {
    switch (ov.clinicStatus) {
      case 'TRIAL': return 'Período Trial';
      case 'ACTIVE': return 'Assinatura Ativa';
      case 'SUSPENDED': return 'Suspensa';
      default: return ov.clinicStatus;
    }
  }

  subscriptionStatusLabel(status: SubscriptionStatus): string {
    switch (status) {
      case 'PENDING': return 'Aguardando pagamento';
      case 'ACTIVE': return 'Ativa';
      case 'PAST_DUE': return 'Em atraso';
      case 'CANCELLED': return 'Cancelada';
    }
  }
}
