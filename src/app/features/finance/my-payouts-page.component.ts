import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ManagerialFinanceService,
  PayoutAdjustmentType,
  PayoutStatementDto
} from './services/managerial-finance.service';
import { ToastService } from '../../core/services/toast.service';
import { CentsCurrencyPipe } from '../../shared/pipes/cents-currency.pipe';
import { UiPageHeaderComponent } from '../../shared/components/ui-page-header/ui-page-header.component';
import { UiKpiCardComponent } from '../../shared/components/ui-kpi-card/ui-kpi-card.component';
import { UiBadgeComponent } from '../../shared/components/ui-badge/ui-badge.component';

@Component({
  selector: 'app-my-payouts-page',
  standalone: true,
  imports: [CommonModule, CentsCurrencyPipe, UiPageHeaderComponent, UiKpiCardComponent, UiBadgeComponent],
  template: `
    <app-page-header
      eyebrow="FINANCEIRO DO MÉDICO"
      title="Meus Repasses"
      subtitle="Acompanhe seus demonstrativos aprovados e pagos pela clínica."
    />

    <div class="summary-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-bottom: 18px;">
      <app-kpi-card
        label="Aprovado a receber"
        [value]="(totalApprovedCents() | centsCurrency) || 'R$ 0,00'"
        icon="clock"
        tone="info"
        subtitle="Aguardando liquidação"
      />
      <app-kpi-card
        label="Total pago"
        [value]="(totalPaidCents() | centsCurrency) || 'R$ 0,00'"
        icon="check"
        tone="primary"
        subtitle="Repasses liquidados"
      />
      <app-kpi-card
        label="Extratos disponíveis"
        [value]="statements().length"
        icon="document"
        tone="slate"
        subtitle="Com detalhamento por consulta"
      />
    </div>

    <section class="patients-card" style="padding: 0;">
      @if (loading()) {
        <p class="empty-note" style="padding: 20px;">Carregando demonstrativos...</p>
      } @else if (statements().length === 0) {
        <p class="empty-note" style="padding: 20px;">Nenhum demonstrativo aprovado ou pago disponível no momento.</p>
      } @else {
        <div class="table-scroll">
          <table class="patient-table">
            <thead>
              <tr>
                <th>Período</th>
                <th>Unidade</th>
                <th>Arrecadado / Deduções</th>
                <th>Ajustes</th>
                <th>Líquido</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              @for (st of statements(); track st.id) {
                <tr>
                  <td><strong>{{ st.periodStart | date:'dd/MM/yyyy' }} – {{ st.periodEnd | date:'dd/MM/yyyy' }}</strong></td>
                  <td>{{ st.unitName }}</td>
                  <td>{{ st.grossCollectedCents | centsCurrency }} / {{ st.deductionsCents > 0 ? '-' : '' }}{{ st.deductionsCents | centsCurrency }}</td>
                  <td>{{ (st.adjustmentsCents || 0) | centsCurrency }}</td>
                  <td><strong>{{ st.netPayoutCents | centsCurrency }}</strong></td>
                  <td>
                    <app-ui-badge
                      [label]="st.status === 'PAID' ? 'Pago' : 'Aprovado'"
                      [tone]="st.status === 'PAID' ? 'success' : 'info'"
                    />
                  </td>
                  <td>
                    <div class="row-actions">
                      <button type="button" class="table-action primary-soft" (click)="selected.set(st)">Detalhes</button>
                      <button type="button" class="button compact" (click)="downloadPdf(st)">PDF</button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>

    @if (selected(); as detail) {
      <section class="patients-card" style="padding: 20px; margin-top: 18px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <h2 style="margin: 0; font-size: 17px;">
            Detalhes do Período {{ detail.periodStart | date:'dd/MM/yyyy' }} – {{ detail.periodEnd | date:'dd/MM/yyyy' }}
          </h2>
          <button type="button" class="button compact" (click)="selected.set(null)">Fechar</button>
        </div>

        @if ((detail.items?.length ?? 0) > 0) {
          <div class="table-scroll" style="margin-bottom: 14px;">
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

        @if ((detail.adjustments?.length ?? 0) > 0) {
          <h3 style="font-size: 14px; margin: 12px 0 8px;">Ajustes Manuais</h3>
          <div class="table-scroll">
            <table class="patient-table">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Descrição</th>
                  <th>Valor</th>
                </tr>
              </thead>
              <tbody>
                @for (adj of detail.adjustments ?? []; track adj.id) {
                  <tr>
                    <td>{{ adjustmentLabel(adj.adjustmentType) }}</td>
                    <td>{{ adj.description }}</td>
                    <td><strong>{{ adj.amountCents | centsCurrency }}</strong></td>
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
export class MyPayoutsPageComponent implements OnInit {
  private readonly service = inject(ManagerialFinanceService);
  private readonly toast = inject(ToastService);

  readonly loading = signal(true);
  readonly statements = signal<PayoutStatementDto[]>([]);
  readonly selected = signal<PayoutStatementDto | null>(null);

  readonly totalApprovedCents = computed(() =>
    this.statements()
      .filter((s) => s.status === 'APPROVED')
      .reduce((acc, s) => acc + s.netPayoutCents, 0)
  );

  readonly totalPaidCents = computed(() =>
    this.statements()
      .filter((s) => s.status === 'PAID')
      .reduce((acc, s) => acc + s.netPayoutCents, 0)
  );

  ngOnInit(): void {
    this.service.listMyStatements().subscribe({
      next: (list) => {
        this.statements.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.toast.show('Erro ao carregar seus repasses.');
      }
    });
  }

  downloadPdf(st: PayoutStatementDto): void {
    this.service.downloadMyPayoutPdf(st.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `repasse-${st.periodStart}-a-${st.periodEnd}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.toast.show('Erro ao baixar PDF do extrato.')
    });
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
}
