import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  NoShowReportDto,
  ProfitabilityReportDto,
  ReportsService
} from './services/reports.service';
import { ClinicContextService } from '../../core/context/clinic-context.service';
import { ToastService } from '../../core/services/toast.service';
import { CentsCurrencyPipe } from '../../shared/pipes/cents-currency.pipe';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { UiPageHeaderComponent } from '../../shared/components/ui-page-header/ui-page-header.component';
import { UiSegmentedTabsComponent, SegmentedTabItem } from '../../shared/components/ui-segmented-tabs/ui-segmented-tabs.component';
import { formatLocalDate } from '../../shared/utils/date-utils';

@Component({
  selector: 'app-reports-page',
  standalone: true,
  imports: [CommonModule, FormsModule, CentsCurrencyPipe, IconComponent, UiPageHeaderComponent, UiSegmentedTabsComponent],
  styles: [`
    .patient-tabs button.active {
      color: var(--primary);
      border-bottom: 2px solid var(--primary);
      font-weight: 700;
    }
    .dashboard-grid.financial {
      align-items: stretch;
    }
    .dashboard-grid.financial .dashboard-card {
      height: 100%;
    }
  `],
  template: `
    <app-page-header
      eyebrow="GESTÃO E RELATÓRIOS"
      title="Central de Relatórios"
      subtitle="Análises de rentabilidade real, faltas e exportações em Excel (.xlsx) e PDF."
    />

    <div style="margin-bottom: 20px;">
      <app-segmented-tabs
        [tabs]="reportTabs"
        [activeId]="activeTab()"
        ariaLabel="Abas de relatórios"
        (tabChange)="openTab($any($event))"
      />
    </div>

    @if (activeTab() === 'profitability') {
      <section class="patients-card" style="padding: 20px;">
        <div style="display: flex; justify-content: space-between; align-items: end; gap: 12px; flex-wrap: wrap; margin-bottom: 16px;">
          <div style="display: flex; gap: 10px; align-items: end; flex-wrap: wrap;">
            <label class="field" style="margin: 0;">
              De
              <input type="date" [(ngModel)]="fromDate" name="profFrom" />
            </label>
            <label class="field" style="margin: 0;">
              Até
              <input type="date" [(ngModel)]="toDate" name="profTo" />
            </label>
            <label class="field" style="margin: 0;">
              Agrupar por
              <select [(ngModel)]="groupBy" name="profGroup">
                <option value="PROCEDURE">Procedimento</option>
                <option value="DOCTOR">Profissional</option>
                <option value="INSURER">Convênio (TISS)</option>
              </select>
            </label>
            <button type="button" class="button primary compact" (click)="loadProfitability()">Atualizar</button>
          </div>
          <div style="display: flex; gap: 8px;">
            <button type="button" class="button compact" (click)="downloadProfitability('xlsx')">
              <app-icon name="download" [size]="15" />
              Excel (.xlsx)
            </button>
            <button type="button" class="button compact" (click)="downloadProfitability('pdf')">
              <app-icon name="document" [size]="15" />
              PDF
            </button>
          </div>
        </div>

        @if (profitability(); as rep) {
          <div class="dashboard-grid financial" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); margin-bottom: 16px;">
            <div class="dashboard-card static">
              <span>Receita Bruta</span>
              <strong>{{ rep.totalGrossCents | centsCurrency }}</strong>
            </div>
            <div class="dashboard-card static">
              <span>Taxas / Glosas</span>
              <strong>{{ rep.totalFeesAndDisallowanceCents > 0 ? '-' : '' }}{{ rep.totalFeesAndDisallowanceCents | centsCurrency }}</strong>
            </div>
            <div class="dashboard-card static">
              <span>Repasses Médicos</span>
              <strong>{{ rep.totalPayoutCents > 0 ? '-' : '' }}{{ rep.totalPayoutCents | centsCurrency }}</strong>
            </div>
            <div class="dashboard-card static">
              <span>Margem Real ({{ formatPercentPt(rep.overallMarginPercent) }})</span>
              <strong style="color: var(--primary);">{{ rep.totalMarginCents | centsCurrency }}</strong>
            </div>
          </div>

          @if (rep.lines.length === 0) {
            <p class="empty-note">Nenhum lançamento encontrado no período selecionado.</p>
          } @else {
            <div class="table-scroll">
              <table class="patient-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Qtd</th>
                    <th>Bruto</th>
                    <th>Taxas / Glosas</th>
                    <th>Repasses</th>
                    <th>Margem Real</th>
                  </tr>
                </thead>
                <tbody>
                  @for (line of rep.lines; track line.groupKey) {
                    <tr>
                      <td><strong>{{ line.label }}</strong></td>
                      <td>{{ line.count }}</td>
                      <td>{{ line.grossCents | centsCurrency }}</td>
                      <td>{{ line.feesAndDisallowanceCents > 0 ? '-' : '' }}{{ line.feesAndDisallowanceCents | centsCurrency }}</td>
                      <td>{{ line.payoutCents > 0 ? '-' : '' }}{{ line.payoutCents | centsCurrency }}</td>
                      <td>
                        <strong [style.color]="line.marginCents < 0 ? '#991b1b' : '#0f766e'">
                          {{ line.marginCents | centsCurrency }} ({{ formatPercentPt(line.marginPercent) }})
                        </strong>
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

    @if (activeTab() === 'noshow') {
      <section class="patients-card" style="padding: 20px;">
        <div style="display: flex; justify-content: space-between; align-items: end; gap: 12px; flex-wrap: wrap; margin-bottom: 16px;">
          <div style="display: flex; gap: 10px; align-items: end; flex-wrap: wrap;">
            <label class="field" style="margin: 0;">
              De
              <input type="date" [(ngModel)]="fromDate" name="nsFrom" />
            </label>
            <label class="field" style="margin: 0;">
              Até
              <input type="date" [(ngModel)]="toDate" name="nsTo" />
            </label>
            <button type="button" class="button primary compact" (click)="loadNoShow()">Atualizar</button>
          </div>
          <div style="display: flex; gap: 8px;">
            <button type="button" class="button compact" (click)="downloadNoShow('xlsx')">
              <app-icon name="download" [size]="15" />
              Excel (.xlsx)
            </button>
            <button type="button" class="button compact" (click)="downloadNoShow('pdf')">
              <app-icon name="document" [size]="15" />
              PDF
            </button>
          </div>
        </div>

        @if (noShow(); as ns) {
          <div class="dashboard-grid financial" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); margin-bottom: 18px;">
            <div class="dashboard-card static">
              <span>Total de Consultas</span>
              <strong>{{ ns.totalAppointments }}</strong>
            </div>
            <div class="dashboard-card static">
              <span>Faltas (No-Show)</span>
              <strong>{{ ns.totalAbsent }} ({{ formatPercentPt(ns.overallAbsenceRatePercent) }})</strong>
            </div>
            <div class="dashboard-card static">
              <span>Cancelamentos</span>
              <strong>{{ ns.totalCancelled }} ({{ formatPercentPt(ns.overallCancellationRatePercent) }})</strong>
            </div>
          </div>

          <h3 style="margin: 0 0 10px; font-size: 15px;">Por Profissional</h3>
          <div class="table-scroll" style="margin-bottom: 20px;">
            <table class="patient-table">
              <thead>
                <tr>
                  <th>Profissional</th>
                  <th>Total</th>
                  <th>Faltas</th>
                  <th>Cancelamentos</th>
                  <th>Taxa Faltas</th>
                  <th>Taxa Cancel.</th>
                </tr>
              </thead>
              <tbody>
                @for (b of ns.byProfessional; track b.label) {
                  <tr>
                    <td><strong>{{ b.label }}</strong></td>
                    <td>{{ b.totalAppointments }}</td>
                    <td>{{ b.absentCount }}</td>
                    <td>{{ b.cancelledCount }}</td>
                    <td>{{ b.absenceRatePercent }}%</td>
                    <td>{{ b.cancellationRatePercent }}%</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <h3 style="margin: 0 0 10px; font-size: 15px;">Por Dia da Semana</h3>
          <div class="table-scroll">
            <table class="patient-table">
              <thead>
                <tr>
                  <th>Dia da Semana</th>
                  <th>Total</th>
                  <th>Faltas</th>
                  <th>Cancelamentos</th>
                  <th>Taxa Faltas</th>
                  <th>Taxa Cancel.</th>
                </tr>
              </thead>
              <tbody>
                @for (w of ns.byWeekday; track w.label) {
                  <tr>
                    <td><strong>{{ w.label }}</strong></td>
                    <td>{{ w.totalAppointments }}</td>
                    <td>{{ w.absentCount }}</td>
                    <td>{{ w.cancelledCount }}</td>
                    <td>{{ formatPercentPt(w.absenceRatePercent) }}</td>
                    <td>{{ formatPercentPt(w.cancellationRatePercent) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    }

    @if (activeTab() === 'exports') {
      <div class="dashboard-grid financial" style="grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));">
        <section class="patients-card" style="padding: 20px;">
          <h2 style="margin: 0 0 6px;">Exportar DRE Gerencial</h2>
          <p style="margin: 0 0 14px; font-size: 13px; color: var(--muted);">
            Baixe o Demonstrativo de Resultado do Exercício em planilha Excel ou PDF pronto para diretoria.
          </p>
          <div style="display: flex; gap: 10px; align-items: end; flex-wrap: wrap; margin-bottom: 14px;">
            <label class="field" style="margin: 0;">
              De
              <input type="date" [(ngModel)]="fromDate" name="dreExpFrom" />
            </label>
            <label class="field" style="margin: 0;">
              Até
              <input type="date" [(ngModel)]="toDate" name="dreExpTo" />
            </label>
          </div>
          <div style="display: flex; gap: 8px;">
            <button type="button" class="button primary compact" (click)="downloadDre('xlsx')">Baixar Excel (.xlsx)</button>
            <button type="button" class="button compact" (click)="downloadDre('pdf')">Baixar PDF</button>
          </div>
        </section>

        <section class="patients-card" style="padding: 20px;">
          <h2 style="margin: 0 0 6px;">Pacote do Contador &amp; Receita Saúde</h2>
          <p style="margin: 0 0 14px; font-size: 13px; color: var(--muted);">
            Planilha com 5 abas (DRE, Receitas por Forma, Despesas Pagas, Repasses Liquidados e Receita Saúde - Recibos) ou lote de recibos em PDF.
          </p>
          <div style="display: flex; gap: 10px; align-items: end; flex-wrap: wrap; margin-bottom: 14px;">
            <label class="field" style="margin: 0;">
              Competência *
              <input type="month" [(ngModel)]="accountantMonth" name="accMonth" />
            </label>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button type="button" class="button primary compact" (click)="downloadAccountantPackage()">
              Baixar Pacote do Contador (.xlsx)
            </button>
            <button type="button" class="button compact" (click)="downloadReceiptsBundle()">
              Baixar Lote de Recibos (.zip)
            </button>
          </div>
        </section>
      </div>
    }
  `
})
export class ReportsPageComponent implements OnInit {
  private readonly reportsService = inject(ReportsService);
  private readonly context = inject(ClinicContextService);
  private readonly toast = inject(ToastService);

  readonly activeTab = signal<'profitability' | 'noshow' | 'exports'>('profitability');
  readonly reportTabs: SegmentedTabItem[] = [
    { id: 'profitability', label: 'Rentabilidade' },
    { id: 'noshow', label: 'No-Show e Cancelamentos' },
    { id: 'exports', label: 'DRE & Pacote do Contador' }
  ];
  readonly profitability = signal<ProfitabilityReportDto | null>(null);
  readonly noShow = signal<NoShowReportDto | null>(null);

  fromDate = formatLocalDate().slice(0, 8) + '01';
  toDate = formatLocalDate();
  groupBy = 'PROCEDURE';
  accountantMonth = formatLocalDate().slice(0, 7);

  ngOnInit(): void {
    this.loadProfitability();
  }

  formatPercentPt(val?: number | null): string {
    const num = Number(val ?? 0);
    return `${num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
  }

  openTab(tab: 'profitability' | 'noshow' | 'exports'): void {
    this.activeTab.set(tab);
    if (tab === 'profitability' && !this.profitability()) {
      this.loadProfitability();
    } else if (tab === 'noshow' && !this.noShow()) {
      this.loadNoShow();
    }
  }

  loadProfitability(): void {
    this.reportsService.getProfitability(this.fromDate, this.toDate, this.groupBy, this.context.selectedUnitId()).subscribe({
      next: (rep) => this.profitability.set(rep),
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao carregar rentabilidade.')
    });
  }

  loadNoShow(): void {
    this.reportsService.getNoShowAnalysis(this.fromDate, this.toDate, this.context.selectedUnitId()).subscribe({
      next: (rep) => this.noShow.set(rep),
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao carregar análise de no-show.')
    });
  }

  downloadProfitability(format: 'xlsx' | 'pdf'): void {
    this.reportsService.exportProfitability(this.fromDate, this.toDate, this.groupBy, format, this.context.selectedUnitId()).subscribe({
      next: (blob) => this.saveBlob(blob, `rentabilidade.${format}`),
      error: () => this.toast.show('Erro ao exportar rentabilidade.')
    });
  }

  downloadNoShow(format: 'xlsx' | 'pdf'): void {
    this.reportsService.exportNoShow(this.fromDate, this.toDate, format, this.context.selectedUnitId()).subscribe({
      next: (blob) => this.saveBlob(blob, `noshow-cancelamentos.${format}`),
      error: () => this.toast.show('Erro ao exportar análise de no-show.')
    });
  }

  downloadDre(format: 'xlsx' | 'pdf'): void {
    this.reportsService.exportDre(this.fromDate, this.toDate, format, this.context.selectedUnitId()).subscribe({
      next: (blob) => this.saveBlob(blob, `dre-gerencial.${format}`),
      error: () => this.toast.show('Erro ao exportar DRE.')
    });
  }

  downloadAccountantPackage(): void {
    this.reportsService.downloadAccountantPackage(this.accountantMonth, this.context.selectedUnitId()).subscribe({
      next: (blob) => this.saveBlob(blob, `pacote-contador-${this.accountantMonth}.xlsx`),
      error: () => this.toast.show('Erro ao baixar Pacote do Contador.')
    });
  }

  downloadReceiptsBundle(): void {
    this.reportsService.downloadReceiptsBundle(this.accountantMonth, this.context.selectedUnitId()).subscribe({
      next: (blob) => this.saveBlob(blob, `recibos-receita-saude-${this.accountantMonth}.zip`),
      error: () => this.toast.show('Nenhum pagamento recebido encontrado na competência ou erro ao gerar ZIP.')
    });
  }

  private saveBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}
