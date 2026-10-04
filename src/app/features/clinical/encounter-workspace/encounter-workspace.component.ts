import { Component, OnDestroy, OnInit, computed, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ClinicalService } from '../services/clinical.service';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import {
  AddendumCreateDto,
  AllergyDto,
  ChartSummaryDto,
  ClinicalContentDto,
  EncounterResponseDto,
  MedicationDto,
  ReturnPlanDto
} from '../../../models/medical.models';
import { AgendaService } from '../../agenda/services/agenda.service';
import { DocumentsService } from '../../documents/services/documents.service';
import { ProcedureDto, ProfessionalResponseDto } from '../../../models/catalog.models';
import { DocumentEditorComponent } from '../../documents/components/document-editor.component';
import { DocumentPrintPreviewComponent } from '../../documents/components/document-print-preview.component';
import {
  ClinicalDocumentType,
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_TYPE_LABELS,
  DocumentResponseDto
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
    DocumentPrintPreviewComponent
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
      <div class="clinical-workspace" style="max-width: 960px; margin: 0 auto; padding: 20px;">
        <app-document-editor
          [encounterId]="encounter()!.id"
          [documentToEdit]="editingDocument()"
          [initialType]="documentInitialType()"
          (saved)="onDocumentSaved($event)"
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
              <h2>{{ enc.patientName }}</h2>
              <p>Nascimento: {{ enc.patientDob ? (enc.patientDob | date:'dd/MM/yyyy') : 'Não informado' }} ({{ calculateAge(enc.patientDob) }} anos)</p>
            </div>
            <div>
              <strong>{{ enc.doctorName }}</strong>
              <p>Iniciado em {{ enc.startedAt | date:'dd/MM/yyyy às HH:mm' }}</p>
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
              <small>Ausência de registro prévio não exclui histórico alérgico do paciente.</small>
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

            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              @if (enc.status !== 'FINAL') {
                <button
                  type="button"
                  class="button compact"
                  (click)="openNewDocument('PRESCRIPTION')"
                  title="Emitir nova receita médica para este atendimento"
                >
                  <app-icon name="plus" [size]="14" />
                  Receita
                </button>
                <button
                  type="button"
                  class="button compact"
                  (click)="openNewDocument('CERTIFICATE')"
                  title="Emitir atestado médico para este atendimento"
                >
                  <app-icon name="plus" [size]="14" />
                  Atestado
                </button>
                <button
                  type="button"
                  class="button compact"
                  (click)="openNewDocument('EXAMS')"
                  title="Emitir solicitação de exames para este atendimento"
                >
                  <app-icon name="plus" [size]="14" />
                  Exames
                </button>
              }
              <button
                type="button"
                class="button compact"
                (click)="openPatientChart(enc.patientId)"
              >
                Ver prontuário completo
              </button>
            </div>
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
                    Peso: {{ enc.content?.vitals?.weight || enc.vitals?.weight || '—' }} kg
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
                      } @else {
                        {{ enc.content?.returnNote || enc.returnNotes || 'Sem indicação formal de retorno' }}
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
              <!-- Formulário Ativo de Anamnese -->
              <form [formGroup]="clinicalForm" class="panel-form" novalidate>
                <fieldset class="clinical-fieldset">
                  <legend>Anamnese</legend>

                  <label class="field" for="chief">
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

                  <label class="field" for="diagnosis">
                    Diagnóstico e Hipóteses Diagnósticas
                    <textarea id="diagnosis" formControlName="diagnosis" rows="2" placeholder="Hipóteses e CID preliminar..."></textarea>
                  </label>
                </fieldset>

                <fieldset class="clinical-fieldset">
                  <legend>Conduta e Plano Terapêutico</legend>

                  <label class="field" for="plan">
                    Conduta Médica * <small>(obrigatório para finalizar)</small>
                    <textarea id="clinical-plan" formControlName="plan" rows="3" placeholder="Orientações terapêuticas, medicações prescritas, encaminhamentos..."></textarea>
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
                    </div>
                  </div>

                  @if (encounterDocuments().length > 0) {
                    <div class="encounter-documents-list">
                      @for (doc of encounterDocuments(); track doc.id) {
                        <div class="encounter-doc-card" [class.is-draft]="doc.status === 'DRAFT'">
                          <div class="doc-card-badge" [class.badge-rx]="doc.type === 'PRESCRIPTION'" [class.badge-at]="doc.type === 'CERTIFICATE'" [class.badge-ex]="doc.type === 'EXAMS'">
                            {{ doc.type === 'PRESCRIPTION' ? 'Rx' : (doc.type === 'CERTIFICATE' ? 'At' : 'Ex') }}
                          </div>
                          <div class="doc-card-info">
                            <div class="doc-card-title-row">
                              <strong>{{ doc.title || getTypeLabel(doc.type) }}</strong>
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
                      ></textarea>
                    </label>
                  }
                </fieldset>
              </form>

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
    }
  `
})
export class EncounterWorkspaceComponent implements OnInit, OnDestroy {
  readonly id = input<string>(''); // encounterId via route param

  private readonly clinicalService = inject(ClinicalService);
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
  readonly isSaving = signal<boolean>(false);
  readonly isDirty = signal<boolean>(false);
  readonly hasConflict = signal<boolean>(false);
  readonly lastSavedTime = signal<string | null>(null);
  readonly isFinalizing = signal<boolean>(false);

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

  readonly calculatedPeriod = computed(() => {
    const enc = this.encounter();
    const plan = this.returnPlan;
    if (!plan.indicated) return '';
    const originDate = enc?.startedAt ? enc.startedAt.slice(0, 10) : new Date().toISOString().slice(0, 10);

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
    if (field !== 'reviewed') {
      this.returnPlan.reviewed = false;
    }
  }

  ngOnInit(): void {
    this.loadEncounter();
  }

  ngOnDestroy(): void {
    if (this.autoSaveTimer) {
      clearTimeout(this.autoSaveTimer);
    }
  }

  loadEncounter(): void {
    const encId = this.id();
    if (!encId) return;
    this.isLoading.set(true);
    this.clinicalService.getEncounterById(encId).subscribe({
      next: (enc) => {
        this.encounter.set(enc);
        this.populateForm(enc);
        if (enc.doctorId && !this.returnPlan.suggestedDoctorId) {
          this.returnPlan.suggestedDoctorId = enc.doctorId;
        }
        if (enc.content?.returnPlan) {
          this.returnPlan = { ...this.returnPlan, ...enc.content.returnPlan };
        }
        this.isLoading.set(false);
        this.loadChartHistory(enc.patientId);
        this.loadEncounterDocuments(enc.id);
        this.setupAutoSave();
      },
      error: (err) => {
        this.isLoading.set(false);
        this.toast.show(err.error?.detail || 'Erro ao carregar prontuário do atendimento.');
      }
    });

    this.agendaService.getProfessionals(true).subscribe({
      next: (docs) => this.professionals.set(docs)
    });
    this.agendaService.getProcedures(true).subscribe({
      next: (procs) => this.procedures.set(procs)
    });
  }

  loadChartHistory(patientId: string): void {
    this.clinicalService.getPatientChart(patientId).subscribe({
      next: (chart) => this.chartHistory.set(chart)
    });
  }

  populateForm(enc: EncounterResponseDto): void {
    const c = enc.content || {};
    const v = c.vitals || enc.vitals || {};

    const chief = c.chief ?? enc.chiefComplaint ?? '';
    const hpi = c.hpi ?? enc.hpi ?? '';
    const background = c.background ?? enc.background ?? '';
    const exam = c.exam ?? enc.physicalExam ?? '';
    const diagnosis = c.diagnosis ?? enc.diagnosis ?? '';
    const plan = c.plan ?? enc.plan ?? '';
    const returnNote = c.returnNote ?? enc.returnNotes ?? '';

    this.clinicalForm.setValue({
      chief,
      hpi,
      background,
      exam,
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
      diagnosis: f.diagnosis || undefined,
      plan: f.plan || undefined,
      returnNote: f.returnNote || undefined,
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

  triggerAutoSave(): void {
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
      },
      error: (err) => {
        this.isSaving.set(false);
        if (err.status === 409) {
          this.hasConflict.set(true);
        }
      }
    });
  }

  triggerManualSave(): void {
    this.triggerAutoSave();
    this.toast.show('Rascunho salvo.');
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
          this.toast.show('Atendimento finalizado com sucesso!');
        },
        error: (err) => {
          this.isFinalizing.set(false);
          if (err.status === 409 || err.status === 422) {
            this.clinicalService.getEncounterById(currentEnc.id).subscribe({
              next: (latest) => {
                this.encounter.set(latest);
                this.toast.show('Prontuário sincronizado com a versão mais recente. Por favor, confirme a finalização novamente.');
              }
            });
            return;
          }
          this.toast.show(err.error?.detail || 'Erro ao finalizar atendimento.');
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
        this.toast.show('Adendo adicionado com sucesso.');
      },
      error: (err) => {
        this.isSubmittingAddendum.set(false);
        this.toast.show(err.error?.detail || 'Erro ao adicionar adendo.');
      }
    });
  }

  async openQuickAllergy(patientId: string): Promise<void> {
    const text = prompt('Descreva as alergias do paciente (ou deixe em branco se nega alergias):');
    if (text !== null) {
      const status = text.trim() ? 'REGISTERED' : 'DENIED';
      this.clinicalService.addAllergy(patientId, {
        patientId,
        status,
        text: text.trim() || undefined
      }).subscribe({
        next: () => {
          this.toast.show('Registro de alergias atualizado.');
          this.loadChartHistory(patientId);
        }
      });
    }
  }

  async openQuickMedication(patientId: string): Promise<void> {
    const text = prompt('Informe os medicamentos de uso contínuo do paciente:');
    if (text !== null) {
      const status = text.trim() ? 'REGISTERED' : 'DENIED';
      this.clinicalService.addMedication(patientId, {
        patientId,
        status,
        text: text.trim() || undefined
      }).subscribe({
        next: () => {
          this.toast.show('Registro de medicamentos atualizado.');
          this.loadChartHistory(patientId);
        }
      });
    }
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

  getStatusLabel(status: string): string {
    return DOCUMENT_STATUS_LABELS[status as keyof typeof DOCUMENT_STATUS_LABELS] || status;
  }
}
