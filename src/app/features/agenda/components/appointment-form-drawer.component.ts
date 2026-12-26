import { Component, effect, inject, input, output, signal, computed } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { DrawerComponent } from '../../../shared/components/drawer/drawer.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { AgendaService } from '../services/agenda.service';
import { PatientsService } from '../../patients/services/patients.service';
import { QuotesPackagesService, SessionPackageDto } from '../../finance/services/quotes-packages.service';
import { ClinicContextService } from '../../../core/context/clinic-context.service';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import {
  AppointmentCreateDto,
  AppointmentResponseDto
} from '../../../models/scheduling.models';
import { ProcedureDto, ProfessionalResponseDto } from '../../../models/catalog.models';
import { PatientSummaryDto } from '../../../models/patient.models';
import { formatLocalDate } from '../../../shared/utils/date-utils';

@Component({
  selector: 'app-appointment-form-drawer',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DrawerComponent, IconComponent],
  template: `
    <app-drawer
      [isOpen]="isOpen()"
      [title]="appointment() ? 'Remarcar Consulta' : 'Nova Consulta'"
      kicker="AGENDAMENTO"
      width="540px"
      (closed)="attemptClose()"
    >
      <form [formGroup]="bookingForm" (ngSubmit)="onSubmit()" class="panel-form" novalidate>
        <div class="panel-body">
          @if (errorMessage()) {
            <div class="form-error" role="alert">
              {{ errorMessage() }}
            </div>
          }

          <!-- Busca de Paciente -->
          <label class="field">
            Paciente *
            @if (appointment()) {
              <input type="text" [value]="patientSearchQuery()" readonly style="background: var(--bg);" />
            } @else if (!selectedPatient()) {
              <div class="search-input">
                <app-icon name="search" [size]="18" />
                <input
                  type="text"
                  [value]="patientSearchQuery()"
                  (input)="onPatientSearchInput($event)"
                  placeholder="Buscar por nome, CPF ou telefone"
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
                <button
                  type="button"
                  class="patient-result"
                  (click)="selectPatient(p)"
                >
                  <strong>{{ p.name }}</strong>
                  <small>{{ p.phone || 'Sem telefone' }} · Nasc: {{ p.dob | date:'dd/MM/yyyy' }}</small>
                </button>
              }
            </div>
          }

          <!-- Unidade de Atendimento -->
          <label class="field" for="booking-unit">
            Unidade *
            <select id="booking-unit" formControlName="unitId" (change)="onUnitChange()">
              @for (u of units(); track u.id) {
                <option [value]="u.id">{{ u.name }}</option>
              }
            </select>
          </label>

          <!-- Médico / Profissional -->
          <label class="field" for="booking-doctor">
            Médico *
            <select id="booking-doctor" formControlName="doctorId" (change)="onDoctorChange()">
              <option value="">Selecione o profissional</option>
              @for (doc of doctors(); track doc.id) {
                <option [value]="doc.id">
                  {{ doc.name }} ({{ doc.specialtyName }})
                </option>
              }
            </select>
          </label>

          @if (doctors().length === 0) {
            <p class="settings-warning" style="margin-top: -12px; margin-bottom: 16px;">
              Nenhum profissional elegível nesta unidade.
            </p>
          }

          <!-- Procedimento -->
          <label class="field" for="booking-procedure">
            Procedimento *
            <select id="booking-procedure" formControlName="procedureId" (change)="onProcedureChange()">
              <option value="">Selecione o procedimento</option>
              @for (proc of procedures(); track proc.id) {
                <option [value]="proc.id">
                  {{ proc.name }} ({{ proc.defaultDurationMinutes || proc.durationMinutes || 30 }} min)
                </option>
              }
            </select>
          </label>

          @if (combinationFeedback()) {
            <p class="field-hint" style="margin-top: -12px; margin-bottom: 16px; color: var(--muted); font-size: 13px;">
              {{ combinationFeedback() }}
            </p>
          }

          <!-- Pacote de Sessões Ativo -->
          @if (activePackages().length > 0) {
            <label class="field" for="booking-package">
              Vincular a pacote de sessões ativo (opcional)
              <select id="booking-package" formControlName="sessionPackageId">
                <option value="">Avulso (não vincular a pacote)</option>
                @for (pkg of activePackages(); track pkg.id) {
                  <option [value]="pkg.id">
                    {{ pkg.name }} ({{ pkg.usedSessions }}/{{ pkg.totalSessions }} sessões usadas)
                  </option>
                }
              </select>
            </label>
          }

          <!-- Data e Duração -->
          <div class="form-row">
            <label class="field" for="booking-date">
              Data *
              <input id="booking-date" type="date" formControlName="date" (change)="onDateChange()" />
            </label>

            <label class="field" for="booking-duration">
              Duração (minutos)
              <input id="booking-duration" type="number" formControlName="durationMinutes" min="15" step="15" />
            </label>
          </div>

          <!-- Horário -->
          <label class="field" for="booking-time">
            Horário de Início *
            <input id="booking-time" type="time" formControlName="time" step="900" />
          </label>

          <!-- Consulta de slots disponíveis -->
          <div class="settings-actions" style="margin-bottom: 14px;">
            <button
              type="button"
              class="button compact"
              (click)="findEligibleSlots()"
              [disabled]="!bookingForm.get('doctorId')?.value || !bookingForm.get('procedureId')?.value || !bookingForm.get('date')?.value"
            >
              Consultar horários livres
            </button>
          </div>

          @if (eligibleSlots().length > 0) {
            <div class="booking-slots" role="status" style="margin-bottom: 16px;">
              @for (slot of eligibleSlots(); track slot.time) {
                <button
                  type="button"
                  class="button compact"
                  [class.primary]="bookingForm.get('time')?.value === slot.time"
                  (click)="selectSlot(slot.time)"
                >
                  {{ slot.time }}
                </button>
              }
            </div>
          } @else if (searchedSlots() && eligibleSlots().length === 0) {
            <p class="time-muted" style="margin-bottom: 16px;">
              Nenhum horário livre nesta data para a combinação de médico e procedimento.
            </p>
          }

          <!-- Banner de Disponibilidade em Tempo Real -->
          @if (availabilityText()) {
            <div
              class="availability"
              style="margin-bottom: 20px; padding: 12px 14px; border-radius: var(--radius); font-size: 14px;"
              [style.background]="isSlotValid() ? '#eef7f4' : '#fff3cd'"
              [style.border]="isSlotValid() ? '1px solid #d1eae1' : '1px solid #ffeeba'"
              [style.color]="isSlotValid() ? '#0b4b39' : '#856404'"
            >
              {{ availabilityText() }}
            </div>
          }

          <!-- Justificativa (se remarcação) ou Observação -->
          @if (appointment()) {
            <label class="field" for="reschedule-reason">
              Motivo da Remarcação *
              <textarea
                id="reschedule-reason"
                formControlName="reason"
                rows="2"
                placeholder="Ex: Pedido do paciente, necessidade médica..."
              ></textarea>
            </label>
          } @else {
            <label class="field" for="booking-notes">
              Observações Administrativas (opcional)
              <textarea
                id="booking-notes"
                formControlName="administrativeNotes"
                rows="2"
                placeholder="Ex: Primeira consulta, paciente com mobilidade reduzida..."
              ></textarea>
            </label>
          }

          <p class="info-note">
            O funcionamento, a disponibilidade, os bloqueios e os conflitos são validados pelo servidor ao salvar.
          </p>
        </div>

        <div class="panel-footer">
          <button type="button" class="button" (click)="attemptClose()">
            Voltar
          </button>
          <button
            type="submit"
            class="button primary"
            [disabled]="bookingForm.invalid || !selectedPatient() || isSubmitting()"
          >
            @if (isSubmitting()) {
              Salvando...
            } @else {
              {{ appointment() ? 'Salvar alteração' : 'Agendar consulta' }}
            }
          </button>
        </div>
      </form>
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
      margin-top: -12px; margin-bottom: 20px; max-height: 200px;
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
export class AppointmentFormDrawerComponent {
  private readonly agendaService = inject(AgendaService);
  private readonly patientsService = inject(PatientsService);
  private readonly quotesPackagesService = inject(QuotesPackagesService);
  private readonly context = inject(ClinicContextService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);

  readonly isOpen = input<boolean>(false);
  readonly appointment = input<AppointmentResponseDto | null>(null);
  readonly initialPatient = input<{ id: string; name: string } | null>(null);
  readonly initialDate = input<string>('');
  readonly initialTime = input<string>('');
  readonly initialDoctorId = input<string>('');

  readonly saved = output<AppointmentResponseDto>();
  readonly closed = output<void>();

  readonly units = computed(() => this.context.units());
  readonly doctors = signal<ProfessionalResponseDto[]>([]);
  readonly procedures = signal<ProcedureDto[]>([]);
  readonly eligibleSlots = signal<{ time: string }[]>([]);
  readonly searchedSlots = signal<boolean>(false);

  readonly patientSearchQuery = signal<string>('');
  readonly patientResults = signal<PatientSummaryDto[]>([]);
  readonly selectedPatient = signal<{ id: string; name: string } | null>(null);
  readonly activePackages = signal<SessionPackageDto[]>([]);

  readonly combinationFeedback = signal<string>('');
  readonly isSubmitting = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  readonly bookingForm = new FormGroup({
    unitId: new FormControl('', [Validators.required]),
    doctorId: new FormControl('', [Validators.required]),
    procedureId: new FormControl('', [Validators.required]),
    date: new FormControl('', [Validators.required]),
    time: new FormControl('09:00', [Validators.required]),
    durationMinutes: new FormControl(30, [Validators.required, Validators.min(15)]),
    reason: new FormControl(''),
    administrativeNotes: new FormControl(''),
    sessionPackageId: new FormControl('')
  });

  private searchDebounce: any = null;
  private readonly formTick = signal(0);

  readonly isSlotValid = computed(() => {
    this.formTick();
    return !!this.bookingForm.get('time')?.value && !!this.bookingForm.get('durationMinutes')?.value;
  });

  readonly availabilityText = computed(() => {
    this.formTick();
    const timeVal = this.bookingForm.get('time')?.value;
    const durVal = this.bookingForm.get('durationMinutes')?.value;
    if (!timeVal || !durVal) return null;

    const [h, m] = timeVal.split(':').map(Number);
    const endMinutes = h * 60 + m + Number(durVal);
    const endH = Math.floor(endMinutes / 60) % 24;
    const endM = endMinutes % 60;
    const endTimeStr = `${endH.toString().padStart(2, '0')}:${endM.toString().padStart(2, '0')}`;

    return `Horário selecionado · término previsto às ${endTimeStr}`;
  });

  constructor() {
    this.loadCatalogData();

    this.bookingForm.valueChanges.subscribe(() => {
      this.formTick.update(v => v + 1);
    });

    effect(() => {
      if (this.isOpen()) {
        const appt = this.appointment();
        const currentUnit = this.context.selectedUnitId() || (this.units().length > 0 ? this.units()[0].id : '');

        if (appt) {
          this.selectedPatient.set({ id: appt.patientId, name: appt.patientName });
          this.patientSearchQuery.set(appt.patientName);
          this.bookingForm.patchValue({
            unitId: appt.unitId,
            doctorId: appt.doctorId,
            procedureId: appt.procedureId,
            date: appt.date,
            time: (appt.time || '09:00').slice(0, 5),
            durationMinutes: appt.durationMinutes,
            reason: '',
            administrativeNotes: appt.administrativeNotes || '',
            sessionPackageId: appt.sessionPackageId || ''
          });
          this.loadActivePackages(appt.patientId);
          this.bookingForm.get('reason')?.setValidators([Validators.required]);
        } else {
          const patient = this.initialPatient();
          this.selectedPatient.set(patient);
          this.patientSearchQuery.set(patient?.name ?? '');
          this.bookingForm.reset({
            unitId: currentUnit,
            doctorId: this.initialDoctorId() || '',
            procedureId: '',
            date: this.initialDate() || formatLocalDate(),
            time: (this.initialTime() || '09:00').slice(0, 5),
            durationMinutes: 30,
            sessionPackageId: ''
          });
          if (patient?.id) {
            this.loadActivePackages(patient.id);
          } else {
            this.activePackages.set([]);
          }
          this.bookingForm.get('reason')?.clearValidators();
        }
        this.bookingForm.get('reason')?.updateValueAndValidity();
        this.formTick.update(v => v + 1);
        this.patientResults.set([]);
        this.eligibleSlots.set([]);
        this.searchedSlots.set(false);
        this.errorMessage.set(null);
        this.combinationFeedback.set('');
      }
    });
  }

  loadCatalogData(): void {
    this.agendaService.getProfessionals(true).subscribe({
      next: (docs) => this.doctors.set(docs)
    });
    this.agendaService.getProcedures(true).subscribe({
      next: (procs) => this.procedures.set(procs)
    });
  }

  onUnitChange(): void {
    this.combinationFeedback.set('Unidade alterada. Revise o profissional e procedimento.');
    this.eligibleSlots.set([]);
    this.searchedSlots.set(false);
  }

  onPatientSearchInput(event: Event): void {
    const query = (event.target as HTMLInputElement).value;
    this.patientSearchQuery.set(query);
    if (this.searchDebounce) clearTimeout(this.searchDebounce);

    if (query.trim().length >= 2) {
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
    this.patientSearchQuery.set(p.name);
    this.patientResults.set([]);
    this.bookingForm.patchValue({ sessionPackageId: '' });
    this.loadActivePackages(p.id);
  }

  clearPatient(): void {
    this.selectedPatient.set(null);
    this.patientSearchQuery.set('');
    this.patientResults.set([]);
    this.activePackages.set([]);
    this.bookingForm.patchValue({ sessionPackageId: '' });
  }

  private loadActivePackages(patientId: string): void {
    this.quotesPackagesService.listActivePackagesByPatient(patientId).subscribe({
      next: (pkgs) => this.activePackages.set(pkgs || []),
      error: () => this.activePackages.set([])
    });
  }

  onDoctorChange(): void {
    this.combinationFeedback.set('Profissional selecionado. Selecione um procedimento.');
    this.eligibleSlots.set([]);
    this.searchedSlots.set(false);
  }

  onProcedureChange(): void {
    const procId = this.bookingForm.get('procedureId')?.value;
    const proc = this.procedures().find(p => p.id === procId);
    if (proc) {
      const dur = proc.defaultDurationMinutes || proc.durationMinutes || 30;
      this.bookingForm.patchValue({ durationMinutes: dur });
      this.combinationFeedback.set(`${dur} minutos · Duração padrão do procedimento. Ajustes manuais serão revalidados.`);
    } else {
      this.combinationFeedback.set('');
    }
    this.eligibleSlots.set([]);
    this.searchedSlots.set(false);
  }

  onDateChange(): void {
    this.eligibleSlots.set([]);
    this.searchedSlots.set(false);
  }

  findEligibleSlots(): void {
    const unitId = this.bookingForm.get('unitId')?.value || this.context.selectedUnitId();
    const docId = this.bookingForm.get('doctorId')?.value;
    const procId = this.bookingForm.get('procedureId')?.value;
    const date = this.bookingForm.get('date')?.value;

    if (!unitId || !docId || !procId || !date) return;

    this.agendaService.getAvailableSlots(unitId, docId, procId, date).subscribe({
      next: (slots) => {
        this.eligibleSlots.set(slots);
        this.searchedSlots.set(true);
      },
      error: () => {
        this.eligibleSlots.set([]);
        this.searchedSlots.set(true);
      }
    });
  }

  selectSlot(time: string): void {
    this.bookingForm.patchValue({ time: time.slice(0, 5) });
  }

  async attemptClose(): Promise<void> {
    const hasSearchText = !this.appointment() && !this.initialPatient() && this.patientSearchQuery().trim().length > 0;
    if (this.bookingForm.dirty || hasSearchText) {
      const ok = await this.dialog.confirm({
        title: 'Descartar alterações?',
        message: 'O preenchimento do agendamento será perdido.',
        confirmText: 'Descartar',
        cancelText: 'Continuar editando',
        danger: true
      });
      if (!ok) return;
    }
    this.close();
  }

  onSubmit(): void {
    if (this.bookingForm.invalid || !this.selectedPatient()) return;

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const f = this.bookingForm.value;
    const existing = this.appointment();

    if (existing) {
      this.agendaService.reschedule(existing.id, {
        newDate: f.date!,
        newTime: f.time!.slice(0, 5),
        newDurationMinutes: Number(f.durationMinutes),
        newDoctorId: f.doctorId || undefined,
        newProcedureId: f.procedureId || undefined,
        reason: f.reason?.trim() || 'Remarcação solicitada',
        sessionPackageId: f.sessionPackageId || null
      }).subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          this.toast.success('Consulta remarcada com sucesso.');
          this.saved.emit(res);
          this.close();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          const msg = err.error?.detail || err.error?.message || 'Erro ao remarcar consulta.';
          this.errorMessage.set(msg);
          this.toast.error(msg);
        }
      });
    } else {
      const dto: AppointmentCreateDto = {
        unitId: f.unitId || this.context.selectedUnitId()!,
        doctorId: f.doctorId!,
        patientId: this.selectedPatient()!.id,
        procedureId: f.procedureId!,
        date: f.date!,
        time: f.time!,
        durationMinutes: Number(f.durationMinutes),
        administrativeNotes: f.administrativeNotes || undefined,
        sessionPackageId: f.sessionPackageId || null
      };

      this.agendaService.create(dto).subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          this.toast.success('Consulta agendada com sucesso.');
          this.saved.emit(res);
          this.close();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          const msg = err.error?.detail || err.error?.message || 'Erro ao agendar consulta.';
          this.errorMessage.set(msg);
          this.toast.error(msg);
        }
      });
    }
  }

  close(): void {
    this.closed.emit();
  }
}
