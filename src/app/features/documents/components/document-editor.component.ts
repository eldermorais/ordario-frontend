import { Component, OnInit, computed, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DocumentsService } from '../services/documents.service';
import { PatientsService } from '../../patients/services/patients.service';
import { ToastService } from '../../../core/services/toast.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import {
  ClinicalDocumentType,
  DOCUMENT_TYPE_LABELS,
  DocumentCreateDto,
  DocumentDraftDto,
  DocumentItemDto,
  DocumentResponseDto,
  MedicineCatalogDto,
  Cid10Dto
} from '../../../models/document.models';
import { PatientSummaryDto } from '../../../models/patient.models';
import { formatLocalDate } from '../../../shared/utils/date-utils';
import { MedicineSearchAutocompleteComponent } from './medicine-search-autocomplete.component';
import { CidSearchAutocompleteComponent } from './cid-search-autocomplete.component';

@Component({
  selector: 'app-document-editor',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IconComponent, MedicineSearchAutocompleteComponent, CidSearchAutocompleteComponent],
  template: `
    <div class="document-entry">
      <div class="document-section-heading">
        <div>
          <h2>{{ documentToEdit() ? 'Editar Documento' : 'Novo Documento Clínico' }}</h2>
          <p class="time-muted">Elaboração manual. A conclusão tornará o documento imutável.</p>
        </div>
        <div class="heading-actions">
          <button type="button" class="button" (click)="cancel.emit()">
            Voltar
          </button>
        </div>
      </div>

      <form [formGroup]="docForm" class="panel-form" style="margin-top: 20px;">
        <!-- Seleção de Paciente quando avulso (sem atendimento vinculado) -->
        @if (!effectiveEncounterId) {
          <div style="margin-bottom: 20px; padding: 14px 18px; background: #f8fafc; border: 1px solid var(--line); border-radius: 8px;">
            <label class="field" for="doc-patient" style="margin: 0;">
              <span style="font-weight: 600; color: var(--ink); display: flex; align-items: center; gap: 6px;">
                👤 Paciente *
              </span>
              <select id="doc-patient" formControlName="patientId" style="margin-top: 6px; font-weight: 500;">
                <option value="">-- Selecione o paciente para este documento --</option>
                @for (pat of availablePatients(); track pat.id) {
                  <option [value]="pat.id">{{ pat.name }} {{ pat.cpf ? '(' + pat.cpf + ')' : '' }}</option>
                }
              </select>
            </label>
            @if (selectedPatientSummary) {
              <div style="margin-top: 8px; font-size: 12px; color: var(--muted);">
                Paciente: <strong>{{ selectedPatientSummary.name }}</strong>
                {{ selectedPatientSummary.dob ? ' · Nasc: ' + (selectedPatientSummary.dob | date:'dd/MM/yyyy') : '' }}
              </div>
            }
          </div>
        }

        <!-- Tipo e Data -->
        <div class="document-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
          <label class="field" for="doc-type">
            Tipo de Documento *
            <select id="doc-type" formControlName="type" (change)="onTypeChange()">
              <option value="PRESCRIPTION">Receita simples de demonstração</option>
              <option value="CERTIFICATE">Atestado de demonstração</option>
              <option value="EXAMS">Solicitação de exames</option>
            </select>
          </label>

          <label class="field" for="doc-date">
            Data do Documento *
            <input id="doc-date" type="date" formControlName="documentDate" />
          </label>
        </div>

        <!-- Título -->
        <label class="field" for="doc-title">
          Título do Documento *
          <input
            id="doc-title"
            type="text"
            formControlName="title"
            placeholder="Ex: Receita Médica, Atestado de Comparecimento..."
          />
        </label>

        <!-- Campos Específicos para Atestado -->
        @if (selectedType() === 'CERTIFICATE') {
          <div class="document-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
            <label class="field" for="doc-start-date">
              Data inicial do afastamento *
              <input id="doc-start-date" type="date" formControlName="startDate" />
            </label>

            <label class="field" for="doc-days">
              Quantidade de dias (1 a 365) *
              <input id="doc-days" type="number" min="1" max="365" formControlName="days" />
            </label>
          </div>

          <!-- Cálculo da data de retorno -->
          @if (returnDateSummary) {
            <div style="margin: 10px 0; padding: 10px 14px; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 6px; font-size: 13px; color: #065f46; font-weight: 500;">
              📅 {{ returnDateSummary }}
            </div>
          }

          <!-- Modelos Rápidos de Atestado -->
          <div style="margin: 14px 0;">
            <span style="display: block; font-size: 11px; font-weight: 600; text-transform: uppercase; color: var(--muted); margin-bottom: 6px;">
              Modelos Rápidos de Atestado:
            </span>
            <div style="display: flex; flex-wrap: wrap; gap: 8px;">
              <button type="button" class="button compact" (click)="applyCertificateTemplate('AFAS')">
                🛌 Afastamento / Repouso
              </button>
              <button type="button" class="button compact" (click)="applyCertificateTemplate('COMP')">
                ⏱️ Comparecimento
              </button>
              <button type="button" class="button compact" (click)="applyCertificateTemplate('APTI')">
                🏃 Aptidão Física / Laboral
              </button>
              <button type="button" class="button compact" (click)="applyCertificateTemplate('ACOM')">
                🤝 Acompanhante
              </button>
            </div>
          </div>

          <!-- Busca de CID-10 -->
          <div style="margin: 16px 0;">
            <label style="font-size: 13px; font-weight: 600; display: block; margin-bottom: 6px; color: var(--ink);">
              Diagnóstico / CID-10
            </label>
            <app-cid-search-autocomplete
              [selectedCidCode]="docForm.get('cidCode')?.value"
              [selectedCidDescription]="docForm.get('cidDescription')?.value"
              (cidSelected)="onCidSelected($event)"
              (cidCleared)="onCidCleared()"
            />
          </div>

          <!-- Consentimento CFM para impressão do CID -->
          @if (docForm.get('cidCode')?.value) {
            <div style="margin: 10px 0 16px; padding: 10px 14px; background: #f8fafc; border: 1px solid var(--line); border-radius: 6px;">
              <label style="display: flex; align-items: flex-start; gap: 8px; cursor: pointer; font-size: 13px; font-weight: 500; color: var(--ink);">
                <input type="checkbox" formControlName="showCidOnPrint" style="margin-top: 3px;" />
                <span>
                  <strong>Imprimir código CID no atestado</strong>
                  <small style="display: block; color: var(--muted); margin-top: 2px;">
                    Conforme Resoluções CFM nº 1.658/2002 e 1.851/2008, o diagnóstico no documento impresso exige autorização expressa do paciente.
                  </small>
                </span>
              </label>
            </div>
          }

          <label class="field" for="doc-text">
            Texto do atestado *
            <textarea
              id="doc-text"
              formControlName="text"
              rows="4"
              placeholder="Descreva o teor do atestado médico..."
            ></textarea>
          </label>

          <label class="field" for="doc-justification">
            Observações complementares (opcional)
            <textarea
              id="doc-justification"
              formControlName="justification"
              rows="2"
              placeholder="Informações adicionais para o empregador ou paciente..."
            ></textarea>
          </label>
        }

        <!-- Itens Posológicos / Exames Dinâmicos -->
        @if (selectedType() !== 'CERTIFICATE') {
          <fieldset class="patient-fieldset" style="margin-top: 24px;">
            <legend>
              {{ selectedType() === 'PRESCRIPTION' ? 'Itens da Receita (Medicamentos)' : 'Exames Solicitados' }}
            </legend>

            <div formArrayName="items" style="display: flex; flex-direction: column; gap: 16px;">
              @for (itemGroup of itemsFormArray.controls; track $index) {
                <div [formGroupName]="$index" class="document-item" style="border: 1px solid var(--line); border-radius: 8px; padding: 16px; background: #fff;">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                    <strong>Item {{ $index + 1 }}</strong>
                    <div style="display: flex; gap: 6px;">
                      <button
                        type="button"
                        class="button compact"
                        [disabled]="$index === 0"
                        (click)="moveItemUp($index)"
                      >
                        ↑ Mover para cima
                      </button>
                      <button
                        type="button"
                        class="button compact"
                        [disabled]="$index === itemsFormArray.length - 1"
                        (click)="moveItemDown($index)"
                      >
                        ↓ Mover para baixo
                      </button>
                      <button
                        type="button"
                        class="button compact danger"
                        [disabled]="itemsFormArray.length <= 1"
                        (click)="removeItem($index)"
                      >
                        Remover item
                      </button>
                    </div>
                  </div>

                  @if (selectedType() === 'PRESCRIPTION') {
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                      <div class="field" style="grid-column: span 2;">
                        <label>Medicamento *</label>
                        <app-medicine-search-autocomplete
                          [value]="itemGroup.get('name')?.value || ''"
                          placeholder="Ex: Paracetamol, Amoxicilina... (busca oficial Anvisa)"
                          (valueChange)="onMedicineNameChange($index, $event)"
                          (medicineSelected)="onMedicineSelected($index, $event)"
                        />
                      </div>
                      <label class="field">
                        Apresentação / Concentração *
                        <input type="text" formControlName="presentation" placeholder="Ex: 875mg + 125mg comprimidos" />
                      </label>
                      <label class="field">
                        Dose *
                        <input type="text" formControlName="dose" placeholder="Ex: 1 comprimido" />
                      </label>
                      <label class="field">
                        Via de administração *
                        <input type="text" formControlName="route" placeholder="Ex: Oral, Tópica, Inalatória" />
                      </label>
                      <label class="field">
                        Frequência *
                        <input type="text" formControlName="frequency" placeholder="Ex: De 12 em 12 horas" />
                      </label>
                      <label class="field">
                        Duração *
                        <input type="text" formControlName="duration" placeholder="Ex: Por 7 dias" />
                      </label>
                      <label class="field">
                        Quantidade *
                        <input type="text" formControlName="quantity" placeholder="Ex: 1 caixa com 14 comprimidos" />
                      </label>
                    </div>
                  } @else {
                    <label class="field">
                      Nome do exame *
                      <input type="text" formControlName="name" placeholder="Ex: Hemograma Completo, Glicemia em Jejum" />
                    </label>
                  }

                  <label class="field" style="margin-top: 10px;">
                    Orientações / Observações (opcional)
                    <textarea formControlName="notes" rows="2" placeholder="Instruções de uso, preparo em jejum..."></textarea>
                  </label>
                </div>
              }
            </div>

            <button
              type="button"
              class="button"
              (click)="addItem()"
              style="margin-top: 14px;"
            >
              <app-icon [name]="'plus'" [size]="16" />
              {{ selectedType() === 'PRESCRIPTION' ? 'Adicionar medicamento' : 'Adicionar exame' }}
            </button>
          </fieldset>

          @if (selectedType() === 'EXAMS') {
            <label class="field" style="margin-top: 20px;">
              Justificativa clínica (opcional)
              <textarea formControlName="justification" rows="2" placeholder="Indicação médica para os exames solicitados..."></textarea>
            </label>
          }
        }

        <!-- Ações do Rodapé -->
        <div class="document-editor-actions" style="margin-top: 24px; display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap;">
          <div style="display: flex; gap: 10px;">
            <button type="button" class="button" (click)="cancel.emit()">
              Voltar
            </button>
            @if (documentToEdit() && documentToEdit()?.status === 'DRAFT') {
              <button type="button" class="button danger" (click)="confirmDiscard()">
                Descartar rascunho
              </button>
            }
          </div>

          <div style="display: flex; gap: 10px;">
            <button
              type="button"
              class="button"
              [disabled]="isSubmitting()"
              (click)="saveDraft()"
            >
              Salvar rascunho
            </button>
            <button
              type="button"
              class="button primary"
              [disabled]="isSubmitting()"
              (click)="confirmComplete()"
            >
              @if (isSubmitting()) {
                Concluindo...
              } @else {
                Concluir documento
              }
            </button>
          </div>
        </div>
      </form>
    </div>
  `
})
export class DocumentEditorComponent implements OnInit {
  private readonly documentsService = inject(DocumentsService);
  private readonly patientsService = inject(PatientsService, { optional: true });
  private readonly toast = inject(ToastService);

  readonly encounterId = input<string>('');
  readonly patientId = input<string>('');
  readonly patients = input<PatientSummaryDto[]>([]);
  readonly documentToEdit = input<DocumentResponseDto | null>(null);
  readonly initialType = input<ClinicalDocumentType>('PRESCRIPTION');

  readonly internalPatients = signal<PatientSummaryDto[]>([]);

  readonly availablePatients = computed(() => {
    return this.patients().length > 0 ? this.patients() : this.internalPatients();
  });

  encounterIdValue: string = '';
  currentDocument: DocumentResponseDto | null = null;

  get effectiveEncounterId(): string {
    const eid = this.encounterId() || this.encounterIdValue || this.currentDocument?.encounterId || '';
    return eid === '00000000-0000-0000-0000-000000000000' ? '' : eid;
  }

  get effectivePatientId(): string {
    return this.patientId() || this.docForm.get('patientId')?.value || this.currentDocument?.patientId || this.documentToEdit()?.patientId || '';
  }

  get selectedPatientSummary(): PatientSummaryDto | null {
    const pid = this.effectivePatientId;
    if (!pid) return null;
    return this.availablePatients().find(p => p.id === pid) || null;
  }

  get effectiveDocument(): DocumentResponseDto | null {
    return this.currentDocument || this.documentToEdit();
  }

  readonly saved = output<DocumentResponseDto>();
  readonly cancel = output<void>();
  readonly discarded = output<void>();

  readonly isSubmitting = signal<boolean>(false);
  readonly selectedType = signal<ClinicalDocumentType>('PRESCRIPTION');

  readonly docForm = new FormGroup({
    patientId: new FormControl<string>(''),
    type: new FormControl<ClinicalDocumentType>('PRESCRIPTION', [Validators.required]),
    title: new FormControl(DOCUMENT_TYPE_LABELS['PRESCRIPTION'], [Validators.required]),
    documentDate: new FormControl(formatLocalDate(), [Validators.required]),
    startDate: new FormControl(formatLocalDate()),
    days: new FormControl<number>(1),
    text: new FormControl(''),
    justification: new FormControl(''),
    cidCode: new FormControl<string | null>(null),
    cidDescription: new FormControl<string | null>(null),
    showCidOnPrint: new FormControl<boolean>(false),
    items: new FormArray<FormGroup>([])
  });

  get itemsFormArray(): FormArray<FormGroup> {
    return this.docForm.get('items') as FormArray<FormGroup>;
  }

  get returnDateSummary(): string {
    const startDateStr = this.docForm.get('startDate')?.value;
    const days = Number(this.docForm.get('days')?.value) || 1;
    if (!startDateStr || this.selectedType() !== 'CERTIFICATE') return '';
    try {
      const parts = startDateStr.split('-');
      if (parts.length === 3) {
        const start = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        const end = new Date(start);
        end.setDate(end.getDate() + (days - 1));
        const returnDate = new Date(start);
        returnDate.setDate(returnDate.getDate() + days);

        const pad = (n: number) => (n < 10 ? '0' + n : n);
        const fmt = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
        return `Afastamento de ${fmt(start)} até ${fmt(end)} (${days} dia${days > 1 ? 's' : ''}) · Retorno ao trabalho em: ${fmt(returnDate)}`;
      }
    } catch {
      // fallback
    }
    return '';
  }

  constructor() {
    this.addItem();
    effect(() => {
      this.loadDocument(this.documentToEdit());
    });
    effect(() => {
      const pid = this.patientId();
      if (pid && !this.docForm.get('patientId')?.value) {
        this.docForm.patchValue({ patientId: pid });
      }
    });
  }

  ngOnInit(): void {
    if (this.patients().length === 0 && this.patientsService) {
      this.patientsService.search('', true, 0, 100).subscribe({
        next: (res) => {
          this.internalPatients.set(res.content || []);
        },
        error: () => {}
      });
    }
  }

  loadDocument(doc: DocumentResponseDto | null): void {
    this.currentDocument = doc;
    if (doc?.encounterId) {
      this.encounterIdValue = doc.encounterId;
    }

    if (doc) {
      this.selectedType.set(doc.type);
      this.docForm.patchValue({
        patientId: doc.patientId || this.patientId() || '',
        type: doc.type,
        title: doc.title,
        documentDate: doc.documentDate || formatLocalDate(),
        startDate: doc.startDate || formatLocalDate(),
        days: doc.days || 1,
        text: doc.text || '',
        justification: doc.justification || '',
        cidCode: doc.cidCode || null,
        cidDescription: doc.cidDescription || null,
        showCidOnPrint: doc.showCidOnPrint ?? false
      });

      this.itemsFormArray.clear();
      if (doc.items && doc.items.length > 0) {
        for (const item of doc.items) {
          this.addItem(item);
        }
      } else {
        this.addItem();
      }
    } else {
      const type = this.initialType() || 'PRESCRIPTION';
      this.selectedType.set(type);
      this.docForm.patchValue({
        patientId: this.patientId() || '',
        type: type,
        title: DOCUMENT_TYPE_LABELS[type] || 'Documento Clínico',
        documentDate: formatLocalDate(),
        startDate: formatLocalDate(),
        days: 1,
        cidCode: null,
        cidDescription: null,
        showCidOnPrint: false
      });
      this.itemsFormArray.clear();
      if (type !== 'CERTIFICATE') {
        this.addItem();
      } else {
        this.applyCertificateTemplate('AFAS');
      }
    }
  }

  onTypeChange(): void {
    const type = this.docForm.get('type')?.value || 'PRESCRIPTION';
    this.selectedType.set(type);
    const defaultTitle = DOCUMENT_TYPE_LABELS[type] || 'Documento Clínico';
    this.docForm.patchValue({ title: defaultTitle });

    if (type === 'CERTIFICATE') {
      this.itemsFormArray.clear();
    } else if (this.itemsFormArray.length === 0) {
      this.addItem();
    }
  }

  addItem(initial?: DocumentItemDto): void {
    const group = new FormGroup({
      name: new FormControl(initial?.name || initial?.title || '', [Validators.required]),
      presentation: new FormControl(initial?.presentation || ''),
      dose: new FormControl(initial?.dose || initial?.dosage || ''),
      route: new FormControl(initial?.route || 'Oral'),
      frequency: new FormControl(initial?.frequency || ''),
      duration: new FormControl(initial?.duration || ''),
      quantity: new FormControl(initial?.quantity || ''),
      notes: new FormControl(initial?.notes || initial?.instructions || '')
    });
    this.itemsFormArray.push(group);
  }

  removeItem(index: number): void {
    if (confirm('Remover este item do documento?')) {
      this.itemsFormArray.removeAt(index);
    }
  }

  moveItemUp(index: number): void {
    if (index > 0) {
      const current = this.itemsFormArray.at(index);
      this.itemsFormArray.removeAt(index);
      this.itemsFormArray.insert(index - 1, current);
    }
  }

  moveItemDown(index: number): void {
    if (index < this.itemsFormArray.length - 1) {
      const current = this.itemsFormArray.at(index);
      this.itemsFormArray.removeAt(index);
      this.itemsFormArray.insert(index + 1, current);
    }
  }

  onMedicineNameChange(index: number, name: string): void {
    const item = this.itemsFormArray.at(index);
    if (item) {
      item.patchValue({ name });
      item.markAsDirty();
    }
  }

  onMedicineSelected(index: number, medicine: MedicineCatalogDto): void {
    const item = this.itemsFormArray.at(index);
    if (item) {
      item.patchValue({
        name: medicine.name,
        presentation: medicine.presentation || item.get('presentation')?.value,
        route: medicine.defaultRoute || item.get('route')?.value || 'Oral'
      });
      item.markAsDirty();
      this.toast.show(`Medicamento selecionado: ${medicine.name}`);
    }
  }

  applyCertificateTemplate(template: 'AFAS' | 'COMP' | 'APTI' | 'ACOM'): void {
    const days = Number(this.docForm.get('days')?.value) || 1;
    switch (template) {
      case 'AFAS':
        this.docForm.patchValue({
          title: 'Atestado Médico de Afastamento',
          text: `Atesto para os devidos fins que o(a) paciente esteve sob meus cuidados profissionais nesta data, necessitando de ${days} dia(s) de repouso e afastamento de suas atividades laborais/escolares a contar desta data.`
        });
        this.toast.show('Modelo de Afastamento aplicado.');
        break;

      case 'COMP':
        this.docForm.patchValue({
          title: 'Declaração de Comparecimento',
          days: 1,
          text: 'Declaro para os devidos fins que o(a) paciente compareceu a esta unidade de saúde nesta data para realização de consulta médica e procedimentos ambulatoriais.'
        });
        this.toast.show('Modelo de Comparecimento aplicado.');
        break;

      case 'APTI':
        this.docForm.patchValue({
          title: 'Atestado de Aptidão Física',
          days: 1,
          text: 'Atesto para os devidos fins que examinei clinicamente o(a) paciente nesta data e o(a) considero APTO(A) para a prática de atividades físicas e esportivas / admissão laboral.'
        });
        this.toast.show('Modelo de Aptidão Física aplicado.');
        break;

      case 'ACOM':
        this.docForm.patchValue({
          title: 'Atestado de Acompanhante',
          days: 1,
          text: 'Declaro para os devidos fins que o(a) acompanhante esteve presente prestando assistência ao(à) paciente durante atendimento médico nesta data.'
        });
        this.toast.show('Modelo de Acompanhante aplicado.');
        break;
    }
  }

  onCidSelected(cid: Cid10Dto): void {
    this.docForm.patchValue({
      cidCode: cid.code,
      cidDescription: cid.description
    });
    this.toast.show(`CID-10 selecionado: ${cid.code} - ${cid.description}`);
  }

  onCidCleared(): void {
    this.docForm.patchValue({
      cidCode: null,
      cidDescription: null,
      showCidOnPrint: false
    });
  }

  private buildDraftPayload(version: number): DocumentDraftDto {
    const f = this.docForm.getRawValue();
    const type = f.type!;

    const items: DocumentItemDto[] = type !== 'CERTIFICATE'
      ? f.items?.map((it: any, idx: number) => ({
          itemOrder: idx + 1,
          name: it.name?.trim() || '',
          presentation: it.presentation?.trim() || undefined,
          dose: it.dose?.trim() || undefined,
          route: it.route?.trim() || undefined,
          frequency: it.frequency?.trim() || undefined,
          duration: it.duration?.trim() || undefined,
          quantity: it.quantity?.trim() || undefined,
          notes: it.notes?.trim() || undefined
        })) || []
      : [];

    return {
      version,
      title: f.title?.trim() || 'Documento',
      documentDate: f.documentDate || formatLocalDate(),
      startDate: type === 'CERTIFICATE' ? (f.startDate || null) : null,
      days: type === 'CERTIFICATE' ? Number(f.days) : null,
      text: type === 'CERTIFICATE' ? (f.text?.trim() || null) : null,
      justification: f.justification?.trim() || null,
      cidCode: type === 'CERTIFICATE' ? (f.cidCode || null) : null,
      cidDescription: type === 'CERTIFICATE' ? (f.cidDescription || null) : null,
      showCidOnPrint: type === 'CERTIFICATE' ? Boolean(f.showCidOnPrint) : false,
      items
    };
  }

  saveDraft(): void {
    const f = this.docForm.getRawValue();
    if (!f.title?.trim()) {
      this.toast.show('Informe um título para o documento.');
      return;
    }

    const hasEncounter = Boolean(this.effectiveEncounterId && this.effectiveEncounterId !== '00000000-0000-0000-0000-000000000000');
    if (!hasEncounter && !this.effectivePatientId) {
      this.toast.show('Selecione um paciente para o documento.');
      return;
    }

    this.isSubmitting.set(true);
    const doc = this.effectiveDocument;

    if (doc) {
      const payload = this.buildDraftPayload(doc.version);
      this.documentsService.updateDraft(doc.id, payload).subscribe({
        next: (updated) => {
          this.isSubmitting.set(false);
          this.toast.show('Rascunho salvo com sucesso.');
          this.saved.emit(updated);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.toast.show(err.error?.detail || 'Erro ao salvar rascunho.');
        }
      });
    } else {
      const draftPayload = this.buildDraftPayload(0);
      const createDto: DocumentCreateDto = {
        patientId: this.effectivePatientId || undefined,
        encounterId: hasEncounter ? this.effectiveEncounterId : undefined,
        type: f.type!,
        originalDocumentId: this.documentToEdit()?.originalId || undefined,
        title: draftPayload.title,
        documentDate: draftPayload.documentDate,
        startDate: draftPayload.startDate,
        days: draftPayload.days,
        text: draftPayload.text,
        justification: draftPayload.justification,
        cidCode: draftPayload.cidCode,
        cidDescription: draftPayload.cidDescription,
        showCidOnPrint: draftPayload.showCidOnPrint,
        items: draftPayload.items
      };
      this.documentsService.create(hasEncounter ? this.effectiveEncounterId : null, createDto).subscribe({
        next: (created) => {
          this.isSubmitting.set(false);
          this.toast.show('Rascunho criado com sucesso.');
          this.saved.emit(created);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.toast.show(err.error?.detail || 'Erro ao criar documento.');
        }
      });
    }
  }

  confirmComplete(): void {
    const f = this.docForm.getRawValue();
    if (!f.title?.trim()) {
      this.toast.show('Informe um título para o documento.');
      return;
    }

    const hasEncounter = Boolean(this.effectiveEncounterId && this.effectiveEncounterId !== '00000000-0000-0000-0000-000000000000');
    if (!hasEncounter && !this.effectivePatientId) {
      this.toast.show('Selecione um paciente para emitir o documento.');
      return;
    }

    if (this.selectedType() === 'CERTIFICATE') {
      if (!f.text?.trim()) {
        this.toast.show('Preencha o texto do atestado.');
        return;
      }
      if (!f.days || f.days < 1 || f.days > 365) {
        this.toast.show('Informe a quantidade de dias entre 1 e 365.');
        return;
      }
    } else {
      const items = f.items || [];
      if (items.length === 0 || !items.some((it: any) => it.name?.trim())) {
        this.toast.show('Adicione ao menos um item válido.');
        return;
      }
    }

    if (!confirm('Concluir e emitir documento oficialmente? Após a conclusão o conteúdo ficará imutável.')) {
      return;
    }

    this.isSubmitting.set(true);
    const doc = this.effectiveDocument;

    if (doc) {
      const payload = this.buildDraftPayload(doc.version);
      this.documentsService.updateDraft(doc.id, payload).subscribe({
        next: (draftSaved) => {
          this.documentsService.complete(draftSaved.id, { version: draftSaved.version }).subscribe({
            next: (completed) => {
              this.isSubmitting.set(false);
              this.toast.show('Documento concluído com sucesso!');
              this.saved.emit(completed);
            },
            error: (err) => {
              this.isSubmitting.set(false);
              this.toast.show(err.error?.detail || 'Erro ao concluir documento.');
            }
          });
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.toast.show(err.error?.detail || 'Erro ao salvar rascunho.');
        }
      });
    } else {
      const draftPayload = this.buildDraftPayload(0);
      const createDto: DocumentCreateDto = {
        patientId: this.effectivePatientId || undefined,
        encounterId: hasEncounter ? this.effectiveEncounterId : undefined,
        type: f.type!,
        originalDocumentId: this.documentToEdit()?.originalId || undefined,
        title: draftPayload.title,
        documentDate: draftPayload.documentDate,
        startDate: draftPayload.startDate,
        days: draftPayload.days,
        text: draftPayload.text,
        justification: draftPayload.justification,
        cidCode: draftPayload.cidCode,
        cidDescription: draftPayload.cidDescription,
        showCidOnPrint: draftPayload.showCidOnPrint,
        items: draftPayload.items
      };
      this.documentsService.create(hasEncounter ? this.effectiveEncounterId : null, createDto).subscribe({
        next: (created) => {
          this.documentsService.complete(created.id, { version: created.version }).subscribe({
            next: (completed) => {
              this.isSubmitting.set(false);
              this.toast.show('Documento concluído com sucesso!');
              this.saved.emit(completed);
            },
            error: (err) => {
              this.isSubmitting.set(false);
              this.toast.show(err.error?.detail || 'Erro ao concluir documento.');
            }
          });
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.toast.show(err.error?.detail || 'Erro ao criar documento.');
        }
      });
    }
  }

  confirmDiscard(): void {
    const doc = this.effectiveDocument;
    if (!doc) return;

    if (confirm('Descartar este rascunho? Alterações não salvas serão perdidas e o rascunho ficará arquivado.')) {
      this.isSubmitting.set(true);
      this.documentsService.discard(doc.id, doc.version).subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.toast.show('Rascunho descartado.');
          this.discarded.emit();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.toast.show(err.error?.detail || 'Erro ao descartar rascunho.');
        }
      });
    }
  }
}
