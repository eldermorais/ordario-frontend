import { Component, effect, inject, input, output, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DrawerComponent } from '../../../shared/components/drawer/drawer.component';
import { AgendaService } from '../services/agenda.service';
import { ClinicContextService } from '../../../core/context/clinic-context.service';
import { ToastService } from '../../../core/services/toast.service';
import { ProfessionalResponseDto, ScheduleBlockDto } from '../../../models/catalog.models';
import { formatLocalDate } from '../../../shared/utils/date-utils';

@Component({
  selector: 'app-schedule-block-drawer',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DrawerComponent],
  template: `
    <app-drawer
      [isOpen]="isOpen()"
      title="Bloquear Horário"
      kicker="BLOQUEIO DE AGENDA"
      width="500px"
      (closed)="close()"
    >
      <form [formGroup]="blockForm" (ngSubmit)="onSubmit()" class="panel-form" novalidate>
        <div class="panel-body">
          @if (errorMessage()) {
            <div class="form-error" role="alert">
              {{ errorMessage() }}
            </div>
          }

          <!-- Unidade -->
          <label class="field" for="block-unit">
            Unidade *
            <select id="block-unit" formControlName="unitId">
              @for (u of units(); track u.id) {
                <option [value]="u.id">{{ u.name }}</option>
              }
            </select>
          </label>

          <div style="margin-bottom: 16px;">
            <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: 14px;">
              <input type="checkbox" formControlName="allUnits" />
              <span>Aplicar bloqueio a todas as unidades</span>
            </label>
          </div>

          <!-- Profissional -->
          <label class="field" for="block-professional">
            Profissional *
            <select id="block-professional" formControlName="professionalId">
              <option value="">Selecione o profissional</option>
              @for (doc of professionals(); track doc.id) {
                <option [value]="doc.id">{{ doc.name }} ({{ doc.specialtyName }})</option>
              }
            </select>
          </label>

          <!-- Período: Datas -->
          <div class="form-row">
            <label class="field" for="block-start-date">
              Data de Início *
              <input id="block-start-date" type="date" formControlName="startDate" />
            </label>

            <label class="field" for="block-end-date">
              Data de Término *
              <input id="block-end-date" type="date" formControlName="endDate" />
            </label>
          </div>

          <!-- Dia inteiro ou faixa de horário -->
          <div style="margin-bottom: 16px;">
            <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: 14px;">
              <input type="checkbox" formControlName="allDay" (change)="onAllDayChange()" />
              <strong>Dia inteiro</strong>
            </label>
          </div>

          @if (!blockForm.get('allDay')?.value) {
            <div class="form-row">
              <label class="field" for="block-start-time">
                Horário de Início *
                <input id="block-start-time" type="time" formControlName="startTime" />
              </label>

              <label class="field" for="block-end-time">
                Horário de Término *
                <input id="block-end-time" type="time" formControlName="endTime" />
              </label>
            </div>
          }

          <!-- Motivo do Bloqueio -->
          <label class="field" for="block-reason">
            Motivo do Bloqueio *
            <textarea
              id="block-reason"
              formControlName="reason"
              rows="3"
              placeholder="Ex: Feriado local, manutenção predial, folga médica, congresso..."
            ></textarea>
          </label>

          <p class="info-note">
            Os horários bloqueados não aceitarão novas consultas. Agendamentos preexistentes serão sinalizados com aviso.
          </p>
        </div>

        <div class="panel-footer">
          <button type="button" class="button" (click)="close()">
            Voltar
          </button>
          <button
            type="submit"
            class="button primary"
            [disabled]="blockForm.invalid || isSubmitting()"
          >
            @if (isSubmitting()) {
              Salvando...
            } @else {
              Bloquear Horário
            }
          </button>
        </div>
      </form>
    </app-drawer>
  `
})
export class ScheduleBlockDrawerComponent {
  private readonly agendaService = inject(AgendaService);
  private readonly context = inject(ClinicContextService);
  private readonly toast = inject(ToastService);

  readonly isOpen = input<boolean>(false);
  readonly initialDate = input<string>('');
  readonly initialDoctorId = input<string>('');

  readonly saved = output<ScheduleBlockDto>();
  readonly closed = output<void>();

  readonly professionals = signal<ProfessionalResponseDto[]>([]);
  readonly isSubmitting = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  readonly units = computed(() => this.context.units());

  readonly blockForm = new FormGroup({
    unitId: new FormControl('', [Validators.required]),
    allUnits: new FormControl(false),
    professionalId: new FormControl('', [Validators.required]),
    startDate: new FormControl('', [Validators.required]),
    endDate: new FormControl('', [Validators.required]),
    allDay: new FormControl(false),
    startTime: new FormControl('08:00', [Validators.required]),
    endTime: new FormControl('18:00', [Validators.required]),
    reason: new FormControl('', [Validators.required])
  });

  constructor() {
    this.agendaService.getProfessionals(true).subscribe({
      next: (docs) => this.professionals.set(docs),
      error: () => {}
    });

    effect(() => {
      if (this.isOpen()) {
        const today = this.initialDate() || formatLocalDate();
        const selectedUnit = this.context.selectedUnitId();

        this.blockForm.reset({
          unitId: selectedUnit || (this.units().length > 0 ? this.units()[0].id : ''),
          allUnits: false,
          professionalId: this.initialDoctorId() || '',
          startDate: today,
          endDate: today,
          allDay: false,
          startTime: '08:00',
          endTime: '12:00',
          reason: ''
        });
        this.onAllDayChange();
        this.errorMessage.set(null);
      }
    });
  }

  onAllDayChange(): void {
    const isAllDay = this.blockForm.get('allDay')?.value;
    if (isAllDay) {
      this.blockForm.get('startTime')?.clearValidators();
      this.blockForm.get('endTime')?.clearValidators();
    } else {
      this.blockForm.get('startTime')?.setValidators([Validators.required]);
      this.blockForm.get('endTime')?.setValidators([Validators.required]);
    }
    this.blockForm.get('startTime')?.updateValueAndValidity();
    this.blockForm.get('endTime')?.updateValueAndValidity();
  }

  onSubmit(): void {
    if (this.blockForm.invalid) return;

    const f = this.blockForm.value;
    const isAllDay = !!f.allDay;
    const allUnits = !!f.allUnits;

    if (f.endDate! < f.startDate!) {
      this.errorMessage.set('A data de término do bloqueio não pode ser anterior à data de início.');
      return;
    }

    if (!isAllDay && f.startDate === f.endDate && (f.endTime || '') <= (f.startTime || '')) {
      this.errorMessage.set('O horário de término deve ser posterior ao horário de início.');
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const dto: ScheduleBlockDto = {
      unitId: allUnits ? null : (f.unitId || null),
      professionalId: f.professionalId!,
      scope: allUnits ? 'ALL_UNITS' : 'UNIT',
      startDate: f.startDate!,
      endDate: f.endDate!,
      startTime: isAllDay ? null : (f.startTime || '00:00'),
      endTime: isAllDay ? null : (f.endTime || '23:59'),
      allDay: isAllDay,
      reason: f.reason!.trim(),
      active: true
    };

    this.agendaService.createScheduleBlock(dto).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        this.toast.success('Horário bloqueado com sucesso.');
        this.saved.emit(res);
        this.close();
      },
      error: (err) => {
        this.isSubmitting.set(false);
        const msg = err.error?.detail || err.error?.message || 'Erro ao registrar bloqueio de horário.';
        this.errorMessage.set(msg);
        this.toast.error(msg);
      }
    });
  }

  close(): void {
    this.closed.emit();
  }
}
