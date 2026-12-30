import { Component, OnInit, inject, input, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { ClinicalService } from '../services/clinical.service';
import { AttachmentService } from '../../../core/services/attachment.service';
import { PatientsService } from '../../patients/services/patients.service';
import { AuthService } from '../../../core/auth/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { AttachmentViewerModalComponent } from '../../../shared/components/attachment-viewer-modal/attachment-viewer-modal.component';
import { CpfPipe } from '../../../shared/pipes/cpf.pipe';
import {
  ATTACHMENT_CATEGORY_LABELS,
  AttachmentCategory,
  AttachmentDto,
  ChartAccessLogDto,
  ChartSummaryDto,
  PatientAiBriefingDto
} from '../../../models/medical.models';
import { PatientResponseDto } from '../../../models/patient.models';

@Component({
  selector: 'app-patient-chart',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, CpfPipe, AttachmentViewerModalComponent],
  styles: [`
    .allergy-alert-card {
      background: #fff5f5 !important;
      border-color: #f3c4c4 !important;
      border-left: 4px solid #dc2626 !important;
    }
    .allergy-alert-card h3 {
      color: #9f2d2d;
    }
    .allergy-lock-note {
      display: block;
      color: #9f2d2d;
      font-size: 12px;
      margin-bottom: 8px;
    }
    .chart-two-col {
      display: grid;
      grid-template-columns: 350px minmax(0, 1fr);
      gap: 20px;
      align-items: start;
      margin-top: 18px;
    }
    .chart-left-rail {
      position: sticky;
      top: 82px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .chart-left-rail .clinical-section,
    .chart-right-main .clinical-section {
      margin: 0 !important;
    }
    .chart-right-main {
      display: flex;
      flex-direction: column;
      gap: 18px;
      min-width: 0;
    }
    @media (max-width: 1080px) {
      .chart-two-col {
        grid-template-columns: 1fr;
      }
      .chart-left-rail {
        position: static;
      }
    }
    .chart-page .document-card-status .badge {
      width: fit-content;
      justify-self: start;
      align-self: flex-start;
    }
  `],
  template: `
    <div class="chart-page">
      <button type="button" class="back-link" (click)="goBack()">
        <app-icon name="chevron" customClass="flip" [size]="16" />
        Voltar para a lista de atendimentos
      </button>

      @if (isLoading()) {
        <div class="patient-state" role="status">
          <div class="spinner"></div>
          <h2>Carregando prontuário longitudinal do paciente...</h2>
        </div>
      } @else if (errorMessage()) {
        <div class="patient-state" role="alert">
          <app-icon name="info" [size]="40" />
          <h2>Não foi possível carregar o prontuário</h2>
          <p>{{ errorMessage() }}</p>
          <button type="button" class="button primary" (click)="loadData()">
            Tentar novamente
          </button>
        </div>
      } @else {
        <!-- Cabeçalho do Prontuário -->
        <header class="clinical-header">
          <div class="clinical-patient-heading">
            <div>
              <h1>Prontuário Longitudinal: {{ patient()?.name }}</h1>
              @if (patient()?.socialName) {
                <p style="margin: 2px 0 4px; color: var(--muted); font-size: 13px;">Nome social: {{ patient()?.socialName }}</p>
              }
              <p>
                Nascimento: {{ patient()?.dob | date:'dd/MM/yyyy' }} ·
                CPF: {{ (patient()?.cpf | cpf) || 'Não informado' }} ·
                Tel: {{ patient()?.phone || 'Não informado' }}
                @if (patient()?.email) {
                  · E-mail: {{ patient()?.email }}
                }
              </p>
            </div>
            <span class="badge status-1">Histórico Auditado</span>
          </div>
        </header>

        <!-- Briefing Pré-Consulta em 1 Clique (IA Clínica) -->
        @if (isDoctor()) {
          <section class="clinical-section" style="margin-bottom: 20px; border-left: 4px solid var(--primary); background: #f4faf8;">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;">
              <div>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <h3 style="margin: 0;">Briefing Pré-Consulta (IA)</h3>
                  @if (aiBriefing()?.stale) {
                    <span class="badge status-4">Desatualizado</span>
                  }
                  @if (aiBriefing()?.simulated) {
                    <span class="badge neutral">Modo Simulação</span>
                  }
                </div>
                <p style="margin: 2px 0 0; font-size: 12px; color: var(--muted);">
                  Resumo objetivo das últimas evoluções, alergias, medicações e pendências (sem envio de PII).
                </p>
              </div>
              <div style="display: flex; gap: 8px;">
                <button
                  type="button"
                  class="button primary compact"
                  id="btn-generate-ai-briefing"
                  [disabled]="isGeneratingBriefing()"
                  (click)="generateAiBriefing(!!aiBriefing())"
                >
                  @if (isGeneratingBriefing()) {
                    Gerando resumo...
                  } @else if (aiBriefing()) {
                    Atualizar resumo
                  } @else {
                    Gerar resumo pré-consulta
                  }
                </button>
              </div>
            </div>

            @if (aiBriefing(); as b) {
              <div style="margin-top: 14px; display: grid; gap: 10px; font-size: 13px;">
                <div>
                  <strong>Histórico recente:</strong>
                  <p style="margin: 4px 0 0;">{{ b.recentHistorySummary }}</p>
                </div>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px;">
                  <div>
                    <strong>Alergias:</strong>
                    <ul style="margin: 4px 0 0; padding-left: 18px;">
                      @for (item of b.allergiesHighlight; track item) { <li>{{ item }}</li> }
                      @if (b.allergiesHighlight.length === 0) { <li class="time-muted">Nenhuma registrada</li> }
                    </ul>
                  </div>
                  <div>
                    <strong>Medicações contínuas:</strong>
                    <ul style="margin: 4px 0 0; padding-left: 18px;">
                      @for (item of b.activeMedications; track item) { <li>{{ item }}</li> }
                      @if (b.activeMedications.length === 0) { <li class="time-muted">Nenhuma registrada</li> }
                    </ul>
                  </div>
                  <div>
                    <strong>Pendências do último plano:</strong>
                    <ul style="margin: 4px 0 0; padding-left: 18px;">
                      @for (item of b.lastPlanPendingItems; track item) { <li>{{ item }}</li> }
                      @if (b.lastPlanPendingItems.length === 0) { <li class="time-muted">Nenhuma pendência</li> }
                    </ul>
                  </div>
                </div>
                @if (b.clinicalAlerts.length > 0) {
                  <div style="padding: 8px 10px; background: #fff8ec; border: 1px solid #e7c791; border-radius: var(--radius); color: #85541c;">
                    <strong>Alertas:</strong> {{ b.clinicalAlerts.join(' · ') }}
                  </div>
                }
                <small style="color: var(--muted);">
                  {{ b.disclaimer }} · Modelo: {{ b.modelUsed }} · Gerado em {{ b.generatedAt | date:'dd/MM/yyyy HH:mm' }}
                </small>
              </div>
            }
          </section>
        }

        <div class="chart-two-col">
          <!-- Coluna Esquerda Fixa: Alergias, Medicações e Auditoria -->
          <aside class="chart-left-rail">
            <section class="clinical-section" [class.allergy-alert-card]="hasRegisteredAllergy()">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;">
              <h3 style="margin: 0;">Alergias Registradas</h3>
              @if (isDoctor()) {
                <button type="button" class="button compact" id="chart-add-allergy" (click)="toggleAllergyForm()">
                  {{ showAllergyForm() ? 'Cancelar' : 'Registrar alergia' }}
                </button>
              }
            </div>
            @if (isDoctor() && showAllergyForm()) {
              <form (ngSubmit)="saveAllergy()" style="background: #f6f9f7; border: 1px solid var(--line); border-radius: 8px; padding: 12px; margin-bottom: 12px;">
                <label class="check-field" style="margin-bottom: 8px;">
                  <input
                    type="checkbox"
                    name="allergyDenied"
                    [(ngModel)]="allergyDenied"
                    [disabled]="hasRegisteredAllergy()"
                  />
                  <span>Nega alergias conhecidas</span>
                </label>
                @if (hasRegisteredAllergy()) {
                  <small class="allergy-lock-note">
                    Há alergia ativa registrada; não é possível marcar ausência de alergias.
                  </small>
                }
                @if (!allergyDenied) {
                  <label class="field" style="margin-bottom: 8px;">
                    Descrição da alergia *
                    <input type="text" name="allergyText" id="chart-allergy-input" [(ngModel)]="allergyText" placeholder="Ex: Dipirona, Penicilina..." />
                  </label>
                }
                <div style="display: flex; justify-content: flex-end; gap: 8px;">
                  <button type="submit" class="button compact primary" id="chart-save-allergy" [disabled]="isSavingAllergy() || (!allergyDenied && !allergyText.trim())">
                    Salvar alergia
                  </button>
                </div>
              </form>
            }
            @if (chartAllergies().length; as count) {
              @for (all of chartAllergies(); track all.id) {
                <p>
                  <strong>{{ all.status === 'REGISTERED' ? all.text : (all.status === 'DENIED' ? 'Nega alergias conhecidas' : 'Não informado') }}</strong>
                  <small>{{ all.authorName }} · {{ (all.occurredAt || all.registeredAt) | date:'dd/MM/yyyy HH:mm' }}</small>
                </p>
              }
            } @else {
              <p class="time-muted">Nenhum histórico alérgico registrado.</p>
            }
          </section>

          <section class="clinical-section">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;">
              <h3 style="margin: 0;">Medicamentos de Uso Contínuo</h3>
              @if (isDoctor()) {
                <button type="button" class="button compact" style="white-space: nowrap; flex-shrink: 0;" id="chart-add-medication" (click)="toggleMedicationForm()">
                  {{ showMedicationForm() ? 'Cancelar' : 'Registrar medicamento' }}
                </button>
              }
            </div>
            @if (isDoctor() && showMedicationForm()) {
              <form (ngSubmit)="saveMedication()" style="background: #f6f9f7; border: 1px solid var(--line); border-radius: 8px; padding: 12px; margin-bottom: 12px;">
                <label class="check-field" style="margin-bottom: 8px;">
                  <input type="checkbox" name="medicationDenied" [(ngModel)]="medicationDenied" />
                  <span>Nega uso contínuo de medicamentos</span>
                </label>
                @if (!medicationDenied) {
                  <label class="field" style="margin-bottom: 8px;">
                    Medicamento e posologia *
                    <input type="text" name="medicationText" id="chart-medication-input" [(ngModel)]="medicationText" placeholder="Ex: Losartana 50mg 1x ao dia" />
                  </label>
                }
                <div style="display: flex; justify-content: flex-end; gap: 8px;">
                  <button type="submit" class="button compact primary" id="chart-save-medication" [disabled]="isSavingMedication() || (!medicationDenied && !medicationText.trim())">
                    Salvar medicamento
                  </button>
                </div>
              </form>
            }
            @if (chartMedications().length; as count) {
              @for (med of chartMedications(); track med.id) {
                <p>
                  <strong>{{ med.status === 'REGISTERED' ? med.text : (med.status === 'DENIED' ? 'Nega uso de medicamentos' : 'Não informado') }}</strong>
                  <small>{{ med.authorName }} · {{ (med.occurredAt || med.registeredAt) | date:'dd/MM/yyyy HH:mm' }}</small>
                </p>
              }
            } @else {
              <p class="time-muted">Nenhum medicamento contínuo registrado.</p>
            }
          </section>

            <!-- Auditoria de Acessos ao Prontuário (compacta na rail) -->
            <details class="clinical-section" id="chart-access-audit">
              <summary style="cursor: pointer; font-weight: 600; font-size: 14px;">
                Auditoria de Acessos ({{ accessLogs().length }})
              </summary>
              @if (accessLogs().length > 0) {
                <div style="margin-top: 10px; display: flex; flex-direction: column; gap: 6px; font-size: 12px; max-height: 220px; overflow: auto;">
                  @for (log of accessLogs(); track log.id) {
                    <div style="display: flex; justify-content: space-between; gap: 8px; padding: 5px 0; border-bottom: 1px solid var(--line);">
                      <span><strong>{{ log.origin || 'web' }}</strong>@if (log.doctorName) { · {{ log.doctorName }} }</span>
                      <small class="time-muted">{{ log.occurredAt | date:'dd/MM/yyyy HH:mm' }}</small>
                    </div>
                  }
                </div>
              } @else {
                <p class="time-muted" style="margin-top: 8px;">Nenhum acesso auditado registrado.</p>
              }
            </details>
          </aside>

          <!-- Coluna Direita: Linha do Tempo, Documentos e Anexos -->
          <div class="chart-right-main">
            <!-- Linha do Tempo Longitudinal dos Atendimentos -->
            <section class="clinical-section">
          <h2>Linha do Tempo dos Atendimentos</h2>

          @if (chartEncounters().length; as count) {
            @for (enc of chartEncounters(); track enc.id) {
              <article class="chart-timeline-record">
                <details>
                  <summary>
                    <div>
                      <strong>{{ enc.startedAt | date:'dd/MM/yyyy' }} às {{ enc.startedAt | date:'HH:mm' }}</strong>
                      <span>Médico: {{ enc.doctorName }}</span>
                      <small>Status: {{ enc.status === 'FINAL' ? 'Finalizado' : 'Em andamento' }}</small>
                    </div>
                    <span>{{ enc.content?.chief || enc.chiefComplaint || 'Sem queixa resumida' }}</span>
                  </summary>

                  <div class="chart-record-detail">
                    <dl class="clinical-readonly">
                      <div>
                        <dt>Queixa Principal</dt>
                        <dd>{{ enc.content?.chief || enc.chiefComplaint || '—' }}</dd>
                      </div>
                      <div>
                        <dt>HDA</dt>
                        <dd>{{ enc.content?.hpi || enc.hpi || '—' }}</dd>
                      </div>
                      <div>
                        <dt>Exame Físico</dt>
                        <dd>{{ enc.content?.exam || enc.physicalExam || '—' }}</dd>
                      </div>
                      <div>
                        <dt>Diagnóstico</dt>
                        <dd>{{ enc.content?.diagnosis || enc.diagnosis || '—' }}</dd>
                      </div>
                      <div>
                        <dt>Conduta Terapêutica</dt>
                        <dd>{{ enc.content?.plan || enc.plan || '—' }}</dd>
                      </div>
                    </dl>

                    @if (enc.addenda && enc.addenda.length > 0) {
                      <div style="margin-top: 14px; border-top: 1px solid var(--line); padding-top: 10px;">
                        <strong>Adendos:</strong>
                        @for (ad of enc.addenda; track ad.id) {
                          <p style="margin: 6px 0; font-size: 13px;">
                            <strong>{{ ad.reason }}:</strong> {{ ad.text }}
                            <small class="time-muted">({{ ad.authorName }} em {{ ad.createdAt | date:'dd/MM/yyyy HH:mm' }})</small>
                          </p>
                        }
                      </div>
                    }
                  </div>
                </details>
              </article>
            }
          } @else {
            <p class="time-muted">Nenhum atendimento clínico anterior arquivado.</p>
          }
        </section>

        <!-- Documentos Emitidos -->
        <section class="clinical-section" style="margin-top: 24px;">
          <h2>Documentos Emitidos para o Paciente</h2>
          @if (chartDocuments().length; as count) {
            <div class="document-cards">
              @for (doc of chartDocuments(); track doc.id) {
                <div class="document-card">
                  <div>
                    <h3>{{ doc.title }}</h3>
                    <p>{{ doc.type === 'PRESCRIPTION' ? 'Receita Médica' : (doc.type === 'CERTIFICATE' ? 'Atestado Médico' : (doc.type === 'ATTENDANCE_DECLARATION' ? 'Declaração de Comparecimento' : (doc.type === 'REFERRAL' ? 'Encaminhamento Médico' : (doc.type === 'MEDICAL_REPORT' ? 'Relatório / Laudo Médico' : (doc.type === 'CONSENT_TERM' ? 'Termo de Consentimento (TCLE)' : 'Pedido de Exames'))))) }}</p>
                    <small>Emitido por {{ doc.authorName }} ({{ doc.doctorRegistration }}) em {{ (doc.completedAt || doc.documentDate) | date:'dd/MM/yyyy HH:mm' }}</small>
                  </div>
                  <div class="document-card-status">
                    <span class="badge" [class.status-1]="doc.status === 'COMPLETED'" [class.status-4]="doc.status === 'CANCELLED'">
                      {{ doc.status === 'COMPLETED' ? 'Emitido' : (doc.status === 'CANCELLED' ? 'Cancelado' : 'Rascunho') }}
                    </span>
                  </div>
                </div>
              }
            </div>
          } @else {
            <p class="time-muted">Nenhum documento clínico registrado no prontuário.</p>
          }
        </section>

        <!-- Anexos e Exames Externos -->
        <section class="clinical-section" id="chart-attachments-section" style="margin-top: 24px;">
          <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 12px;">
            <div>
              <h2 style="margin: 0;">Anexos e Exames Externos</h2>
              <small style="color: var(--muted); font-size: 12px;">Exames trazidos pelo paciente e anexos enviados nas consultas (PDF, PNG, JPG, WebP).</small>
            </div>
            @if (isDoctor()) {
              <button type="button" class="button compact" id="chart-add-attachment" (click)="toggleAttachmentForm()">
                {{ showAttachmentForm() ? 'Cancelar' : 'Anexar arquivo' }}
              </button>
            }
          </div>

          @if (isDoctor() && showAttachmentForm()) {
            <form (ngSubmit)="uploadAttachment(chartFileInput)" style="background: #f6f9f7; border: 1px solid var(--line); border-radius: 8px; padding: 14px; margin-bottom: 14px;">
              <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; align-items: end;">
                <label class="field" for="chart-attachment-file" style="margin: 0;">
                  Arquivo (PDF ou imagem, até 10 MB) *
                  <input
                    #chartFileInput
                    id="chart-attachment-file"
                    type="file"
                    accept=".pdf,image/png,image/jpeg,image/webp"
                    (change)="onAttachmentSelected($event)"
                    [disabled]="isUploadingAttachment()"
                  />
                </label>
                <label class="field" for="chart-attachment-category" style="margin: 0;">
                  Categoria
                  <select id="chart-attachment-category" name="attachmentCategory" [(ngModel)]="attachmentCategory" [disabled]="isUploadingAttachment()">
                    @for (cat of attachmentCategories; track cat.value) {
                      <option [value]="cat.value">{{ cat.label }}</option>
                    }
                  </select>
                </label>
                <label class="field" for="chart-attachment-description" style="margin: 0;">
                  Descrição (opcional)
                  <input id="chart-attachment-description" type="text" name="attachmentDescription" maxlength="250" [(ngModel)]="attachmentDescription" placeholder="Ex: Tomografia · Lab Imagem" [disabled]="isUploadingAttachment()" />
                </label>
                <button type="submit" class="button primary" id="chart-save-attachment" [disabled]="!selectedAttachmentFile || isUploadingAttachment()">
                  {{ isUploadingAttachment() ? 'Enviando...' : 'Enviar anexo' }}
                </button>
              </div>
            </form>
          }

          @if (attachments().length > 0) {
            <div class="encounter-documents-list">
              @for (att of attachments(); track att.id || att.name) {
                <div class="encounter-doc-card">
                  <div class="doc-card-badge badge-ex">Ax</div>
                  <div class="doc-card-info">
                    <div class="doc-card-title-row">
                      <strong>{{ att.name }}</strong>
                      <span class="doc-status-pill">{{ getCategoryLabel(att.category) }}</span>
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
                        <span>{{ att.authorName ? ' · ' : '' }}{{ formatFileSize(att.sizeBytes) }}</span>
                      }
                      @if (att.uploadedAt || att.createdAt) {
                        <span>{{ (att.authorName || att.sizeBytes) ? ' · ' : '' }}{{ (att.uploadedAt || att.createdAt) | date:'dd/MM/yyyy HH:mm' }}</span>
                      }
                    </div>
                  </div>
                  @if (att.id && att.hasBinaryContent !== false) {
                    <div class="doc-card-actions">
                      <button type="button" class="button compact" [id]="'chart-view-attachment-' + att.id" (click)="openAttachmentViewer(att)">
                        Visualizar
                      </button>
                      <button type="button" class="button compact" (click)="downloadAttachment(att)">
                        Baixar
                      </button>
                      @if (isDoctor() && !att.encounterId) {
                        <button type="button" class="button compact danger" (click)="removeAttachment(att)">
                          Remover
                        </button>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          } @else {
            <p class="time-muted">Nenhum exame ou anexo registrado para este paciente.</p>
          }
        </section>
          </div>
        </div>
      }
    </div>

    <app-attachment-viewer-modal
      [attachment]="viewingAttachment()"
      (closed)="onViewerClosed()"
    />
  `
})
export class PatientChartComponent implements OnInit {
  readonly patientId = input.required<string>();

  private readonly clinicalService = inject(ClinicalService);
  private readonly attachmentService = inject(AttachmentService);
  private readonly patientsService = inject(PatientsService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);
  private readonly router = inject(Router);

  readonly chart = signal<ChartSummaryDto | null>(null);
  readonly patient = signal<PatientResponseDto | null>(null);
  readonly accessLogs = signal<ChartAccessLogDto[]>([]);
  readonly attachments = signal<AttachmentDto[]>([]);
  readonly viewingAttachment = signal<AttachmentDto | null>(null);
  readonly showAttachmentForm = signal<boolean>(false);
  readonly isUploadingAttachment = signal<boolean>(false);
  attachmentCategory: AttachmentCategory = 'EXAM_RESULT';
  attachmentDescription = '';
  selectedAttachmentFile: File | null = null;
  readonly attachmentCategories: { value: AttachmentCategory; label: string }[] = [
    { value: 'EXAM_RESULT', label: ATTACHMENT_CATEGORY_LABELS.EXAM_RESULT },
    { value: 'MEDICAL_REPORT', label: ATTACHMENT_CATEGORY_LABELS.MEDICAL_REPORT },
    { value: 'PRESCRIPTION_SCAN', label: ATTACHMENT_CATEGORY_LABELS.PRESCRIPTION_SCAN },
    { value: 'EXTERNAL_DOCUMENT', label: ATTACHMENT_CATEGORY_LABELS.EXTERNAL_DOCUMENT },
    { value: 'OTHER', label: ATTACHMENT_CATEGORY_LABELS.OTHER }
  ];
  readonly isLoading = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);
  readonly aiBriefing = signal<PatientAiBriefingDto | null>(null);
  readonly isGeneratingBriefing = signal<boolean>(false);

  readonly isDoctor = computed(() => this.auth.currentUser()?.role === 'DOCTOR');

  // Inline allergy / medication form states
  readonly showAllergyForm = signal<boolean>(false);
  readonly isSavingAllergy = signal<boolean>(false);
  allergyDenied = false;
  allergyText = '';

  readonly showMedicationForm = signal<boolean>(false);
  readonly isSavingMedication = signal<boolean>(false);
  medicationDenied = false;
  medicationText = '';

  readonly chartEncounters = computed(() => this.chart()?.encounters || this.chart()?.historicalEncounters || []);
  readonly chartAllergies = computed(() => {
    const direct = this.chart()?.allergies;
    if (direct && direct.length > 0) return direct;
    const latest = this.chart()?.latestAllergy;
    return latest ? [latest] : [];
  });
  readonly hasRegisteredAllergy = computed(() => this.chartAllergies().some(a => a.status === 'REGISTERED'));
  readonly chartMedications = computed(() => {
    const direct = this.chart()?.medications;
    if (direct && direct.length > 0) return direct;
    const latest = this.chart()?.latestMedication;
    return latest ? [latest] : [];
  });
  readonly chartDocuments = computed(() => this.chart()?.documents || []);

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    const pid = this.patientId();

    forkJoin({
      patient: this.patientsService.getById(pid),
      chart: this.clinicalService.getPatientChart(pid)
    }).subscribe({
      next: ({ patient, chart }) => {
        this.patient.set(patient);
        this.chart.set(chart);
        this.isLoading.set(false);
        this.loadAccessLogs(pid);
        this.loadAttachments(pid);
        if (this.isDoctor()) {
          this.loadCachedAiBriefing(pid);
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.error?.detail || 'O prontuário solicitado não foi encontrado ou está indisponível.');
      }
    });
  }

  loadAccessLogs(patientId: string): void {
    this.clinicalService.listAccessLogs(patientId)
      .pipe(catchError(() => of([])))
      .subscribe((logs) => this.accessLogs.set(logs));
  }

  loadAttachments(patientId: string): void {
    this.attachmentService.listByPatient(patientId)
      .pipe(catchError(() => of([])))
      .subscribe((items) => this.attachments.set(items));
  }

  loadCachedAiBriefing(patientId: string): void {
    this.clinicalService.getPatientAiBriefing(patientId)
      .pipe(catchError(() => of(null)))
      .subscribe((b) => this.aiBriefing.set(b));
  }

  generateAiBriefing(force = false): void {
    const pid = this.patientId();
    this.isGeneratingBriefing.set(true);
    this.clinicalService.generatePatientAiBriefing(pid, force).subscribe({
      next: (res) => {
        this.aiBriefing.set(res);
        this.isGeneratingBriefing.set(false);
        this.toast.show(res.fromCache ? 'Briefing carregado do cache.' : 'Briefing pré-consulta atualizado.');
      },
      error: (err) => {
        this.isGeneratingBriefing.set(false);
        this.toast.show(err?.error?.detail || 'Não foi possível gerar o briefing clínico.');
      }
    });
  }

  toggleAttachmentForm(): void {
    this.showAttachmentForm.update(v => !v);
    if (!this.showAttachmentForm()) {
      this.selectedAttachmentFile = null;
      this.attachmentDescription = '';
      this.attachmentCategory = 'EXAM_RESULT';
    }
  }

  onAttachmentSelected(event: Event): void {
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

  uploadAttachment(fileInput?: HTMLInputElement): void {
    const file = this.selectedAttachmentFile;
    if (!file || this.isUploadingAttachment()) return;
    const pid = this.patientId();
    this.isUploadingAttachment.set(true);
    this.attachmentService.upload(pid, file, {
      description: this.attachmentDescription.trim().slice(0, 250) || undefined,
      category: this.attachmentCategory
    }).subscribe({
      next: (created) => {
        this.isUploadingAttachment.set(false);
        this.attachments.update(prev => [created, ...prev]);
        this.showAttachmentForm.set(false);
        this.selectedAttachmentFile = null;
        this.attachmentDescription = '';
        this.attachmentCategory = 'EXAM_RESULT';
        if (fileInput) fileInput.value = '';
        this.toast.success('Anexo enviado ao prontuário.');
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

  onViewerClosed(): void {
    this.viewingAttachment.set(null);
    this.loadAccessLogs(this.patientId());
  }

  downloadAttachment(att: AttachmentDto): void {
    if (!att.id) return;
    this.attachmentService.fetchContentBlob(att.id, true).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = att.name || 'anexo-clinico';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.loadAccessLogs(this.patientId());
      },
      error: () => this.toast.error('Erro ao baixar anexo.')
    });
  }

  async removeAttachment(att: AttachmentDto): Promise<void> {
    if (!att.id) return;
    const ok = await this.dialog.confirm({
      title: 'Remover anexo?',
      message: `O arquivo "${att.name}" será removido permanentemente do prontuário.`,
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

  getCategoryLabel(category?: AttachmentCategory): string {
    return category ? (ATTACHMENT_CATEGORY_LABELS[category] || 'Anexo') : 'Anexo';
  }

  formatFileSize(bytes?: number | null): string {
    return this.attachmentService.formatFileSize(bytes);
  }

  toggleAllergyForm(): void {
    this.showAllergyForm.update(v => !v);
    if (!this.showAllergyForm()) {
      this.allergyDenied = false;
      this.allergyText = '';
    }
  }

  saveAllergy(): void {
    if (this.allergyDenied && this.hasRegisteredAllergy()) return;
    if (!this.allergyDenied && !this.allergyText.trim()) return;
    const pid = this.patientId();
    this.isSavingAllergy.set(true);
    this.clinicalService.addAllergy(pid, {
      status: this.allergyDenied ? 'DENIED' : 'REGISTERED',
      text: this.allergyDenied ? undefined : this.allergyText.trim()
    }).subscribe({
      next: () => {
        this.isSavingAllergy.set(false);
        this.showAllergyForm.set(false);
        this.allergyDenied = false;
        this.allergyText = '';
        this.toast.show('Registro de alergias atualizado.');
        this.loadData();
      },
      error: (err) => {
        this.isSavingAllergy.set(false);
        if (err?.status !== 422) {
          this.toast.show(err.error?.detail || 'Erro ao registrar alergia.');
        }
      }
    });
  }

  toggleMedicationForm(): void {
    this.showMedicationForm.update(v => !v);
    if (!this.showMedicationForm()) {
      this.medicationDenied = false;
      this.medicationText = '';
    }
  }

  saveMedication(): void {
    if (!this.medicationDenied && !this.medicationText.trim()) return;
    const pid = this.patientId();
    this.isSavingMedication.set(true);
    this.clinicalService.addMedication(pid, {
      status: this.medicationDenied ? 'DENIED' : 'REGISTERED',
      text: this.medicationDenied ? undefined : this.medicationText.trim()
    }).subscribe({
      next: () => {
        this.isSavingMedication.set(false);
        this.showMedicationForm.set(false);
        this.medicationDenied = false;
        this.medicationText = '';
        this.toast.show('Registro de medicamentos atualizado.');
        this.loadData();
      },
      error: (err) => {
        this.isSavingMedication.set(false);
        if (err?.status !== 422) {
          this.toast.show(err.error?.detail || 'Erro ao registrar medicamento.');
        }
      }
    });
  }

  goBack(): void {
    this.router.navigate(['/atendimento']);
  }
}
