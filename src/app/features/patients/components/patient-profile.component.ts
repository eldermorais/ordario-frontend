import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { PatientResponseDto } from '../../../models/patient.models';
import { AppointmentResponseDto } from '../../../models/scheduling.models';
import {
  ATTACHMENT_CATEGORY_LABELS,
  AttachmentCategory,
  AttachmentDto
} from '../../../models/medical.models';
import { AvatarComponent } from '../../../shared/components/avatar/avatar.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { AttachmentViewerModalComponent } from '../../../shared/components/attachment-viewer-modal/attachment-viewer-modal.component';
import { CpfPipe } from '../../../shared/pipes/cpf.pipe';
import { PatientsService } from '../services/patients.service';
import { AgendaService } from '../../agenda/services/agenda.service';
import { AttachmentService } from '../../../core/services/attachment.service';
import { AuthService } from '../../../core/auth/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { ClinicContextService } from '../../../core/context/clinic-context.service';
import { DocumentsService } from '../../documents/services/documents.service';
import { formatTimeShort } from '../../../shared/utils/date-utils';

@Component({
  selector: 'app-patient-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, AvatarComponent, IconComponent, StatusBadgeComponent, CpfPipe, AttachmentViewerModalComponent],
  template: `
    @if (patient(); as p) {
      <button type="button" class="back-link" (click)="back.emit()">
        <app-icon name="chevron" customClass="flip" [size]="16" />
        Todos os pacientes
      </button>

      <div class="patient-profile">
        <section class="profile-hero">
          <div class="profile-identity">
            <app-avatar [initials]="initials()" color="teal" size="large" />
            <div>
              <div class="profile-title">
                <h1>{{ p.socialName || p.name }}</h1>
                <span
                  class="patient-status"
                  [class.is-active]="p.active"
                  [class.is-inactive]="!p.active"
                >
                  <app-icon [name]="p.active ? 'check' : 'lock'" [size]="14" />
                  {{ p.active ? 'Ativo' : 'Inativo' }}
                </span>
              </div>
              <p class="profile-meta">
                <span>{{ p.dob | date:'dd/MM/yyyy' }} · {{ calculateAge(p.dob) }} anos</span>
                <span>Cadastro {{ visibleCode() }}</span>
              </p>
              @if (p.socialName) {
                <small>Nome civil: {{ p.name }}</small>
              }
            </div>
          </div>

          <div class="profile-actions">
            @if (auth.isDoctor()) {
              @if (p.active) {
                <button
                  type="button"
                  class="button primary"
                  data-new-document="prescription"
                  (click)="newStandalonePrescription(p)"
                >
                  Nova receita
                </button>
              }
              <button
                type="button"
                class="button"
                data-document-list
                (click)="openPatientDocuments(p)"
              >
                Receitas e documentos
              </button>
              <button type="button" class="button" (click)="openMedicalChart(p.id)">
                Ver prontuário
              </button>
            } @else {
              <button type="button" class="button" (click)="edit.emit(p)">
                Editar cadastro
              </button>
              <button
                type="button"
                class="button primary"
                (click)="book.emit(p)"
              >
                <app-icon name="plus" [size]="16" />
                {{ p.active ? 'Agendar consulta' : 'Reativar para agendar' }}
              </button>
              <button type="button" class="button" (click)="openFinance(p)">
                Financeiro
              </button>
            }
          </div>
        </section>

        @if (!p.active) {
          <div class="inactive-notice" role="status" style="margin-bottom: 24px;">
            <strong>Paciente inativo:</strong> O histórico foi preservado; reative o cadastro para novos agendamentos.
          </div>
        }

        <!-- Abas -->
        <div class="patient-tabs" role="tablist" aria-label="Informações do paciente">
          <button
            role="tab"
            id="tab-data"
            aria-controls="patient-tab-panel"
            [attr.aria-selected]="activeTab() === 'data'"
            [class.active]="activeTab() === 'data'"
            [tabindex]="activeTab() === 'data' ? 0 : -1"
            (click)="activeTab.set('data')"
            (keydown)="onTabKeydown($event, 'data')"
          >
            Dados cadastrais
          </button>
          <button
            role="tab"
            id="tab-history"
            aria-controls="patient-tab-panel"
            [attr.aria-selected]="activeTab() === 'history'"
            [class.active]="activeTab() === 'history'"
            [tabindex]="activeTab() === 'history' ? 0 : -1"
            (click)="activeTab.set('history')"
            (keydown)="onTabKeydown($event, 'history')"
          >
            Agendamentos <span>{{ appointments().length }}</span>
          </button>
          <button
            role="tab"
            id="tab-attachments"
            aria-controls="patient-tab-panel"
            [attr.aria-selected]="activeTab() === 'attachments'"
            [class.active]="activeTab() === 'attachments'"
            [tabindex]="activeTab() === 'attachments' ? 0 : -1"
            (click)="activeTab.set('attachments')"
            (keydown)="onTabKeydown($event, 'attachments')"
          >
            Exames e Anexos <span>{{ attachments().length }}</span>
          </button>
        </div>

        @if (activeTab() === 'data') {
          <div class="patient-data-grid">
            <section>
              <h3>Identificação</h3>
              <dl class="data-grid">
                <div>
                  <dt>Nome completo</dt>
                  <dd>{{ p.name }}</dd>
                </div>
                <div>
                  <dt>Nome social</dt>
                  <dd>{{ p.socialName || 'Não informado' }}</dd>
                </div>
                <div>
                  <dt>Data de nascimento</dt>
                  <dd>{{ p.dob | date:'dd/MM/yyyy' }} ({{ calculateAge(p.dob) }} anos)</dd>
                </div>
                <div>
                  <dt>CPF</dt>
                  <dd>{{ (p.cpf | cpf) || 'Não informado' }}</dd>
                </div>
              </dl>
            </section>

            <section>
              <h3>Contato</h3>
              <dl class="data-grid">
                <div>
                  <dt>Telefone principal</dt>
                  <dd>{{ p.phone || 'Não informado' }}</dd>
                </div>
                <div>
                  <dt>Telefone pertence a</dt>
                  <dd>{{ p.phoneOwner === 'GUARDIAN' ? 'Responsável' : 'Paciente' }}</dd>
                </div>
                <div>
                  <dt>Telefone alternativo</dt>
                  <dd>{{ p.alternatePhone || 'Não informado' }}</dd>
                </div>
                <div>
                  <dt>E-mail</dt>
                  <dd>{{ p.email || 'Não informado' }}</dd>
                </div>
                <div>
                  <dt>Preferência de contato</dt>
                  <dd>{{ contactPreferenceLabel(p.contactPreference) }}</dd>
                </div>
                <div>
                  <dt>Comunicações WhatsApp</dt>
                  <dd>{{ p.whatsappConsent ? 'Autorizadas' : 'Não autorizadas' }}</dd>
                </div>
              </dl>
            </section>

            <section>
              <h3>Responsável</h3>
              @if (p.hasGuardian && p.guardian) {
                <dl class="data-grid">
                  <div>
                    <dt>Nome</dt>
                    <dd>{{ p.guardian.name || p.legalGuardianName || 'Não informado' }}</dd>
                  </div>
                  <div>
                    <dt>Vínculo</dt>
                    <dd>{{ p.guardian.relationship || 'Não informado' }}</dd>
                  </div>
                  <div>
                    <dt>Contato</dt>
                    <dd>{{ p.guardian.phone || 'Não informado' }}</dd>
                  </div>
                </dl>
              } @else {
                <p class="not-provided">Nenhum responsável informado.</p>
              }
            </section>

            <section>
              <h3>Convênio</h3>
              @if (p.insurance?.insuranceName || p.healthInsurance) {
                <dl class="data-grid">
                  <div>
                    <dt>Convênio</dt>
                    <dd>{{ p.insurance?.insuranceName || p.healthInsurance || 'Particular' }}</dd>
                  </div>
                  <div>
                    <dt>Plano</dt>
                    <dd>{{ p.insurance?.planName || '—' }}</dd>
                  </div>
                  <div>
                    <dt>Carteirinha</dt>
                    <dd>{{ p.insurance?.memberNumber || p.insuranceCardNumber || '—' }}</dd>
                  </div>
                  <div>
                    <dt>Validade</dt>
                    <dd>{{ (p.insurance?.insuranceExpiry | date:'dd/MM/yyyy') || '—' }}</dd>
                  </div>
                </dl>
              } @else {
                <p class="not-provided">Sem convênio cadastrado (atendimento particular).</p>
              }
            </section>

            <section>
              <h3>Endereço</h3>
              @if (p.address) {
                <dl class="data-grid">
                  <div>
                    <dt>Endereço</dt>
                    <dd>{{ formatAddress(p.address) }}</dd>
                  </div>
                  <div>
                    <dt>Bairro</dt>
                    <dd>{{ p.address.neighborhood || 'Não informado' }}</dd>
                  </div>
                  <div>
                    <dt>Cidade / UF</dt>
                    <dd>{{ formatCityState(p.address) }}</dd>
                  </div>
                  <div>
                    <dt>CEP</dt>
                    <dd>{{ p.address.postalCode || p.address.zipCode || 'Não informado' }}</dd>
                  </div>
                </dl>
              } @else {
                <p class="not-provided">Endereço não cadastrado.</p>
              }
            </section>

            <section>
              <h3>Observações administrativas</h3>
              <p class="administrative-notes">{{ p.notes || p.administrativeNotes || 'Nenhuma observação administrativa.' }}</p>
            </section>
          </div>

          <!-- Gestão de Situação Cadastral -->
          @if (!auth.isDoctor()) {
            <div class="profile-management" style="margin-top: 32px; padding: 20px; background: white; border: 1px solid var(--line); border-radius: var(--radius); display: flex; align-items: center; justify-content: space-between;">
              <div>
                <strong>Situação do cadastro</strong>
                <p style="margin: 4px 0 0; font-size: 13px; color: var(--muted);">
                  {{ p.active ? 'A inativação impede novos agendamentos e preserva o histórico.' : 'A reativação permite novos agendamentos.' }}
                </p>
              </div>
              <button
                type="button"
                class="button"
                [class.danger]="p.active"
                [class.primary]="!p.active"
                (click)="onToggleActive(p)"
              >
                {{ p.active ? 'Inativar paciente' : 'Reativar paciente' }}
              </button>
            </div>
          }
        } @else if (activeTab() === 'history') {
          <!-- Aba Histórico de Agendamentos -->
          <div style="margin-top: 20px;">
            @if (isLoadingAppointments()) {
              <div class="patient-state" role="status">
                <div class="spinner"></div>
                <p>Carregando histórico de agendamentos...</p>
              </div>
            } @else if (appointments().length > 0) {
              <div class="table-scroll">
                <table class="patient-table history-table">
                  <thead>
                    <tr>
                      <th scope="col">Data / Horário</th>
                      <th scope="col">Médico</th>
                      <th scope="col">Procedimento</th>
                      <th scope="col">Status</th>
                      <th scope="col">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (app of appointments(); track app.id) {
                      <tr>
                        <td>
                          <strong>{{ app.date | date:'dd/MM/yyyy' }}</strong>
                          <small>{{ formatTimeShort(app.time) }} · {{ app.durationMinutes }} min</small>
                          <small style="color: var(--muted);">{{ app.unitName }}</small>
                        </td>
                        <td>{{ app.doctorName }}</td>
                        <td>{{ app.procedureName }}</td>
                        <td>
                          <app-status-badge [status]="app.status" />
                        </td>
                        <td>
                          <div class="row-actions">
                            <button
                              type="button"
                              class="table-action"
                              [attr.data-history-detail]="app.id"
                              (click)="viewAppointment.emit(app)"
                            >
                              Detalhes
                            </button>
                            <button
                              type="button"
                              class="table-action"
                              [attr.data-history-agenda]="app.id"
                              (click)="navigateToAgenda(app)"
                            >
                              Ver na agenda
                            </button>
                          </div>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <div class="patient-state">
                <app-icon name="calendar" [size]="36" />
                <h2>Nenhum agendamento por enquanto</h2>
                <p>As consultas deste paciente aparecerão aqui, inclusive as canceladas.</p>
                <button
                  type="button"
                  class="button primary"
                  (click)="book.emit(p)"
                >
                  {{ p.active ? 'Agendar consulta' : 'Reativar para agendar' }}
                </button>
              </div>
            }
          </div>
        } @else {
          <!-- Aba Exames e Anexos -->
          <div id="patient-attachments-panel" style="padding: 4px 28px 24px;">
            <section class="clinical-section">
              <div style="margin-bottom: 14px;">
                <h3 style="margin: 0 0 4px;">Enviar exame ou documento externo</h3>
                <small style="color: var(--muted); font-size: 12px;">
                  Formatos aceitos: PDF, PNG, JPG ou WebP (máx. 10 MB). Exames enviados aqui ficam visíveis ao médico no prontuário.
                </small>
              </div>

              <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 12px; align-items: end; margin-bottom: 14px;">
                <label class="field" for="patient-attachment-file" style="margin: 0;">
                  Arquivo *
                  <input
                    #patientAttachmentInput
                    id="patient-attachment-file"
                    type="file"
                    accept=".pdf,image/png,image/jpeg,image/webp"
                    (change)="onAttachmentFileSelected($event)"
                    [disabled]="isUploadingAttachment()"
                  />
                </label>

                <label class="field" for="patient-attachment-category" style="margin: 0;">
                  Categoria
                  <select
                    id="patient-attachment-category"
                    [(ngModel)]="attachmentCategory"
                    [disabled]="isUploadingAttachment()"
                  >
                    @for (cat of availableAttachmentCategories(); track cat.value) {
                      <option [value]="cat.value">{{ cat.label }}</option>
                    }
                  </select>
                </label>

                <label class="field" for="patient-attachment-description" style="margin: 0;">
                  Descrição (opcional)
                  <input
                    id="patient-attachment-description"
                    type="text"
                    maxlength="250"
                    [(ngModel)]="attachmentDescription"
                    placeholder="Ex: Hemograma trazido no check-in"
                    [disabled]="isUploadingAttachment()"
                  />
                </label>

                <button
                  type="button"
                  id="btn-patient-upload-attachment"
                  class="button primary"
                  [disabled]="!selectedAttachmentFile || isUploadingAttachment()"
                  (click)="submitAttachment(p, patientAttachmentInput)"
                >
                  {{ isUploadingAttachment() ? 'Enviando...' : 'Anexar arquivo' }}
                </button>
              </div>

              @if (selectedAttachmentFile) {
                <p class="time-muted" style="margin: 0 0 12px; font-size: 12px;">
                  Selecionado: <strong>{{ selectedAttachmentFile.name }}</strong>
                  ({{ formatAttachmentSize(selectedAttachmentFile.size) }})
                </p>
              }

              @if (isLoadingAttachments()) {
                <div class="patient-state" role="status">
                  <div class="spinner"></div>
                  <p>Carregando anexos...</p>
                </div>
              } @else if (attachments().length > 0) {
                <div class="encounter-documents-list">
                  @for (att of attachments(); track att.id || att.name) {
                    <div class="encounter-doc-card">
                      <div class="doc-card-badge badge-ex">Ax</div>
                      <div class="doc-card-info">
                        <div class="doc-card-title-row">
                          <strong>{{ att.name }}</strong>
                          <span class="doc-status-pill">{{ getAttachmentCategoryLabel(att.category) }}</span>
                          @if (att.uploadedByRole === 'RECEPTIONIST') {
                            <span class="doc-status-pill">Recepção</span>
                          }
                        </div>
                        @if (att.description) {
                          <div class="doc-card-meta">{{ att.description }}</div>
                        }
                        <div class="doc-card-meta">
                          @if (att.authorName) {
                            <span>Por {{ att.authorName }}</span>
                          }
                          @if (att.sizeBytes) {
                            <span>{{ att.authorName ? ' · ' : '' }}{{ formatAttachmentSize(att.sizeBytes) }}</span>
                          }
                          @if (att.uploadedAt || att.createdAt) {
                            <span>{{ (att.authorName || att.sizeBytes) ? ' · ' : '' }}{{ (att.uploadedAt || att.createdAt) | date:'dd/MM/yyyy HH:mm' }}</span>
                          }
                        </div>
                      </div>
                      <div class="doc-card-actions">
                        @if (isRestrictedForCurrentRole(att)) {
                          <span class="doc-status-pill">Restrito ao prontuário médico</span>
                        } @else if (att.id && att.hasBinaryContent !== false) {
                          <button
                            type="button"
                            class="button compact"
                            [id]="'btn-patient-view-attachment-' + att.id"
                            (click)="openAttachmentViewer(att)"
                          >
                            Visualizar
                          </button>
                          <button
                            type="button"
                            class="button compact"
                            (click)="downloadAttachment(att)"
                          >
                            Baixar
                          </button>
                          @if (canDeleteAttachment(att)) {
                            <button
                              type="button"
                              class="button compact danger"
                              (click)="removeAttachment(att)"
                            >
                              Remover
                            </button>
                          }
                        }
                      </div>
                    </div>
                  }
                </div>
              } @else {
                <p class="time-muted" style="margin: 8px 0 0;">Nenhum exame ou documento anexado para este paciente.</p>
              }
            </section>
          </div>
        }
      </div>

      <app-attachment-viewer-modal
        [attachment]="viewingAttachment()"
        (closed)="viewingAttachment.set(null)"
      />
    }
  `
})
export class PatientProfileComponent {
  private readonly patientsService = inject(PatientsService);
  private readonly agendaService = inject(AgendaService);
  private readonly attachmentService = inject(AttachmentService);
  private readonly clinicContext = inject(ClinicContextService);
  private readonly documentsService = inject(DocumentsService);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);
  private readonly router = inject(Router);

  readonly patient = input<PatientResponseDto | null>(null);

  readonly back = output<void>();
  readonly edit = output<PatientResponseDto>();
  readonly book = output<PatientResponseDto>();
  readonly viewAppointment = output<AppointmentResponseDto>();
  readonly updated = output<PatientResponseDto>();

  readonly activeTab = signal<'data' | 'history' | 'attachments'>('data');
  readonly appointments = signal<AppointmentResponseDto[]>([]);
  readonly isLoadingAppointments = signal<boolean>(false);
  readonly attachments = signal<AttachmentDto[]>([]);
  readonly isLoadingAttachments = signal<boolean>(false);
  readonly isUploadingAttachment = signal<boolean>(false);
  readonly viewingAttachment = signal<AttachmentDto | null>(null);
  attachmentCategory: AttachmentCategory = 'EXAM_RESULT';
  attachmentDescription = '';
  selectedAttachmentFile: File | null = null;
  readonly availableAttachmentCategories = computed<{ value: AttachmentCategory; label: string }[]>(() => {
    const all: { value: AttachmentCategory; label: string }[] = [
      { value: 'EXAM_RESULT', label: ATTACHMENT_CATEGORY_LABELS.EXAM_RESULT },
      { value: 'MEDICAL_REPORT', label: ATTACHMENT_CATEGORY_LABELS.MEDICAL_REPORT },
      { value: 'PRESCRIPTION_SCAN', label: ATTACHMENT_CATEGORY_LABELS.PRESCRIPTION_SCAN },
      { value: 'EXTERNAL_DOCUMENT', label: ATTACHMENT_CATEGORY_LABELS.EXTERNAL_DOCUMENT },
      { value: 'OTHER', label: ATTACHMENT_CATEGORY_LABELS.OTHER }
    ];
    if (this.auth.currentUser()?.role === 'RECEPTIONIST') {
      return all.filter(item => item.value === 'EXAM_RESULT' || item.value === 'EXTERNAL_DOCUMENT' || item.value === 'OTHER');
    }
    return all;
  });
  readonly formatTimeShort = formatTimeShort;

  readonly initials = computed(() => {
    const p = this.patient();
    if (!p) return '';
    const displayName = (p.socialName || p.name).trim();
    const parts = displayName.split(' ').filter(Boolean);
    if (parts.length > 1) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return displayName.slice(0, 2).toUpperCase();
  });

  readonly visibleCode = computed(() => {
    const p = this.patient();
    if (!p) return '';
    return p.id.slice(0, 8).toUpperCase();
  });

  constructor() {
    effect(() => {
      const p = this.patient();
      if (p) {
        this.loadPatientAppointments(p.id);
        this.loadPatientAttachments(p.id);
      } else {
        this.appointments.set([]);
        this.attachments.set([]);
      }
    });
  }

  onTabKeydown(event: KeyboardEvent, tab: 'data' | 'history' | 'attachments'): void {
    const order: ('data' | 'history' | 'attachments')[] = ['data', 'history', 'attachments'];
    const currentIndex = order.indexOf(tab);
    if (event.key === 'Home') {
      event.preventDefault();
      this.activeTab.set('data');
      document.getElementById('tab-data')?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      this.activeTab.set('attachments');
      document.getElementById('tab-attachments')?.focus();
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      const next = order[(currentIndex + 1) % order.length];
      event.preventDefault();
      this.activeTab.set(next);
      document.getElementById(`tab-${next}`)?.focus();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      const prev = order[(currentIndex - 1 + order.length) % order.length];
      event.preventDefault();
      this.activeTab.set(prev);
      document.getElementById(`tab-${prev}`)?.focus();
    }
  }

  loadPatientAttachments(patientId: string): void {
    this.isLoadingAttachments.set(true);
    this.attachmentService.listByPatient(patientId).subscribe({
      next: (list) => {
        this.attachments.set(list || []);
        this.isLoadingAttachments.set(false);
      },
      error: () => {
        this.attachments.set([]);
        this.isLoadingAttachments.set(false);
      }
    });
  }

  onAttachmentFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0] ?? null;
    if (file && file.size > 10 * 1024 * 1024) {
      this.toast.error('O arquivo excede o tamanho máximo permitido de 10 MB.');
      inputEl.value = '';
      this.selectedAttachmentFile = null;
      return;
    }
    this.selectedAttachmentFile = file;
  }

  submitAttachment(p: PatientResponseDto, fileInput?: HTMLInputElement): void {
    const file = this.selectedAttachmentFile;
    if (!file || this.isUploadingAttachment()) return;

    this.isUploadingAttachment.set(true);
    this.attachmentService.upload(p.id, file, {
      description: this.attachmentDescription.trim().slice(0, 250) || undefined,
      category: this.attachmentCategory
    }).subscribe({
      next: (created) => {
        this.isUploadingAttachment.set(false);
        this.attachments.update(prev => [created, ...prev]);
        this.selectedAttachmentFile = null;
        this.attachmentDescription = '';
        this.attachmentCategory = 'EXAM_RESULT';
        if (fileInput) fileInput.value = '';
        this.toast.success('Exame/anexo enviado com sucesso.');
      },
      error: (err) => {
        this.isUploadingAttachment.set(false);
        this.toast.error(err.error?.detail || 'Erro ao enviar anexo.');
      }
    });
  }

  openAttachmentViewer(att: AttachmentDto): void {
    this.viewingAttachment.set(att);
  }

  downloadAttachment(att: AttachmentDto): void {
    if (!att.id) return;
    this.attachmentService.fetchContentBlob(att.id, true).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = att.name || 'anexo-paciente';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: () => this.toast.error('Erro ao baixar anexo.')
    });
  }

  async removeAttachment(att: AttachmentDto): Promise<void> {
    if (!att.id) return;
    const ok = await this.dialog.confirm({
      title: 'Remover anexo?',
      message: `O arquivo "${att.name}" será removido permanentemente.`,
      confirmText: 'Remover',
      danger: true
    });
    if (!ok) return;

    this.attachmentService.delete(att.id).subscribe({
      next: () => {
        this.attachments.update(prev => prev.filter(item => item.id !== att.id));
        this.toast.success('Anexo removido.');
      },
      error: (err) => this.toast.error(err.error?.detail || 'Não foi possível remover o anexo.')
    });
  }

  isRestrictedForCurrentRole(att: AttachmentDto): boolean {
    if (this.auth.currentUser()?.role !== 'RECEPTIONIST') {
      return false;
    }
    if (att.encounterId) return true;
    return att.category === 'MEDICAL_REPORT' && att.uploadedByRole === 'DOCTOR';
  }

  canDeleteAttachment(att: AttachmentDto): boolean {
    if (att.encounterId) return false;
    const role = this.auth.currentUser()?.role;
    if (role === 'RECEPTIONIST') {
      return att.uploadedByRole === 'RECEPTIONIST';
    }
    return role === 'DOCTOR' || role === 'ADMIN';
  }

  getAttachmentCategoryLabel(category?: AttachmentCategory): string {
    return category ? (ATTACHMENT_CATEGORY_LABELS[category] || 'Anexo') : 'Anexo';
  }

  formatAttachmentSize(bytes?: number | null): string {
    return this.attachmentService.formatFileSize(bytes);
  }

  loadPatientAppointments(patientId: string): void {
    this.isLoadingAppointments.set(true);
    this.agendaService.listAppointments(undefined, undefined, patientId).subscribe({
      next: (apps) => {
        const allowedUnits = this.clinicContext.activeUnits();
        const allowedUnitIds = new Set(allowedUnits.map(u => u.id));
        let filtered = apps;
        if (allowedUnitIds.size > 0 && !this.auth.isDoctor()) {
          filtered = apps.filter(a => !a.unitId || allowedUnitIds.has(a.unitId));
        }
        filtered.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
        this.appointments.set(filtered);
        this.isLoadingAppointments.set(false);
      },
      error: () => {
        this.appointments.set([]);
        this.isLoadingAppointments.set(false);
      }
    });
  }

  calculateAge(dob: string): number {
    if (!dob) return 0;
    const birth = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age;
  }

  contactPreferenceLabel(pref?: string): string {
    switch (pref) {
      case 'PHONE': return 'Telefone';
      case 'WHATSAPP': return 'WhatsApp';
      case 'EMAIL': return 'E-mail';
      case 'NONE': return 'Sem preferência';
      default: return 'Sem preferência';
    }
  }

  openFinance(p: PatientResponseDto): void {
    this.router.navigate(['/financeiro'], { queryParams: { patient: p.name } });
  }

  openMedicalChart(patientId: string): void {
    this.router.navigate(['/prontuario', patientId]);
  }

  openPatientDocuments(p: PatientResponseDto): void {
    this.router.navigate(['/documentos'], { queryParams: { patientId: p.id } });
  }

  newStandalonePrescription(p: PatientResponseDto): void {
    const unitId = this.clinicContext.selectedUnitId() || undefined;
    this.documentsService.createStandalone(p.id, unitId).subscribe({
      next: (doc) => {
        this.toast.success('Rascunho de receita avulsa criado.');
        this.router.navigate(['/documentos'], { queryParams: { patientId: p.id, id: doc.id } });
      },
      error: (err) => {
        this.toast.error(err.error?.detail || 'Erro ao criar receita avulsa.');
      }
    });
  }

  navigateToAgenda(app: AppointmentResponseDto): void {
    const activeUnits = this.clinicContext.activeUnits();
    const isAuthorized = !app.unitId || activeUnits.some(u => u.id === app.unitId);
    if (!isAuthorized && activeUnits.length > 0) {
      this.toast.error('Consulta fora da sua unidade de atendimento autorizada.');
      return;
    }
    if (app.unitId && this.clinicContext.selectedUnitId() !== app.unitId) {
      this.clinicContext.setUnit(app.unitId);
    }
    this.router.navigate(['/agenda'], { queryParams: { date: app.date, doctorId: app.doctorId } });
  }

  async onToggleActive(p: PatientResponseDto): Promise<void> {
    const activating = !p.active;
    const msg = activating
      ? `Reativar o paciente ${p.name}? O cadastro ficará disponível para novos agendamentos.`
      : `Inativar o paciente ${p.name}? O histórico será preservado, mas novos agendamentos serão bloqueados.`;

    const ok = await this.dialog.confirm({
      title: activating ? 'Reativar paciente?' : 'Inativar paciente?',
      message: msg,
      confirmText: activating ? 'Reativar' : 'Inativar',
      cancelText: 'Cancelar',
      danger: !activating
    });
    if (!ok) return;

    this.patientsService.toggleActive(p.id).subscribe({
      next: (updated) => {
        this.toast.success(activating ? 'Paciente reativado com sucesso.' : 'Paciente inativado.');
        this.updated.emit(updated);
      },
      error: () => {
        this.toast.error('Erro ao atualizar situação do paciente.');
      }
    });
  }

  formatAddress(addr: any): string {
    if (!addr) return 'Não informado';
    return [addr.street, addr.number, addr.complement].filter(Boolean).join(', ') || 'Não informado';
  }

  formatCityState(addr: any): string {
    if (!addr) return 'Não informado';
    return [addr.city, addr.state].filter(Boolean).join(' / ') || 'Não informado';
  }
}
