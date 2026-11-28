import { Component, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DrawerComponent } from '../../../shared/components/drawer/drawer.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { AvatarComponent } from '../../../shared/components/avatar/avatar.component';
import { AgendaService } from '../services/agenda.service';
import { ReceptionService } from '../../reception/services/reception.service';
import { ClinicalService } from '../../clinical/services/clinical.service';
import { AuthService } from '../../../core/auth/auth.service';
import {
  AppointmentHistoryLogDto,
  AppointmentResponseDto,
  AppointmentStatus
} from '../../../models/scheduling.models';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { formatLocalDate, formatTimeShort } from '../../../shared/utils/date-utils';

@Component({
  selector: 'app-appointment-detail-drawer',
  standalone: true,
  imports: [CommonModule, FormsModule, DrawerComponent, StatusBadgeComponent, AvatarComponent],
  template: `
    <app-drawer
      [isOpen]="isOpen()"
      title="Detalhes da Consulta"
      kicker="ATENDIMENTO"
      width="520px"
      (closed)="close()"
    >
      @if (currentAppointment(); as a) {
        <div class="panel-body">
          @if (errorMessage()) {
            <div class="form-error" role="alert" style="margin-bottom: 16px;">
              {{ errorMessage() }}
            </div>
          }

          <!-- Resumo do Paciente -->
          <div class="patient-summary">
            <app-avatar [initials]="getInitials(a.patientName)" color="teal" size="large" />
            <h3>{{ a.patientName }}</h3>
            <app-status-badge [status]="a.status" />
            @if (a.patientDob || a.patientPhone) {
              <p class="detail-birth">
                @if (a.patientDob) { Nascimento: {{ a.patientDob | date:'dd/MM/yyyy' }} }
                @if (a.patientDob && a.patientPhone) { · }
                @if (a.patientPhone) { Tel: {{ a.patientPhone }} }
              </p>
            }
            <button
              type="button"
              class="table-action"
              style="margin-top: 6px; font-weight: 500; color: var(--primary);"
              (click)="openPatientProfile(a.patientId)"
            >
              Abrir perfil administrativo
            </button>
          </div>

          <!-- Dados da Consulta -->
          <dl class="details">
            <dt>Médico / Procedimento</dt>
            <dd><strong>{{ a.doctorName }}</strong> · {{ a.procedureName }}</dd>

            <dt>Data e Horário</dt>
            <dd>{{ formatWeekdayDate(a.date) }} às <strong>{{ formatTimeShort(a.time) }}</strong> ({{ a.durationMinutes }} min)</dd>

            <dt>Unidade de Atendimento</dt>
            <dd>{{ a.unitName }}</dd>

            @if (a.arrivalAt) {
              <dt>Horário de Chegada</dt>
              <dd><strong>{{ a.arrivalAt | date:'HH:mm' }}</strong> (registrado na recepção)</dd>
            }

            @if (a.startedAt) {
              <dt>Início do Atendimento</dt>
              <dd>{{ a.startedAt | date:'HH:mm' }}</dd>
            }

            @if (a.finishedAt) {
              <dt>Finalização</dt>
              <dd>{{ a.finishedAt | date:'HH:mm' }}</dd>
            }

            @if (a.departureReason) {
              <dt>Motivo da Desistência</dt>
              <dd style="color: #ad3d3d;">{{ a.departureReason }}</dd>
            }
          </dl>

          <section class="detail-admin">
            <h3>Observações Administrativas</h3>
            <p>{{ a.administrativeNotes || 'Nenhuma observação registrada.' }}</p>
          </section>

          <!-- AÇÕES OPERACIONAIS (Recepção e Médico) -->
          <section class="operational-actions" style="margin-top: 20px; display: flex; flex-direction: column; gap: 10px;">
            <!-- Ações para Perfil Médico -->
            @if (auth.isDoctor()) {
              <button type="button" class="button full" (click)="openMedicalChart(a.patientId)">
                Ver prontuário
              </button>
              @if (a.status === 'WAITING') {
                <button type="button" class="button primary full" (click)="attendPatient(a.id)">
                  Iniciar atendimento
                </button>
              } @else if (a.status === 'IN_PROGRESS') {
                <button type="button" class="button primary full" (click)="attendPatient(a.id)">
                  Retomar atendimento
                </button>
              }
            }

            <!-- Ações para Agendada (SCHEDULED) -->
            @if (a.status === 'SCHEDULED') {
              <button
                type="button"
                class="button full"
                [disabled]="isActionBusy()"
                (click)="confirmAppointment(a)"
              >
                Confirmar consulta
              </button>

              @if (isToday(a.date)) {
                <button
                  type="button"
                  class="button primary full"
                  [disabled]="isActionBusy()"
                  (click)="checkinAppointment(a)"
                >
                  Registrar chegada
                </button>
              } @else {
                <p class="time-muted" style="text-align: center; margin: 4px 0;">
                  Check-in disponível somente no dia atual da unidade.
                </p>
              }

              <button
                type="button"
                class="button full"
                style="color: #ad3d3d;"
                [disabled]="isActionBusy()"
                (click)="markAbsent(a)"
              >
                Registrar não comparecimento (Falta)
              </button>
            }

            <!-- Ações para Aguardando (WAITING) -->
            @if (a.status === 'WAITING' && !auth.isDoctor()) {
              <button
                type="button"
                class="button full"
                [disabled]="isActionBusy()"
                (click)="promptUndoCheckin(a)"
              >
                Desfazer check-in
              </button>
              <button
                type="button"
                class="button danger full"
                [disabled]="isActionBusy()"
                (click)="promptDeparture(a)"
              >
                Desistiu após chegada
              </button>
            }

            @if (a.status === 'IN_PROGRESS' || a.status === 'FINISHED') {
              <p class="info-note" style="text-align: center;">
                Atendimento clínico {{ a.status === 'IN_PROGRESS' ? 'em andamento' : 'finalizado' }}.
              </p>
            }
          </section>

          <!-- Formulário inline para Ação com Justificativa (Desfazer Check-in ou Desistência) -->
          @if (activePromptAction()) {
            <div style="margin-top: 20px; padding: 16px; background: #fdf8ed; border: 1px solid #f0e0c0; border-radius: 8px;">
              <h4 style="margin: 0 0 8px; color: #8a5a00;">
                {{ activePromptAction() === 'undo' ? 'Desfazer Check-in' : 'Registrar Desistência' }}
              </h4>
              <label class="field" for="action-reason">
                Justificativa *
                <textarea
                  id="action-reason"
                  [(ngModel)]="promptReason"
                  rows="2"
                  placeholder="Informe o motivo..."
                ></textarea>
              </label>
              <div class="heading-actions" style="margin-top: 10px; display: flex; justify-content: flex-end; gap: 8px;">
                <button type="button" class="button compact" (click)="activePromptAction.set(null)">
                  Voltar
                </button>
                <button
                  type="button"
                  class="button compact primary"
                  [disabled]="!promptReason.trim() || isActionBusy()"
                  (click)="confirmPromptAction(a)"
                >
                  Confirmar
                </button>
              </div>
            </div>
          }

          <!-- Formulário inline de cancelamento -->
          @if (isCancelling()) {
            <div style="margin-top: 20px; padding: 16px; background: #fff5f5; border: 1px solid #f0d0d0; border-radius: 8px;">
              <h4 style="margin: 0 0 8px; color: #ad3d3d;">Confirmar Cancelamento</h4>
              <label class="field" for="cancel-reason">
                Justificativa do cancelamento *
                <textarea
                  id="cancel-reason"
                  [(ngModel)]="cancelReason"
                  rows="2"
                  placeholder="Informe o motivo do cancelamento..."
                ></textarea>
              </label>
              <div class="heading-actions" style="margin-top: 10px; display: flex; justify-content: flex-end; gap: 8px;">
                <button type="button" class="button compact" (click)="isCancelling.set(false)">
                  Voltar
                </button>
                <button
                  type="button"
                  class="button compact danger solid"
                  [disabled]="!cancelReason.trim() || isSubmittingCancel()"
                  (click)="confirmCancellation(a)"
                >
                  Confirmar Cancelamento
                </button>
              </div>
            </div>
          }

          <!-- Trilha de Auditoria -->
          <section class="operational-history" style="margin-top: 24px;">
            <h3>Linha do Tempo Operacional</h3>
            @if (historyLogs().length > 0) {
              <ol>
                @for (log of historyLogs(); track log.id) {
                  <li>
                    <strong>{{ log.action }}</strong>
                    <time>{{ (log.occurredAt || log.timestamp) | date:'dd/MM/yyyy HH:mm' }}</time>
                    <span>Operador: {{ formatOperator(log.author || log.performedBy) }}</span>
                    @if (log.details) {
                      <p>{{ formatHistoryDetails(log.details) }}</p>
                    }
                  </li>
                }
              </ol>
            } @else {
              <p class="time-muted">Nenhum evento registrado ainda.</p>
            }
          </section>
        </div>

        <div class="panel-footer">
          @if (canModify(a.status) && !isCancelling() && !activePromptAction()) {
            <button type="button" class="button danger" (click)="isCancelling.set(true)">
              Cancelar Consulta
            </button>
            <button type="button" class="button primary" (click)="reschedule.emit(a)">
              Remarcar
            </button>
          } @else {
            <button type="button" class="button full" (click)="close()">
              Fechar
            </button>
          }
        </div>
      }
    </app-drawer>
  `
})
export class AppointmentDetailDrawerComponent {
  private readonly agendaService = inject(AgendaService);
  private readonly receptionService = inject(ReceptionService);
  private readonly clinicalService = inject(ClinicalService);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);
  private readonly router = inject(Router);

  readonly isOpen = input<boolean>(false);
  readonly appointment = input<AppointmentResponseDto | null>(null);

  readonly reschedule = output<AppointmentResponseDto>();
  readonly cancelled = output<AppointmentResponseDto>();
  readonly updated = output<AppointmentResponseDto>();
  readonly closed = output<void>();

  readonly currentAppointment = signal<AppointmentResponseDto | null>(null);
  readonly historyLogs = signal<AppointmentHistoryLogDto[]>([]);
  readonly errorMessage = signal<string | null>(null);
  readonly isCancelling = signal<boolean>(false);
  readonly isSubmittingCancel = signal<boolean>(false);
  readonly isActionBusy = signal<boolean>(false);
  readonly activePromptAction = signal<'undo' | 'departure' | null>(null);

  cancelReason = '';
  promptReason = '';
  readonly formatTimeShort = formatTimeShort;

  formatOperator(author?: string | null): string {
    if (!author || author.trim().toLowerCase() === 'system') return 'Sistema';
    return author;
  }

  formatHistoryDetails(details: string): string {
    return details.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, '$3/$2/$1');
  }

  constructor() {
    effect(() => {
      const a = this.appointment();
      this.currentAppointment.set(a);
      this.errorMessage.set(null);
      this.isCancelling.set(false);
      this.activePromptAction.set(null);
      this.cancelReason = '';
      this.promptReason = '';
      if (a) {
        this.agendaService.getHistory(a.id).subscribe({
          next: (logs) => this.historyLogs.set(logs),
          error: () => this.historyLogs.set([])
        });
      } else {
        this.historyLogs.set([]);
      }
    });
  }

  formatWeekdayDate(dateStr: string): string {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr + 'T12:00:00');
      const weekday = d.toLocaleDateString('pt-BR', { weekday: 'long' });
      const formatted = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
      return `${weekday}, ${formatted}`;
    } catch {
      return dateStr;
    }
  }

  isToday(dateStr: string): boolean {
    return dateStr === formatLocalDate();
  }

  canModify(status: AppointmentStatus): boolean {
    return status === AppointmentStatus.SCHEDULED || status === AppointmentStatus.CONFIRMED;
  }

  getInitials(name: string): string {
    const parts = name.trim().split(' ');
    if (parts.length > 1) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  openPatientProfile(patientId: string): void {
    this.close();
    this.router.navigate(['/pacientes'], { queryParams: { id: patientId } });
  }

  openMedicalChart(patientId: string): void {
    this.close();
    this.router.navigate(['/prontuario', patientId]);
  }

  attendPatient(appointmentId: string): void {
    this.close();
    this.clinicalService.getByAppointmentId(appointmentId).subscribe({
      next: (enc) => {
        if (enc) {
          this.router.navigate(['/atendimento', enc.id]);
        } else {
          this.router.navigate(['/atendimento']);
        }
      },
      error: () => this.router.navigate(['/atendimento'])
    });
  }

  confirmAppointment(a: AppointmentResponseDto): void {
    this.isActionBusy.set(true);
    this.errorMessage.set(null);
    this.receptionService.confirmAppointment(a.id).subscribe({
      next: (updated) => {
        this.isActionBusy.set(false);
        this.currentAppointment.set(updated);
        this.toast.success('Consulta confirmada com sucesso.');
        this.updated.emit(updated);
        this.reloadHistory(a.id);
      },
      error: (err) => {
        this.isActionBusy.set(false);
        const msg = err.error?.detail || err.error?.message || 'Erro ao confirmar consulta.';
        this.errorMessage.set(msg);
        this.toast.error(msg);
      }
    });
  }

  checkinAppointment(a: AppointmentResponseDto): void {
    this.isActionBusy.set(true);
    this.errorMessage.set(null);
    this.receptionService.checkin(a.id).subscribe({
      next: (updated) => {
        this.isActionBusy.set(false);
        this.currentAppointment.set(updated);
        this.toast.success('Chegada registrada! Paciente aguardando atendimento.');
        this.updated.emit(updated);
        this.reloadHistory(a.id);
      },
      error: (err) => {
        this.isActionBusy.set(false);
        const msg = err.error?.detail || err.error?.message || 'Erro ao registrar chegada.';
        this.errorMessage.set(msg);
        this.toast.error(msg);
      }
    });
  }

  async markAbsent(a: AppointmentResponseDto): Promise<void> {
    const ok = await this.dialog.confirm({
      title: 'Registrar falta?',
      message: `Confirmar registro de não comparecimento (falta) para ${a.patientName}?`,
      confirmText: 'Registrar falta',
      cancelText: 'Voltar',
      danger: true
    });
    if (!ok) return;

    this.isActionBusy.set(true);
    this.errorMessage.set(null);
    this.receptionService.markAbsent(a.id).subscribe({
      next: (updated) => {
        this.isActionBusy.set(false);
        this.currentAppointment.set(updated);
        this.toast.success('Falta registrada.');
        this.updated.emit(updated);
        this.reloadHistory(a.id);
      },
      error: (err) => {
        this.isActionBusy.set(false);
        const msg = err.error?.detail || err.error?.message || 'Erro ao registrar falta.';
        this.errorMessage.set(msg);
        this.toast.error(msg);
      }
    });
  }

  promptUndoCheckin(a: AppointmentResponseDto): void {
    this.promptReason = '';
    this.activePromptAction.set('undo');
  }

  promptDeparture(a: AppointmentResponseDto): void {
    this.promptReason = '';
    this.activePromptAction.set('departure');
  }

  confirmPromptAction(a: AppointmentResponseDto): void {
    if (!this.promptReason.trim()) return;

    this.isActionBusy.set(true);
    this.errorMessage.set(null);
    const reason = this.promptReason.trim();

    if (this.activePromptAction() === 'undo') {
      this.receptionService.undoCheckin(a.id, { reason }).subscribe({
        next: (updated) => {
          this.isActionBusy.set(false);
          this.activePromptAction.set(null);
          this.currentAppointment.set(updated);
          this.toast.success('Check-in desfeito com sucesso.');
          this.updated.emit(updated);
          this.reloadHistory(a.id);
        },
        error: (err) => {
          this.isActionBusy.set(false);
          const msg = err.error?.detail || err.error?.message || 'Erro ao desfazer check-in.';
          this.errorMessage.set(msg);
          this.toast.error(msg);
        }
      });
    } else if (this.activePromptAction() === 'departure') {
      this.receptionService.markDeparture(a.id, { reason }).subscribe({
        next: (updated) => {
          this.isActionBusy.set(false);
          this.activePromptAction.set(null);
          this.currentAppointment.set(updated);
          this.toast.success('Desistência registrada.');
          this.updated.emit(updated);
          this.reloadHistory(a.id);
        },
        error: (err) => {
          this.isActionBusy.set(false);
          const msg = err.error?.detail || err.error?.message || 'Erro ao registrar desistência.';
          this.errorMessage.set(msg);
          this.toast.error(msg);
        }
      });
    }
  }

  confirmCancellation(a: AppointmentResponseDto): void {
    if (!this.cancelReason.trim()) return;

    this.isSubmittingCancel.set(true);
    this.errorMessage.set(null);
    this.agendaService.cancel(a.id, {
      reason: this.cancelReason.trim()
    }).subscribe({
      next: (res) => {
        this.isSubmittingCancel.set(false);
        this.isCancelling.set(false);
        this.currentAppointment.set(res);
        this.toast.success('Consulta cancelada.');
        this.cancelled.emit(res);
        this.reloadHistory(a.id);
        this.close();
      },
      error: (err) => {
        this.isSubmittingCancel.set(false);
        const msg = err.error?.detail || err.error?.message || 'Não foi possível cancelar a consulta.';
        this.errorMessage.set(msg);
        this.toast.error(msg);
      }
    });
  }

  private reloadHistory(id: string): void {
    this.agendaService.getHistory(id).subscribe({
      next: (logs) => this.historyLogs.set(logs),
      error: () => {}
    });
  }

  close(): void {
    this.closed.emit();
  }
}
