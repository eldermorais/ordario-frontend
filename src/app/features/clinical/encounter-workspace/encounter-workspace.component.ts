import { Component, OnDestroy, OnInit, computed, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ClinicalService } from '../services/clinical.service';
import { AttachmentService } from '../../../core/services/attachment.service';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { AttachmentViewerModalComponent } from '../../../shared/components/attachment-viewer-modal/attachment-viewer-modal.component';
import {
  AddendumCreateDto,
  AllergyDto,
  ATTACHMENT_CATEGORY_LABELS,
  AttachmentCategory,
  AttachmentDto,
  ChartSummaryDto,
  ClinicalContentDto,
  EncounterResponseDto,
  MedicationDto,
  PatientAiBriefingDto,
  ReturnPlanDto,
  SoapVoiceSuggestionDto,
  SuggestedCidDto
} from '../../../models/medical.models';
import { AgendaService } from '../../agenda/services/agenda.service';
import { DocumentsService } from '../../documents/services/documents.service';
import { ProcedureDto, ProfessionalResponseDto } from '../../../models/catalog.models';
import { DocumentEditorComponent } from '../../documents/components/document-editor.component';
import { DocumentPrintPreviewComponent } from '../../documents/components/document-print-preview.component';
import { CidSearchAutocompleteComponent } from '../../documents/components/cid-search-autocomplete.component';
import {
  Cid10Dto,
  ClinicalDocumentType,
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_TYPE_LABELS,
  DOCUMENT_TYPE_SHORT_BADGES,
  DocumentResponseDto,
  PRESCRIPTION_TYPE_META
} from '../../../models/document.models';

@Component({
  selector: 'app-encounter-workspace',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    IconComponent,
    StatusBadgeComponent,
    DocumentEditorComponent,
    DocumentPrintPreviewComponent,
    CidSearchAutocompleteComponent,
    AttachmentViewerModalComponent
  ],
  template: `
    @if (isLoading()) {
      <div class="patient-state" role="status">
        <div class="spinner"></div>
        <h2>Carregando prontuário do atendimento...</h2>
      </div>
    } @else if (previewingDocument(); as previewDoc) {
      <div class="clinical-workspace" style="max-width: 960px; margin: 0 auto; padding: 20px;">
        <app-document-print-preview
          [document]="previewDoc"
          (close)="closeDocumentPreview()"
          (updated)="onDocumentUpdated($event)"
        />
      </div>
    } @else if (isDocumentEditing()) {
      <div class="clinical-workspace" style="max-width: 1320px; margin: 0 auto; padding: 20px;">
        <app-document-editor
          [encounterId]="encounter()!.id"
          [patientId]="encounter()!.patientId"
          [documentToEdit]="editingDocument()"
          [initialType]="documentInitialType()"
          (saved)="onDocumentSaved($event)"
          (splitSaved)="onDocumentsSplit($event)"
          (cancel)="closeDocumentEditor()"
          (discarded)="onDocumentDiscarded()"
        />
      </div>
    } @else if (encounter(); as enc) {
      <div class="clinical-workspace">
        <!-- Cabeçalho Clínico Fixo -->
        <header class="clinical-header">
          <button type="button" class="back-link" (click)="goBack()">
            <app-icon name="chevron" customClass="flip" [size]="16" />
            Voltar aos atendimentos
          </button>

          <div class="clinical-patient-heading">
            <div>
              <h1>{{ enc.patientName }}</h1>
              <p>Nascimento: {{ enc.patientDob ? (enc.patientDob | date:'dd/MM/yyyy') : 'Não informado' }} ({{ calculateAge(enc.patientDob) }} anos)</p>
            </div>
            <div>
              <strong>{{ enc.doctorName }}</strong>
              <p>Iniciado em {{ enc.startedAt | date:'dd/MM/yyyy' }} às {{ enc.startedAt | date:'HH:mm' }}</p>
            </div>
            <app-status-badge [status]="enc.status === 'FINAL' ? 'FINISHED' : 'IN_PROGRESS'" />
          </div>

          <!-- Banner de Alergias -->
          <div
            class="allergy-banner"
            [class.registered]="hasAllergies()"
          >
            <app-icon name="info" [size]="18" />
            <div>
              <strong>Alergias: {{ allergySummary() }}</strong>
              @if (chartHistory() && !hasAllergies()) {
                <small>Ausência de registro prévio não exclui histórico alérgico do paciente.</small>
              }
            </div>
          </div>

          <!-- Status de Salvamento e Ações -->
          <div class="clinical-header-actions">
            <div id="save-status" role="status">
              @if (enc.status === 'FINAL') {
                <span class="saved-label">Registro finalizado · Somente leitura (imutável)</span>
              } @else if (hasConflict()) {
                <div class="save-error">
                  Existe uma versão mais recente salva. Recarregue a página antes de continuar.
                </div>
              } @else if (isSaving()) {
                <span>Salvando rascunho...</span>
              } @else if (lastSavedTime()) {
                <span class="saved-label">Salvo no servidor às {{ lastSavedTime() }}</span>
              } @else if (isDirty()) {
                <span>Alterações não salvas</span>
              }
            </div>

            <button
              type="button"
              class="button compact"
              data-view-chart
              (click)="openPatientChart(enc.patientId)"
            >
              Ver prontuário completo
            </button>
          </div>
        </header>

        <!-- Grade de Conteúdo Clínico -->
        <div class="clinical-columns">
          <!-- Coluna Esquerda: Histórico Longitudinal -->
          @defer (on viewport) {
            <aside class="clinical-history">
              <div class="history-title">
                <h2>Histórico Clínico do Paciente</h2>
                <span>Consultas anteriores</span>
              </div>

              @if (pastEncounters().length; as count) {
                @for (item of pastEncounters(); track item.id) {
                  <details class="history-record">
                    <summary>
                      <strong>{{ item.startedAt | date:'dd/MM/yyyy' }}</strong>
                      <span>{{ item.doctorName }}</span>
                      <small>Atendimento Finalizado</small>
                      <p>{{ item.content?.chief || item.chiefComplaint || 'Sem queixa resumida' }}</p>
                    </summary>

                    <div style="margin-top: 10px; font-size: 13px;">
                      <p><strong>Diagnóstico:</strong> {{ item.content?.diagnosis || item.diagnosis || 'Não informado' }}</p>
                      <p><strong>Conduta:</strong> {{ item.content?.plan || item.plan || 'Não informada' }}</p>
                    </div>
                  </details>
                }
          } @else {
                <p class="time-muted" style="margin-top: 16px;">Nenhum atendimento anterior registrado.</p>
              }
            </aside>
          } @placeholder {
            <div class="clinical-history" style="min-height: 200px; display: flex; align-items: center; justify-content: center;">
              <small class="time-muted">Carregando histórico longitudinal...</small>
            </div>
          }

          <!-- Coluna Direita: Registro Atual -->
          <article class="clinical-current">
            <div class="clinical-section-heading">
              <h2>{{ enc.status === 'FINAL' ? 'Registro Finalizado' : 'Registro de Evolução do Atendimento' }}</h2>
              <span>Modelo Clínico Estruturado</span>
            </div>

            @if (enc.status === 'FINAL') {
              <div class="final-notice">
                Atendimento médico finalizado
                <small>Finalizado em {{ enc.finishedAt | date:'dd/MM/yyyy HH:mm' }} · Conteúdo imutável.</small>
              </div>

              <dl class="clinical-readonly">
                <div>
                  <dt>Queixa Principal</dt>
                  <dd>{{ enc.content?.chief || enc.chiefComplaint || 'Não informado' }}</dd>
                </div>
                <div>
                  <dt>História da Doença Atual (HDA)</dt>
                  <dd>{{ enc.content?.hpi || enc.hpi || 'Não informado' }}</dd>
                </div>
                <div>
                  <dt>Antecedentes Pessoais / Familiares</dt>
                  <dd>{{ enc.content?.background || enc.background || 'Não informado' }}</dd>
                </div>
                <div>
                  <dt>Exame Físico</dt>
                  <dd>{{ enc.content?.exam || enc.physicalExam || 'Não informado' }}</dd>
                </div>
                <div>
                  <dt>Sinais Vitais</dt>
                  <dd>
                    PA: {{ enc.content?.vitals?.pressure || enc.vitals?.pressure || '—' }} |
                    FC: {{ enc.content?.vitals?.heartRate || enc.vitals?.heartRate || '—' }} bpm |
                    Temp: {{ enc.content?.vitals?.temperature || enc.vitals?.temperature || '—' }} °C |
                    SatO2: {{ enc.content?.vitals?.saturation || enc.vitals?.saturation || '—' }}% |
                    Peso: {{ enc.content?.vitals?.weight || enc.vitals?.weight || '—' }} kg |
                    Altura: {{ enc.content?.vitals?.height || enc.vitals?.height || '—' }} cm
                  </dd>
                </div>
                <div>
                  <dt>Diagnóstico e Hipóteses</dt>
                  <dd>{{ enc.content?.diagnosis || enc.diagnosis || 'Não informado' }}</dd>
                </div>
                <div>
                  <dt>Conduta Terapêutica</dt>
                  <dd>{{ enc.content?.plan || enc.plan || 'Não informado' }}</dd>
                </div>
                <div>
                  <dt>Indicações de Retorno</dt>
                  <dd>
                    <div class="return-clinical-summary">
                      @if (enc.content?.returnPlan?.indicated || returnPlan.indicated) {
                        Indicação de retorno: {{ calculatedPeriod() || enc.content?.returnNote || enc.returnNotes || 'Prazo registrado' }}
                        @if (enc.content?.returnPlan?.clinicalGuidance) {
                          <p>Orientação clínica: {{ enc.content?.returnPlan?.clinicalGuidance }}</p>
                        }
                  } @else {
                        {{ enc.content?.returnNote || enc.returnNotes || 'Informação de retorno não disponível neste registro.' }}
                      }
                    </div>
                  </dd>
                </div>
              </dl>

              <!-- Documentos Emitidos (Modo Somente Leitura) -->
              <section class="clinical-section encounter-documents-section" id="encounter-documents">
                <div class="documents-fieldset-header" style="border-bottom: none; margin-bottom: 12px; padding-bottom: 0;">
                  <h3 style="margin: 0; font-size: 16px;">Documentos Emitidos na Consulta</h3>
                </div>

                @if (encounterDocuments().length > 0) {
                  <div class="encounter-documents-list">
                    @for (doc of encounterDocuments(); track doc.id) {
                      <div class="encounter-doc-card">
                        <div class="doc-card-badge" [class.badge-rx]="doc.type === 'PRESCRIPTION'" [class.badge-at]="doc.type === 'CERTIFICATE'" [class.badge-ex]="doc.type === 'EXAMS'">
                          {{ doc.type === 'PRESCRIPTION' ? 'Rx' : (doc.type === 'CERTIFICATE' ? 'At' : 'Ex') }}
                        </div>
                        <div class="doc-card-info">
                          <div class="doc-card-title-row">
                            <strong>{{ doc.title || getTypeLabel(doc.type) }}</strong>
                            <span class="doc-status-pill status-completed">
                              {{ getStatusLabel(doc.status) }}
                            </span>
                          </div>
                          <div class="doc-card-meta">
                            <span>Data: {{ doc.documentDate | date:'dd/MM/yyyy' }}</span>
                            @if (doc.items && doc.items.length > 0) {
                              <span>· {{ doc.items.length }} {{ doc.items.length === 1 ? 'item' : 'itens' }}</span>
                            }
                          </div>
                        </div>
                        <div class="doc-card-actions">
                          <button
                            type="button"
                            class="button compact"
                            (click)="viewDocument(doc)"
                          >
                            Visualizar / Imprimir
                          </button>
                        </div>
                      </div>
                    }
                  </div>
            } @else {
                  <p class="time-muted" style="margin-top: 8px;">Nenhum documento médico emitido neste atendimento.</p>
                }
              </section>

              <!-- Anexos Clínicos (Modo Somente Leitura) -->
              <section class="clinical-section" id="encounter-attachments-readonly" style="margin-top: 20px;">
                <h3 style="margin: 0 0 12px; font-size: 16px;">Anexos Clínicos e Resultados de Exames</h3>
                @if (attachments().length > 0) {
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
                        @if (att.id && att.hasBinaryContent !== false) {
                          <div class="doc-card-actions">
                            <button
                              type="button"
                              class="button compact"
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
                          </div>
                        }
                      </div>
                    }
                  </div>
            } @else {
                  <p class="time-muted" style="margin-top: 8px;">Nenhum anexo clínico registrado para este paciente.</p>
                }
              </section>

              <!-- Seção de Adendos em Atendimentos Finalizados -->
              <section class="clinical-section" style="margin-top: 24px;">
                <h3>Adendos ao Prontuário</h3>
                @if (enc.addenda && enc.addenda.length > 0) {
                  @for (ad of enc.addenda; track ad.id) {
                    <div class="addendum">
                      <strong>{{ ad.reason }}</strong>
                      <p>{{ ad.text }}</p>
                      <small>{{ ad.authorName }} · {{ ad.createdAt | date:'dd/MM/yyyy HH:mm' }}</small>
                    </div>
                  }
            } @else {
                  <p class="time-muted">Nenhum adendo registrado.</p>
                }

                <details id="addendum-details" style="margin-top: 16px;">
                  <summary>Adicionar adendo auditado</summary>
                  <form (ngSubmit)="submitAddendum(enc)" style="margin-top: 14px;">
                    <label class="field" for="addendum-reason">
                      Motivo do adendo *
                      <input id="addendum-reason" [(ngModel)]="addendumReason" name="addendumReason" required placeholder="Ex: Retificação de posologia..." />
                    </label>
                    <label class="field" for="addendum-text">
                      Texto complementar *
                      <textarea id="addendum-text" [(ngModel)]="addendumText" name="addendumText" rows="3" required placeholder="Descreva as informações complementares..."></textarea>
                    </label>
                    <button type="submit" class="button primary" [disabled]="!addendumReason.trim() || !addendumText.trim() || isSubmittingAddendum()">
                      Confirmar Adendo
                    </button>
                  </form>
                </details>
              </section>
        } @else {
              <!-- Assistente Clínico IA (Briefing + Ditado SOAP por Voz) -->
              <section class="clinical-section" style="margin-bottom: 18px; border-left: 4px solid var(--primary); background: #f4faf8;">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap;">
                  <div>
                    <h3 style="margin: 0; font-size: 15px;">Assistente Clínico (IA)</h3>
                    <small style="color: var(--muted);">Grave um resumo pós-consulta (até 3 min) para preencher o SOAP ou gere o briefing pré-consulta.</small>
                  </div>
                  <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                    <button
                      type="button"
                      class="button compact"
                      id="btn-encounter-briefing"
                      [disabled]="isGeneratingBriefing()"
                      (click)="generateEncounterBriefing()"
                    >
                      {{ isGeneratingBriefing() ? 'Gerando briefing...' : (encounterBriefing() ? 'Atualizar Briefing' : 'Briefing IA') }}
                    </button>

                    @if (!isRecordingAudio()) {
                      <button
                        type="button"
                        class="button primary compact"
                        id="btn-start-soap-voice"
                        [disabled]="isProcessingVoice()"
                        (click)="startVoiceRecording()"
                      >
                        {{ isProcessingVoice() ? 'Transcrevendo áudio...' : 'Gravar ditado SOAP' }}
                      </button>
                    } @else {
                      <button
                        type="button"
                        class="button primary compact"
                        id="btn-stop-soap-voice"
                        (click)="stopAndProcessVoice()"
                      >
                        Parar e estruturar ({{ formatRecordingSeconds(recordingSeconds()) }})
                      </button>
                      <button
                        type="button"
                        class="button compact"
                        (click)="cancelVoiceRecording()"
                      >
                        Cancelar
                      </button>
                    }
                  </div>
                </div>

                @if (!isRecordingAudio() && failedVoiceRecording(); as pendingAudio) {
                  <div style="margin-top: 10px; padding: 10px 12px; background: #fff7ed; border: 1px solid #fed7aa; border-radius: var(--radius); display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 13px;">
                    <span>
                      Áudio gravado ({{ formatRecordingSeconds(pendingAudio.durationSeconds) }}) não enviado — você pode reenviar sem gravar novamente.
                    </span>
                    <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                      <button
                        type="button"
                        class="button primary compact"
                        id="btn-retry-soap-voice"
                        [disabled]="isProcessingVoice()"
                        (click)="retryFailedVoiceSoap()"
                      >
                        {{ isProcessingVoice() ? 'Reenviando...' : 'Reenviar áudio' }}
                      </button>
                      <button
                        type="button"
                        class="button compact"
                        [disabled]="isProcessingVoice()"
                        (click)="discardFailedVoiceSoap()"
                      >
                        Descartar
                      </button>
                    </div>
                  </div>
                }

                @if (encounterBriefing(); as eb) {
                  <div style="margin-top: 12px; padding: 10px 12px; background: #fff; border: 1px solid var(--line); border-radius: var(--radius); font-size: 13px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                      <strong>Briefing Pré-Consulta</strong>
                      <small style="color: var(--muted);">{{ eb.modelUsed }}</small>
                    </div>
                    <p style="margin: 6px 0;">{{ eb.recentHistorySummary }}</p>
                    @if (eb.lastPlanPendingItems.length > 0) {
                      <p style="margin: 4px 0 0;"><strong>Pendências:</strong> {{ eb.lastPlanPendingItems.join(' · ') }}</p>
                    }
                  </div>
                }

                @if (soapSuggestion(); as sug) {
                  <div style="margin-top: 12px; padding: 12px 14px; background: #fff; border: 1px solid var(--line); border-radius: var(--radius); font-size: 13px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px;">
                      <strong>Sugestão SOAP estruturada ({{ sug.modelUsed }})</strong>
                      <div style="display: flex; gap: 8px;">
                        <button type="button" class="button primary compact" id="btn-apply-soap-suggestion" (click)="applySoapSuggestion(sug)">
                          Aplicar sugestões ao prontuário
                        </button>
                        <button type="button" class="button compact" (click)="soapSuggestion.set(null)">Descartar</button>
                      </div>
                    </div>
                    @if (sug.transcript) {
                      <p style="margin: 0 0 8px; color: var(--muted);"><strong>Transcrição:</strong> {{ sug.transcript }}</p>
                    }
                    <div style="display: grid; gap: 4px;">
                      <div><strong>Queixa:</strong> {{ sug.chiefComplaint || '—' }}</div>
                      <div><strong>HDA:</strong> {{ sug.hpi || '—' }}</div>
                      <div><strong>Exame Físico:</strong> {{ sug.physicalExam || '—' }}</div>
                      <div><strong>Avaliação / Evolução:</strong> {{ sug.evolution || '—' }}</div>
                      <div><strong>Conduta:</strong> {{ sug.plan || '—' }}</div>
                    </div>
                    @if (sug.suggestedCids.length > 0) {
                      <div style="margin-top: 8px; display: flex; gap: 6px; flex-wrap: wrap; align-items: center;">
                        <strong>CID-10 sugeridos:</strong>
                        @for (cid of sug.suggestedCids; track cid.code) {
                          <button type="button" class="badge status-1" style="cursor: pointer; border: none;" (click)="applySuggestedCid(cid)" title="Clique para incluir no diagnóstico">
                            + {{ cid.code }} — {{ cid.description }}
                          </button>
                        }
                      </div>
                    }
                    @if (sug.patientGuidance) {
                      <div style="margin-top: 8px; padding: 8px 10px; background: #f8fafc; border-radius: var(--radius); display: flex; justify-content: space-between; align-items: center; gap: 10px;">
                        <span><strong>Orientações ao paciente:</strong> {{ sug.patientGuidance }}</span>
                        <button type="button" class="button compact" (click)="copyGuidance(sug.patientGuidance)">Copiar</button>
                      </div>
                    }
                    <small style="display: block; margin-top: 8px; color: var(--muted);">{{ sug.disclaimer }}</small>
                  </div>
                }
              </section>

              <!-- Formulário Ativo de Anamnese -->
              <form [formGroup]="clinicalForm" class="panel-form" novalidate>
                <fieldset class="clinical-fieldset">
                  <legend>Anamnese</legend>

                  <label class="field" for="clinical-chief">
                    Queixa Principal * <small>(obrigatório para finalizar)</small>
                    <textarea id="clinical-chief" formControlName="chief" rows="3" placeholder="Motivo principal da consulta"></textarea>
                  </label>

                  <label class="field" for="hpi">
                    História da Doença Atual (HDA)
                    <textarea id="hpi" formControlName="hpi" rows="4" placeholder="Evolução dos sintomas, cronologia..."></textarea>
                  </label>

                  <label class="field" for="background">
                    Antecedentes Pessoais e Familiares
                    <textarea id="background" formControlName="background" rows="3" placeholder="Comorbidades, cirurgias, histórico familiar..."></textarea>
                  </label>
                </fieldset>

                <fieldset class="clinical-fieldset">
                  <legend>Avaliação Clínica</legend>

                  <label class="field" for="exam">
                    Exame Físico Geral e Específico
                    <textarea id="exam" formControlName="exam" rows="3" placeholder="Inspeção, palpação, ausculta..."></textarea>
                  </label>

                  <div class="vitals-grid">
                    <label class="field">
                      Pressão Arterial (PA)
                      <input type="text" formControlName="pressure" placeholder="120x80" />
                    </label>
                    <label class="field">
                      Freq. Cardíaca (bpm)
                      <input type="text" formControlName="heartRate" placeholder="75" />
                    </label>
                    <label class="field">
                      Temperatura (°C)
                      <input type="text" formControlName="temperature" placeholder="36.5" />
                    </label>
                    <label class="field">
                      Saturação O2 (%)
                      <input type="text" formControlName="saturation" placeholder="98" />
                    </label>
                    <label class="field">
                      Peso (kg)
                      <input type="text" formControlName="weight" placeholder="70.5" />
                    </label>
                    <label class="field">
                      Altura (cm)
                      <input type="text" formControlName="height" placeholder="175" />
                    </label>
                  </div>

                  <label class="field" for="evolution">
                    Avaliação / Evolução Clínica
                    <textarea id="evolution" formControlName="evolution" rows="3" placeholder="Raciocínio clínico, interpretação de exames e evolução..."></textarea>
                  </label>

                  <div class="field" style="margin-bottom: 12px;">
                    <span>Pesquisar CID-10 (opcional — preenche o diagnóstico)</span>
                    <app-cid-search-autocomplete
                      [disabled]="isFinalizing()"
                      [selectedCidCode]="selectedCidCode()"
                      [selectedCidDescription]="selectedCidDescription()"
                      (cidSelected)="onDiagnosisCidSelected($event)"
                      (cidCleared)="onDiagnosisCidCleared()"
                    />
                  </div>
                  <label class="field" for="diagnosis">
                    Diagnóstico e Hipóteses Diagnósticas
                    <textarea id="diagnosis" formControlName="diagnosis" rows="2" placeholder="Hipóteses e CID preliminar..."></textarea>
                  </label>
                </fieldset>

                <fieldset class="clinical-fieldset">
                  <legend>Conduta e Plano Terapêutico</legend>

                  <label class="field" for="clinical-plan">
                    Conduta Médica * <small>(obrigatório para finalizar)</small>
                    <textarea id="clinical-plan" formControlName="plan" rows="6" placeholder="Orientações terapêuticas, medicações prescritas, encaminhamentos..."></textarea>
                  </label>
                </fieldset>

                <!-- Documentos da Consulta (Receitas, Atestados e Exames) -->
                <fieldset class="clinical-fieldset encounter-documents-fieldset" id="encounter-documents">
                  <legend>Documentos da Consulta</legend>
                  <div class="documents-sub-header">
                    <span class="documents-sub-desc">Receitas, atestados e pedidos de exames vinculados ao atendimento</span>
                    <div class="documents-quick-actions">
                      <button
                        type="button"
                        class="button compact"
                        (click)="openNewDocument('PRESCRIPTION')"
                        title="Emitir nova receita médica vinculada a esta consulta"
                      >
                        <app-icon name="plus" [size]="14" />
                        Receita
                      </button>
                      <button
                        type="button"
                        class="button compact"
                        (click)="openNewDocument('CERTIFICATE')"
                        title="Emitir atestado médico vinculado a esta consulta"
                      >
                        <app-icon name="plus" [size]="14" />
                        Atestado
                      </button>
                      <button
                        type="button"
                        class="button compact"
                        (click)="openNewDocument('EXAMS')"
                        title="Emitir solicitação de exames vinculada a esta consulta"
                      >
                        <app-icon name="plus" [size]="14" />
                        Exames
                      </button>
                      <button
                        type="button"
                        class="button compact"
                        (click)="openNewDocument('ATTENDANCE_DECLARATION')"
                        title="Emitir declaração de comparecimento"
                      >
                        <app-icon name="plus" [size]="14" />
                        Declaração
                      </button>
                      <button
                        type="button"
                        class="button compact"
                        (click)="openNewDocument('REFERRAL')"
                        title="Emitir guia de encaminhamento médico"
                      >
                        <app-icon name="plus" [size]="14" />
                        Encaminhamento
                      </button>
                      <button
                        type="button"
                        class="button compact"
                        (click)="openNewDocument('MEDICAL_REPORT')"
                        title="Emitir relatório ou laudo médico"
                      >
                        <app-icon name="plus" [size]="14" />
                        Laudo
                      </button>
                      <button
                        type="button"
                        class="button compact"
                        (click)="openNewDocument('CONSENT_TERM')"
                        title="Emitir Termo de Consentimento (TCLE)"
                      >
                        <app-icon name="plus" [size]="14" />
                        TCLE
                      </button>
                    </div>
                  </div>

                  @if (encounterDocuments().length > 0) {
                    <div class="encounter-documents-list">
                      @for (doc of encounterDocuments(); track doc.id) {
                        <div class="encounter-doc-card" [class.is-draft]="doc.status === 'DRAFT'">
                          <div class="doc-card-badge" [class.badge-rx]="doc.type === 'PRESCRIPTION'" [class.badge-at]="doc.type === 'CERTIFICATE' || doc.type === 'ATTENDANCE_DECLARATION'" [class.badge-ex]="doc.type === 'EXAMS' || doc.type === 'REFERRAL' || doc.type === 'MEDICAL_REPORT' || doc.type === 'CONSENT_TERM'">
                            {{ getShortBadge(doc.type) }}
                          </div>
                          <div class="doc-card-info">
                            <div class="doc-card-title-row">
                              <strong>{{ doc.title || getTypeLabel(doc.type) }}</strong>
                              @if (doc.type === 'PRESCRIPTION' && doc.prescriptionType) {
                                <span class="rx-list-pill" [attr.data-tone]="getPrescriptionTone(doc)">
                                  {{ getPrescriptionBadgeLabel(doc) }}
                                </span>
                              }
                              <span class="doc-status-pill" [class.status-draft]="doc.status === 'DRAFT'" [class.status-completed]="doc.status === 'COMPLETED'">
                                {{ getStatusLabel(doc.status) }}
                              </span>
                            </div>
                            <div class="doc-card-meta">
                              <span>Data: {{ doc.documentDate | date:'dd/MM/yyyy' }}</span>
                              @if (doc.items && doc.items.length > 0) {
                                <span>· {{ doc.items.length }} {{ doc.items.length === 1 ? 'item' : 'itens' }}</span>
                              }
                            </div>
                          </div>
                          <div class="doc-card-actions">
                            <button
                              type="button"
                              class="button compact"
                              (click)="viewDocument(doc)"
                            >
                              Visualizar / Imprimir
                            </button>
                            @if (doc.status === 'DRAFT') {
                              <button
                                type="button"
                                class="button compact primary"
                                (click)="editDocument(doc)"
                              >
                                Continuar Editando
                              </button>
                            }
                          </div>
                        </div>
                      }
                    </div>
              } @else {
                    <div class="encounter-docs-empty">
                      <p>Nenhum documento emitido nesta consulta.</p>
                      <small>Utilize os botões acima para emitir receitas, atestados ou pedidos de exames vinculados a este atendimento.</small>
                    </div>
                  }
                </fieldset>

                <!-- Retorno Estruturado e Continuidade do Cuidado -->
                <fieldset class="clinical-fieldset return-plan">
                  <legend>Retorno e continuidade do cuidado</legend>
                  <label class="check-field">
                    <input
                      type="checkbox"
                      data-return-plan="indicated"
                      [(ngModel)]="returnPlan.indicated"
                      [ngModelOptions]="{standalone: true}"
                      (change)="onReturnFieldChange('indicated')"
                    />
                    <span>
                      Retorno indicado
                      <small>Desmarcado significa apenas que não há indicação estruturada registrada; não significa alta.</small>
                    </span>
                  </label>

                  @if (returnPlan.indicated) {
                    <div class="form-row" style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 12px;">
                      <label class="field">
                        Forma do prazo
                        <select
                          data-return-plan="mode"
                          [(ngModel)]="returnPlan.mode"
                          [ngModelOptions]="{standalone: true}"
                          (change)="onReturnFieldChange('mode')"
                        >
                          <option value="days">Prazo em dias</option>
                          <option value="range">Intervalo de datas</option>
                        </select>
                      </label>

                      @if (returnPlan.mode === 'days') {
                        <label class="field">
                          Prazo em dias
                          <input
                            type="number"
                            min="1"
                            max="3650"
                            data-return-plan="days"
                            [(ngModel)]="returnPlan.days"
                            [ngModelOptions]="{standalone: true}"
                            (input)="onReturnFieldChange('days')"
                          />
                        </label>
                  } @else {
                        <div style="display: flex; gap: 10px;">
                          <label class="field" style="flex: 1;">
                            Início
                            <input
                              type="date"
                              data-return-plan="startDate"
                              [(ngModel)]="returnPlan.startDate"
                              [ngModelOptions]="{standalone: true}"
                              (input)="onReturnFieldChange('startDate')"
                            />
                          </label>
                          <label class="field" style="flex: 1;">
                            Fim
                            <input
                              type="date"
                              data-return-plan="endDate"
                              [(ngModel)]="returnPlan.endDate"
                              [ngModelOptions]="{standalone: true}"
                              (input)="onReturnFieldChange('endDate')"
                            />
                          </label>
                        </div>
                      }
                    </div>

                    <div
                      class="return-period-preview"
                      [class.settings-warning]="!calculatedPeriod()"
                      style="background: #f6f9f7; border: 1px solid var(--line); border-radius: 8px; padding: 12px; margin: 14px 0;"
                    >
                      <strong style="display: block; font-size: 13px;">Período calculado a partir do atendimento</strong>
                      <p style="margin: 4px 0 10px; font-size: 14px; color: var(--ink);">
                        {{ calculatedPeriod() || 'Informe um prazo ou período válido.' }}
                      </p>
                      <label class="check-field" style="font-size: 13px;">
                        <input
                          type="checkbox"
                          data-return-plan="reviewed"
                          [(ngModel)]="returnPlan.reviewed"
                          [ngModelOptions]="{standalone: true}"
                          (ngModelChange)="onReturnFieldChange('reviewed')"
                        />
                        Revisei o período apresentado.
                      </label>
                    </div>

                    <div class="form-row" style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 12px;">
                      <label class="field">
                        Profissional sugerido
                        <select
                          data-return-plan="suggestedDoctorId"
                          [(ngModel)]="returnPlan.suggestedDoctorId"
                          [ngModelOptions]="{standalone: true}"
                          (ngModelChange)="onReturnFieldChange('suggestedDoctorId')"
                        >
                          @for (doc of professionals(); track doc.id) {
                            <option [value]="doc.id">{{ doc.name }}</option>
                          }
                        </select>
                      </label>

                      <label class="field">
                        Procedimento sugerido (opcional)
                        <select
                          data-return-plan="suggestedProcedureId"
                          [(ngModel)]="returnPlan.suggestedProcedureId"
                          [ngModelOptions]="{standalone: true}"
                          (ngModelChange)="onReturnFieldChange('suggestedProcedureId')"
                        >
                          <option value="">Não informado</option>
                          @for (proc of procedures(); track proc.id) {
                            <option [value]="proc.id">{{ proc.name }}</option>
                          }
                        </select>
                      </label>
                    </div>

                    <label class="field" style="margin-bottom: 12px;">
                      Orientação clínica — somente prontuário
                      <textarea
                        rows="3"
                        maxlength="4000"
                        data-return-plan="clinicalGuidance"
                        [(ngModel)]="returnPlan.clinicalGuidance"
                        [ngModelOptions]="{standalone: true}"
                        (ngModelChange)="onReturnFieldChange('clinicalGuidance')"
                      ></textarea>
                    </label>

                    <label class="field">
                      Informação administrativa — visível à recepção
                      <textarea
                        rows="3"
                        maxlength="1000"
                        data-return-plan="administrativeNote"
                        placeholder="Ex.: paciente prefere período da manhã."
                        [(ngModel)]="returnPlan.administrativeNote"
                        [ngModelOptions]="{standalone: true}"
                        (ngModelChange)="onReturnFieldChange('administrativeNote')"
                      ></textarea>
                    </label>
                  }
                </fieldset>
              </form>

              <!-- Anexos Clínicos e Exames -->
              <section class="clinical-section" id="encounter-attachments">
                <div class="documents-fieldset-header" style="border-bottom: none; margin-bottom: 12px; padding-bottom: 0;">
                  <div>
                    <h3 style="margin: 0; font-size: 16px;">Anexos Clínicos e Resultados de Exames</h3>
                    <small style="color: var(--muted); font-size: 12px;">Envie PDF, PNG, JPG ou WebP (até 10 MB) vinculados ao prontuário.</small>
                  </div>
                </div>

                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; align-items: end; margin-bottom: 14px;">
                  <label class="field" for="encounter-attachment-file" style="margin: 0; grid-column: 1 / -1;">
                    Selecionar arquivo *
                    <input
                      #attachmentFileInput
                      id="encounter-attachment-file"
                      type="file"
                      accept=".pdf,image/png,image/jpeg,image/webp"
                      (change)="onAttachmentFileSelected($event)"
                      [disabled]="isUploadingAttachment()"
                    />
                  </label>

                  <label class="field" for="encounter-attachment-category" style="margin: 0;">
                    Tipo de anexo
                    <select
                      id="encounter-attachment-category"
                      [(ngModel)]="attachmentCategory"
                      [ngModelOptions]="{standalone: true}"
                      [disabled]="isUploadingAttachment()"
                    >
                      @for (cat of attachmentCategories; track cat.value) {
                        <option [value]="cat.value">{{ cat.label }}</option>
                      }
                    </select>
                  </label>

                  <label class="field" for="encounter-attachment-description" style="margin: 0;">
                    Descrição do anexo (opcional)
                    <input
                      id="encounter-attachment-description"
                      type="text"
                      maxlength="250"
                      [(ngModel)]="attachmentDescription"
                      [ngModelOptions]="{standalone: true}"
                      placeholder="Ex: Hemograma completo · Lab Central"
                      [disabled]="isUploadingAttachment()"
                    />
                  </label>

                  <button
                    type="button"
                    id="btn-upload-attachment"
                    class="button primary"
                    [disabled]="!selectedAttachmentFile || isUploadingAttachment()"
                    (click)="submitAttachment(enc, attachmentFileInput)"
                  >
                    {{ isUploadingAttachment() ? 'Enviando...' : 'Anexar ao Atendimento' }}
                  </button>
                </div>

                @if (selectedAttachmentFile) {
                  <p class="time-muted" style="margin: 0 0 12px; font-size: 12px;">
                    Arquivo selecionado: <strong>{{ selectedAttachmentFile.name }}</strong>
                    ({{ formatAttachmentSize(selectedAttachmentFile.size) }})
                  </p>
                }

                @if (attachments().length > 0) {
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
                        @if (att.id && att.hasBinaryContent !== false) {
                          <div class="doc-card-actions">
                            <button
                              type="button"
                              class="button compact"
                              [id]="'btn-view-attachment-' + att.id"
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
                            <button
                              type="button"
                              class="button compact danger"
                              (click)="removeAttachment(att)"
                            >
                              Remover
                            </button>
                          </div>
                        }
                      </div>
                    }
                  </div>
            } @else {
                  <p class="time-muted" style="margin: 0;">Nenhum anexo clínico registrado para este paciente.</p>
                }
              </section>

              <!-- Gestão Rápida de Alergias e Medicações -->
              <section class="clinical-section">
                <h3>Alergias e Medicamentos de Uso Contínuo</h3>
                <div style="display: flex; gap: 14px; flex-wrap: wrap;">
                  <button type="button" class="button compact" (click)="openQuickAllergy(enc.patientId)">
                    Atualizar Alergias
                  </button>
                  <button type="button" class="button compact" (click)="openQuickMedication(enc.patientId)">
                    Atualizar Medicamentos em Uso
                  </button>
                </div>
              </section>
            }
          </article>
        </div>

        <!-- Barra de Rodapé Fixa -->
        <footer class="clinical-footer">
          @if (enc.status === 'FINAL') {
            <span>Registro oficial finalizado. Informações complementares podem ser adicionadas por adendo.</span>
      } @else {
            <div>
              <small>O salvamento automático ocorre a cada 750ms após digitação.</small>
            </div>
            <div style="display: flex; gap: 10px;">
              <button
                type="button"
                class="button"
                [disabled]="isSaving()"
                (click)="triggerManualSave()"
              >
                Salvar Rascunho
              </button>
              <button
                type="button"
                class="button primary"
                id="finish-encounter"
                [disabled]="isSaving() || isFinalizing()"
                (click)="confirmFinalize(enc)"
              >
                Finalizar Atendimento
              </button>
            </div>
          }
        </footer>
      </div>

      <!-- Modal Rápido de Alergia / Medicamento Contínuo -->
      @if (quickModalMode(); as mode) {
        <div class="modal-backdrop" (click)="closeQuickModal()">
          <div
            class="modal-container"
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-clinical-modal-title"
            (click)="$event.stopPropagation()"
            style="max-width: 480px; width: 100%;"
          >
            <header class="modal-header">
              <span class="eyebrow">PRONTUÁRIO DO PACIENTE</span>
              <h3 id="quick-clinical-modal-title">
                {{ mode === 'allergy' ? 'Atualizar alergias do paciente' : 'Atualizar medicamentos de uso contínuo' }}
              </h3>
            </header>

            <form class="panel-form" (ngSubmit)="submitQuickModal()">
              <div class="panel-body" style="padding: 18px 20px;">
                <label class="check-field" style="margin-bottom: 12px;">
                  <input
                    type="checkbox"
                    name="quickModalDenied"
                    [(ngModel)]="quickModalDenied"
                    [disabled]="mode === 'allergy' && hasAllergies()"
                  />
                  <span>
                    {{ mode === 'allergy' ? 'Nega alergias conhecidas' : 'Nega uso contínuo de medicamentos' }}
                  </span>
                </label>

                @if (mode === 'allergy' && hasAllergies()) {
                  <small style="display: block; color: #85541c; font-size: 12px; margin-bottom: 12px;">
                    Há alergia ativa registrada; não é possível marcar ausência de alergias.
                  </small>
                }

                @if (!quickModalDenied) {
                  <label class="field" for="quick-modal-input" style="margin-bottom: 0;">
                    {{ mode === 'allergy' ? 'Descrição da alergia *' : 'Medicamento e posologia *' }}
                    <textarea
                      id="quick-modal-input"
                      name="quickModalText"
                      [(ngModel)]="quickModalText"
                      rows="3"
                      required
                      [placeholder]="mode === 'allergy' ? 'Ex: Dipirona, Penicilina...' : 'Ex: Losartana 50mg 1x ao dia...'"
                    ></textarea>
                  </label>
                }
              </div>

              <div class="panel-footer" style="display: flex; gap: 10px; justify-content: flex-end; padding: 16px 20px; border-top: 1px solid var(--line);">
                <button type="button" class="button" (click)="closeQuickModal()" [disabled]="isSavingQuickModal()">
                  Cancelar
                </button>
                <button
                  type="submit"
                  class="button primary"
                  [disabled]="isSavingQuickModal() || (mode === 'allergy' && quickModalDenied && hasAllergies()) || (!quickModalDenied && !quickModalText.trim())"
                >
                  {{ isSavingQuickModal() ? 'Salvando...' : 'Salvar' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      <app-attachment-viewer-modal
        [attachment]="viewingAttachment()"
        (closed)="viewingAttachment.set(null)"
      />
    } @else {
      <div class="patient-state" role="alert">
        <app-icon name="info" [size]="40" />
        <h2>Não foi possível abrir o atendimento</h2>
        <p>{{ errorMessage() || 'O atendimento solicitado não foi encontrado ou está indisponível.' }}</p>
        <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
          <button type="button" class="button" (click)="goBack()">
            Voltar aos atendimentos
          </button>
          <button type="button" class="button primary" (click)="loadEncounter()">
            Tentar novamente
          </button>
        </div>
      </div>
    }
  `
})
export class EncounterWorkspaceComponent implements OnInit, OnDestroy {
  readonly id = input<string>(''); // encounterId via route param

  private readonly clinicalService = inject(ClinicalService);
  private readonly attachmentService = inject(AttachmentService);
  private readonly agendaService = inject(AgendaService);
  private readonly documentsService = inject(DocumentsService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);

  readonly encounter = signal<EncounterResponseDto | null>(null);
  readonly chartHistory = signal<ChartSummaryDto | null>(null);
  readonly professionals = signal<ProfessionalResponseDto[]>([]);
  readonly procedures = signal<ProcedureDto[]>([]);
  readonly encounterDocuments = signal<DocumentResponseDto[]>([]);
  readonly isDocumentEditing = signal<boolean>(false);
  readonly editingDocument = signal<DocumentResponseDto | null>(null);
  readonly documentInitialType = signal<ClinicalDocumentType>('PRESCRIPTION');
  readonly previewingDocument = signal<DocumentResponseDto | null>(null);
  readonly isLoading = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);
  readonly isSaving = signal<boolean>(false);
  readonly isDirty = signal<boolean>(false);
  readonly hasConflict = signal<boolean>(false);
  readonly lastSavedTime = signal<string | null>(null);
  readonly isFinalizing = signal<boolean>(false);
  readonly selectedCidCode = signal<string | null>(null);
  readonly selectedCidDescription = signal<string | null>(null);
  readonly attachments = signal<AttachmentDto[]>([]);
  readonly viewingAttachment = signal<AttachmentDto | null>(null);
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

  // Modal rápido de alergias / medicamentos
  readonly quickModalMode = signal<'allergy' | 'medication' | null>(null);
  quickModalDenied = false;
  quickModalText = '';
  readonly isSavingQuickModal = signal<boolean>(false);

  returnPlan: ReturnPlanDto = {
    indicated: false,
    mode: 'days',
    days: 15,
    startDate: '',
    endDate: '',
    suggestedDoctorId: '',
    suggestedProcedureId: '',
    clinicalGuidance: '',
    administrativeNote: '',
    reviewed: false
  };

  // Adendo
  addendumReason = '';
  addendumText = '';
  readonly isSubmittingAddendum = signal<boolean>(false);

  private autoSaveTimer: any = null;

  readonly clinicalForm = new FormGroup({
    chief: new FormControl('', [Validators.required]),
    hpi: new FormControl(''),
    background: new FormControl(''),
    exam: new FormControl(''),
    evolution: new FormControl(''),
    pressure: new FormControl(''),
    heartRate: new FormControl(''),
    temperature: new FormControl(''),
    saturation: new FormControl(''),
    weight: new FormControl(''),
    height: new FormControl(''),
    diagnosis: new FormControl(''),
    plan: new FormControl('', [Validators.required]),
    returnNote: new FormControl('')
  });

  readonly pastEncounters = computed(() => {
    const chart = this.chartHistory();
    const encounters = chart?.encounters || chart?.historicalEncounters || [];
    const currentId = this.encounter()?.id;
    return encounters.filter(e => e.id !== currentId);
  });

  readonly hasAllergies = computed(() => {
    const list = this.chartHistory()?.allergies ?? [];
    if (list.length > 0) {
      return list.some(a => a.status === 'REGISTERED');
    }
    const latest = this.chartHistory()?.latestAllergy;
    return latest?.status === 'REGISTERED';
  });

  readonly allergySummary = computed(() => {
    const list = this.chartHistory()?.allergies ?? [];
    if (list.length > 0) {
      const registered = list.filter(a => a.status === 'REGISTERED');
      if (registered.length > 0) {
        return registered.map(a => a.text).join(', ');
      }
      const denied = list.some(a => a.status === 'DENIED');
      return denied ? 'Paciente nega alergias conhecidas' : 'Não informado';
    }
    const latest = this.chartHistory()?.latestAllergy;
    if (latest) {
      if (latest.status === 'REGISTERED') return latest.text;
      if (latest.status === 'DENIED') return 'Paciente nega alergias conhecidas';
    }
    return 'Nenhuma alergia relatada';
  });

  readonly returnRevision = signal(0);
  readonly encounterBriefing = signal<PatientAiBriefingDto | null>(null);
  readonly isGeneratingBriefing = signal(false);
  readonly soapSuggestion = signal<SoapVoiceSuggestionDto | null>(null);
  readonly isRecordingAudio = signal(false);
  readonly isProcessingVoice = signal(false);
  readonly recordingSeconds = signal(0);
  readonly failedVoiceRecording = signal<{ blob: Blob; durationSeconds: number } | null>(null);
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: BlobPart[] = [];
  private recordingTimer: any = null;
  private shouldSubmitVoiceOnStop = false;
  private readonly appointmentDate = signal<string | null>(null);
  readonly calculatedPeriod = computed(() => {
    this.returnRevision();
    const enc = this.encounter();
    const plan = this.returnPlan;
    if (!plan.indicated) return '';
    const originDate = this.appointmentDate();
    if (!enc || !originDate) return '';

    if (plan.mode === 'days') {
      const days = Number(plan.days);
      if (!Number.isInteger(days) || days < 1 || days > 3650) return '';
      const d = new Date(originDate + 'T12:00:00Z');
      d.setUTCDate(d.getUTCDate() + days);
      const target = d.toISOString().slice(0, 10);
      return `${days} dia(s) · ${target.split('-').reverse().join('/')}`;
    } else {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(plan.startDate || '') || !/^\d{4}-\d{2}-\d{2}$/.test(plan.endDate || '') || plan.startDate! > plan.endDate!) {
        return '';
      }
      return `${plan.startDate!.split('-').reverse().join('/')} a ${plan.endDate!.split('-').reverse().join('/')}`;
    }
  });

  onReturnFieldChange(field: string): void {
    this.returnRevision.update(value => value + 1);
    if (['indicated', 'mode', 'days', 'startDate', 'endDate'].includes(field)) {
      this.returnPlan.reviewed = false;
    }
    if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = setTimeout(() => this.triggerAutoSave(), 750);
  }

  ngOnInit(): void {
    this.loadEncounter();
  }

  ngOnDestroy(): void {
    if (this.autoSaveTimer) {
      clearTimeout(this.autoSaveTimer);
    }
    this.cleanupVoiceRecorder();
  }

  loadEncounter(): void {
    const encId = this.id();
    if (!encId) return;
    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.clinicalService.getEncounterById(encId).subscribe({
      next: (enc) => {
        this.encounter.set(enc);
        this.appointmentDate.set(null);
        this.agendaService.getById(enc.appointmentId).subscribe({
          next: appointment => this.appointmentDate.set(appointment.date),
          error: () => this.toast.show('Não foi possível carregar a data da consulta para calcular o retorno.')
        });
        this.populateForm(enc);
        if (enc.doctorId && !this.returnPlan.suggestedDoctorId) {
          this.returnPlan.suggestedDoctorId = enc.doctorId;
        }
        if (enc.content?.returnPlan) {
          this.returnPlan = { ...this.returnPlan, ...enc.content.returnPlan };
        }
        this.returnRevision.update(value => value + 1);
        this.isLoading.set(false);
        this.selectedCidCode.set(null);
        this.selectedCidDescription.set(null);
        this.selectedAttachmentFile = null;
        this.attachmentDescription = '';
        this.loadChartHistory(enc.patientId);
        this.loadCachedEncounterBriefing(enc.patientId);
        this.loadPatientAttachments(enc.patientId);
        this.loadEncounterDocuments(enc.id);
        this.setupAutoSave();
      },
      error: (err) => {
        this.isLoading.set(false);
        const msg = err.error?.detail || 'Erro ao carregar prontuário do atendimento.';
        this.errorMessage.set(msg);
        this.toast.show(msg);
      }
    });

    this.agendaService.getProfessionals(true).subscribe({
      next: (docs) => this.professionals.set(docs),
      error: () => {}
    });
    this.agendaService.getProcedures(true).subscribe({
      next: (procs) => this.procedures.set(procs),
      error: () => {}
    });
  }

  loadChartHistory(patientId: string): void {
    this.clinicalService.getPatientChart(patientId).subscribe({
      next: (chart) => this.chartHistory.set(chart),
      error: () => {}
    });
  }

  populateForm(enc: EncounterResponseDto): void {
    const c = enc.content || {};
    const v = c.vitals || enc.vitals || {};

    const chief = c.chief ?? enc.chiefComplaint ?? '';
    const hpi = c.hpi ?? enc.hpi ?? '';
    const background = c.background ?? enc.background ?? '';
    const exam = c.exam ?? enc.physicalExam ?? '';
    const evolution = c.evolution ?? enc.evolution ?? '';
    const diagnosis = c.diagnosis ?? enc.diagnosis ?? '';
    const plan = c.plan ?? enc.plan ?? '';
    const returnNote = c.returnNote ?? enc.returnNotes ?? '';

    this.clinicalForm.setValue({
      chief,
      hpi,
      background,
      exam,
      evolution,
      pressure: v.pressure || '',
      heartRate: v.heartRate || '',
      temperature: v.temperature || '',
      saturation: v.saturation || '',
      weight: v.weight || '',
      height: v.height || '',
      diagnosis,
      plan,
      returnNote
    }, { emitEvent: false });
  }

  setupAutoSave(): void {
    this.clinicalForm.valueChanges.subscribe(() => {
      const enc = this.encounter();
      if (!enc || enc.status === 'FINAL') return;

      this.isDirty.set(true);
      if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);

      this.autoSaveTimer = setTimeout(() => {
        this.triggerAutoSave();
      }, 750);
    });
  }

  getPayload(): ClinicalContentDto {
    const f = this.clinicalForm.getRawValue();
    return {
      chief: f.chief || undefined,
      hpi: f.hpi || undefined,
      background: f.background || undefined,
      exam: f.exam || undefined,
      evolution: f.evolution || undefined,
      diagnosis: f.diagnosis || undefined,
      plan: f.plan || undefined,
      returnNote: f.returnNote || undefined,
      returnPlan: { ...this.returnPlan },
      vitals: {
        pressure: f.pressure || undefined,
        heartRate: f.heartRate || undefined,
        temperature: f.temperature || undefined,
        saturation: f.saturation || undefined,
        weight: f.weight || undefined,
        height: f.height || undefined
      }
    };
  }

  triggerAutoSave(showToast = false): void {
    const enc = this.encounter();
    if (!enc || enc.status === 'FINAL' || this.isSaving()) return;

    this.isSaving.set(true);
    const content = this.getPayload();

    this.clinicalService.saveDraft(enc.id, {
      content,
      version: enc.version
    }).subscribe({
      next: (saved) => {
        this.encounter.set(saved);
        this.isSaving.set(false);
        this.isDirty.set(false);
        this.hasConflict.set(false);
        const now = new Date();
        this.lastSavedTime.set(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`);
        if (showToast) {
          this.toast.success('Rascunho salvo.');
        }
      },
      error: (err) => {
        this.isSaving.set(false);
        if (err.status === 409) {
          this.hasConflict.set(true);
          this.toast.error('Conflito de versão: existe uma versão mais recente salva.');
        } else if (showToast) {
          this.toast.error(err.error?.detail || 'Erro ao salvar rascunho.');
        }
      }
    });
  }

  triggerManualSave(): void {
    this.triggerAutoSave(true);
  }

  async confirmFinalize(enc: EncounterResponseDto): Promise<void> {
    if (this.autoSaveTimer) {
      clearTimeout(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }

    const chief = this.clinicalForm.get('chief')?.value?.trim();
    const plan = this.clinicalForm.get('plan')?.value?.trim();

    if (!chief || !plan) {
      this.toast.show('Preenchimento obrigatório: Queixa Principal e Conduta Médica.');
      if (!chief) this.clinicalForm.get('chief')?.markAsTouched();
      if (!plan) this.clinicalForm.get('plan')?.markAsTouched();
      return;
    }

    try {
      const docs = await firstValueFrom(this.documentsService.listByEncounter(enc.id));
      if (docs && docs.some(d => d.status === 'DRAFT')) {
        this.toast.show('Existem documentos em rascunho pendentes. Conclua ou descarte cada um antes de finalizar o atendimento.');
        return;
      }
    } catch {
      // Ignore if encounter documents list fails
    }

    if (this.returnPlan.indicated) {
      if (!this.calculatedPeriod()) {
        this.toast.show('Retorno indicado exige prazo em dias ou período de datas válido.');
        return;
      }
      if (!this.returnPlan.reviewed) {
        this.toast.show('Revise e confirme o período calculado antes de finalizar.');
        return;
      }
      if (!this.returnPlan.suggestedDoctorId) {
        this.toast.show('Selecione um profissional sugerido da mesma clínica.');
        return;
      }
    }

    const ok = await this.dialog.confirm({
      title: 'Finalizar atendimento médico?',
      message: `Paciente: ${enc.patientName}. Após a finalização, o prontuário deste atendimento se tornará imutável (somente leitura). Correções futuras poderão ser feitas exclusivamente por adendo auditado.`,
      confirmText: 'Confirmar Finalização',
      danger: true
    });

    if (ok) {
      this.isFinalizing.set(true);
      const currentEnc = this.encounter() ?? enc;
      const content = this.getPayload();

      this.clinicalService.finalizeEncounter(currentEnc.id, {
        content,
        version: currentEnc.version,
        returnPlan: this.returnPlan.indicated ? this.returnPlan : undefined
      }).subscribe({
        next: (finalEnc) => {
          this.isFinalizing.set(false);
          this.encounter.set(finalEnc);
          this.isDirty.set(false);
          this.loadEncounterDocuments(finalEnc.id);
          this.toast.success('Atendimento finalizado com sucesso!');
        },
        error: (err) => {
          this.isFinalizing.set(false);
          if (err.status === 409 || err.status === 422) {
            this.clinicalService.getEncounterById(currentEnc.id).subscribe({
              next: (latest) => {
                this.encounter.set(latest);
                this.toast.warning('Prontuário sincronizado com a versão mais recente. Por favor, confirme a finalização novamente.');
              }
            });
            return;
          }
          this.toast.error(err.error?.detail || 'Erro ao finalizar atendimento.');
        }
      });
    }
  }

  submitAddendum(enc: EncounterResponseDto): void {
    if (!this.addendumReason.trim() || !this.addendumText.trim()) return;

    this.isSubmittingAddendum.set(true);
    const dto: AddendumCreateDto = {
      reason: this.addendumReason.trim(),
      text: this.addendumText.trim()
    };

    this.clinicalService.createAddendum(enc.id, dto).subscribe({
      next: (updated) => {
        this.isSubmittingAddendum.set(false);
        this.encounter.set(updated);
        this.addendumReason = '';
        this.addendumText = '';
        this.toast.success('Adendo adicionado com sucesso.');
      },
      error: (err) => {
        this.isSubmittingAddendum.set(false);
        this.toast.error(err.error?.detail || 'Erro ao adicionar adendo.');
      }
    });
  }

  openQuickAllergy(_patientId: string): void {
    this.quickModalDenied = false;
    this.quickModalText = '';
    this.quickModalMode.set('allergy');
  }

  openQuickMedication(_patientId: string): void {
    this.quickModalDenied = false;
    this.quickModalText = '';
    this.quickModalMode.set('medication');
  }

  closeQuickModal(): void {
    this.quickModalMode.set(null);
    this.quickModalDenied = false;
    this.quickModalText = '';
  }

  submitQuickModal(): void {
    const mode = this.quickModalMode();
    const enc = this.encounter();
    if (!mode || !enc || this.isSavingQuickModal()) return;
    if (mode === 'allergy' && this.quickModalDenied && this.hasAllergies()) return;
    if (!this.quickModalDenied && !this.quickModalText.trim()) return;

    const payload = {
      status: (this.quickModalDenied ? 'DENIED' : 'REGISTERED') as 'DENIED' | 'REGISTERED',
      text: this.quickModalDenied ? undefined : this.quickModalText.trim()
    };

    this.isSavingQuickModal.set(true);
    const req$ = mode === 'allergy'
      ? this.clinicalService.addAllergy(enc.patientId, payload)
      : this.clinicalService.addMedication(enc.patientId, payload);

    req$.subscribe({
      next: () => {
        this.isSavingQuickModal.set(false);
        this.closeQuickModal();
        this.toast.success(
          mode === 'allergy'
            ? 'Registro de alergias atualizado.'
            : 'Registro de medicamentos atualizado.'
        );
        this.loadChartHistory(enc.patientId);
      },
      error: () => {
        this.isSavingQuickModal.set(false);
        this.toast.error(
          mode === 'allergy'
            ? 'Erro ao atualizar registro de alergias.'
            : 'Erro ao atualizar registro de medicamentos.'
        );
      }
    });
  }

  calculateAge(dob?: string): number | string {
    if (!dob) return '—';
    const b = new Date(dob);
    const now = new Date();
    let age = now.getFullYear() - b.getFullYear();
    const m = now.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < b.getDate())) {
      age--;
    }
    return age;
  }

  goBack(): void {
    this.router.navigate(['/atendimento']);
  }

  openPatientChart(patientId: string): void {
    this.router.navigate(['/prontuario', patientId]);
  }

  loadEncounterDocuments(encounterId: string): void {
    this.documentsService.listByEncounter(encounterId).subscribe({
      next: (docs) => this.encounterDocuments.set(docs || []),
      error: () => this.encounterDocuments.set([])
    });
  }

  onDiagnosisCidSelected(cid: Cid10Dto): void {
    this.selectedCidCode.set(cid.code);
    this.selectedCidDescription.set(cid.description);

    const entry = `${cid.code} - ${cid.description}`;
    const current = (this.clinicalForm.controls.diagnosis.value || '').trim();
    const alreadyPresent = current.toLowerCase().includes(cid.code.toLowerCase());
    if (!alreadyPresent) {
      const nextValue = current ? `${current}\n${entry}` : entry;
      this.clinicalForm.controls.diagnosis.setValue(nextValue);
      this.clinicalForm.markAsDirty();
    }
  }

  onDiagnosisCidCleared(): void {
    this.selectedCidCode.set(null);
    this.selectedCidDescription.set(null);
  }

  generateEncounterBriefing(): void {
    const enc = this.encounter();
    if (!enc) return;
    this.isGeneratingBriefing.set(true);
    this.clinicalService.generatePatientAiBriefing(enc.patientId, !!this.encounterBriefing()).subscribe({
      next: (res) => {
        this.encounterBriefing.set(res);
        this.isGeneratingBriefing.set(false);
      },
      error: (err) => {
        this.isGeneratingBriefing.set(false);
        this.toast.error(err?.error?.detail || 'Erro ao gerar briefing pré-consulta.');
      }
    });
  }

  async startVoiceRecording(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      this.toast.error('Seu navegador não suporta gravação de áudio.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      this.audioChunks = [];
      this.shouldSubmitVoiceOnStop = false;
      this.failedVoiceRecording.set(null);
      this.recordingSeconds.set(0);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) this.audioChunks.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        if (this.recordingTimer) {
          clearInterval(this.recordingTimer);
          this.recordingTimer = null;
        }
        const elapsed = this.recordingSeconds();
        const shouldSend = this.shouldSubmitVoiceOnStop;
        const chunks = [...this.audioChunks];
        this.isRecordingAudio.set(false);
        this.mediaRecorder = null;

        if (shouldSend && chunks.length > 0) {
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          this.sendVoiceForSoap(blob, elapsed);
        }
      };

      this.mediaRecorder = recorder;
      recorder.start();
      this.isRecordingAudio.set(true);
      this.recordingTimer = setInterval(() => {
        const next = this.recordingSeconds() + 1;
        this.recordingSeconds.set(next);
        if (next >= 180) {
          this.stopAndProcessVoice();
        }
      }, 1000);
    } catch {
      this.toast.error('Permissão de microfone negada ou indisponível.');
    }
  }

  stopAndProcessVoice(): void {
    if (!this.mediaRecorder || this.mediaRecorder.state === 'inactive') return;
    this.shouldSubmitVoiceOnStop = true;
    this.mediaRecorder.stop();
  }

  cancelVoiceRecording(): void {
    this.shouldSubmitVoiceOnStop = false;
    this.cleanupVoiceRecorder();
    this.isRecordingAudio.set(false);
    this.recordingSeconds.set(0);
  }

  private cleanupVoiceRecorder(): void {
    if (this.recordingTimer) {
      clearInterval(this.recordingTimer);
      this.recordingTimer = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch { /* noop */ }
    }
    this.mediaRecorder = null;
  }

  retryFailedVoiceSoap(): void {
    const pending = this.failedVoiceRecording();
    if (!pending || this.isProcessingVoice()) return;
    this.sendVoiceForSoap(pending.blob, pending.durationSeconds);
  }

  discardFailedVoiceSoap(): void {
    this.failedVoiceRecording.set(null);
  }

  private sendVoiceForSoap(blob: Blob, durationSeconds: number): void {
    const enc = this.encounter();
    if (!enc) return;
    this.isProcessingVoice.set(true);
    this.clinicalService.generateSoapFromAudio(enc.id, blob, durationSeconds).subscribe({
      next: (res) => {
        this.soapSuggestion.set(res);
        this.failedVoiceRecording.set(null);
        this.isProcessingVoice.set(false);
        this.toast.success('Ditado estruturado em SOAP. Revise antes de aplicar.');
      },
      error: (err) => {
        this.failedVoiceRecording.set({ blob, durationSeconds });
        this.isProcessingVoice.set(false);
        this.toast.error(err?.error?.detail || 'Falha ao processar áudio clínico. Você pode reenviar sem gravar novamente.');
      }
    });
  }

  private loadCachedEncounterBriefing(patientId: string): void {
    this.clinicalService.getPatientAiBriefing(patientId).subscribe({
      next: (res) => {
        if (res) {
          this.encounterBriefing.set(res);
        }
      },
      error: () => {}
    });
  }

  applySoapSuggestion(sug: SoapVoiceSuggestionDto): void {
    const patch: Record<string, string> = {};
    if (sug.chiefComplaint) patch['chief'] = sug.chiefComplaint;
    if (sug.hpi) patch['hpi'] = sug.hpi;
    if (sug.physicalExam) patch['exam'] = sug.physicalExam;
    if (sug.evolution) patch['evolution'] = sug.evolution;

    let diagnosisText = (sug.diagnosis || this.clinicalForm.controls.diagnosis.value || '').trim();
    const validatedCids = (sug.suggestedCids || []).filter(c => c.validatedInCatalog);
    for (const cid of validatedCids) {
      if (!diagnosisText.toLowerCase().includes(cid.code.toLowerCase())) {
        const entry = `${cid.code} - ${cid.description}`;
        diagnosisText = diagnosisText ? `${diagnosisText}\n${entry}` : entry;
      }
    }
    if (diagnosisText) patch['diagnosis'] = diagnosisText;

    if (sug.plan) patch['plan'] = sug.plan;

    const vitals = sug.vitals;
    if (vitals?.pressure) patch['pressure'] = vitals.pressure;
    if (vitals?.heartRate) patch['heartRate'] = vitals.heartRate;
    if (vitals?.temperature) patch['temperature'] = vitals.temperature;
    if (vitals?.saturation) patch['saturation'] = vitals.saturation;
    if (vitals?.weight) patch['weight'] = vitals.weight;
    if (vitals?.height) patch['height'] = vitals.height;

    const examText = sug.physicalExam || '';
    if (!patch['pressure']) {
      const paMatch = examText.match(/\bPA\s*[:=]?\s*(\d{2,3}\s*[x\/]\s*\d{2,3})/i);
      if (paMatch?.[1]) patch['pressure'] = paMatch[1].replace(/\s+/g, '');
    }
    if (!patch['heartRate']) {
      const fcMatch = examText.match(/\b(?:FC|frequ[eê]ncia\s+card[ií]aca)\s*[:=]?\s*(\d{2,3})/i);
      if (fcMatch?.[1]) patch['heartRate'] = fcMatch[1];
    }

    this.clinicalForm.patchValue(patch);
    this.clinicalForm.markAsDirty();
    this.toast.success('Sugestões aplicadas ao prontuário para sua revisão.');
  }

  applySuggestedCid(cid: SuggestedCidDto): void {
    const entry = `${cid.code} - ${cid.description}`;
    const current = (this.clinicalForm.controls.diagnosis.value || '').trim();
    if (!current.toLowerCase().includes(cid.code.toLowerCase())) {
      this.clinicalForm.controls.diagnosis.setValue(current ? `${current}\n${entry}` : entry);
      this.clinicalForm.markAsDirty();
    }
  }

  copyGuidance(text: string): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => this.toast.success('Orientações copiadas.'));
    }
  }

  formatRecordingSeconds(sec: number): string {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  loadPatientAttachments(patientId: string): void {
    this.attachmentService.listByPatient(patientId).subscribe({
      next: (list) => this.attachments.set(list || []),
      error: () => this.attachments.set([])
    });
  }

  onAttachmentFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    if (file && file.size > 10 * 1024 * 1024) {
      this.toast.error('O arquivo excede o tamanho máximo permitido de 10 MB.');
      input.value = '';
      this.selectedAttachmentFile = null;
      return;
    }
    this.selectedAttachmentFile = file;
  }

  submitAttachment(enc: EncounterResponseDto, fileInput?: HTMLInputElement): void {
    const file = this.selectedAttachmentFile;
    if (!file || this.isUploadingAttachment()) return;

    this.isUploadingAttachment.set(true);
    this.attachmentService.upload(enc.patientId, file, {
      encounterId: enc.id,
      description: this.attachmentDescription.trim().slice(0, 250) || undefined,
      category: this.attachmentCategory
    }).subscribe({
      next: (created) => {
        this.isUploadingAttachment.set(false);
        this.attachments.update(prev => [created, ...prev]);
        this.selectedAttachmentFile = null;
        this.attachmentDescription = '';
        this.attachmentCategory = 'EXAM_RESULT';
        if (fileInput) {
          fileInput.value = '';
        }
        this.toast.success('Anexo clínico enviado e vinculado ao prontuário.');
      },
      error: (err) => {
        this.isUploadingAttachment.set(false);
        this.toast.error(err.error?.detail || 'Erro ao enviar anexo clínico.');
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
        link.download = att.name || 'anexo-clinico';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: () => this.toast.error('Não foi possível baixar o anexo.')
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
      error: (err) => {
        this.toast.error(err.error?.detail || 'Não foi possível remover o anexo.');
      }
    });
  }

  getAttachmentCategoryLabel(category?: AttachmentCategory): string {
    return category ? (ATTACHMENT_CATEGORY_LABELS[category] || 'Anexo') : 'Anexo';
  }

  formatAttachmentSize(bytes?: number | null): string {
    return this.attachmentService.formatFileSize(bytes);
  }

  openNewDocument(type: ClinicalDocumentType): void {
    this.triggerAutoSave();
    this.editingDocument.set(null);
    this.documentInitialType.set(type);
    this.isDocumentEditing.set(true);
  }

  editDocument(doc: DocumentResponseDto): void {
    this.triggerAutoSave();
    this.editingDocument.set(doc);
    this.documentInitialType.set(doc.type);
    this.isDocumentEditing.set(true);
  }

  viewDocument(doc: DocumentResponseDto): void {
    this.previewingDocument.set(doc);
  }

  closeDocumentEditor(): void {
    this.isDocumentEditing.set(false);
    this.editingDocument.set(null);
    const enc = this.encounter();
    if (enc) {
      this.loadEncounterDocuments(enc.id);
    }
  }

  closeDocumentPreview(): void {
    this.previewingDocument.set(null);
  }

  onDocumentSaved(doc: DocumentResponseDto): void {
    this.closeDocumentEditor();
    this.toast.show(doc.status === 'COMPLETED' ? 'Documento concluído com sucesso.' : 'Rascunho de documento salvo.');
  }

  onDocumentsSplit(docs: DocumentResponseDto[]): void {
    this.closeDocumentEditor();
    this.toast.show(`${docs.length} receituários separados vinculados ao atendimento.`);
  }

  onDocumentDiscarded(): void {
    this.closeDocumentEditor();
    this.toast.show('Rascunho de documento descartado.');
  }

  onDocumentUpdated(doc: DocumentResponseDto): void {
    this.previewingDocument.set(doc);
    const enc = this.encounter();
    if (enc) {
      this.loadEncounterDocuments(enc.id);
    }
  }

  getTypeLabel(type: ClinicalDocumentType): string {
    return DOCUMENT_TYPE_LABELS[type] || type;
  }

  getShortBadge(type: ClinicalDocumentType): string {
    return DOCUMENT_TYPE_SHORT_BADGES[type] || 'Doc';
  }

  getPrescriptionBadgeLabel(doc: DocumentResponseDto): string {
    const meta = PRESCRIPTION_TYPE_META[doc.prescriptionType || 'SIMPLE'] || PRESCRIPTION_TYPE_META.SIMPLE;
    const copies = doc.copiesCount ?? meta.copiesCount;
    return copies === 2 ? `${meta.shortLabel} · 2 vias` : `${meta.shortLabel} · 1 via`;
  }

  getPrescriptionTone(doc: DocumentResponseDto): string {
    return (PRESCRIPTION_TYPE_META[doc.prescriptionType || 'SIMPLE'] || PRESCRIPTION_TYPE_META.SIMPLE).tone;
  }

  getStatusLabel(status: string): string {
    return DOCUMENT_STATUS_LABELS[status as keyof typeof DOCUMENT_STATUS_LABELS] || status;
  }
}
