import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AgendaService } from '../../agenda/services/agenda.service';
import { ClinicalService } from '../services/clinical.service';
import { ClinicContextService } from '../../../core/context/clinic-context.service';
import { AuthService } from '../../../core/auth/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { UiPageHeaderComponent } from '../../../shared/components/ui-page-header/ui-page-header.component';
import { UiKpiCardComponent } from '../../../shared/components/ui-kpi-card/ui-kpi-card.component';
import { AppointmentResponseDto, AppointmentStatus } from '../../../models/scheduling.models';
import { formatLocalDate, formatTimeShort } from '../../../shared/utils/date-utils';

@Component({
  selector: 'app-encounter-list',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, StatusBadgeComponent, UiPageHeaderComponent, UiKpiCardComponent],
  template: `
    <app-page-header
      eyebrow="CONSULTÓRIO MÉDICO"
      title="Atendimentos do Dia"
      subtitle="Área clínica · Prontuário eletrônico e evolução médica estruturada."
    />

    <!-- Banner de Atendimento Ativo (Trava Concorrente) -->
    @if (activeEncounterAppointment(); as active) {
      <div class="settings-warning" role="alert" style="margin-bottom: 22px; display: flex; align-items: center; justify-content: space-between; gap: 16px;">
        <div>
          <strong>Atendimento em andamento:</strong>
          <span> Há uma consulta aberta com <strong>{{ active.patientName }}</strong> desde {{ active.startedAt | date:'HH:mm' }}.</span>
        </div>
        <button
          type="button"
          class="button primary compact"
          (click)="resumeEncounter(active)"
        >
          Retomar Atendimento
        </button>
      </div>
    }

    <!-- Filtros da Fila Clínica -->
    <section class="medical-list">
      <div class="medical-filters">
        <label class="field">
          Data
          <div style="display: flex; align-items: center; gap: 8px; margin-top: 9px;">
            <input type="date" [value]="selectedDate()" (change)="onDateChange($event)" style="margin-top: 0;" />
            <button type="button" class="button compact" (click)="goToToday()">Hoje</button>
          </div>
        </label>

        <label class="field medical-search">
          Buscar paciente
          <input
            type="search"
            id="encounter-search"
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
            placeholder="Nome do paciente"
            autocomplete="off"
          />
        </label>

        <label class="field">
          Status
          <select id="encounter-status" [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event)">
            <option value="all">Todos os status</option>
            <option value="WAITING">Aguardando atendimento</option>
            <option value="IN_PROGRESS">Em atendimento</option>
            <option value="FINISHED">Finalizados</option>
          </select>
        </label>

        @if (searchQuery() || statusFilter() !== 'all') {
          <div style="display: flex; align-items: flex-end;">
            <button type="button" class="button" id="encounter-clear-filters" (click)="clearFilters()">
              Limpar filtros
            </button>
          </div>
        }
      </div>

      <!-- Contadores Clínicos -->
      <div class="medical-counts">
        <app-kpi-card
          label="Aguardando na recepção"
          [value]="countWaiting()"
          icon="clock"
          tone="warn"
          [clickable]="true"
          [active]="statusFilter() === 'WAITING'"
          (cardClick)="toggleStatusCard('WAITING')"
        />
        <app-kpi-card
          label="Em atendimento"
          [value]="countInProgress()"
          icon="reception"
          tone="info"
          [clickable]="true"
          [active]="statusFilter() === 'IN_PROGRESS'"
          (cardClick)="toggleStatusCard('IN_PROGRESS')"
        />
        <app-kpi-card
          label="Atendimentos finalizados"
          [value]="countFinished()"
          icon="check"
          tone="primary"
          [clickable]="true"
          [active]="statusFilter() === 'FINISHED'"
          (cardClick)="toggleStatusCard('FINISHED')"
        />
      </div>

      <!-- Tabela de Pacientes -->
      <section class="patients-card">
        <div class="reception-table-heading">
          <h2>Fila de Consultas do Dia</h2>
          <span>{{ context.selectedUnit()?.name || 'Selecione uma unidade' }}</span>
        </div>

        @if (isLoading()) {
          <div class="patient-state" role="status">
            <div class="spinner"></div>
            <h2>Carregando atendimentos...</h2>
          </div>
        } @else if (filteredAppointments().length === 0) {
          <div class="patient-state">
            <app-icon name="reception" [size]="40" />
            <h2>Nenhum paciente aguardando atendimento</h2>
            <p>Selecione outra data ou aguarde o check-in de chegada pela recepção.</p>
          </div>
        } @else {
          <div class="table-scroll">
            <table class="patient-table medical-table">
              <thead>
                <tr>
                  <th scope="col">Paciente</th>
                  <th scope="col">Horário / Chegada</th>
                  <th scope="col">Procedimento</th>
                  <th scope="col">Status</th>
                  <th scope="col">Ação Clínica</th>
                </tr>
              </thead>
              <tbody>
                @for (appt of filteredAppointments(); track appt.id) {
                  <tr>
                    <td>
                      <strong>{{ appt.patientName }}</strong>
                      @if (appt.patientDob) {
                        <small>Nasc: {{ appt.patientDob | date:'dd/MM/yyyy' }}</small>
                      } @else if (appt.unitName) {
                        <small class="time-muted">{{ appt.unitName }}</small>
                      }
                    </td>
                    <td>
                      <strong>{{ formatTimeShort(appt.time) }}</strong>
                      @if (appt.arrivalAt) {
                        <small>Chegada: {{ appt.arrivalAt | date:'HH:mm' }}</small>
                      } @else {
                        <small class="time-muted">Ainda não chegou</small>
                      }
                    </td>
                    <td>
                      {{ appt.procedureName }}
                    </td>
                    <td>
                      <app-status-badge [status]="appt.status" />
                    </td>
                    <td>
                      <div class="row-actions" style="display: flex; gap: 6px; flex-wrap: wrap;">
                        <button
                          type="button"
                          class="table-action"
                          (click)="openChart(appt.patientId)"
                        >
                          Ver prontuário
                        </button>

                        @if (appt.status === 'WAITING') {
                          <button
                            type="button"
                            class="button compact primary"
                            [disabled]="!!activeEncounterAppointment() && activeEncounterAppointment()?.id !== appt.id"
                            (click)="startEncounter(appt)"
                          >
                            Iniciar atendimento
                          </button>
                        } @else if (appt.status === 'IN_PROGRESS') {
                          <button
                            type="button"
                            class="button compact primary"
                            (click)="resumeEncounter(appt)"
                          >
                            Retomar atendimento
                          </button>
                        } @else if (appt.status === 'FINISHED') {
                          <button
                            type="button"
                            class="button compact"
                            (click)="viewEncounter(appt)"
                          >
                            Consultar registro
                          </button>
                        }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </section>
  `
})
export class EncounterListComponent implements OnInit {
  private readonly agendaService = inject(AgendaService);
  private readonly clinicalService = inject(ClinicalService);
  readonly context = inject(ClinicContextService);
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);

  readonly selectedDate = signal<string>(formatLocalDate());
  readonly appointments = signal<AppointmentResponseDto[]>([]);
  readonly isLoading = signal<boolean>(false);

  readonly searchQuery = signal<string>('');
  readonly statusFilter = signal<string>('all');
  readonly formatTimeShort = formatTimeShort;

  readonly activeEncounterAppointment = computed(() => {
    return this.appointments().find(a => a.status === AppointmentStatus.IN_PROGRESS) ?? null;
  });

  readonly countWaiting = computed(() => {
    return this.appointments().filter(a => a.status === AppointmentStatus.WAITING).length;
  });

  readonly countInProgress = computed(() => {
    return this.appointments().filter(a => a.status === AppointmentStatus.IN_PROGRESS).length;
  });

  readonly countFinished = computed(() => {
    return this.appointments().filter(a => a.status === AppointmentStatus.FINISHED).length;
  });

  readonly filteredAppointments = computed(() => {
    let list = this.appointments();
    const query = this.searchQuery().trim().toLowerCase();
    const status = this.statusFilter();

    if (query) {
      list = list.filter(a => a.patientName.toLowerCase().includes(query));
    }

    if (status !== 'all') {
      list = list.filter(a => a.status === status);
    }

    return [...list].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  });

  clearFilters(): void {
    this.searchQuery.set('');
    this.statusFilter.set('all');
  }

  goToToday(): void {
    this.selectedDate.set(formatLocalDate());
  }

  toggleStatusCard(status: string): void {
    this.statusFilter.set(this.statusFilter() === status ? 'all' : status);
  }

  constructor() {
    effect(() => {
      const unitId = this.context.selectedUnitId();
      const date = this.selectedDate();
      if (unitId && date) {
        this.loadAppointments();
      }
    });
  }

  ngOnInit(): void {
    this.loadAppointments();
  }

  loadAppointments(): void {
    const unitId = this.context.selectedUnitId();
    if (!unitId) return;

    this.isLoading.set(true);
    const doctorId = this.auth.currentUser()?.professionalId || undefined;

    this.agendaService.listAppointments(unitId, doctorId, undefined, this.selectedDate(), this.selectedDate()).subscribe({
      next: (list) => {
        this.appointments.set(list);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false)
    });
  }

  onDateChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedDate.set(input.value);
  }

  async startEncounter(appt: AppointmentResponseDto): Promise<void> {
    if (this.activeEncounterAppointment()) {
      this.toast.show('Você já possui um atendimento em andamento. Finalize ou retome a consulta aberta.');
      return;
    }

    const ok = await this.dialog.confirm({
      title: 'Iniciar atendimento médico?',
      message: `Paciente: ${appt.patientName} · Procedimento: ${appt.procedureName}. A consulta passará para o status "Em atendimento".`,
      confirmText: 'Iniciar Atendimento'
    });

    if (ok) {
      this.clinicalService.startEncounter({ appointmentId: appt.id }).subscribe({
        next: (enc) => {
          this.toast.show('Atendimento iniciado.');
          this.router.navigate(['/atendimento', enc.id]);
        },
        error: (err) => {
          this.toast.show(err.error?.detail || 'Erro ao iniciar atendimento.');
        }
      });
    }
  }

  resumeEncounter(appt: AppointmentResponseDto): void {
    this.clinicalService.getByAppointmentId(appt.id).subscribe({
      next: (enc) => {
        if (enc) {
          this.router.navigate(['/atendimento', enc.id]);
        }
      }
    });
  }

  viewEncounter(appt: AppointmentResponseDto): void {
    this.clinicalService.getByAppointmentId(appt.id).subscribe({
      next: (enc) => {
        if (enc) {
          this.router.navigate(['/atendimento', enc.id]);
        }
      }
    });
  }

  openChart(patientId: string): void {
    this.router.navigate(['/prontuario', patientId]);
  }
}
