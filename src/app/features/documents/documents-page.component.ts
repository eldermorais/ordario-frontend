import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DocumentsService } from './services/documents.service';
import { PatientsService } from '../patients/services/patients.service';
import { ToastService } from '../../core/services/toast.service';
import { AuthService } from '../../core/auth/auth.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { PatientSearchAutocompleteComponent } from '../../shared/components/patient-search-autocomplete/patient-search-autocomplete.component';
import { DocumentPrintPreviewComponent } from './components/document-print-preview.component';
import { DocumentEditorComponent } from './components/document-editor.component';
import {
  ClinicalDocumentStatus,
  ClinicalDocumentType,
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_TYPE_LABELS,
  DocumentResponseDto,
  PRESCRIPTION_TYPE_META
} from '../../models/document.models';
import { PatientSummaryDto } from '../../models/patient.models';

@Component({
  selector: 'app-documents-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IconComponent,
    PatientSearchAutocompleteComponent,
    DocumentPrintPreviewComponent,
    DocumentEditorComponent
  ],
  template: `
    @if (previewDocument()) {
      <app-document-print-preview
        [document]="previewDocument()"
        (close)="closePreview()"
        (updated)="onDocumentUpdated($event)"
        (correct)="onCreateCorrection($event)"
      />
    } @else if (isEditing()) {
      <app-document-editor
        [encounterId]="editingEncounterId()"
        [patientId]="selectedPatientId()"
        [patients]="patients()"
        [initialType]="newDocumentType()"
        [documentToEdit]="editingDocument()"
        (saved)="onDocumentSaved($event)"
        (splitSaved)="onSplitDocumentsCreated($event)"
        (discarded)="onDocumentDiscarded()"
        (cancel)="closeEditor()"
      />
    } @else {
      <!-- Cabeçalho Principal -->
      <div class="page-heading">
        <div>
          <div class="eyebrow">ÁREA CLÍNICA</div>
          <h1>
            {{ selectedPatient() ? 'Documentos de ' + selectedPatient()?.name : 'Documentos Clínicos' }}
          </h1>
          <p>Emissão estruturada de receituários regulados (Anvisa), atestados médicos e pedidos de exames.</p>
        </div>

        @if (canCreateNewDocument()) {
          <div class="heading-actions docs-heading-actions" style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap; max-width: 100%;">
            <label class="field" style="margin: 0; min-width: 0; flex: 1;">
              <select [ngModel]="newDocumentType()" (ngModelChange)="newDocumentType.set($event)" style="margin: 0;">
                <option value="PRESCRIPTION">Receita médica</option>
                <option value="CERTIFICATE">Atestado médico</option>
                <option value="ATTENDANCE_DECLARATION">Declaração de comparecimento</option>
                <option value="EXAMS">Solicitação de exames</option>
                <option value="REFERRAL">Encaminhamento médico</option>
                <option value="MEDICAL_REPORT">Relatório / Laudo médico</option>
                <option value="CONSENT_TERM">Termo de consentimento (TCLE)</option>
              </select>
            </label>
            <button type="button" class="button primary" aria-label="Novo documento" (click)="startNewDocument()">
              <app-icon [name]="'plus'" [size]="16" />
              Novo documento
            </button>
          </div>
        }
      </div>

      <!-- Barra de Filtros e Seleção -->
      <section class="patients-card" style="margin-bottom: 24px;">
        <div class="patient-list-toolbar" style="border: 0; padding: 18px 24px; display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-end;">
          <label class="field" for="doc-filter-patient" style="flex: 1; min-width: min(260px, 100%); margin: 0;">
            Paciente
            <app-patient-search-autocomplete
              inputId="doc-filter-patient"
              [selectedPatientId]="selectedPatientId()"
              [selectedPatient]="selectedPatient()"
              [allowEmpty]="true"
              placeholder="Todos os pacientes — busque por nome ou CPF..."
              (patientSelected)="onPatientSelect($event)"
            />
          </label>

          <label class="field docs-filter-field" style="min-width: 180px; margin: 0;">
            Tipo de Documento
            <select [ngModel]="filterType()" (ngModelChange)="filterType.set($event)">
              <option value="all">Todos os tipos</option>
              <option value="PRESCRIPTION">Receitas</option>
              <option value="CERTIFICATE">Atestados</option>
              <option value="ATTENDANCE_DECLARATION">Declarações de Comparecimento</option>
              <option value="EXAMS">Solicitações de Exame</option>
              <option value="REFERRAL">Encaminhamentos</option>
              <option value="MEDICAL_REPORT">Relatórios / Laudos</option>
              <option value="CONSENT_TERM">Termos (TCLE)</option>
            </select>
          </label>

          <label class="field docs-filter-field" style="min-width: 160px; margin: 0;">
            Estado
            <select [ngModel]="filterStatus()" (ngModelChange)="filterStatus.set($event)">
              <option value="all">Todos os estados</option>
              <option value="DRAFT">Rascunhos</option>
              <option value="COMPLETED">Concluídos</option>
              <option value="CANCELLED">Cancelados</option>
              <option value="REPLACED">Substituídos</option>
              <option value="DISCARDED">Descartados</option>
            </select>
          </label>

          <label class="field docs-filter-field" style="min-width: 140px; margin: 0;">
            Criado a partir de
            <input type="date" [ngModel]="filterFrom()" (ngModelChange)="filterFrom.set($event)" />
          </label>

          <label class="field docs-filter-field" style="min-width: 140px; margin: 0;">
            Criado até
            <input type="date" [ngModel]="filterTo()" (ngModelChange)="filterTo.set($event)" />
          </label>

          <div style="display: flex; gap: 8px;">
            <button type="button" class="button" (click)="clearFilters()">
              Limpar filtros
            </button>
          </div>
        </div>
      </section>

      <!-- Conteúdo / Lista de Documentos -->
      @if (isLoading()) {
        <div class="patient-state" role="status">
          <div class="spinner"></div>
          <h2>Carregando documentos clínicos...</h2>
        </div>
      } @else if (filteredDocuments().length === 0) {
        <div class="patient-state">
          <app-icon [name]="'calendar'" [size]="40" />
          <h2>Nenhum documento encontrado</h2>
          <p>Nenhum documento corresponde aos filtros selecionados ou o paciente não possui histórico.</p>
        </div>
      } @else {
        <!-- Se houver contexto de atendimento atual, divide em seções como no protótipo -->
        @if (currentEncounterId()) {
          <h3 style="font-size: 16px; margin: 24px 0 12px; color: var(--ink);">Documentos do atendimento atual</h3>
          @if (currentEncounterDocuments().length === 0) {
            <p class="time-muted" style="margin-bottom: 24px;">Nenhum documento emitido neste atendimento.</p>
          } @else {
            <ng-container *ngTemplateOutlet="documentsTable; context: { $implicit: currentEncounterDocuments() }" />
          }

          <h3 style="font-size: 16px; margin: 24px 0 12px; color: var(--ink);">Documentos anteriores do paciente</h3>
          <ng-container *ngTemplateOutlet="documentsTable; context: { $implicit: previousDocuments() }" />
        } @else {
          <!-- Listagem Normal em Tabela Compacta -->
          <ng-container *ngTemplateOutlet="documentsTable; context: { $implicit: filteredDocuments() }" />
        }
      }

      <!-- Template de Tabela Compacta de Documentos -->
      <ng-template #documentsTable let-docs>
        <section class="patients-card" style="margin-bottom: 20px;">
          <div class="table-scroll">
            <table class="patient-table">
              <thead>
                <tr>
                  <th scope="col">Documento</th>
                  <th scope="col">Paciente / Emissor</th>
                  <th scope="col">Data</th>
                  <th scope="col">Estado</th>
                  <th scope="col" style="text-align: right;">Ações</th>
                </tr>
              </thead>
              <tbody>
                @for (doc of docs; track doc.id) {
                  <tr>
                    <td>
                      <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 4px;">
                        <span class="eyebrow" style="font-size: 10px; margin: 0;">{{ getTypeLabel(doc.type) }}</span>
                        @if (doc.type === 'PRESCRIPTION' && doc.prescriptionType) {
                          <span class="rx-list-pill" [attr.data-tone]="getPrescriptionTone(doc)">
                            {{ getPrescriptionBadgeLabel(doc) }}
                          </span>
                        }
                        @if (doc.validUntil) {
                          <span class="rx-validity-pill" [class.expired]="isPrescriptionExpired(doc)">
                            {{ isPrescriptionExpired(doc) ? 'Expirada em ' : 'Válida até ' }}{{ doc.validUntil | date:'dd/MM/yyyy' }}
                          </span>
                        }
                        @if (doc.splitGroupId) {
                          <span class="rx-split-pill">Desmembrada</span>
                        }
                        @if (doc.type === 'ATTENDANCE_DECLARATION' && doc.arrivalTime && doc.departureTime) {
                          <span class="rx-validity-pill">{{ doc.arrivalTime }}–{{ doc.departureTime }}</span>
                        }
                        @if (doc.type === 'REFERRAL' && doc.targetSpecialty) {
                          <span class="rx-list-pill" data-tone="b">{{ doc.targetSpecialty }}</span>
                        }
                        @if (doc.type === 'CONSENT_TERM' && doc.patientAcceptedTerm) {
                          <span class="rx-list-pill" data-tone="antimicrobial">TCLE Aceito</span>
                        }
                      </div>
                      <strong>{{ doc.title }}</strong>
                      @if (doc.status === 'CANCELLED') {
                        <small style="color: #9f2d2d; display: block; margin-top: 3px;">
                          Cancelado: {{ formatCancelReason(doc.cancelReason) }}
                        </small>
                      }
                      @if (doc.status === 'REPLACED') {
                        <small style="display: block; margin-top: 3px;">Substituído por versão corrigida.</small>
                      }
                    </td>
                    <td>
                      <strong>{{ doc.patientName }}</strong>
                      <small>{{ doc.authorName }} ({{ doc.doctorRegistration || 'CRM' }})</small>
                    </td>
                    <td>
                      {{ doc.documentDate | date:'dd/MM/yyyy' }}
                      <small>{{ doc.unitName || 'Unidade Principal' }}</small>
                    </td>
                    <td>
                      <span class="badge" [class.status-1]="doc.status === 'COMPLETED'" [class.status-4]="doc.status === 'CANCELLED'" [class.status-2]="doc.status === 'DRAFT'" [class.status-3]="doc.status !== 'COMPLETED' && doc.status !== 'CANCELLED' && doc.status !== 'DRAFT'">
                        {{ getStatusLabel(doc.status) }}
                      </span>
                    </td>
                    <td style="text-align: right;">
                      <div class="row-actions" style="justify-content: flex-end;">
                        @if (doc.status === 'DRAFT' && auth.isDoctor()) {
                          <button
                            type="button"
                            class="button primary compact"
                            (click)="openEditorFor(doc)"
                          >
                            Retomar rascunho
                          </button>
                        } @else {
                          <button
                            type="button"
                            class="button compact"
                            (click)="openPreviewFor(doc)"
                          >
                            Consultar documento
                          </button>
                        }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      </ng-template>
    }
  `
})
export class DocumentsPageComponent implements OnInit {
  private readonly documentsService = inject(DocumentsService);
  private readonly patientsService = inject(PatientsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  readonly documents = signal<DocumentResponseDto[]>([]);
  readonly patients = signal<PatientSummaryDto[]>([]);
  readonly selectedPatientId = signal<string>('');
  readonly pickedFilterPatient = signal<PatientSummaryDto | null>(null);
  readonly currentEncounterId = signal<string | null>(null);
  readonly isLoading = signal<boolean>(false);

  // Estados de navegação interna
  readonly previewDocument = signal<DocumentResponseDto | null>(null);
  readonly isEditing = signal<boolean>(false);
  readonly editingEncounterId = signal<string>('');
  readonly editingDocument = signal<DocumentResponseDto | null>(null);

  // Filtros
  readonly filterType = signal<string>('all');

  formatCancelReason(reason?: string | null): string {
    if (!reason) return 'Cancelamento registrado';
    return reason.replace(/\s*pelo documento ID:\s*[0-9a-fA-F-]+/g, ' por retificação emitida');
  }
  readonly filterStatus = signal<string>('all');
  readonly filterFrom = signal<string>('');
  readonly filterTo = signal<string>('');

  readonly newDocumentType = signal<ClinicalDocumentType>('PRESCRIPTION');

  readonly selectedPatient = computed(() => {
    const pid = this.selectedPatientId();
    if (!pid) return null;
    const picked = this.pickedFilterPatient();
    if (picked && picked.id === pid) return picked;
    return this.patients().find(p => p.id === pid) || null;
  });

  readonly filteredDocuments = computed(() => {
    let list = this.documents();
    const type = this.filterType();
    const status = this.filterStatus();
    const from = this.filterFrom();
    const to = this.filterTo();

    if (type !== 'all') {
      list = list.filter(d => d.type === type);
    }
    if (status !== 'all') {
      list = list.filter(d => d.status === status);
    }
    if (from) {
      list = list.filter(d => d.documentDate >= from);
    }
    if (to) {
      list = list.filter(d => d.documentDate <= to);
    }

    return list;
  });

  readonly currentEncounterDocuments = computed(() => {
    const eid = this.currentEncounterId();
    if (!eid) return [];
    return this.filteredDocuments().filter(d => d.encounterId === eid);
  });

  readonly previousDocuments = computed(() => {
    const eid = this.currentEncounterId();
    if (!eid) return this.filteredDocuments();
    return this.filteredDocuments().filter(d => d.encounterId !== eid);
  });

  ngOnInit(): void {
    this.loadPatients();

    this.route.queryParams.subscribe((params) => {
      if (params['patientId']) {
        this.selectedPatientId.set(params['patientId']);
      }
      if (params['encounterId']) {
        this.currentEncounterId.set(params['encounterId']);
      }
      if (params['id']) {
        this.loadAndOpenDocument(params['id']);
      } else {
        this.loadDocuments();
      }
    });
  }

  loadPatients(): void {
    this.patientsService.search('', undefined, 0, 100).subscribe({
      next: (res) => {
        this.patients.set(res.content);
      },
      error: () => {}
    });
  }

  loadDocuments(): void {
    this.isLoading.set(true);
    const pid = this.selectedPatientId() || undefined;
    const eid = this.currentEncounterId() || undefined;

    this.documentsService.listDocuments(pid, eid).subscribe({
      next: (docs) => {
        this.documents.set(docs);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.show('Erro ao carregar documentos.');
      }
    });
  }

  loadAndOpenDocument(id: string): void {
    this.isLoading.set(true);
    this.documentsService.getById(id).subscribe({
      next: (doc) => {
        this.isLoading.set(false);
        if (doc.status === 'DRAFT' && this.auth.isDoctor()) {
          this.openEditorFor(doc);
        } else {
          this.openPreviewFor(doc);
        }
      },
      error: () => {
        this.isLoading.set(false);
        this.loadDocuments();
      }
    });
  }

  onPatientSelect(selection: PatientSummaryDto | string | null): void {
    if (!selection) {
      this.pickedFilterPatient.set(null);
      this.selectedPatientId.set('');
    } else if (typeof selection === 'string') {
      this.pickedFilterPatient.set(null);
      this.selectedPatientId.set(selection);
    } else {
      this.pickedFilterPatient.set(selection);
      this.selectedPatientId.set(selection.id);
    }
    this.loadDocuments();
  }

  clearFilters(): void {
    this.pickedFilterPatient.set(null);
    this.selectedPatientId.set('');
    this.filterType.set('all');
    this.filterStatus.set('all');
    this.filterFrom.set('');
    this.filterTo.set('');
    this.loadDocuments();
  }

  getTypeLabel(type: ClinicalDocumentType): string {
    return DOCUMENT_TYPE_LABELS[type] || type;
  }

  getPrescriptionBadgeLabel(doc: DocumentResponseDto): string {
    const meta = PRESCRIPTION_TYPE_META[doc.prescriptionType || 'SIMPLE'] || PRESCRIPTION_TYPE_META.SIMPLE;
    const copies = doc.copiesCount ?? meta.copiesCount;
    return copies === 2 ? `${meta.shortLabel} · 2 vias` : `${meta.shortLabel} · 1 via`;
  }

  getPrescriptionTone(doc: DocumentResponseDto): string {
    return (PRESCRIPTION_TYPE_META[doc.prescriptionType || 'SIMPLE'] || PRESCRIPTION_TYPE_META.SIMPLE).tone;
  }

  isPrescriptionExpired(doc: DocumentResponseDto): boolean {
    if (!doc.validUntil) return false;
    const todayIso = new Date().toISOString().slice(0, 10);
    return doc.validUntil < todayIso;
  }

  getStatusLabel(status: ClinicalDocumentStatus): string {
    return DOCUMENT_STATUS_LABELS[status] || status;
  }

  canCreateNewDocument(): boolean {
    return this.auth.isDoctor();
  }

  startNewDocument(): void {
    const encId = this.currentEncounterId() || '';
    this.editingEncounterId.set(encId);
    this.editingDocument.set(null);
    this.isEditing.set(true);
  }

  openEditorFor(doc: DocumentResponseDto): void {
    this.editingEncounterId.set(doc.encounterId || '');
    if (doc.patientId && !this.selectedPatientId()) {
      this.selectedPatientId.set(doc.patientId);
    }
    this.editingDocument.set(doc);
    this.isEditing.set(true);
    this.previewDocument.set(null);
  }

  openPreviewFor(doc: DocumentResponseDto): void {
    this.previewDocument.set(doc);
    this.isEditing.set(false);
  }

  closePreview(): void {
    this.previewDocument.set(null);
    this.loadDocuments();
  }

  closeEditor(): void {
    this.isEditing.set(false);
    this.editingDocument.set(null);
    this.loadDocuments();
  }

  onDocumentSaved(doc: DocumentResponseDto): void {
    this.isEditing.set(false);
    this.editingDocument.set(null);
    this.openPreviewFor(doc);
    this.loadDocuments();
  }

  onSplitDocumentsCreated(docs: DocumentResponseDto[]): void {
    this.isEditing.set(false);
    this.editingDocument.set(null);
    this.toast.show(`${docs.length} receituários salvos como rascunho no grupo de desmembramento.`);
    this.loadDocuments();
  }

  onDocumentDiscarded(): void {
    this.isEditing.set(false);
    this.editingDocument.set(null);
    this.loadDocuments();
  }

  onDocumentUpdated(doc: DocumentResponseDto): void {
    this.previewDocument.set(doc);
    this.loadDocuments();
  }

  onCreateCorrection(doc: DocumentResponseDto): void {
    this.previewDocument.set(null);
    this.editingEncounterId.set(doc.encounterId || '');
    if (doc.patientId && !this.selectedPatientId()) {
      this.selectedPatientId.set(doc.patientId);
    }
    // Cria novo rascunho com os dados do original
    this.editingDocument.set({
      ...doc,
      id: '',
      status: 'DRAFT',
      originalId: doc.id,
      version: 1,
      title: `${doc.title} (Retificado)`
    });
    this.isEditing.set(true);
  }
}
