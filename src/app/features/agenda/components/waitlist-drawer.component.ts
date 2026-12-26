import { CommonModule } from '@angular/common';
import { Component, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DrawerComponent } from '../../../shared/components/drawer/drawer.component';
import { WaitlistService } from '../services/waitlist.service';
import { PatientsService } from '../../patients/services/patients.service';
import { AgendaService } from '../services/agenda.service';
import { ClinicContextService } from '../../../core/context/clinic-context.service';
import { ToastService } from '../../../core/services/toast.service';
import { ProcedureDto, ProfessionalResponseDto } from '../../../models/catalog.models';
import { PatientSummaryDto } from '../../../models/patient.models';
import {
  WAITLIST_SHIFT_LABELS,
  WAITLIST_STATUS_LABELS,
  WaitlistEntryDto,
  WaitlistShift,
  WaitlistStatus
} from '../../../models/waitlist.models';
import { formatLocalDate } from '../../../shared/utils/date-utils';

export interface WaitlistFreedSlot {
  date: string;
  time: string;
  doctorId: string;
  doctorName: string;
}

@Component({
  selector: 'app-waitlist-drawer',
  standalone: true,
  imports: [CommonModule, FormsModule, DrawerComponent],
  styles: [`
    .wl-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 18px;
    }
    .wl-tabs {
      display: inline-flex;
      gap: 4px;
      padding: 4px;
      background: #f1f5f9;
      border-radius: 10px;
      flex-wrap: wrap;
    }
    .wl-tab {
      border: none;
      background: transparent;
      color: var(--muted);
      font-size: 13px;
      font-weight: 600;
      padding: 6px 12px;
      border-radius: 7px;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .wl-tab:hover {
      color: var(--ink);
    }
    .wl-tab.active {
      background: #fff;
      color: var(--primary);
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
    }
    .wl-card-actions {
      margin-top: 10px;
      padding-top: 10px;
      border-top: 1px solid #f1f5f9;
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
  `],
  template: `
    <app-drawer
      [isOpen]="isOpen()"
      title="Lista de Espera da Agenda"
      kicker="ENCAIXE & WHATSAPP"
      width="620px"
      (closed)="closed.emit()"
    >
      <div class="panel-body">
      @if (freedSlot(); as slot) {
        <div style="margin-bottom: 16px; padding: 12px 14px; background: #eef7f4; border: 1px solid #c6e6da; border-radius: var(--radius); font-size: 13px;">
          <strong>Vaga liberada por cancelamento:</strong>
          {{ slot.doctorName }} em {{ slot.date.split('-').reverse().join('/') }} às {{ slot.time.slice(0, 5) }}.
          Clique em <em>Ofertar vaga</em> no paciente desejado para notificar no WhatsApp.
        </div>
      }

      <!-- Barra superior: filtro + botão adicionar -->
      <div class="wl-toolbar">
        <div class="wl-tabs" role="tablist" aria-label="Filtrar lista de espera">
          <button type="button" class="wl-tab" [class.active]="statusFilter() === 'WAITING'" (click)="setStatusFilter('WAITING')">Aguardando</button>
          <button type="button" class="wl-tab" [class.active]="statusFilter() === 'OFFERED'" (click)="setStatusFilter('OFFERED')">Ofertadas</button>
          <button type="button" class="wl-tab" [class.active]="statusFilter() === 'BOOKED'" (click)="setStatusFilter('BOOKED')">Agendadas</button>
          <button type="button" class="wl-tab" [class.active]="statusFilter() === 'ALL'" (click)="setStatusFilter('ALL')">Todas</button>
        </div>

        <button type="button" class="button primary compact" id="btn-toggle-new-waitlist" (click)="showAddForm.set(!showAddForm())">
          {{ showAddForm() ? 'Fechar formulário' : '+ Adicionar à lista' }}
        </button>
      </div>

      <!-- Formulário de inclusão -->
      @if (showAddForm()) {
        <div style="margin-bottom: 20px; padding: 14px; border: 1px solid var(--line); border-radius: var(--radius); background: #fafbfc;">
          <h3 style="margin: 0 0 12px; font-size: 14px;">Novo paciente na lista de espera</h3>

          <label class="field" style="margin-bottom: 10px;">
            Paciente *
            @if (!selectedPatient()) {
              <input
                type="text"
                [(ngModel)]="patientQuery"
                (ngModelChange)="onPatientSearch($event)"
                placeholder="Buscar por nome, telefone ou CPF..."
              />
              @if (patientResults().length > 0) {
                <div style="border: 1px solid var(--line); border-radius: var(--radius); background: #fff; max-height: 150px; overflow-y: auto; margin-top: 4px;">
                  @for (p of patientResults(); track p.id) {
                    <button
                      type="button"
                      style="display: block; width: 100%; text-align: left; padding: 8px 10px; border: none; border-bottom: 1px solid var(--line); background: none; cursor: pointer;"
                      (click)="selectPatient(p)"
                    >
                      <strong>{{ p.name }}</strong> <small style="color: var(--muted);">{{ p.phone || '' }}</small>
                    </button>
                  }
                </div>
              }
            } @else {
              <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 10px; background: #fff; border: 1px solid var(--line); border-radius: var(--radius);">
                <strong>{{ selectedPatient()!.name }}</strong>
                <button type="button" class="text-btn" (click)="clearPatient()">Trocar</button>
              </div>
            }
          </label>

          <div class="form-row">
            <label class="field">
              Profissional (opcional)
              <select [(ngModel)]="newDoctorId">
                <option value="">Qualquer profissional</option>
                @for (d of professionals(); track d.id) {
                  <option [value]="d.id">{{ d.name }}</option>
                }
              </select>
            </label>
            <label class="field">
              Procedimento (opcional)
              <select [(ngModel)]="newProcedureId">
                <option value="">Definir no encaixe</option>
                @for (pr of procedures(); track pr.id) {
                  <option [value]="pr.id">{{ pr.name }}</option>
                }
              </select>
            </label>
          </div>

          <div class="form-row">
            <label class="field">
              Turno preferido
              <select [(ngModel)]="newShift">
                <option value="ANY">Qualquer turno</option>
                <option value="MORNING">Manhã (até 12h)</option>
                <option value="AFTERNOON">Tarde (após 12h)</option>
              </select>
            </label>
            <label class="field">
              Prioridade
              <select [(ngModel)]="newPriority">
                <option [ngValue]="0">Normal</option>
                <option [ngValue]="1">Alta / Urgência</option>
              </select>
            </label>
          </div>

          <label class="field">
            Observações
            <input type="text" [(ngModel)]="newNotes" placeholder="Ex: Pode vir com 1h de antecedência" />
          </label>

          <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 10px;">
            <button type="button" class="button primary compact" [disabled]="!selectedPatient() || isSaving()" (click)="createEntry()">
              {{ isSaving() ? 'Salvando...' : 'Salvar na lista' }}
            </button>
          </div>
        </div>
      }

      <!-- Listagem -->
      @if (isLoading()) {
        <p class="time-muted">Carregando lista de espera...</p>
      } @else if (entries().length === 0) {
        <div style="padding: 24px; text-align: center; border: 1px dashed var(--line); border-radius: var(--radius); color: var(--muted);">
          Nenhum paciente encontrado nesta visão da lista de espera.
        </div>
      } @else {
        <div style="display: grid; gap: 10px;">
          @for (item of entries(); track item.id) {
            <article style="padding: 12px 14px; border: 1px solid var(--line); border-radius: var(--radius); background: #fff;">
              <div>
                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                  <strong>{{ item.patientName }}</strong>
                  @if (item.priorityLevel > 0) {
                    <span class="badge status-4">Prioridade Alta</span>
                  }
                  <span class="badge neutral">{{ statusLabel(item.status) }}</span>
                </div>
                <div style="font-size: 12px; color: var(--muted); margin-top: 4px;">
                  {{ item.doctorName || 'Qualquer profissional' }} ·
                  {{ shiftLabel(item.preferredShift) }}
                  @if (item.procedureName) { · {{ item.procedureName }} }
                  @if (item.patientPhone) { · {{ item.patientPhone }} }
                </div>
                @if (item.notes) {
                  <div style="font-size: 12px; color: var(--ink); margin-top: 4px;">{{ item.notes }}</div>
                }
                @if (item.status === 'OFFERED' && item.offeredDate) {
                  <div style="font-size: 12px; color: var(--primary); margin-top: 6px; font-weight: 600;">
                    Vaga ofertada: {{ item.offeredDate.split('-').reverse().join('/') }} às {{ (item.offeredTime || '').slice(0, 5) }}
                    ({{ item.offeredDoctorName }})
                  </div>
                }
              </div>

              @if (item.status === 'WAITING' || item.status === 'OFFERED') {
                <div class="wl-card-actions">
                  <button type="button" class="button compact" style="color: #ad3d3d; margin-right: auto;" [disabled]="isActionLoading()" (click)="cancelEntry(item)">
                    Remover
                  </button>
                  <button type="button" class="button compact" (click)="openOfferForm(item)">
                    Ofertar vaga
                  </button>
                  @if (item.status === 'OFFERED') {
                    <button type="button" class="button primary compact" [disabled]="isActionLoading()" (click)="confirmBooking(item)">
                      Confirmar &amp; Agendar
                    </button>
                  }
                </div>
              }

              <!-- Formulário inline de oferta de vaga -->
              @if (offeringEntryId() === item.id) {
                <div style="margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--line);">
                  <div class="form-row">
                    <label class="field" style="margin: 0;">
                      Profissional *
                      <select [(ngModel)]="offerDoctorId">
                        @for (d of professionals(); track d.id) {
                          <option [value]="d.id">{{ d.name }}</option>
                        }
                      </select>
                    </label>
                    <label class="field" style="margin: 0;">
                      Data *
                      <input type="date" [(ngModel)]="offerDate" />
                    </label>
                    <label class="field" style="margin: 0;">
                      Horário *
                      <input type="time" step="900" [(ngModel)]="offerTime" />
                    </label>
                  </div>
                  <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 10px;">
                    <label style="display: flex; align-items: center; gap: 6px; font-size: 13px; cursor: pointer;">
                      <input type="checkbox" [(ngModel)]="offerSendWhatsApp" />
                      Enviar oferta pelo WhatsApp do paciente
                    </label>
                    <div style="display: flex; gap: 6px;">
                      <button type="button" class="button compact" (click)="offeringEntryId.set(null)">Cancelar</button>
                      <button type="button" class="button primary compact" [disabled]="!offerDoctorId || !offerDate || !offerTime || isActionLoading()" (click)="submitOffer(item)">
                        Disparar oferta
                      </button>
                    </div>
                  </div>
                </div>
              }
            </article>
          }
        </div>
      }
      </div>
    </app-drawer>
  `
})
export class WaitlistDrawerComponent {
  private readonly waitlistService = inject(WaitlistService);
  private readonly patientsService = inject(PatientsService);
  private readonly agendaService = inject(AgendaService);
  private readonly context = inject(ClinicContextService);
  private readonly toast = inject(ToastService);

  readonly isOpen = input<boolean>(false);
  readonly freedSlot = input<WaitlistFreedSlot | null>(null);
  readonly closed = output<void>();
  readonly booked = output<void>();

  readonly statusFilter = signal<WaitlistStatus | 'ALL'>('WAITING');
  readonly entries = signal<WaitlistEntryDto[]>([]);
  readonly professionals = signal<ProfessionalResponseDto[]>([]);
  readonly procedures = signal<ProcedureDto[]>([]);
  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  readonly isActionLoading = signal(false);
  readonly showAddForm = signal(false);

  readonly patientResults = signal<PatientSummaryDto[]>([]);
  readonly selectedPatient = signal<{ id: string; name: string } | null>(null);
  patientQuery = '';
  newDoctorId = '';
  newProcedureId = '';
  newShift: WaitlistShift = 'ANY';
  newPriority = 0;
  newNotes = '';

  readonly offeringEntryId = signal<string | null>(null);
  offerDoctorId = '';
  offerDate = formatLocalDate();
  offerTime = '09:00';
  offerSendWhatsApp = true;

  private searchTimer: any = null;

  constructor() {
    this.agendaService.getProfessionals(true).subscribe(list => this.professionals.set(list || []));
    this.agendaService.getProcedures(true).subscribe(list => this.procedures.set(list || []));

    effect(() => {
      if (this.isOpen()) {
        this.loadEntries();
        const slot = this.freedSlot();
        if (slot) {
          this.offerDate = slot.date;
          this.offerTime = slot.time.slice(0, 5);
          this.offerDoctorId = slot.doctorId;
        }
      }
    });
  }

  setStatusFilter(status: WaitlistStatus | 'ALL'): void {
    this.statusFilter.set(status);
    this.loadEntries();
  }

  loadEntries(): void {
    this.isLoading.set(true);
    this.waitlistService.list({
      unitId: this.context.selectedUnitId(),
      status: this.statusFilter()
    }).subscribe({
      next: (list) => {
        this.entries.set(list || []);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false)
    });
  }

  onPatientSearch(q: string): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    if (!q || q.trim().length < 2) {
      this.patientResults.set([]);
      return;
    }
    this.searchTimer = setTimeout(() => {
      this.patientsService.search(q.trim()).subscribe({
        next: (res) => this.patientResults.set(res.content || []),
        error: () => this.patientResults.set([])
      });
    }, 250);
  }

  selectPatient(p: PatientSummaryDto): void {
    this.selectedPatient.set({ id: p.id, name: p.name });
    this.patientResults.set([]);
  }

  clearPatient(): void {
    this.selectedPatient.set(null);
    this.patientQuery = '';
  }

  createEntry(): void {
    const pat = this.selectedPatient();
    const unitId = this.context.selectedUnitId() || this.context.units()[0]?.id;
    if (!pat || !unitId) return;

    this.isSaving.set(true);
    this.waitlistService.create({
      unitId,
      patientId: pat.id,
      doctorId: this.newDoctorId || null,
      procedureId: this.newProcedureId || null,
      preferredShift: this.newShift,
      priorityLevel: this.newPriority,
      notes: this.newNotes.trim() || null
    }).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.showAddForm.set(false);
        this.clearPatient();
        this.newNotes = '';
        this.toast.success('Paciente adicionado à lista de espera.');
        this.loadEntries();
      },
      error: (err) => {
        this.isSaving.set(false);
        this.toast.error(err?.error?.detail || 'Erro ao adicionar na lista de espera.');
      }
    });
  }

  openOfferForm(item: WaitlistEntryDto): void {
    this.offeringEntryId.set(item.id);
    const slot = this.freedSlot();
    this.offerDoctorId = slot?.doctorId || item.doctorId || this.professionals()[0]?.id || '';
    this.offerDate = slot?.date || formatLocalDate();
    this.offerTime = slot?.time?.slice(0, 5) || '09:00';
    this.offerSendWhatsApp = true;
  }

  submitOffer(item: WaitlistEntryDto): void {
    this.isActionLoading.set(true);
    this.waitlistService.offerSlot(item.id, {
      date: this.offerDate,
      time: this.offerTime,
      doctorId: this.offerDoctorId || null,
      sendWhatsApp: this.offerSendWhatsApp
    }).subscribe({
      next: (res) => {
        this.isActionLoading.set(false);
        this.offeringEntryId.set(null);
        const msg = res.whatsappFeedback
          ? `Vaga ofertada (${res.whatsappFeedback})`
          : 'Vaga ofertada com sucesso.';
        this.toast.success(msg);
        this.loadEntries();
      },
      error: (err) => {
        this.isActionLoading.set(false);
        this.toast.error(err?.error?.detail || 'Erro ao ofertar vaga.');
      }
    });
  }

  confirmBooking(item: WaitlistEntryDto): void {
    this.isActionLoading.set(true);
    this.waitlistService.book(item.id).subscribe({
      next: () => {
        this.isActionLoading.set(false);
        this.toast.success('Encaixe confirmado e consulta criada na agenda!');
        this.loadEntries();
        this.booked.emit();
      },
      error: (err) => {
        this.isActionLoading.set(false);
        this.toast.error(err?.error?.detail || 'Não foi possível confirmar o encaixe.');
      }
    });
  }

  cancelEntry(item: WaitlistEntryDto): void {
    this.isActionLoading.set(true);
    this.waitlistService.cancel(item.id).subscribe({
      next: () => {
        this.isActionLoading.set(false);
        this.toast.show('Registro removido da lista de espera.');
        this.loadEntries();
      },
      error: () => this.isActionLoading.set(false)
    });
  }

  statusLabel(s: WaitlistStatus): string {
    return WAITLIST_STATUS_LABELS[s] || s;
  }

  shiftLabel(s: WaitlistShift): string {
    return WAITLIST_SHIFT_LABELS[s] || s;
  }
}
