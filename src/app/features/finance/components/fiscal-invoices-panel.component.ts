import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  FiscalInvoiceDto,
  FiscalInvoicesService,
  UpsertFiscalSettingsDto
} from '../services/fiscal-invoices.service';
import { ChargeResponseDto } from '../../../models/finance.models';
import { ToastService } from '../../../core/services/toast.service';
import { CentsCurrencyPipe } from '../../../shared/pipes/cents-currency.pipe';

@Component({
  selector: 'app-fiscal-invoices-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, CentsCurrencyPipe],
  template: `
    <section class="patients-card" style="margin-bottom: 18px;">
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px;">
        <div>
          <h2 style="margin: 0;">Configuração Fiscal da Clínica (NFS-e)</h2>
          <p style="margin: 4px 0 0; font-size: 13px; color: var(--muted);">
            Configure CNPJ, Inscrição Municipal, código LC 116 e série RPS para emissão em homologação ou produção (BYOC).
          </p>
        </div>
        <span class="badge" [class.status-1]="configured()" [class.status-3]="!configured()">
          {{ configured() ? 'Configurada · Próx. RPS ' + nextRpsNumber() : 'Pendente' }}
        </span>
      </div>

      <form class="nfse-form-grid" (ngSubmit)="saveSettings()">
        <label class="field">
          CNPJ da Clínica *
          <input type="text" [(ngModel)]="settingsForm.cnpj" name="fiscalCnpj" placeholder="00.000.000/0001-00" required />
        </label>
        <label class="field">
          Inscrição Municipal *
          <input type="text" [(ngModel)]="settingsForm.municipalRegistration" name="fiscalIm" placeholder="123456-7" required />
        </label>
        <label class="field">
          Serviço LC 116 *
          <input type="text" [(ngModel)]="settingsForm.serviceListCode" name="fiscalLc" placeholder="04.01" required />
        </label>
        <label class="field">
          CNAE
          <input type="text" [(ngModel)]="settingsForm.cnaeCode" name="fiscalCnae" placeholder="8630-5/03" />
        </label>
        <label class="field">
          Código IBGE Município
          <input type="text" [(ngModel)]="settingsForm.cityIbgeCode" name="fiscalIbge" placeholder="Ex.: 2507507" maxlength="10" />
        </label>
        <label class="field">
          Alíquota ISS (%) *
          <input type="number" [(ngModel)]="settingsForm.issRatePercent" name="fiscalIss" min="0" max="10" step="0.01" required />
        </label>
        <label class="field">
          Série RPS *
          <input type="text" [(ngModel)]="settingsForm.rpsSeries" name="fiscalSeries" maxlength="10" required />
        </label>
        <label class="field">
          Simples Nacional
          <select [(ngModel)]="settingsForm.simplesNacional" name="fiscalSimples">
            <option [ngValue]="true">Sim (Optante)</option>
            <option [ngValue]="false">Não</option>
          </select>
        </label>
        <label class="field">
          Ambiente
          <select [(ngModel)]="settingsForm.environment" name="fiscalEnv">
            <option value="HOMOLOGATION">Homologação (Sandbox)</option>
            <option value="PRODUCTION">Produção (BYOC)</option>
          </select>
        </label>
        <label class="field">
          Provedor
          <select [(ngModel)]="settingsForm.providerName" name="fiscalProvider">
            <option value="SANDBOX">Sandbox AppClin</option>
            <option value="FOCUS_NFE">Focus NFe</option>
            <option value="E_NOTAS">eNotas</option>
            <option value="PLUG_NOTAS">PlugNotas</option>
          </select>
        </label>
        <button type="submit" class="button primary" style="white-space: nowrap; min-height: 44px;" [disabled]="savingSettings()">
          {{ savingSettings() ? 'Salvando...' : 'Salvar Configuração Fiscal' }}
        </button>
      </form>
    </section>

    <section class="patients-card" style="margin-bottom: 18px;">
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px;">
        <div>
          <h2 style="margin: 0;">Cobranças Elegíveis para Emissão</h2>
          <p style="margin: 4px 0 0; font-size: 13px; color: var(--muted);">
            Cobranças pagas ou parciais sem nota fiscal ativa vinculada.
          </p>
        </div>
        <button
          type="button"
          class="button primary compact"
          [disabled]="issuing() || selectedChargeIds().length === 0"
          (click)="issueSelected()"
        >
          {{ issuing() ? 'Emitindo...' : 'Emitir NFS-e Selecionadas (' + selectedChargeIds().length + ')' }}
        </button>
      </div>

      @if (eligibleCharges().length === 0) {
        <p class="empty-note">Nenhuma cobrança elegível pendente de emissão fiscal no momento.</p>
      } @else {
        <div class="table-scroll">
          <table class="patient-table">
            <thead>
              <tr>
                <th>Selecionar</th>
                <th>Paciente</th>
                <th>Procedimento</th>
                <th>Valor Pago</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              @for (ch of eligibleCharges(); track ch.id) {
                <tr>
                  <td>
                    <input
                      type="checkbox"
                      [checked]="selectedSet().has(ch.id)"
                      (change)="toggleCharge(ch.id, $any($event.target).checked)"
                      [attr.aria-label]="'Selecionar cobrança de ' + ch.patientName"
                    />
                  </td>
                  <td><strong>{{ ch.patientName }}</strong></td>
                  <td>{{ ch.procedureName || 'Atendimento clínico' }}</td>
                  <td><strong>{{ ch.paidCents | centsCurrency }}</strong></td>
                  <td><span class="badge" [class.status-1]="ch.status === 'PAID'">{{ chargeStatusLabel(ch.status) }}</span></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>

    <section class="patients-card">
      <h2>Notas Fiscais Emitidas (NFS-e)</h2>
      @if (invoices().length === 0) {
        <p class="empty-note">Nenhuma NFS-e emitida ainda.</p>
      } @else {
        <div class="table-scroll">
          <table class="patient-table">
            <thead>
              <tr>
                <th>RPS / NFS-e</th>
                <th>Tomador</th>
                <th>Valor / ISS</th>
                <th>Verificação</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              @for (inv of invoices(); track inv.id) {
                <tr>
                  <td>
                    <strong>{{ inv.rpsSeries }} {{ inv.rpsNumber }}</strong>
                    @if (inv.nfseNumber) {
                      <br><small>NFS-e: {{ inv.nfseNumber }}</small>
                    }
                  </td>
                  <td><strong>{{ inv.takerName }}</strong><br><small>{{ inv.takerDocument }}</small></td>
                  <td>{{ inv.amountCents | centsCurrency }}<br><small>ISS: {{ inv.issAmountCents | centsCurrency }}</small></td>
                  <td><code>{{ inv.verificationCode || '—' }}</code></td>
                  <td>
                    <span class="badge" [class.status-1]="inv.status === 'AUTHORIZED'" [class.status-4]="inv.status === 'CANCELLED' || inv.status === 'REJECTED'">
                      {{ inv.status }}
                    </span>
                  </td>
                  <td>
                    <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                      @if (inv.pdfUrl) {
                        <a class="button compact" [href]="inv.pdfUrl" target="_blank" rel="noopener">PDF (DANFSe)</a>
                      }
                      @if (inv.xmlUrl) {
                        <a class="button compact" [href]="inv.xmlUrl" target="_blank" rel="noopener">XML</a>
                      }
                      @if (inv.status === 'PROCESSING') {
                        <button type="button" class="button compact" (click)="syncInvoice(inv)">Sincronizar</button>
                      }
                      @if (inv.status === 'AUTHORIZED' || inv.status === 'PROCESSING') {
                        <button type="button" class="button compact danger" (click)="openCancel(inv)">Cancelar NFS-e</button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (cancellingInvoice(); as ci) {
        <div style="margin-top: 16px; padding: 16px; background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px;">
          <h4 style="margin: 0 0 8px;">Cancelar NFS-e {{ ci.nfseNumber || (ci.rpsSeries + ' ' + ci.rpsNumber) }}</h4>
          <label class="field" style="margin-bottom: 10px;">
            Motivo do cancelamento (mínimo 10 caracteres) *
            <input type="text" [(ngModel)]="cancelReason" name="nfseCancelReason" placeholder="Informe a justificativa fiscal..." />
          </label>
          <div style="display: flex; gap: 8px;">
            <button type="button" class="button danger compact" [disabled]="cancelReason.trim().length < 10" (click)="confirmCancel()">
              Confirmar Cancelamento
            </button>
            <button type="button" class="button compact" (click)="cancellingInvoice.set(null)">Fechar</button>
          </div>
        </div>
      }
    </section>
  `,
  styles: [`
    .nfse-form-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 12px;
      align-items: end;
    }
    .nfse-form-grid .field {
      margin-bottom: 0;
    }
    .nfse-form-grid > button {
      height: 44px;
      min-height: 44px;
      white-space: nowrap;
    }
    .patients-card {
      padding: 20px;
    }
    .empty-note {
      color: var(--muted);
      font-size: 13px;
      margin: 8px 0 0;
    }
  `]
})
export class FiscalInvoicesPanelComponent implements OnInit {
  private readonly fiscalService = inject(FiscalInvoicesService);
  private readonly toast = inject(ToastService);

  readonly charges = input<ChargeResponseDto[]>([]);

  readonly configured = signal(false);
  readonly nextRpsNumber = signal(1);
  readonly savingSettings = signal(false);
  readonly issuing = signal(false);
  readonly invoices = signal<FiscalInvoiceDto[]>([]);
  readonly selectedSet = signal<Set<string>>(new Set());
  readonly cancellingInvoice = signal<FiscalInvoiceDto | null>(null);
  cancelReason = '';

  settingsForm: UpsertFiscalSettingsDto = {
    cnpj: '',
    municipalRegistration: '',
    serviceListCode: '04.01',
    cnaeCode: '',
    cityIbgeCode: '',
    simplesNacional: true,
    issRatePercent: 2.0,
    environment: 'HOMOLOGATION',
    providerName: 'SANDBOX',
    rpsSeries: 'RPS'
  };

  readonly selectedChargeIds = computed(() => Array.from(this.selectedSet()));

  readonly eligibleCharges = computed(() => {
    const activeChargeIds = new Set(
      this.invoices()
        .filter((i) => i.status === 'AUTHORIZED' || i.status === 'PROCESSING')
        .map((i) => i.chargeId)
    );
    return (this.charges() || []).filter(
      (c) => (c.paidCents ?? 0) > 0 && c.status !== 'CANCELLED' && c.status !== 'REFUNDED' && !activeChargeIds.has(c.id)
    );
  });

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.fiscalService.getSettings().subscribe({
      next: (s) => {
        this.configured.set(s.configured);
        this.nextRpsNumber.set(s.nextRpsNumber);
        this.settingsForm = {
          cnpj: s.cnpj || '',
          municipalRegistration: s.municipalRegistration || '',
          serviceListCode: s.serviceListCode || '04.01',
          cnaeCode: s.cnaeCode || '',
          cityIbgeCode: s.cityIbgeCode || '',
          simplesNacional: s.simplesNacional ?? true,
          issRatePercent: s.issRatePercent ?? 2.0,
          environment: s.environment || 'HOMOLOGATION',
          providerName: s.providerName || 'SANDBOX',
          rpsSeries: s.rpsSeries || 'RPS'
        };
      },
      error: () => {}
    });

    this.fiscalService.listInvoices().subscribe({
      next: (list) => this.invoices.set(list),
      error: () => {}
    });
  }

  saveSettings(): void {
    this.savingSettings.set(true);
    this.fiscalService.saveSettings(this.settingsForm).subscribe({
      next: (saved) => {
        this.savingSettings.set(false);
        this.configured.set(saved.configured);
        this.nextRpsNumber.set(saved.nextRpsNumber);
        this.toast.show('Configuração fiscal salva com sucesso.');
      },
      error: (err) => {
        this.savingSettings.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao salvar configuração fiscal.');
      }
    });
  }

  toggleCharge(chargeId: string, checked: boolean): void {
    this.selectedSet.update((prev) => {
      const next = new Set(prev);
      if (checked) next.add(chargeId);
      else next.delete(chargeId);
      return next;
    });
  }

  issueSelected(): void {
    const ids = this.selectedChargeIds();
    if (ids.length === 0) return;
    this.issuing.set(true);
    this.fiscalService.issueInvoices(ids).subscribe({
      next: (created) => {
        this.issuing.set(false);
        this.invoices.update((list) => [...created, ...list]);
        this.selectedSet.set(new Set());
        this.nextRpsNumber.update((n) => n + created.length);
        this.toast.show(`${created.length} NFS-e emitida(s) com sucesso.`);
      },
      error: (err) => {
        this.issuing.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao emitir NFS-e.');
      }
    });
  }

  syncInvoice(inv: FiscalInvoiceDto): void {
    this.fiscalService.syncInvoice(inv.id).subscribe({
      next: (updated) => {
        this.invoices.update((list) => list.map((i) => (i.id === updated.id ? updated : i)));
        this.toast.show('Status da NFS-e atualizado.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao sincronizar NFS-e.')
    });
  }

  openCancel(inv: FiscalInvoiceDto): void {
    this.cancellingInvoice.set(inv);
    this.cancelReason = '';
  }

  confirmCancel(): void {
    const inv = this.cancellingInvoice();
    if (!inv || this.cancelReason.trim().length < 10) return;
    this.fiscalService.cancelInvoice(inv.id, this.cancelReason.trim()).subscribe({
      next: (updated) => {
        this.cancellingInvoice.set(null);
        this.cancelReason = '';
        this.invoices.update((list) => list.map((i) => (i.id === updated.id ? updated : i)));
        this.toast.show('NFS-e cancelada com sucesso.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao cancelar NFS-e.')
    });
  }

  chargeStatusLabel(status: string): string {
    const map: Record<string, string> = {
      PAID: 'Paga',
      PARTIALLY_PAID: 'Parcial',
      OPEN: 'Em Aberto',
      PENDING: 'Pendente',
      CANCELLED: 'Cancelada',
      REFUNDED: 'Estornada'
    };
    return map[status] ?? status;
  }
}
