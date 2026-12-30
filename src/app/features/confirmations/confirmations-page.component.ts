import { Component, OnInit, computed, inject, isDevMode, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin, of, catchError, map } from 'rxjs';
import { formatLocalDate, formatTimeShort } from '../../shared/utils/date-utils';
import { ConfirmationsService } from './services/confirmations.service';
import { AgendaService } from '../agenda/services/agenda.service';
import { AuthService } from '../../core/auth/auth.service';
import { ClinicContextService } from '../../core/context/clinic-context.service';
import { ToastService } from '../../core/services/toast.service';
import { DialogService } from '../../core/services/dialog.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { DrawerComponent } from '../../shared/components/drawer/drawer.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { AppointmentFormDrawerComponent } from '../agenda/components/appointment-form-drawer.component';
import { AiConversationsMonitorComponent } from './components/ai-conversations-monitor.component';
import {
  AutomationRunSummaryDto,
  ConfirmationEligibilityDto,
  ConfirmationReminderDto,
  ConfirmationSettingsDto,
  RescheduleRequestDto
} from '../../models/confirmations.models';
import { ProfessionalResponseDto } from '../../models/catalog.models';
import { AppointmentResponseDto, AppointmentStatus, APPOINTMENT_STATUS_LABELS } from '../../models/scheduling.models';

interface AppointmentWithReminder {
  appointment: AppointmentResponseDto;
  reminder?: ConfirmationReminderDto;
  eligibility?: ConfirmationEligibilityDto;
}

@Component({
  selector: 'app-confirmations-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, IconComponent, DrawerComponent, StatusBadgeComponent, AppointmentFormDrawerComponent, AiConversationsMonitorComponent],
  template: `
    <div class="page-heading">
      <div>
        <div class="eyebrow">RECEPÇÃO E COMUNICAÇÃO</div>
        <h1>Confirmações e lembretes</h1>
        <p>Automação de lembretes 48h/24h, webhook WhatsApp e controle manual assistido.</p>
      </div>
      @if (canManage()) {
        <div class="heading-actions">
          <button
            type="button"
            class="button primary"
            [disabled]="isRunningAutomation()"
            (click)="runAutomationNow()"
          >
            <app-icon [name]="'send'" [size]="16" />
            {{ isRunningAutomation() ? 'Executando...' : 'Executar automação agora' }}
          </button>
        </div>
      }
    </div>

    @if (lastAutomationSummary(); as summary) {
      <div class="confirmations-notice" style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 10px 14px; margin-bottom: 14px; font-size: 13px; color: #065f46;">
        <strong>Automação WhatsApp:</strong> {{ summary.message }}
      </div>
    }

    <!-- Abas -->
    <div class="patient-tabs confirmations-tabs" role="tablist">
      <button
        type="button"
        role="tab"
        [class.selected]="activeTab() === 'list'"
        [attr.aria-selected]="activeTab() === 'list'"
        data-confirm-tab="list"
        (click)="activeTab.set('list')"
      >
        Consultas
      </button>

      @if (canManage()) {
        <button
          type="button"
          role="tab"
          [class.selected]="activeTab() === 'reschedules'"
          [attr.aria-selected]="activeTab() === 'reschedules'"
          data-confirm-tab="reschedules"
          (click)="openReschedulesTab()"
          style="display: inline-flex; align-items: center; gap: 8px;"
        >
          <span>Remarcações</span>
          @if (openRescheduleRequests().length > 0) {
            <span
              style="display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; background: #fef3c7; color: #92400e; font-size: 12px; font-weight: 700;"
            >
              {{ openRescheduleRequests().length }}
            </span>
          }
        </button>

        <button
          type="button"
          role="tab"
          [class.selected]="activeTab() === 'ai-monitor'"
          [attr.aria-selected]="activeTab() === 'ai-monitor'"
          data-confirm-tab="ai-monitor"
          (click)="activeTab.set('ai-monitor')"
        >
          Secretária IA
        </button>

        @if (isAdmin()) {
          <button
            type="button"
            role="tab"
            [class.selected]="activeTab() === 'settings'"
            [attr.aria-selected]="activeTab() === 'settings'"
            data-confirm-tab="settings"
            (click)="openSettingsTab()"
          >
            Preferências
          </button>
        }
      }
    </div>

    @if (activeTab() === 'ai-monitor' && canManage()) {
      <app-ai-conversations-monitor />
    } @else if (activeTab() === 'settings' && isAdmin()) {
      <!-- Aba de Preferências -->
      <section class="settings-card">
        <h2>Preferências de lembrete</h2>
        <p>Configure antecedência, janela de horários, automação em segundo plano e texto padrão para E-mail ou envio manual.</p>

        <form id="confirmation-settings" (ngSubmit)="saveSettings()" class="panel-form">
          <div class="settings-grid confirm-pref-row" style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 14px; margin-bottom: 16px;">
            <label class="field">
              Antecedência em horas *
              <input
                name="leadHours"
                type="number"
                min="1"
                max="720"
                [(ngModel)]="settings.leadHours"
                required
              />
            </label>

            <label class="field">
              Início da janela *
              <input
                name="windowStart"
                type="time"
                [(ngModel)]="settings.windowStart"
                required
              />
            </label>

            <label class="field">
              Fim da janela *
              <input
                name="windowEnd"
                type="time"
                [(ngModel)]="settings.windowEnd"
                required
              />
            </label>
          </div>

          <label class="field" style="margin-bottom: 6px;">
            Mensagem para E-mail e envio manual *
            <textarea
              name="template"
              rows="5"
              [(ngModel)]="settings.template"
              required
            ></textarea>
          </label>
          <p style="font-size: 12px; color: var(--muted); margin: 4px 0 16px;">
            Para disparos pelo <strong>WhatsApp Oficial</strong>, o texto enviado segue os templates aprovados em <strong>Configurações → WhatsApp</strong>.
          </p>

          <div class="settings-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-bottom: 16px; align-items: center;">
            <label class="check-field">
              <input type="checkbox" name="automationEnabled" [(ngModel)]="settings.automationEnabled" />
              <span>Automação ativa (job a cada 10 min)</span>
            </label>

            <label class="field" style="margin-bottom: 0;">
              Segundo lembrete (horas)
              <input name="secondReminderHours" type="number" min="1" max="168" [(ngModel)]="settings.secondReminderHours" />
            </label>

            <label class="check-field">
              <input type="checkbox" name="autoCancelOnWebhook" [(ngModel)]="settings.autoCancelOnWebhook" />
              <span>Cancelar consulta automaticamente via webhook</span>
            </label>

            <label class="check-field">
              <input type="checkbox" name="emailEnabled" [(ngModel)]="settings.emailEnabled" />
              <span>Habilitar envio de lembretes por E-mail</span>
            </label>

            <label class="field" style="margin-bottom: 0;">
              Assunto padrão do E-mail
              <input name="emailSubjectTemplate" type="text" [(ngModel)]="settings.emailSubjectTemplate" placeholder="Lembrete de consulta — {clinica} ({data} às {horario})" />
            </label>
          </div>

          <p style="font-size: 13px; color: var(--muted); margin: 4px 0 16px;">
            Variáveis permitidas: {{ '{nome_paciente}' }}, {{ '{profissional}' }}, {{ '{data}' }}, {{ '{horario}' }}, {{ '{clinica}' }}, {{ '{unidade}' }}, {{ '{endereco}' }}
          </p>

          <div class="message-preview" style="background: #f6f9f7; border: 1px solid var(--line); border-radius: 8px; padding: 12px; margin-bottom: 16px;">
            <strong>Prévia</strong>
            <p id="template-preview" style="margin-top: 4px; font-size: 14px; color: var(--ink); white-space: pre-line;">
              {{ renderMessage() }}
            </p>
          </div>

          <div class="settings-actions" style="display: flex; gap: 10px;">
            <button type="submit" class="button primary" [disabled]="isSavingSettings()">
              Salvar preferências
            </button>
            <button type="button" class="button" data-confirm-tab="list" (click)="activeTab.set('list')">
              Voltar
            </button>
          </div>
        </form>
      </section>
    } @else if (activeTab() === 'reschedules' && canManage()) {
      <!-- Aba de Remarcações Pendentes -->
      <section class="patients-card">
        <div class="reception-table-heading" style="margin-bottom: 14px;">
          <div>
            <h2>Remarcações pendentes</h2>
            <p>Pacientes que solicitaram alteração de horário via WhatsApp, e-mail ou registro manual.</p>
          </div>
        </div>

        @if (isLoadingReschedules()) {
          <div class="patient-state" role="status">
            <div class="spinner"></div>
            <h2>Carregando remarcações...</h2>
          </div>
        } @else if (openRescheduleRequests().length === 0) {
          <div class="patient-state">
            <h2>Nenhuma remarcação pendente</h2>
            <p>Quando um paciente pedir para remarcar a consulta, a solicitação aparecerá aqui.</p>
          </div>
        } @else {
          <div class="table-scroll">
            <table class="patient-table confirmations-table">
              <thead>
                <tr>
                  <th>Consulta atual</th>
                  <th>Paciente</th>
                  <th>Profissional / unidade</th>
                  <th>Solicitado em</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                @for (req of openRescheduleRequests(); track req.id) {
                  <tr>
                    <td>
                      @if (req.appointmentDate) {
                        <strong>{{ req.appointmentDate | date:'dd/MM/yyyy' }} · {{ formatTimeShort(req.appointmentTime || '') }}</strong>
                      } @else {
                        <span style="color: var(--muted);">—</span>
                      }
                    </td>
                    <td>
                      <strong>{{ req.patientName || 'Paciente' }}</strong>
                      @if (req.patientPhone) {
                        <small style="display: block; color: var(--muted); font-size: 12px;">{{ req.patientPhone }}</small>
                      }
                    </td>
                    <td>
                      {{ req.doctorName || '—' }}
                      @if (req.unitName) {
                        <small style="display: block; color: var(--muted); font-size: 11px;">{{ req.unitName }}</small>
                      }
                    </td>
                    <td>{{ req.requestedAt | date:'dd/MM/yyyy HH:mm' }}</td>
                    <td>
                      <div class="row-actions" style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
                        <button
                          type="button"
                          class="table-action primary-soft"
                          [attr.data-reschedule-open]="req.appointmentId"
                          (click)="openRescheduleForAppointment(req.appointmentId)"
                        >
                          Remarcar
                        </button>
                        @if (buildWhatsAppChatUrl(req.patientPhone, req.patientName); as waUrl) {
                          <a
                            class="table-action"
                            [href]="waUrl"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            WhatsApp
                          </a>
                        }
                        <button
                          type="button"
                          class="table-action danger"
                          [attr.data-reschedule-close]="req.id"
                          (click)="openCloseRescheduleModal(req)"
                        >
                          Encerrar
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    } @else {
      <!-- Aba de Consultas -->
      <section class="confirmations-notice" style="display: flex; gap: 10px; align-items: center; background: #f0f7f4; border: 1px solid #c2e2d5; border-radius: 8px; padding: 12px; margin-bottom: 16px;">
        <app-icon name="info" [size]="20" />
        <div>
          <strong>Envio integrado via WhatsApp e E-mail</strong>
          <p style="margin: 2px 0 0; font-size: 13px; color: var(--muted);">
            Os disparos usam a integração configurada em <strong>Configurações → Integrações</strong>. Respostas do paciente (1, 2 ou 3) atualizam o status da consulta automaticamente via webhook.
          </p>
        </div>
      </section>

      <!-- Filtros -->
      <section class="reception-controls confirmations-filters" style="display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 16px;">
        <label class="field">
          Buscar paciente
          <input
            type="search"
            id="confirmation-query"
            [(ngModel)]="filterQuery"
            (ngModelChange)="onFilterChange()"
            placeholder="Nome do paciente"
          />
        </label>

        <label class="field">
          Consulta de
          <input
            id="confirmation-from"
            type="date"
            [(ngModel)]="filterFrom"
            (ngModelChange)="onFilterChange()"
          />
        </label>

        <label class="field">
          Até
          <input
            id="confirmation-to"
            type="date"
            [(ngModel)]="filterTo"
            (ngModelChange)="onFilterChange()"
          />
        </label>

        <label class="field">
          Unidade
          <select
            id="confirmation-unit"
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
          Profissional
          <select
            id="confirmation-doctor"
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
          Status
          <select
            id="confirmation-appointment"
            [(ngModel)]="filterStatus"
            (ngModelChange)="onFilterChange()"
          >
            <option value="all">Todos</option>
            <option value="SCHEDULED">Agendado</option>
            <option value="CONFIRMED">Confirmado</option>
            <option value="WAITING">Aguardando</option>
            <option value="IN_PROGRESS">Em atendimento</option>
            <option value="FINISHED">Finalizado</option>
            <option value="CANCELLED">Cancelado</option>
            <option value="ABSENT">Não compareceu</option>
          </select>
        </label>

        <div style="display: flex; align-items: flex-end;">
          <button type="button" class="button" id="confirmation-clear" (click)="clearFilters()">
            Limpar filtros
          </button>
        </div>
      </section>

      <!-- Tabela -->
      <section class="patients-card">
        <div class="reception-table-heading">
          <div>
            <h2>Confirmações e lembretes</h2>
            <p>{{ filteredRows().length }} consulta(s) encontrada(s)</p>
          </div>
        </div>

        @if (errorMessage(); as errMsg) {
          <div class="form-error" role="alert" style="margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; gap: 12px;">
            <span>{{ errMsg }}</span>
            <button type="button" class="icon-btn" aria-label="Fechar aviso" (click)="errorMessage.set(null)">✕</button>
          </div>
        }

        <div id="confirmation-results">
          @if (isLoading()) {
            <div class="patient-state" role="status">
              <div class="spinner"></div>
              <h2>Carregando confirmações...</h2>
            </div>
          } @else if (filteredRows().length === 0) {
            <div class="patient-state">
              <h2>Nenhuma consulta corresponde aos filtros</h2>
              <p>Ajuste o período e filtros ou cadastre uma consulta na Agenda.</p>
            </div>
          } @else {
            <div class="table-scroll">
              <table class="patient-table confirmations-table">
                <thead>
                  <tr>
                    <th>Consulta</th>
                    <th>Paciente</th>
                    <th>Profissional / unidade</th>
                    <th>Status</th>
                    <th>Canal / contato</th>
                    <th>Comunicação</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of filteredRows(); track row.appointment.id) {
                    <tr>
                      <td style="white-space: nowrap;">
                        <strong>{{ row.appointment.date | date:'dd/MM/yyyy' }} · {{ formatTimeShort(row.appointment.time) }}</strong>
                      </td>
                      <td>
                        <strong>{{ row.appointment.patientName }}</strong>
                      </td>
                      <td>
                        {{ row.appointment.doctorName }}
                        <small style="display: block; color: var(--muted); font-size: 11px;">{{ row.appointment.unitName }}</small>
                      </td>
                      <td>
                        <app-status-badge [status]="row.appointment.status" />
                      </td>
                      <td>
                        WhatsApp
                        <small style="display: block; color: var(--muted); font-size: 11px;">
                          @if (!canManage()) {
                            Contato protegido
                          } @else {
                            {{ row.reminder?.recipientPhone || row.appointment.patientPhone || 'Consulte ao preparar' }}
                          }
                        </small>
                      </td>
                      <td>
                        @if (getOpenRescheduleForAppointment(row.appointment.id)) {
                          <span
                            style="display: inline-flex; align-items: center; padding: 3px 8px; border-radius: 999px; background: #fef3c7; color: #92400e; font-size: 12px; font-weight: 600;"
                          >
                            Remarcação solicitada
                          </span>
                        } @else {
                          <span class="communication-state" style="font-weight: 500;">
                            {{ getCommunicationStateLabel(row) }}
                          </span>
                        }
                      </td>
                      <td>
                        <div class="row-actions" style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
                          @if (canManage()) {
                            @if (getOpenRescheduleForAppointment(row.appointment.id)) {
                              <button
                                type="button"
                                class="table-action primary-soft"
                                [attr.data-reschedule-open]="row.appointment.id"
                                (click)="openRescheduleForAppointment(row.appointment.id)"
                              >
                                Remarcar
                              </button>
                            }
                            @if (!row.reminder) {
                              <button
                                type="button"
                                class="table-action primary-soft"
                                [attr.data-confirm-send-whatsapp]="row.appointment.id"
                                [disabled]="isSending()"
                                (click)="sendWhatsappReminder(row)"
                              >
                                Enviar WhatsApp
                              </button>
                              <button
                                type="button"
                                class="table-action"
                                [attr.data-confirm-prepare]="row.appointment.id"
                                (click)="prepareReminder(row)"
                              >
                                Preparar
                              </button>
                              <button
                                type="button"
                                class="table-action"
                                [attr.data-confirm-send-email]="row.appointment.id"
                                (click)="sendEmailReminder(row)"
                              >
                                Enviar E-mail
                              </button>
                            } @else {
                              <button
                                type="button"
                                class="table-action"
                                [attr.data-confirm-open]="row.reminder.id"
                                (click)="openReminderDetail(row)"
                              >
                                Detalhes
                              </button>

                              @if (row.reminder.state === 'prepared' || row.reminder.state === 'failed') {
                                <button
                                  type="button"
                                  class="table-action"
                                  [attr.data-confirm-send-whatsapp]="row.appointment.id"
                                  [disabled]="isSending()"
                                  (click)="sendWhatsappReminder(row)"
                                >
                                  Enviar WhatsApp
                                </button>
                              }

                              @if (row.reminder.state === 'failed') {
                                <button
                                  type="button"
                                  class="table-action"
                                  [attr.data-confirm-send]="row.reminder.id"
                                  (click)="openReminderDetail(row)"
                                >
                                  Repetir falha
                                </button>
                              }

                              @if (row.reminder.state === 'awaiting') {
                                <button
                                  type="button"
                                  class="table-action"
                                  [attr.data-confirm-response]="row.reminder.id"
                                  (click)="openResponseModal(row)"
                                >
                                  Simular resposta
                                </button>
                              }
                            }
                          } @else {
                            <button
                              type="button"
                              class="table-action"
                              [attr.data-confirm-status]="row.appointment.id"
                              (click)="openReminderDetail(row)"
                            >
                              Ver status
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
      </section>

      <!-- Painel de Detalhes da Mensagem -->
      @if (selectedRow(); as row) {
        <app-drawer
          [isOpen]="isDrawerOpen()"
          [title]="row.appointment.patientName"
          kicker="DETALHES DO LEMBRETE"
          width="540px"
          (closed)="closeDrawer()"
        >
          <div class="panel-body" id="panel">
            <dl class="details" style="display: grid; grid-template-columns: 140px 1fr; gap: 8px 12px; margin-bottom: 20px; font-size: 14px;">
              <dt style="color: var(--muted);">Paciente</dt>
              <dd>{{ row.appointment.patientName }}</dd>

              @if (canManage()) {
                <dt style="color: var(--muted);">Destinatário</dt>
                <dd>{{ row.reminder?.recipientName || row.appointment.patientName }} ({{ row.reminder?.recipientPhone || row.appointment.patientPhone }})</dd>
              } @else {
                <dt style="color: var(--muted);">Contato</dt>
                <dd>Contato protegido</dd>
              }

              <dt style="color: var(--muted);">Consulta</dt>
              <dd>{{ row.appointment.date | date:'dd/MM/yyyy' }} · {{ formatTimeShort(row.appointment.time) }}</dd>

              <dt style="color: var(--muted);">Profissional / unidade</dt>
              <dd>{{ row.appointment.doctorName }} · {{ row.appointment.unitName }}</dd>

              <dt style="color: var(--muted);">Canal</dt>
              <dd>WhatsApp</dd>
            </dl>

            <div class="message-preview" style="background: #f6f9f7; border: 1px solid var(--line); border-radius: 8px; padding: 12px; margin-bottom: 16px;">
              <strong>Prévia neutra</strong>
              <p style="margin-top: 6px; font-size: 14px; color: var(--ink); white-space: pre-line;">
                {{ row.reminder?.message || renderMessage(row.appointment) }}
              </p>
            </div>

            <p class="info-note" style="font-size: 12px; color: var(--muted);">
              Nenhum diagnóstico, prontuário, documento clínico ou valor financeiro é incluído.
            </p>

            @if (row.reminder && row.reminder.state === 'responded') {
              <p style="margin-top: 12px; font-size: 13px;">
                Resposta: <strong>Resposta registrada</strong>
              </p>
            }
          </div>

          <div class="panel-footer" style="display: flex; gap: 10px; justify-content: flex-end; padding: 16px; border-top: 1px solid var(--line);">
            <button type="button" class="button" id="reminder-close" (click)="closeDrawer()">
              Fechar
            </button>

            @if (isDev && canManage() && row.reminder && (row.reminder.state === 'prepared' || row.reminder.state === 'failed')) {
              <label class="field compact-field" style="margin: 0; display: flex; align-items: center; gap: 6px;">
                <span style="font-size: 13px;">Resultado:</span>
                <select [(ngModel)]="sendResultMode" id="send-result" style="padding: 4px 8px;">
                  <option value="success">Sucesso simulado</option>
                  <option value="failure">Falha simulada</option>
                </select>
              </label>

              <button
                type="button"
                class="button primary"
                id="simulate-send"
                [disabled]="isSending()"
                (click)="simulateSend(row.reminder.id)"
              >
                Simular envio
              </button>
            }

            @if (canManage() && row.reminder && row.reminder.state === 'awaiting') {
              <button
                type="button"
                class="button primary"
                id="open-response"
                (click)="openResponseModal(row)"
              >
                Registrar resposta do paciente
              </button>
            }
          </div>
        </app-drawer>
      }

      <!-- Modal de Registro Manual de Resposta -->
      @if (isResponseModalOpen() && responseRow()) {
        <div class="modal-backdrop" (click)="closeResponseModal()">
          <div class="modal-container" (click)="$event.stopPropagation()" style="max-width: 480px; width: 100%;">
            <header class="modal-header">
              <span class="eyebrow">REGISTRO MANUAL DE RESPOSTA</span>
              <h3>Registrar resposta do paciente</h3>
            </header>

            <form id="response-form" class="panel-form" (ngSubmit)="submitResponse()">
              <div class="panel-body" style="padding: 16px;">
                <p style="font-size: 14px; font-weight: 500; margin-bottom: 14px;">
                  {{ responseRow()!.appointment.patientName }} · {{ responseRow()!.appointment.date | date:'dd/MM/yyyy' }} às {{ formatTimeShort(responseRow()!.appointment.time) }}
                </p>

                <div style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px;">
                  <label class="check-field" style="font-size: 14px;">
                    <input type="radio" name="response" value="confirm" [(ngModel)]="responseType" />
                    <span>Confirmar presença</span>
                  </label>

                  <label class="check-field" style="font-size: 14px;">
                    <input type="radio" name="response" value="cancel" [(ngModel)]="responseType" />
                    <span>Cancelar consulta</span>
                  </label>

                  <label class="check-field" style="font-size: 14px;">
                    <input type="radio" name="response" value="reschedule" [(ngModel)]="responseType" />
                    <span>Solicitar remarcação</span>
                  </label>
                </div>

                <p class="help" style="font-size: 12px; color: var(--muted);">
                  Confirmar não registra chegada. Cancelar não altera cobranças nem cria estorno. Remarcação cria pendência e preserva o horário.
                </p>
              </div>

              <div class="panel-footer" style="display: flex; gap: 10px; justify-content: flex-end; padding: 16px; border-top: 1px solid var(--line);">
                <button type="button" class="button" id="response-back" (click)="closeResponseModal()">
                  Voltar
                </button>
                <button type="submit" class="button primary" [disabled]="isSubmittingResponse()">
                  Registrar resposta
                </button>
              </div>
            </form>
          </div>
        </div>
      }
    }

    <!-- Modal de Encerramento de Solicitação de Remarcação -->
    @if (closingRequest(); as req) {
      <div class="modal-backdrop" (click)="closeRescheduleModal()">
        <div class="modal-container" (click)="$event.stopPropagation()" style="max-width: 460px; width: 100%;">
          <header class="modal-header">
            <span class="eyebrow">REMARCAÇÃO PENDENTE</span>
            <h3>Encerrar solicitação</h3>
          </header>

          <form class="panel-form" (ngSubmit)="confirmCloseReschedule()">
            <div class="panel-body" style="padding: 16px;">
              <p style="font-size: 14px; margin-bottom: 12px;">
                <strong>{{ req.patientName || 'Paciente' }}</strong>
                @if (req.appointmentDate) {
                  · {{ req.appointmentDate | date:'dd/MM/yyyy' }} às {{ formatTimeShort(req.appointmentTime || '') }}
                }
              </p>

              <label class="field">
                Motivo do encerramento *
                <textarea
                  name="closeReason"
                  rows="3"
                  [(ngModel)]="closeReason"
                  placeholder="Ex.: Paciente desistiu da remarcação / combinou manter o horário original"
                  required
                ></textarea>
              </label>
            </div>

            <div class="panel-footer" style="display: flex; gap: 10px; justify-content: flex-end; padding: 16px; border-top: 1px solid var(--line);">
              <button type="button" class="button" (click)="closeRescheduleModal()">
                Cancelar
              </button>
              <button type="submit" class="button primary" [disabled]="isClosingRequest() || !closeReason.trim()">
                {{ isClosingRequest() ? 'Encerrando...' : 'Encerrar pendência' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <app-appointment-form-drawer
      [isOpen]="isRescheduleDrawerOpen()"
      [appointment]="rescheduleAppointmentTarget()"
      (saved)="onAppointmentRescheduled()"
      (closed)="closeRescheduleDrawer()"
    />
  `
})
export class ConfirmationsPageComponent implements OnInit {
  readonly isDev = isDevMode();
  readonly statusLabels = APPOINTMENT_STATUS_LABELS;
  readonly formatTimeShort = formatTimeShort;
  private readonly confirmationsService = inject(ConfirmationsService);
  private readonly agendaService = inject(AgendaService);
  private readonly authService = inject(AuthService);
  private readonly contextService = inject(ClinicContextService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);

  readonly activeTab = signal<'list' | 'reschedules' | 'ai-monitor' | 'settings'>('list');
  readonly rows = signal<AppointmentWithReminder[]>([]);
  readonly professionals = signal<ProfessionalResponseDto[]>([]);
  readonly isLoading = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);
  readonly openRescheduleRequests = signal<RescheduleRequestDto[]>([]);
  readonly isLoadingReschedules = signal<boolean>(false);

  // Reschedule drawer & close modal
  readonly isRescheduleDrawerOpen = signal<boolean>(false);
  readonly rescheduleAppointmentTarget = signal<AppointmentResponseDto | null>(null);
  readonly closingRequest = signal<RescheduleRequestDto | null>(null);
  closeReason = '';
  readonly isClosingRequest = signal<boolean>(false);

  // Filters
  filterQuery = '';
  filterFrom = formatLocalDate();
  filterTo = '';
  filterUnit = 'all';
  filterDoctor = 'all';
  filterStatus = 'all';
  private readonly filterRevision = signal(0);

  // Settings tab
  settings: ConfirmationSettingsDto = {
    leadHours: 48,
    windowStart: '08:00',
    windowEnd: '18:00',
    template: 'Olá, *{nome_paciente}*! 👋\n\nLembramos da sua consulta agendada:\n\n📅 *Data:* {data}\n⏰ *Horário:* {horario}\n🩺 *Profissional:* {profissional}\n📍 *Local:* {unidade} — {endereco}\n\nPor favor, responda com o número da opção desejada:\n*1* — Confirmar presença\n*2* — Solicitar remarcação\n*3* — Cancelar consulta',
    automationEnabled: false,
    secondReminderHours: 24,
    webhookVerifyToken: '',
    autoCancelOnWebhook: false
  };
  readonly isSavingSettings = signal<boolean>(false);
  readonly isRunningAutomation = signal<boolean>(false);
  readonly lastAutomationSummary = signal<AutomationRunSummaryDto | null>(null);

  // Drawer
  readonly isDrawerOpen = signal<boolean>(false);
  readonly selectedRow = signal<AppointmentWithReminder | null>(null);
  sendResultMode: 'success' | 'failure' = 'success';
  readonly isSending = signal<boolean>(false);

  // Response modal
  readonly isResponseModalOpen = signal<boolean>(false);
  readonly responseRow = signal<AppointmentWithReminder | null>(null);
  responseType: 'confirm' | 'cancel' | 'reschedule' = 'confirm';
  readonly isSubmittingResponse = signal<boolean>(false);

  readonly canManage = computed(() => {
    const user = this.authService.currentUser();
    if (!user) return false;
    return user.role === 'ADMIN' || user.role === 'RECEPTIONIST';
  });

  readonly isAdmin = computed(() => {
    const user = this.authService.currentUser();
    return user?.role === 'ADMIN';
  });

  readonly authorizedUnits = computed(() => {
    return this.contextService.units();
  });

  readonly filteredRows = computed(() => {
    this.filterRevision();
    let list = this.rows();
    const q = this.filterQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(r => r.appointment.patientName.toLowerCase().includes(q));
    }
    if (this.filterFrom) {
      list = list.filter(r => r.appointment.date >= this.filterFrom);
    }
    if (this.filterTo) {
      list = list.filter(r => r.appointment.date <= this.filterTo);
    }
    if (this.filterUnit !== 'all') {
      list = list.filter(r => r.appointment.unitId === this.filterUnit);
    }
    if (this.filterDoctor !== 'all') {
      list = list.filter(r => r.appointment.doctorId === this.filterDoctor);
    }
    if (this.filterStatus !== 'all') {
      list = list.filter(r => r.appointment.status === this.filterStatus);
    }
    return list;
  });

  readonly previewMessage = computed(() => {
    return this.renderMessage();
  });

  ngOnInit(): void {
    this.loadCatalog();
    this.loadAppointments();
    if (this.canManage()) {
      this.loadRescheduleRequests();
    }
    if (this.isAdmin()) {
      this.loadSettings();
    }
  }

  loadCatalog(): void {
    this.agendaService.getProfessionals(false).subscribe({
      next: (docs) => this.professionals.set(docs),
      error: () => {}
    });
  }

  loadSettings(): void {
    this.confirmationsService.getSettings().subscribe({
      next: (s) => {
        this.settings = s;
      },
      error: () => {}
    });
  }

  loadAppointments(): void {
    this.isLoading.set(true);
    const user = this.authService.currentUser();
    const doctorId = user?.role === 'DOCTOR' ? (user.professionalId || undefined) : undefined;

    this.agendaService.listAppointments(undefined, doctorId).subscribe({
      next: (appts) => {
        if (!appts.length) {
          this.rows.set([]);
          this.isLoading.set(false);
          return;
        }
        if (!this.canManage()) {
          this.rows.set(appts.map(appointment => ({ appointment })));
          this.isLoading.set(false);
          return;
        }
        forkJoin(appts.map(appointment => this.confirmationsService.checkEligibility(appointment.id, false).pipe(
          map(eligibility => ({ appointment, eligibility, reminder: eligibility.currentReminder })),
          catchError(() => of({ appointment }))
        ))).subscribe(rows => {
          this.rows.set(rows);
          this.isLoading.set(false);
        });
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  openSettingsTab(): void {
    this.activeTab.set('settings');
    this.loadSettings();
  }

  openReschedulesTab(): void {
    this.activeTab.set('reschedules');
    this.loadRescheduleRequests();
  }

  loadRescheduleRequests(): void {
    if (!this.canManage()) return;
    this.isLoadingReschedules.set(true);
    this.confirmationsService.listRescheduleRequests('OPEN').subscribe({
      next: (list) => {
        this.openRescheduleRequests.set(list || []);
        this.isLoadingReschedules.set(false);
      },
      error: () => {
        this.isLoadingReschedules.set(false);
      }
    });
  }

  getOpenRescheduleForAppointment(appointmentId: string): RescheduleRequestDto | undefined {
    return this.openRescheduleRequests().find(r => r.appointmentId === appointmentId);
  }

  openRescheduleForAppointment(appointmentId: string): void {
    const existing = this.rows().find(r => r.appointment.id === appointmentId)?.appointment;
    if (existing) {
      this.rescheduleAppointmentTarget.set(existing);
      this.isRescheduleDrawerOpen.set(true);
      return;
    }
    this.agendaService.getById(appointmentId).subscribe({
      next: (appt) => {
        this.rescheduleAppointmentTarget.set(appt);
        this.isRescheduleDrawerOpen.set(true);
      },
      error: (err) => {
        this.toast.show(err?.error?.detail || 'Não foi possível carregar os dados da consulta para remarcação.');
      }
    });
  }

  closeRescheduleDrawer(): void {
    this.isRescheduleDrawerOpen.set(false);
    this.rescheduleAppointmentTarget.set(null);
  }

  onAppointmentRescheduled(): void {
    this.closeRescheduleDrawer();
    this.loadAppointments();
    this.loadRescheduleRequests();
  }

  openCloseRescheduleModal(req: RescheduleRequestDto): void {
    this.closingRequest.set(req);
    this.closeReason = '';
  }

  closeRescheduleModal(): void {
    this.closingRequest.set(null);
    this.closeReason = '';
  }

  confirmCloseReschedule(): void {
    const req = this.closingRequest();
    const reason = this.closeReason.trim();
    if (!req || !reason) return;
    this.isClosingRequest.set(true);
    this.confirmationsService.closeRescheduleRequest(req.id, reason).subscribe({
      next: () => {
        this.isClosingRequest.set(false);
        this.closeRescheduleModal();
        this.toast.show('Solicitação de remarcação encerrada.');
        this.loadRescheduleRequests();
      },
      error: (err) => {
        this.isClosingRequest.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao encerrar solicitação.');
      }
    });
  }

  buildWhatsAppChatUrl(phone?: string, patientName?: string): string | null {
    const digits = (phone || '').replace(/\D/g, '');
    if (digits.length < 10) return null;
    const fullNumber = digits.startsWith('55') ? digits : `55${digits}`;
    const clinic = this.contextService.clinic()?.name || 'clínica';
    const text = `Olá${patientName ? `, ${patientName}` : ''}! Recebemos sua solicitação de remarcação na ${clinic}. Qual dia e horário seriam melhores para você?`;
    return `https://wa.me/${fullNumber}?text=${encodeURIComponent(text)}`;
  }

  saveSettings(): void {
    this.errorMessage.set(null);
    this.isSavingSettings.set(true);
    this.confirmationsService.updateSettings(this.settings).subscribe({
      next: (s) => {
        this.settings = s;
        this.isSavingSettings.set(false);
        this.toast.show('Preferências salvas.');
      },
      error: (err) => {
        this.isSavingSettings.set(false);
        const msg = err.error?.detail || 'Erro ao salvar preferências.';
        this.errorMessage.set(msg);
        if (err?.status !== 422) {
          this.toast.show(msg);
        }
      }
    });
  }

  sendWhatsappReminder(row: AppointmentWithReminder): void {
    this.isSending.set(true);
    this.confirmationsService.sendReminderByWhatsApp(row.appointment.id).subscribe({
      next: () => {
        this.isSending.set(false);
        this.toast.show('Pedido de confirmação enviado por WhatsApp com sucesso.');
        this.loadAppointments();
      },
      error: (err) => {
        this.isSending.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao enviar confirmação por WhatsApp.');
      }
    });
  }

  sendEmailReminder(row: AppointmentWithReminder): void {
    this.isSending.set(true);
    this.confirmationsService.sendReminderByEmail(row.appointment.id).subscribe({
      next: () => {
        this.isSending.set(false);
        this.toast.show('Lembrete enviado por e-mail com sucesso.');
        this.loadAppointments();
      },
      error: (err) => {
        this.isSending.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao enviar lembrete por e-mail.');
      }
    });
  }

  onFilterChange(): void { this.filterRevision.update(value => value + 1); }

  clearFilters(): void {
    this.filterQuery = '';
    this.filterFrom = '';
    this.filterTo = '';
    this.filterUnit = 'all';
    this.filterDoctor = 'all';
    this.filterStatus = 'all';
    this.onFilterChange();
  }

  getCommunicationStateLabel(row: AppointmentWithReminder): string {
    if (!row.reminder) return 'Não preparado';
    switch (row.reminder.state) {
      case 'prepared': return 'Preparado para simulação';
      case 'sent':
      case 'awaiting': return 'Aguardando resposta';
      case 'failed': return 'Falha simulada';
      case 'responded': return 'Resposta registrada';
      case 'stale': return 'Mensagem desatualizada';
      default: return 'Não preparado';
    }
  }

  prepareReminder(row: AppointmentWithReminder): void {
    this.errorMessage.set(null);
    this.confirmationsService.prepareReminder(row.appointment.id, true).subscribe({
      next: (rem) => {
        row.reminder = rem;
        this.selectedRow.set(row);
        this.isDrawerOpen.set(true);
        this.toast.show('Confira a mensagem e o destinatário.');
      },
      error: (err) => {
        const msg = err.error?.detail || 'Erro ao preparar lembrete.';
        this.errorMessage.set(msg);
        if (err?.status !== 422) {
          this.toast.show(msg);
        }
      }
    });
  }

  openReminderDetail(row: AppointmentWithReminder): void {
    this.selectedRow.set(row);
    this.isDrawerOpen.set(true);
  }

  closeDrawer(): void {
    this.isDrawerOpen.set(false);
    this.selectedRow.set(null);
  }

  simulateSend(reminderId: string): void {
    this.errorMessage.set(null);
    this.isSending.set(true);
    this.confirmationsService.sendReminder(reminderId, { result: this.sendResultMode }).subscribe({
      next: (updatedRem) => {
        this.isSending.set(false);
        const row = this.selectedRow();
        if (row) {
          row.reminder = updatedRem;
        }
        this.toast.show(
          this.sendResultMode === 'success'
            ? 'Envio simulado concluído. Nenhuma mensagem real foi enviada.'
            : 'Falha simulada registrada.'
        );
      },
      error: (err) => {
        this.isSending.set(false);
        const msg = err.error?.detail || 'Erro ao simular envio.';
        this.errorMessage.set(msg);
        if (err?.status !== 422) {
          this.toast.show(msg);
        }
      }
    });
  }

  openResponseModal(row: AppointmentWithReminder): void {
    this.isDrawerOpen.set(false);
    this.selectedRow.set(null);
    this.responseRow.set(row);
    this.responseType = 'confirm';
    this.isResponseModalOpen.set(true);
  }

  closeResponseModal(): void {
    this.isResponseModalOpen.set(false);
    this.responseRow.set(null);
  }

  submitResponse(): void {
    const row = this.responseRow();
    if (!row || !row.reminder) return;

    this.errorMessage.set(null);
    this.isSubmittingResponse.set(true);
    this.confirmationsService.recordResponse(row.reminder.id, { type: this.responseType }).subscribe({
      next: (updatedRem) => {
        this.isSubmittingResponse.set(false);
        row.reminder = updatedRem;
        if (this.responseType === 'confirm') {
          row.appointment.status = AppointmentStatus.CONFIRMED;
        } else if (this.responseType === 'cancel') {
          row.appointment.status = AppointmentStatus.CANCELLED;
        } else if (this.responseType === 'reschedule') {
          this.loadRescheduleRequests();
        }
        this.closeResponseModal();
        this.closeDrawer();
        this.toast.show('Resposta simulada registrada.');
      },
      error: (err) => {
        this.isSubmittingResponse.set(false);
        const msg = err.error?.detail || 'Erro ao registrar resposta simulada.';
        this.errorMessage.set(msg);
        if (err?.status !== 422) {
          this.toast.show(msg);
        }
      }
    });
  }

  runAutomationNow(): void {
    this.isRunningAutomation.set(true);
    this.confirmationsService.runAutomationNow(true).subscribe({
      next: (summary) => {
        this.isRunningAutomation.set(false);
        this.lastAutomationSummary.set(summary);
        this.toast.show(summary.message);
      },
      error: (err) => {
        this.isRunningAutomation.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao executar automação WhatsApp.');
      }
    });
  }

  renderMessage(appt?: AppointmentResponseDto): string {
    const p = appt?.patientName || 'Ana Beatriz';
    const doc = appt?.doctorName || 'Dra. Helena';
    const date = appt?.date ? appt.date.split('-').reverse().join('/') : '22/09/2026';
    const time = appt?.time ? formatTimeShort(appt.time) : '10:00';
    const clinic = this.contextService.clinic()?.name || 'Clínica Horizonte';
    const unit = appt?.unitName || 'Unidade Centro';
    const addr = 'Av. Principal, 100';

    return (this.settings.template || '')
      .replaceAll('{nome_paciente}', p)
      .replaceAll('{paciente}', p)
      .replaceAll('{profissional}', doc)
      .replaceAll('{medico}', doc)
      .replaceAll('{data}', date)
      .replaceAll('{horario}', time)
      .replaceAll('{clinica}', clinic)
      .replaceAll('{unidade}', unit)
      .replaceAll('{endereco}', addr);
  }
}
