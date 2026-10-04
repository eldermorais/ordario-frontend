import { Component, effect, inject, input, output, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { DrawerComponent } from '../../../shared/components/drawer/drawer.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { FinanceService } from '../services/finance.service';
import { PatientsService } from '../../patients/services/patients.service';
import { AgendaService } from '../../agenda/services/agenda.service';
import { ToastService } from '../../../core/services/toast.service';
import { ChargeCreateDto, PaymentMethod } from '../../../models/finance.models';
import { AppointmentResponseDto } from '../../../models/scheduling.models';
import { PatientSummaryDto } from '../../../models/patient.models';
import { ProcedureDto } from '../../../models/catalog.models';

@Component({
  selector: 'app-charge-create-drawer',
  standalone: true,
  imports: [CommonModule, FormsModule, DrawerComponent, IconComponent],
  template: `
    <app-drawer
      [isOpen]="isOpen()"
      [title]="'Nova Cobrança'"
      [kicker]="'FINANCEIRO'"
      width="580px"
      (closed)="attemptClose()"
    >
      <div class="panel-body">
        
        <!-- Busca de Paciente -->
        <label class="field" style="margin-bottom: 24px;">
          Paciente
          @if (!selectedPatient()) {
            <div class="search-input">
              <app-icon name="search" [size]="18" />
              <input
                type="text"
                [value]="patientSearchQuery()"
                (input)="onPatientSearchInput($event)"
                placeholder="Selecione ou busque por nome (mín. 3 letras)"
                autocomplete="off"
              />
            </div>
          } @else {
            <div style="display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; background: white; border: 1px solid var(--line); border-radius: var(--radius);">
              <div>
                <strong style="color: var(--ink);">{{ selectedPatient()!.name }}</strong>
                <span style="color: var(--muted); font-size: 13px; margin-left: 8px;">Paciente selecionado</span>
              </div>
              <button type="button" class="text-btn" (click)="clearPatient()" style="color: #ad3d3d; font-size: 13px;">Trocar</button>
            </div>
          }
        </label>

        @if (patientResults().length > 0) {
          <div class="patient-results" role="listbox">
            @for (p of patientResults(); track p.id) {
              <button type="button" class="patient-result" (click)="selectPatient(p)">
                <strong>{{ p.name }}</strong>
                <small>{{ p.phone || 'Sem telefone' }} · Nasc: {{ p.dob | date:'dd/MM/yyyy' }}</small>
              </button>
            }
          </div>
        }

        <!-- Consulta Relacionada -->
        <label class="field" style="margin-bottom: 24px;">
          Consulta relacionada
          <select [ngModel]="selectedAppointmentId" (ngModelChange)="onAppointmentChange($event)">
            <option [ngValue]="null">Selecione a consulta</option>
            @for (app of visibleAppointments(); track app.id) {
              <option [ngValue]="app.id">
                {{ app.date | date:'dd/MM/yyyy' }} · {{ app.time }} · {{ app.patientName }} · {{ app.procedureName }}
              </option>
            }
          </select>
          <span class="field-hint">{{ suggestionText() }}</span>
        </label>

        <!-- Valores -->
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
          <label class="field">
            Valor bruto
            <input type="number" [(ngModel)]="grossAmountInput" min="0.01" step="0.01" placeholder="0,00" />
          </label>
          <label class="field">
            Desconto
            <input type="number" [(ngModel)]="discountAmountInput" min="0" step="0.01" placeholder="0" />
          </label>
        </div>

        <label class="field" style="margin-bottom: 24px;">
          Motivo do desconto
          <input type="text" [(ngModel)]="discountReason" placeholder="" [disabled]="!discountAmountInput" />
        </label>

        <!-- Valor Líquido -->
        <div style="background: #eef7f4; border: 1px solid #d1eae1; border-radius: var(--radius); padding: 14px 16px; margin-bottom: 24px; font-size: 15px;">
          Valor líquido: <strong>R$ {{ (netAmountCents() / 100).toFixed(2).replace('.', ',') }}</strong>
        </div>

        <!-- Forma de pagamento -->
        <label class="field" style="margin-bottom: 24px;">
          Forma de pagamento prevista
          <select [(ngModel)]="paymentMethodPlanned">
            <option [ngValue]="null">Não definida</option>
            <option value="PIX">PIX</option>
            <option value="CREDIT_CARD">Cartão de Crédito</option>
            <option value="DEBIT_CARD">Cartão de Débito</option>
            <option value="CASH">Dinheiro</option>
            <option value="BANK_TRANSFER">Transferência Bancária</option>
          </select>
        </label>

        <!-- Observação -->
        <label class="field">
          Observação administrativa
          <textarea [(ngModel)]="note" rows="3" placeholder=""></textarea>
        </label>
      </div>

      <footer class="panel-footer">
        <button type="button" class="button" (click)="attemptClose()">Voltar</button>
        <button type="button" class="button primary" [disabled]="isSaving() || !isValid()" (click)="onSave()">
          @if (isSaving()) {
            <div class="spinner" style="width: 14px; height: 14px; border-width: 2px;"></div>
          } @else {
            Salvar cobrança
          }
        </button>
      </footer>
    </app-drawer>
  `,
  styles: [`
    .search-input { position: relative; }
    .search-input input { padding-left: 40px; }
    .search-input app-icon {
      position: absolute; left: 12px; top: 50%; transform: translateY(-50%);
      color: var(--muted); pointer-events: none;
    }
    .patient-results {
      border: 1px solid var(--line); border-radius: var(--radius);
      margin-top: -20px; margin-bottom: 24px; max-height: 200px;
      overflow-y: auto; background: white;
    }
    .patient-result {
      display: flex; flex-direction: column; align-items: flex-start;
      width: 100%; padding: 10px 14px; border: none; background: none;
      border-bottom: 1px solid var(--line); cursor: pointer; text-align: left;
    }
    .patient-result:last-child { border-bottom: none; }
    .patient-result:hover { background: var(--bg); }
    .patient-result strong { font-size: 14px; color: var(--ink); }
    .patient-result small { font-size: 12px; color: var(--muted); margin-top: 2px; }
  `]
})
export class ChargeCreateDrawerComponent {
  private readonly financeService = inject(FinanceService);
  private readonly patientsService = inject(PatientsService);
  private readonly agendaService = inject(AgendaService);
  private readonly toast = inject(ToastService);

  readonly isOpen = input<boolean>(false);
  readonly unitId = input.required<string>();
  readonly appointment = input<AppointmentResponseDto | null>(null);

  readonly saved = output<void>();
  readonly closed = output<void>();

  readonly isSaving = signal(false);

  // Busca e Seleção de Paciente
  readonly patientSearchQuery = signal<string>('');
  readonly patientResults = signal<PatientSummaryDto[]>([]);
  readonly selectedPatient = signal<{ id: string; name: string } | null>(null);

  // Catálogo e Agendamentos
  readonly procedures = signal<ProcedureDto[]>([]);
  readonly allAppointments = signal<AppointmentResponseDto[]>([]);
  readonly existingChargeAppointmentIds = signal<Set<string>>(new Set());

  // Formulário
  selectedAppointmentId: string | null = null;
  grossAmountInput: number | null = null;
  discountAmountInput: number | null = 0;
  discountReason = '';
  paymentMethodPlanned: PaymentMethod | null = null;
  note = '';

  readonly suggestionText = signal<string>('Selecione a consulta para consultar o preço cadastrado.');

  readonly visibleAppointments = computed(() => {
    const apps = this.allAppointments();
    const billedIds = this.existingChargeAppointmentIds();
    const patient = this.selectedPatient();
    const currentSelectedId = this.selectedAppointmentId;

    return apps.filter(a => {
      // Excluir canceladas/desistentes
      if (['CANCELLED', 'ABSENT', 'LEFT'].includes(a.status)) return false;

      // Se já tem cobrança e não é a que está atualmente selecionada, ignora
      if (billedIds.has(a.id) && a.id !== currentSelectedId) return false;

      // Se há paciente selecionado, filtra por ele
      if (patient && a.patientId !== patient.id) return false;

      return true;
    });
  });

  readonly netAmountCents = computed(() => {
    const gross = (this.grossAmountInput || 0) * 100;
    const discount = (this.discountAmountInput || 0) * 100;
    return Math.max(0, gross - discount);
  });
  
  private searchDebounce: any = null;

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        this.resetForm();
        this.loadInitialData();
      }
    });
  }

  private resetForm(): void {
    this.selectedPatient.set(null);
    this.selectedAppointmentId = null;
    this.patientSearchQuery.set('');
    this.patientResults.set([]);
    this.grossAmountInput = null;
    this.discountAmountInput = 0;
    this.discountReason = '';
    this.paymentMethodPlanned = null;
    this.note = '';
    this.suggestionText.set('Selecione a consulta para consultar o preço cadastrado.');
  }

  private loadInitialData(): void {
    forkJoin({
      procedures: this.agendaService.getProcedures(true),
      charges: this.financeService.listCharges(),
      appointments: this.agendaService.listAppointments(this.unitId() || undefined)
    }).subscribe({
      next: ({ procedures, charges, appointments }) => {
        this.procedures.set(procedures);

        const billed = new Set<string>();
        for (const c of charges) {
          if (c.appointmentId) billed.add(c.appointmentId);
        }
        this.existingChargeAppointmentIds.set(billed);

        // Ordena consultas: data/hora decrescente
        appointments.sort((a, b) => new Date(b.date + 'T' + b.time).getTime() - new Date(a.date + 'T' + a.time).getTime());
        this.allAppointments.set(appointments);

        // Se o drawer foi aberto a partir de uma consulta específica
        const app = this.appointment();
        if (app) {
          this.applyAppointment(app);
        }
      },
      error: (err) => {
        console.error('Erro ao carregar dados no drawer de cobrança', err);
      }
    });
  }

  onAppointmentChange(appointmentId: string | null): void {
    this.selectedAppointmentId = appointmentId;
    if (!appointmentId) {
      this.suggestionText.set('Selecione a consulta para consultar o preço cadastrado.');
      return;
    }

    const app = this.allAppointments().find(a => a.id === appointmentId);
    if (app) {
      this.applyAppointment(app);
    }
  }

  private applyAppointment(app: AppointmentResponseDto): void {
    this.selectedAppointmentId = app.id;
    this.selectedPatient.set({ id: app.patientId, name: app.patientName });

    // Buscar preço no catálogo de procedimentos
    const proc = this.procedures().find(p => p.id === app.procedureId || p.name.toLowerCase() === app.procedureName.toLowerCase());
    if (proc && proc.priceCents != null) {
      this.grossAmountInput = proc.priceCents / 100;
      if (proc.priceCents === 0) {
        this.suggestionText.set('Preço zero cadastrado no procedimento. O Financeiro exige valor positivo.');
      } else {
        this.suggestionText.set('Preço padrão do procedimento. Revise o valor antes de confirmar.');
      }
    } else {
      this.suggestionText.set('Preço não definido para este procedimento. Informe o valor antes de salvar.');
    }
  }

  onPatientSearchInput(event: Event): void {
    const query = (event.target as HTMLInputElement).value;
    this.patientSearchQuery.set(query);
    if (this.searchDebounce) clearTimeout(this.searchDebounce);

    if (query.trim().length >= 3) {
      this.searchDebounce = setTimeout(() => {
        this.patientsService.search(query, true, 0, 8).subscribe({
          next: (res) => this.patientResults.set(res.content)
        });
      }, 300);
    } else {
      this.patientResults.set([]);
    }
  }

  selectPatient(p: PatientSummaryDto): void {
    this.selectedPatient.set({ id: p.id, name: p.name });
    this.patientSearchQuery.set('');
    this.patientResults.set([]);

    // Se a consulta selecionada atualmente não pertencer a este paciente, desmarca
    if (this.selectedAppointmentId) {
      const app = this.allAppointments().find(a => a.id === this.selectedAppointmentId);
      if (app && app.patientId !== p.id) {
        this.selectedAppointmentId = null;
        this.suggestionText.set('Selecione a consulta para consultar o preço cadastrado.');
      }
    }
  }

  clearPatient(): void {
    this.selectedPatient.set(null);
    this.selectedAppointmentId = null;
    this.grossAmountInput = null;
    this.suggestionText.set('Selecione a consulta para consultar o preço cadastrado.');
  }

  isValid(): boolean {
    if (!this.selectedPatient()?.id || this.grossAmountInput == null || this.grossAmountInput <= 0) {
      return false;
    }
    return true;
  }

  onSave(): void {
    if (!this.isValid()) return;

    this.isSaving.set(true);

    const fullNote = this.discountReason ? `Motivo Desconto: ${this.discountReason}\n${this.note}` : this.note;

    const dto: ChargeCreateDto = {
      unitId: this.unitId() || undefined,
      patientId: this.selectedPatient()!.id,
      appointmentId: this.selectedAppointmentId || undefined,
      grossCents: Math.round((this.grossAmountInput || 0) * 100),
      discountCents: Math.round((this.discountAmountInput || 0) * 100),
      paymentMethodPlanned: this.paymentMethodPlanned || undefined,
      note: fullNote
    };

    // Preenche procedureId e doctorId a partir da consulta selecionada (requerido pelo backend)
    const app = this.allAppointments().find(a => a.id === this.selectedAppointmentId);
    if (app) {
      dto.procedureId = app.procedureId;
      dto.doctorId = app.doctorId;
      if (app.unitId) dto.unitId = app.unitId;
    }

    this.financeService.createCharge(dto).subscribe({
      next: () => {
        this.toast.success('Cobrança salva com sucesso.');
        this.isSaving.set(false);
        this.saved.emit();
        this.onClose();
      },
      error: () => {
        this.toast.error('Erro ao criar cobrança.');
        this.isSaving.set(false);
      }
    });
  }

  isDirty(): boolean {
    return !!(this.selectedPatient() || this.grossAmountInput != null || this.note.trim() || (this.discountAmountInput && this.discountAmountInput > 0));
  }

  attemptClose(): void {
    if (this.isDirty() && !confirm('Descartar alterações? Os dados da cobrança não foram salvos.')) {
      return;
    }
    this.onClose();
  }

  onClose(): void {
    this.closed.emit();
  }
}
