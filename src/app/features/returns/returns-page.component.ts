import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ReturnsService } from './services/returns.service';
import { AgendaService } from '../agenda/services/agenda.service';
import { AuthService } from '../../core/auth/auth.service';
import { ClinicContextService } from '../../core/context/clinic-context.service';
import { ToastService } from '../../core/services/toast.service';
import { DialogService } from '../../core/services/dialog.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { DrawerComponent } from '../../shared/components/drawer/drawer.component';
import { UiPageHeaderComponent } from '../../shared/components/ui-page-header/ui-page-header.component';
import {
  CloseReturnTaskDto,
  ReopenReturnTaskDto,
  ReturnTaskDetailDto,
  ReturnTaskResponseDto,
  ReturnTaskStatus
} from '../../models/returns.models';
import { ProfessionalResponseDto, ProcedureDto } from '../../models/catalog.models';
import { AppointmentResponseDto, AppointmentStatus, APPOINTMENT_STATUS_LABELS } from '../../models/scheduling.models';
import { formatTimeShort } from '../../shared/utils/date-utils';

export const RETURN_STATUS_LABELS: Record<ReturnTaskStatus, string> = {
  pending: 'Pendente de agendamento',
  scheduled: 'Agendado',
  completed: 'Realizado',
  closed: 'Encerrado sem agendamento'
};

export const CLOSE_REASONS = {
  declined: 'Paciente não deseja agendar',
  elsewhere: 'Paciente informou atendimento em outro local',
  unable: 'Não foi possível concluir o agendamento',
  other: 'Outro motivo administrativo'
};

@Component({
  selector: 'app-returns-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, DrawerComponent, UiPageHeaderComponent],
  template: `
    @if (!canManage()) {
      <section class="patient-state" role="alert">
        <h2>Acesso indisponível</h2>
        <p>Este perfil pode acompanhar consultas próprias na Agenda, mas não operar pendências administrativas de retorno.</p>
      </section>
    } @else {
      <app-page-header
        eyebrow="RECEPÇÃO E CONTINUIDADE"
        title="Retornos"
        subtitle="Acompanhamento e agendamento de retornos clínicos indicados."
      />

      <section class="return-page">
        <!-- Filtros -->
        <div class="medical-filters return-filters">
          <label class="field return-search">
            Paciente
            <input
              id="return-query"
              type="search"
              [(ngModel)]="filterQuery"
              (ngModelChange)="onFilterChange()"
              placeholder="Buscar por nome"
            />
          </label>

          <label class="field">
            Unidade de origem
            <select
              id="return-unit"
              [(ngModel)]="filterUnit"
              (ngModelChange)="onFilterChange()"
            >
              <option value="all">Todas autorizadas</option>
              @for (unit of authorizedUnits(); track unit.id) {
                <option [value]="unit.id">{{ unit.name }}</option>
              }
            </select>
          </label>

          <label class="field">
            Profissional sugerido
            <select
              id="return-doctor"
              [(ngModel)]="filterDoctor"
              (ngModelChange)="onFilterChange()"
            >
              <option value="all">Todos</option>
              @for (doc of professionals(); track doc.id) {
                <option [value]="doc.id">{{ doc.name }}</option>
              }
            </select>
          </label>

          <label class="field">
            Situação
            <select
              id="return-status"
              [(ngModel)]="filterStatus"
              (ngModelChange)="onFilterChange()"
            >
              <option value="all">Todas</option>
              <option value="requested_schedule">Solicitou agendamento ({{ requestedScheduleCount() }})</option>
              <option value="pending">Pendente de agendamento</option>
              <option value="scheduled">Agendado</option>
              <option value="completed">Realizado</option>
              <option value="closed">Encerrado sem agendamento</option>
            </select>
          </label>

          <label class="field">
            Período sugerido de
            <input
              id="return-from"
              type="date"
              [(ngModel)]="filterFrom"
              (ngModelChange)="onFilterChange()"
            />
          </label>

          <label class="field">
            até
            <input
              id="return-to"
              type="date"
              [(ngModel)]="filterTo"
              (ngModelChange)="onFilterChange()"
            />
          </label>

          <div style="display: flex; align-items: flex-end;">
            <button
              type="button"
              class="button"
              id="return-clear-toolbar"
              [disabled]="!hasFiltersApplied()"
              (click)="clearFilters()"
            >
              Limpar filtros
            </button>
          </div>
        </div>

        <!-- Tabela de Retornos -->
        <section class="patients-card">
          <div class="reception-table-heading">
            <div>
              <h2>Pendências de retorno</h2>
              <p>Dados administrativos; nenhuma orientação clínica é exibida.</p>
            </div>
            <strong>{{ tasks().length }} {{ tasks().length === 1 ? 'resultado' : 'resultados' }}</strong>
          </div>

          @if (errorMessage(); as errMsg) {
            <div class="form-error" role="alert" style="margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; gap: 12px;">
              <span>{{ errMsg }}</span>
              <button type="button" class="icon-btn" aria-label="Fechar aviso" (click)="errorMessage.set(null)">✕</button>
            </div>
          }

          <div id="return-results">
            @if (isLoading()) {
              <div class="patient-state" role="status">
                <div class="spinner"></div>
                <h2>Carregando retornos...</h2>
              </div>
            } @else if (tasks().length === 0) {
              <div class="patient-state">
                <h2>{{ hasFiltersApplied() ? 'Nenhum retorno para estes filtros' : 'Nenhuma pendência de retorno' }}</h2>
                <p>
                  {{ hasFiltersApplied() ? 'Altere os filtros para consultar outras pendências.' : 'Pendências válidas surgem somente ao finalizar um atendimento com retorno estruturado.' }}
                </p>
                @if (hasFiltersApplied()) {
                  <button type="button" class="button" id="return-clear" (click)="clearFilters()">Limpar filtros</button>
                }
              </div>
            } @else {
              <div class="table-scroll">
                <table class="patient-table return-table">
                  <thead>
                    <tr>
                      <th>Paciente</th>
                      <th>Profissional sugerido</th>
                      <th>Origem</th>
                      <th>Período sugerido</th>
                      <th>Situação</th>
                      <th>Consulta vinculada</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (task of displayedTasks(); track task.id) {
                      <tr>
                        <td>
                          <strong>{{ task.patientName }}</strong>
                        </td>
                        <td>{{ task.suggestedDoctorName || 'Não disponível' }}</td>
                        <td>
                          {{ task.originUnitName }}
                          <small style="display: block; color: var(--muted); font-size: 12px;">{{ task.originDate | date:'dd/MM/yyyy' }}</small>
                        </td>
                        <td>{{ formatPeriod(task) }}</td>
                        <td>
                          <span class="return-status return-{{ task.status }}">
                            {{ statusLabel(task.status) }}
                          </span>
                          @if (task.status === 'pending' && task.whatsappReplyStatus === 'REQUESTED_SCHEDULE') {
                            <small style="display: block; color: #9a5b00; font-weight: 600; font-size: 11px; margin-top: 3px;">
                              Solicitou agendamento (WhatsApp)
                            </small>
                          } @else if (task.status === 'pending' && task.whatsappReplyStatus === 'DECLINED_FOR_NOW') {
                            <small style="display: block; color: var(--muted); font-size: 11px; margin-top: 3px;">
                              Preferiu não agendar agora
                            </small>
                          }
                          @if (isOverdue(task)) {
                            <small class="return-overdue" style="display: block; color: #ad3d3d; font-size: 11px;">Período sugerido ultrapassado</small>
                          }
                        </td>
                        <td>
                          @if (task.linkedAppointmentId) {
                            {{ task.linkedAppointmentDate | date:'dd/MM/yyyy' }} · {{ formatTimeShort(task.linkedAppointmentTime) }}
                            <small style="display: block; color: var(--muted); font-size: 11px;">{{ appointmentStatusLabel(task.linkedAppointmentStatus) }}</small>
                          } @else {
                            —
                          }
                        </td>
                        <td>
                          <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
                            @if (task.status === 'pending') {
                              <button
                                type="button"
                                class="table-action primary-soft"
                                [attr.data-return-book]="task.id"
                                (click)="openBookingModal(task)"
                              >
                                Agendar retorno
                              </button>
                            }

                            @if (task.status === 'pending' || task.status === 'scheduled') {
                              <button
                                type="button"
                                class="table-action"
                                [disabled]="sendingWhatsappTaskId() === task.id"
                                (click)="sendWhatsappInvite(task)"
                              >
                                {{ sendingWhatsappTaskId() === task.id ? 'Enviando...' : 'Enviar WhatsApp' }}
                              </button>
                            }

                            @if (task.status === 'pending' && task.whatsappReplyStatus === 'REQUESTED_SCHEDULE' && whatsappHref(task.patientPhone)) {
                              <a
                                class="table-action"
                                [href]="whatsappHref(task.patientPhone)"
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                WhatsApp
                              </a>
                            }

                            <button
                              type="button"
                              class="table-action"
                              [attr.data-return-detail]="task.id"
                              (click)="openDetail(task)"
                            >
                              Ver detalhes
                            </button>

                            @if (task.linkedAppointmentId) {
                              <button
                                type="button"
                                class="table-action"
                                [attr.data-return-appointment]="task.linkedAppointmentId"
                                (click)="openAppointment(task.linkedAppointmentId)"
                              >
                                Abrir consulta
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
          </div>

          <footer class="patient-demo-footer">
            <span>Sem agendamento automático · sem gratuidade ou cobrança automática</span>
          </footer>
        </section>
      </section>

      <!-- Painel / Drawer de Detalhes -->
      @if (selectedTask(); as task) {
        <app-drawer
          [isOpen]="isDetailOpen()"
          [title]="task.patientName"
          kicker="RETORNO"
          width="540px"
          (closed)="closeDetail()"
        >
          <div class="panel-body" id="panel">
            <div class="info-note" style="margin-bottom: 16px;">
              <strong>Período sugerido</strong>
              <p>{{ formatPeriod(task) }}{{ isOverdue(task) ? ' · período sugerido ultrapassado' : '' }}</p>
            </div>

            <dl class="details" style="display: grid; grid-template-columns: 150px 1fr; gap: 10px 12px; align-items: baseline; margin-bottom: 20px; font-size: 14px;">
              <dt style="color: var(--muted);">Situação</dt>
              <dd>
                <span class="return-status return-{{ task.status }}">{{ statusLabel(task.status) }}</span>
              </dd>

              <dt style="color: var(--muted);">Origem</dt>
              <dd>{{ formatFullDatePtBr(task.originDate) }} · {{ task.originUnitName }}</dd>

              <dt style="color: var(--muted);">Profissional sugerido</dt>
              <dd>{{ task.suggestedDoctorName || 'Profissional indisponível' }}</dd>

              <dt style="color: var(--muted);">Procedimento sugerido</dt>
              <dd>{{ task.suggestedProcedureName || 'Não informado ou indisponível' }}</dd>

              <dt style="color: var(--muted);">Informação administrativa</dt>
              <dd>{{ task.administrativeNote || 'Nenhuma informação administrativa registrada.' }}</dd>
            </dl>

            @if (task.linkedAppointmentId) {
              <section class="clinical-section" style="margin-bottom: 20px;">
                <h3>Consulta vinculada</h3>
                <p>
                  {{ formatFullDatePtBr(task.linkedAppointmentDate) }} · {{ formatTimeShort(task.linkedAppointmentTime) }}
                  <small style="margin-left: 8px;">({{ appointmentStatusLabel(task.linkedAppointmentStatus) }})</small>
                </p>
                <button
                  type="button"
                  class="button compact"
                  [attr.data-return-appointment]="task.linkedAppointmentId"
                  (click)="openAppointment(task.linkedAppointmentId)"
                >
                  Abrir consulta
                </button>
              </section>
            }

            @if (task.status === 'pending') {
              <section class="clinical-section" style="margin-bottom: 20px;">
                <h3>Consultas próximas do paciente para revisão</h3>
                @if (nearbyAppointments().length > 0) {
                  @for (a of nearbyAppointments(); track a.id) {
                    <div class="return-existing" style="display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; padding: 10px 12px; border: 1px solid var(--line); border-radius: 6px; margin-bottom: 6px;">
                      <span>{{ a.date | date:'dd/MM/yyyy' }} · {{ formatTimeShort(a.time) }} · {{ a.doctorName }} · {{ a.unitName }}</span>
                      <button
                        type="button"
                        class="button compact"
                        style="white-space: nowrap; flex-shrink: 0;"
                        [attr.data-return-link]="a.id"
                        (click)="confirmLinkAppointment(task, a)"
                      >
                        Vincular esta consulta
                      </button>
                    </div>
                  }
                } @else {
                  <p class="time-muted" style="font-size: 13px;">Nenhuma consulta ativa elegível encontrada.</p>
                }
              </section>
            }

            <!-- Histórico Administrativo -->
            @if (taskDetail()?.events?.length) {
              <section class="clinical-section" style="margin-bottom: 20px;">
                <h3>Histórico administrativo</h3>
                @for (e of taskDetail()!.events; track e.id) {
                  <div style="font-size: 13px; margin-bottom: 6px;">
                    <strong>{{ e.action }}</strong>
                    <small style="display: block; color: var(--muted);">{{ e.occurredAt | date:'dd/MM/yyyy HH:mm' }} · {{ e.authorName || 'Sistema' }}</small>
                  </div>
                }
              </section>
            }

            <p class="privacy-note" style="font-size: 12px; color: var(--muted); border-top: 1px solid var(--line); padding-top: 12px;">
              A orientação clínica permanece somente no prontuário. Esta área não expõe queixa, diagnóstico ou conduta.
            </p>
          </div>

          <div class="panel-footer" style="display: flex; gap: 10px; justify-content: flex-end; padding: 16px; border-top: 1px solid var(--line);">
            @if (task.status === 'pending') {
              <button
                type="button"
                class="button danger"
                id="return-close"
                (click)="openCloseModal(task)"
              >
                Encerrar sem agendamento
              </button>
              <button
                type="button"
                class="button primary"
                [attr.data-return-book]="task.id"
                (click)="openBookingModal(task)"
              >
                Agendar retorno
              </button>
            } @else if (task.status === 'closed') {
              <button
                type="button"
                class="button primary"
                id="return-reopen"
                (click)="openReopenModal(task)"
              >
                Reabrir pendência
              </button>
            } @else {
              <button
                type="button"
                class="button"
                id="return-done"
                (click)="closeDetail()"
              >
                Fechar
              </button>
            }
          </div>
        </app-drawer>
      }

      <!-- Modal Encerrar Pendência -->
      @if (isCloseModalOpen() && taskToClose()) {
        <div class="modal-backdrop" (click)="closeCloseModal()">
          <div class="modal-container" (click)="$event.stopPropagation()" style="max-width: 480px; width: 100%;">
            <header class="modal-header">
              <span class="eyebrow">ENCERRAR PENDÊNCIA</span>
              <h3>Sem agendamento</h3>
            </header>
            <form id="return-close-form" class="panel-form" (ngSubmit)="submitCloseTask()">
              <div class="panel-body" style="padding: 16px;">
                <p style="font-size: 13px; color: var(--muted); margin-bottom: 12px;">
                  A indicação clínica original e sua autoria serão preservadas.
                </p>

                <label class="field">
                  Motivo administrativo *
                  <select name="reason" [(ngModel)]="closeReason" required>
                    <option value="">Selecione</option>
                    <option value="declined">Paciente não deseja agendar</option>
                    <option value="elsewhere">Paciente informou atendimento em outro local</option>
                    <option value="unable">Não foi possível concluir o agendamento</option>
                    <option value="other">Outro motivo administrativo</option>
                  </select>
                </label>

                <label class="field" style="margin-top: 12px;">
                  Detalhes
                  <textarea
                    name="details"
                    [(ngModel)]="closeDetails"
                    maxlength="1000"
                    rows="3"
                    placeholder="Descreva observações administrativas..."
                  ></textarea>
                </label>

                <p class="info-note" style="font-size: 12px; margin-top: 12px;">
                  “Alta médica” não é um motivo administrativo disponível.
                </p>
              </div>

              <div class="panel-footer" style="display: flex; gap: 10px; justify-content: flex-end; padding: 16px; border-top: 1px solid var(--line);">
                <button type="button" class="button" id="return-close-back" (click)="closeCloseModal()">
                  Voltar
                </button>
                <button type="submit" class="button danger" [disabled]="!closeReason || isSubmittingClose()">
                  Confirmar encerramento
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      <!-- Modal Reabrir Pendência -->
      @if (isReopenModalOpen() && taskToReopen()) {
        <div class="modal-backdrop" (click)="closeReopenModal()">
          <div class="modal-container" (click)="$event.stopPropagation()" style="max-width: 480px; width: 100%;">
            <header class="modal-header">
              <span class="eyebrow">REABRIR PENDÊNCIA</span>
              <h3>Retorno</h3>
            </header>
            <form id="return-reopen-form" class="panel-form" (ngSubmit)="submitReopenTask()">
              <div class="panel-body" style="padding: 16px;">
                <label class="field">
                  Justificativa administrativa *
                  <textarea
                    name="reason"
                    [(ngModel)]="reopenReason"
                    required
                    maxlength="1000"
                    rows="3"
                    placeholder="Informe a justificativa..."
                  ></textarea>
                </label>
                <p class="info-note" style="font-size: 12px; margin-top: 12px;">
                  O prontuário finalizado não será alterado.
                </p>
              </div>

              <div class="panel-footer" style="display: flex; gap: 10px; justify-content: flex-end; padding: 16px; border-top: 1px solid var(--line);">
                <button type="button" class="button" id="return-reopen-back" (click)="closeReopenModal()">
                  Voltar
                </button>
                <button type="submit" class="button primary" [disabled]="!reopenReason.trim() || isSubmittingReopen()">
                  Reabrir
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      <!-- Modal Agendar Retorno -->
      @if (isBookingModalOpen() && taskToBook()) {
        <div class="modal-backdrop" (click)="closeBookingModal()">
          <div class="modal-container" (click)="$event.stopPropagation()" style="max-width: 520px; width: 100%;">
            <header class="modal-header">
              <span class="eyebrow">AGENDAMENTO DE RETORNO</span>
              <h3>Agendamento de retorno</h3>
              <p style="font-size: 13px; color: var(--muted); margin: 4px 0 0;">
                O retorno mantém vínculo com o atendimento de origem e não cria cobrança automaticamente.
              </p>
            </header>
            <form id="booking-form" class="panel-form" (ngSubmit)="submitBookReturn()">
              <div class="panel-body" style="padding: 16px;">
                <label class="field">
                  Paciente
                  <input id="patient-search" type="text" [value]="taskToBook()!.patientName" readonly />
                </label>

                <div class="form-row" style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 12px;">
                  <label class="field">
                    Unidade *
                    <select [(ngModel)]="bookingUnitId" name="unitId" required>
                      @for (u of authorizedUnits(); track u.id) {
                        <option [value]="u.id">{{ u.name }}</option>
                      }
                    </select>
                  </label>

                  <label class="field">
                    Profissional *
                    <select [(ngModel)]="bookingDoctorId" name="doctor" required>
                      @for (doc of professionals(); track doc.id) {
                        <option [value]="doc.id">{{ doc.name }}</option>
                      }
                    </select>
                  </label>
                </div>

                <label class="field" style="margin-top: 12px;">
                  Procedimento *
                  <select [(ngModel)]="bookingProcedureId" name="procedureId" required>
                    @for (proc of procedures(); track proc.id) {
                      <option [value]="proc.id">{{ proc.name }}</option>
                    }
                  </select>
                </label>

                <div class="form-row" style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 12px;">
                  <label class="field">
                    Data da consulta *
                    <input type="date" name="date" [(ngModel)]="bookingDate" required />
                  </label>

                  <label class="field">
                    Horário *
                    <input type="time" name="time" [(ngModel)]="bookingTime" required />
                  </label>
                </div>

                @if (taskToBook()!.administrativeNote) {
                  <div class="info-note" style="margin-top: 12px; font-size: 13px;">
                    <strong>Nota administrativa:</strong> {{ taskToBook()!.administrativeNote }}
                  </div>
                }
              </div>

              <div class="panel-footer" style="display: flex; gap: 10px; justify-content: flex-end; padding: 16px; border-top: 1px solid var(--line);">
                <button type="button" class="button" id="discard" (click)="closeBookingModal()">
                  Descartar
                </button>
                <button type="submit" class="button primary" [disabled]="!bookingDate || !bookingTime || isSubmittingBooking()">
                  Confirmar Agendamento
                </button>
              </div>
            </form>
          </div>
        </div>
      }
    }
  `
})
export class ReturnsPageComponent implements OnInit {
  private readonly returnsService = inject(ReturnsService);
  private readonly agendaService = inject(AgendaService);
  private readonly authService = inject(AuthService);
  private readonly contextService = inject(ClinicContextService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);
  private readonly router = inject(Router);

  readonly tasks = signal<ReturnTaskResponseDto[]>([]);
  readonly professionals = signal<ProfessionalResponseDto[]>([]);
  readonly procedures = signal<ProcedureDto[]>([]);
  readonly isLoading = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);
  readonly appointmentStatusLabels = APPOINTMENT_STATUS_LABELS;
  readonly formatTimeShort = formatTimeShort;

  // Filters
  filterQuery = '';
  filterUnit = 'all';
  filterDoctor = 'all';
  filterStatus = 'all';
  filterFrom = '';
  filterTo = '';

  // Detail drawer
  readonly isDetailOpen = signal<boolean>(false);
  readonly selectedTask = signal<ReturnTaskResponseDto | null>(null);
  readonly taskDetail = signal<ReturnTaskDetailDto | null>(null);
  readonly nearbyAppointments = signal<AppointmentResponseDto[]>([]);

  // Close modal
  readonly isCloseModalOpen = signal<boolean>(false);
  readonly taskToClose = signal<ReturnTaskResponseDto | null>(null);
  closeReason = '';
  closeDetails = '';
  readonly isSubmittingClose = signal<boolean>(false);

  // Reopen modal
  readonly isReopenModalOpen = signal<boolean>(false);
  readonly taskToReopen = signal<ReturnTaskResponseDto | null>(null);
  reopenReason = '';
  readonly isSubmittingReopen = signal<boolean>(false);

  // Booking modal
  readonly isBookingModalOpen = signal<boolean>(false);
  readonly taskToBook = signal<ReturnTaskResponseDto | null>(null);
  bookingUnitId = '';
  bookingDoctorId = '';
  bookingProcedureId = '';
  bookingDate = '';
  bookingTime = '09:00';
  readonly isSubmittingBooking = signal<boolean>(false);
  readonly sendingWhatsappTaskId = signal<string | null>(null);
  readonly requestedScheduleCount = computed(
    () => this.tasks().filter((t) => t.status === 'pending' && t.whatsappReplyStatus === 'REQUESTED_SCHEDULE').length
  );
  readonly displayedTasks = computed(() => {
    const list = this.tasks();
    if (this.filterStatus === 'requested_schedule') {
      return list.filter((t) => t.status === 'pending' && t.whatsappReplyStatus === 'REQUESTED_SCHEDULE');
    }
    return list;
  });

  readonly canManage = computed(() => {
    const user = this.authService.currentUser();
    if (!user) return false;
    return user.role === 'ADMIN' || user.role === 'RECEPTIONIST';
  });

  readonly authorizedUnits = computed(() => {
    return this.contextService.units();
  });

  ngOnInit(): void {
    if (!this.canManage()) return;
    this.loadCatalog();
    this.loadTasks();
  }

  sendWhatsappInvite(task: ReturnTaskResponseDto): void {
    this.sendingWhatsappTaskId.set(task.id);
    this.returnsService.sendWhatsappInvite(task.id).subscribe({
      next: (res) => {
        this.sendingWhatsappTaskId.set(null);
        if (res.whatsappUrl && (res.providerCode === 'WA_ME' || res.providerCode === 'SANDBOX')) {
          if (typeof window !== 'undefined') {
            window.open(res.whatsappUrl, '_blank', 'noopener,noreferrer');
          }
          this.toast.show('Abrindo WhatsApp com o convite pronto para envio!');
        } else {
          this.toast.show(`Convite de retorno enviado para ${res.recipientPhone} (${res.providerCode}).`);
        }
        this.loadTasks();
      },
      error: (err) => {
        this.sendingWhatsappTaskId.set(null);
        this.toast.show(err?.error?.detail || 'Erro ao enviar convite de retorno via WhatsApp.');
      }
    });
  }

  loadCatalog(): void {
    this.agendaService.getProfessionals(true).subscribe({
      next: (docs) => this.professionals.set(docs),
      error: () => {}
    });
    this.agendaService.getProcedures(true).subscribe({
      next: (procs) => this.procedures.set(procs),
      error: () => {}
    });
  }

  loadTasks(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    const apiStatus = this.filterStatus === 'requested_schedule' ? 'pending' : this.filterStatus;
    this.returnsService.listTasks({
      unitId: this.filterUnit,
      doctorId: this.filterDoctor,
      status: apiStatus,
      from: this.filterFrom || undefined,
      to: this.filterTo || undefined,
      query: this.filterQuery || undefined
    }).subscribe({
      next: (list) => {
        this.tasks.set(list);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        const msg = err.error?.detail || 'Erro ao carregar retornos.';
        this.errorMessage.set(msg);
        if (err?.status !== 422 && err?.status !== 500) {
          this.toast.show(msg);
        }
      }
    });
  }

  onFilterChange(): void {
    this.loadTasks();
  }

  hasFiltersApplied(): boolean {
    return !!(
      this.filterQuery ||
      this.filterUnit !== 'all' ||
      this.filterDoctor !== 'all' ||
      this.filterStatus !== 'all' ||
      this.filterFrom ||
      this.filterTo
    );
  }

  clearFilters(): void {
    this.filterQuery = '';
    this.filterUnit = 'all';
    this.filterDoctor = 'all';
    this.filterStatus = 'all';
    this.filterFrom = '';
    this.filterTo = '';
    this.loadTasks();
  }

  formatPeriod(task: ReturnTaskResponseDto): string {
    if (!task.periodStart) return '—';
    if (task.periodStart === task.periodEnd) {
      return task.periodStart.split('-').reverse().join('/');
    }
    return `${task.periodStart.split('-').reverse().join('/')} a ${task.periodEnd.split('-').reverse().join('/')}`;
  }

  formatFullDatePtBr(dateStr?: string | null): string {
    if (!dateStr) return '—';
    const d = new Date(`${dateStr}T12:00:00`);
    if (Number.isNaN(d.getTime())) return dateStr;
    return new Intl.DateTimeFormat('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    }).format(d);
  }

  appointmentStatusLabel(status?: string | null): string {
    if (!status) return '—';
    return (this.appointmentStatusLabels as Record<string, string>)[status] || status;
  }

  isOverdue(task: ReturnTaskResponseDto): boolean {
    if (task.status !== 'pending' || !task.periodEnd) return false;
    const today = new Date().toISOString().slice(0, 10);
    return task.periodEnd < today;
  }

  statusLabel(status: ReturnTaskStatus): string {
    return RETURN_STATUS_LABELS[status] || status;
  }

  whatsappHref(phone?: string | null): string | null {
    if (!phone) return null;
    const digits = phone.replace(/\D/g, '');
    if (!digits) return null;
    const normalized = (digits.length === 10 || digits.length === 11) && !digits.startsWith('55')
      ? `55${digits}`
      : digits;
    return `https://wa.me/${normalized}`;
  }

  openDetail(task: ReturnTaskResponseDto): void {
    this.selectedTask.set(task);
    this.isDetailOpen.set(true);

    this.returnsService.getTaskDetail(task.id).subscribe({
      next: (detail) => {
        this.taskDetail.set(detail);
      },
      error: () => {}
    });

    if (task.status === 'pending') {
      this.agendaService.listAppointments(undefined, undefined, task.patientId).subscribe({
        next: (appts) => {
          const active = appts.filter(a =>
            a.status === AppointmentStatus.SCHEDULED ||
            a.status === AppointmentStatus.CONFIRMED ||
            a.status === AppointmentStatus.WAITING ||
            a.status === AppointmentStatus.IN_PROGRESS
          );
          this.nearbyAppointments.set(active);
        },
        error: () => {}
      });
    } else {
      this.nearbyAppointments.set([]);
    }
  }

  closeDetail(): void {
    this.isDetailOpen.set(false);
    this.selectedTask.set(null);
    this.taskDetail.set(null);
  }

  openAppointment(appointmentId: string): void {
    this.router.navigate(['/agenda'], { queryParams: { appointmentId } });
  }

  async confirmLinkAppointment(task: ReturnTaskResponseDto, appt: AppointmentResponseDto): Promise<void> {
    const ok = await this.dialog.confirm({
      title: 'Vincular consulta existente?',
      message: `A consulta de ${appt.date} às ${formatTimeShort(appt.time)} será relacionada a esta indicação. Nenhum dado clínico será copiado.`,
      confirmText: 'Confirmar vínculo'
    });

    if (ok) {
      this.returnsService.linkAppointment(task.id, { appointmentId: appt.id }).subscribe({
        next: (updated) => {
          this.toast.show('Consulta vinculada ao retorno.');
          this.closeDetail();
          this.loadTasks();
        },
        error: (err) => {
          this.toast.show(err.error?.detail || 'Erro ao vincular consulta.');
        }
      });
    }
  }

  // Close task modal
  openCloseModal(task: ReturnTaskResponseDto): void {
    this.isDetailOpen.set(false);
    this.selectedTask.set(null);
    this.taskDetail.set(null);
    this.taskToClose.set(task);
    this.closeReason = '';
    this.closeDetails = '';
    this.isCloseModalOpen.set(true);
  }

  closeCloseModal(): void {
    this.isCloseModalOpen.set(false);
    this.taskToClose.set(null);
  }

  submitCloseTask(): void {
    const task = this.taskToClose();
    if (!task || !this.closeReason) return;

    this.errorMessage.set(null);
    this.isSubmittingClose.set(true);
    const dto: CloseReturnTaskDto = {
      reasonCode: this.closeReason,
      details: this.closeDetails.trim() || undefined
    };

    this.returnsService.closeTask(task.id, dto).subscribe({
      next: () => {
        this.isSubmittingClose.set(false);
        this.closeCloseModal();
        this.closeDetail();
        this.toast.show('Pendência encerrada sem alterar o prontuário.');
        this.loadTasks();
      },
      error: (err) => {
        this.isSubmittingClose.set(false);
        const msg = err.error?.detail || 'Erro ao encerrar pendência.';
        this.errorMessage.set(msg);
        if (err?.status !== 422) {
          this.toast.show(msg);
        }
      }
    });
  }

  // Reopen task modal
  openReopenModal(task: ReturnTaskResponseDto): void {
    this.isDetailOpen.set(false);
    this.selectedTask.set(null);
    this.taskDetail.set(null);
    this.taskToReopen.set(task);
    this.reopenReason = '';
    this.isReopenModalOpen.set(true);
  }

  closeReopenModal(): void {
    this.isReopenModalOpen.set(false);
    this.taskToReopen.set(null);
  }

  submitReopenTask(): void {
    const task = this.taskToReopen();
    if (!task || !this.reopenReason.trim()) return;

    this.errorMessage.set(null);
    this.isSubmittingReopen.set(true);
    const dto: ReopenReturnTaskDto = {
      reason: this.reopenReason.trim()
    };

    this.returnsService.reopenTask(task.id, dto).subscribe({
      next: () => {
        this.isSubmittingReopen.set(false);
        this.closeReopenModal();
        this.closeDetail();
        this.toast.show('Pendência reaberta.');
        this.loadTasks();
      },
      error: (err) => {
        this.isSubmittingReopen.set(false);
        const msg = err.error?.detail || 'Erro ao reabrir pendência.';
        this.errorMessage.set(msg);
        if (err?.status !== 422) {
          this.toast.show(msg);
        }
      }
    });
  }

  // Book return modal
  openBookingModal(task: ReturnTaskResponseDto): void {
    this.isDetailOpen.set(false);
    this.selectedTask.set(null);
    this.taskDetail.set(null);
    this.taskToBook.set(task);
    this.bookingUnitId = task.originUnitId || this.authorizedUnits()[0]?.id || '';
    this.bookingDoctorId = task.suggestedDoctorId || this.professionals()[0]?.id || '';
    this.bookingProcedureId = task.suggestedProcedureId || this.procedures()[0]?.id || '';
    this.bookingDate = task.periodStart || new Date().toISOString().slice(0, 10);
    this.bookingTime = '09:00';
    this.isBookingModalOpen.set(true);
  }

  closeBookingModal(): void {
    this.isBookingModalOpen.set(false);
    this.taskToBook.set(null);
  }

  submitBookReturn(): void {
    const task = this.taskToBook();
    if (!task || !this.bookingUnitId || !this.bookingDoctorId || !this.bookingProcedureId || !this.bookingDate || !this.bookingTime) {
      return;
    }

    this.isSubmittingBooking.set(true);

    this.agendaService.create({
      unitId: this.bookingUnitId,
      doctorId: this.bookingDoctorId,
      patientId: task.patientId,
      procedureId: this.bookingProcedureId,
      date: this.bookingDate,
      time: this.bookingTime,
      durationMinutes: 30,
      administrativeNotes: task.administrativeNote || undefined
    }).subscribe({
      next: (appt) => {
        // Link the newly created appointment to the return task
        this.returnsService.linkAppointment(task.id, { appointmentId: appt.id }).subscribe({
          next: () => {
            this.isSubmittingBooking.set(false);
            this.closeBookingModal();
            this.closeDetail();
            this.toast.show('Retorno agendado com sucesso!');
            this.loadTasks();
          },
          error: (err) => {
            this.isSubmittingBooking.set(false);
            this.toast.show(err.error?.detail || 'Consulta criada, mas erro ao vincular ao retorno.');
            this.closeBookingModal();
            this.loadTasks();
          }
        });
      },
      error: (err) => {
        this.isSubmittingBooking.set(false);
        this.toast.show(err.error?.detail || 'Erro ao agendar consulta de retorno.');
      }
    });
  }
}
