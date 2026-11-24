import {
  Component,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormArray,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { Subscription } from 'rxjs';
import { DocumentsService } from '../services/documents.service';
import { PatientsService } from '../../patients/services/patients.service';
import { ClinicalService } from '../../clinical/services/clinical.service';
import { PrescriptionFavoritesService } from '../services/prescription-favorites.service';
import { AuthService } from '../../../core/auth/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { CpfPipe } from '../../../shared/pipes/cpf.pipe';
import { PatientSearchAutocompleteComponent } from '../../../shared/components/patient-search-autocomplete/patient-search-autocomplete.component';
import {
  Cid10Dto,
  ClinicalDocumentType,
  DOCUMENT_TYPE_LABELS,
  DocumentCreateDto,
  DocumentDraftDto,
  DocumentItemDto,
  DocumentResponseDto,
  MedicineCatalogDto,
  PrescriptionFavoriteItemDto,
  PrescriptionTemplateDto
} from '../../../models/document.models';
import { AllergyDto } from '../../../models/medical.models';
import { PatientSummaryDto } from '../../../models/patient.models';
import { formatLocalDate } from '../../../shared/utils/date-utils';
import { MedicineSearchAutocompleteComponent } from './medicine-search-autocomplete.component';
import { CidSearchAutocompleteComponent } from './cid-search-autocomplete.component';

interface ItemRuntimeMeta {
  uid: string;
  activeIngredient?: string;
}

interface PreviewRouteGroup {
  route: string;
  items: Array<{
    order: number;
    name: string;
    presentation?: string;
    quantity?: string;
    posology: string;
  }>;
}

const ALLERGY_SYNONYM_GROUPS: string[][] = [
  ['penicilina', 'amoxicilina', 'ampicilina', 'clavulanato', 'benzetacil', 'benzilpenicilina', 'oxacilina', 'piperacilina'],
  ['aine', 'antiinflamatorio', 'anti-inflamatorio', 'ibuprofeno', 'nimesulida', 'diclofenaco', 'cetoprofeno', 'naproxeno', 'meloxicam', 'piroxicam', 'cetorolaco'],
  ['dipirona', 'metamizol', 'novalgina', 'dorflex', 'neosaldina'],
  ['sulfa', 'sulfametoxazol', 'trimetoprima', 'bactrim', 'sulfadiazina'],
  ['aas', 'aspirina', 'acido acetilsalicilico', 'salicilato'],
  ['cefalosporina', 'cefalexina', 'cefadroxila', 'ceftriaxona', 'cefuroxima', 'cefaclor'],
  ['macrolideo', 'azitromicina', 'claritromicina', 'eritromicina'],
  ['paracetamol', 'acetaminofeno', 'tylenol']
];

const ALLERGY_STOPWORDS = new Set([
  'alergia',
  'alergico',
  'alergica',
  'alergias',
  'medicamento',
  'medicamentos',
  'reacao',
  'grave',
  'moderada',
  'leve',
  'paciente',
  'relata',
  'referida',
  'conhecida',
  'possivel'
]);

@Component({
  selector: 'app-document-editor',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    IconComponent,
    CpfPipe,
    MedicineSearchAutocompleteComponent,
    CidSearchAutocompleteComponent,
    PatientSearchAutocompleteComponent
  ],
  template: `
    <div class="rx-editor-shell">
      <div class="document-section-heading">
        <div>
          <h2>{{ documentToEdit() ? 'Editar Documento Clínico' : 'Novo Documento Clínico' }}</h2>
          <p class="time-muted">
            @if (selectedType() === 'PRESCRIPTION') {
              Busque medicamentos, aplique modelos ou ajuste posologia em 1 clique com prévia A4 em tempo real.
            } @else {
              Elaboração manual. A conclusão tornará o documento imutável.
            }
          </p>
        </div>
        <div class="heading-actions">
          <button type="button" class="button" (click)="cancel.emit()">
            Voltar
          </button>
        </div>
      </div>

      <form [formGroup]="docForm">
        <!-- Tipo segmentado, Título e Data -->
        <div class="rx-topbar-grid">
          <div class="rx-type-switcher">
            <span>Tipo de documento</span>
            <div class="segmented" role="tablist" aria-label="Tipo de documento">
              <button
                type="button"
                role="tab"
                [class.selected]="selectedType() === 'PRESCRIPTION'"
                [attr.aria-selected]="selectedType() === 'PRESCRIPTION'"
                [disabled]="isTypeLocked()"
                (click)="selectDocumentType('PRESCRIPTION')"
              >
                Receita
              </button>
              <button
                type="button"
                role="tab"
                [class.selected]="selectedType() === 'CERTIFICATE'"
                [attr.aria-selected]="selectedType() === 'CERTIFICATE'"
                [disabled]="isTypeLocked()"
                (click)="selectDocumentType('CERTIFICATE')"
              >
                Atestado
              </button>
              <button
                type="button"
                role="tab"
                [class.selected]="selectedType() === 'EXAMS'"
                [attr.aria-selected]="selectedType() === 'EXAMS'"
                [disabled]="isTypeLocked()"
                (click)="selectDocumentType('EXAMS')"
              >
                Exames
              </button>
            </div>
          </div>

          <label class="field" for="doc-title">
            Título do documento *
            <input
              id="doc-title"
              type="text"
              formControlName="title"
              placeholder="Ex: Receita Médica, Atestado..."
            />
          </label>

          <label class="field" for="doc-date">
            Data *
            <input id="doc-date" type="date" formControlName="documentDate" />
          </label>
        </div>

        <!-- Faixa de Contexto do Paciente + Alergias + Repetir Última -->
        <section class="rx-context-bar" aria-label="Contexto do paciente e alergias">
          <div class="rx-context-main">
            @if (!effectiveEncounterId) {
              <label class="field rx-patient-field" for="doc-patient">
                Paciente *
                <app-patient-search-autocomplete
                  inputId="doc-patient"
                  [selectedPatientId]="docForm.get('patientId')?.value || ''"
                  [selectedPatient]="selectedPatientSummary"
                  [initialName]="effectiveDocument?.patientName || ''"
                  [activeOnly]="true"
                  placeholder="Buscar paciente por nome ou CPF..."
                  (patientSelected)="onPatientPicked($event)"
                />
              </label>
            } @else {
              <div class="rx-patient-field">
                <strong style="font-size: 14px; color: var(--ink);">
                  Paciente: {{ displayPatientName() }}
                </strong>
                @if (displayPatientMeta()) {
                  <div class="rx-patient-meta">{{ displayPatientMeta() }}</div>
                }
              </div>
            }

            <div class="rx-context-actions">
              @if (selectedType() === 'PRESCRIPTION' && previousPrescription(); as prevRx) {
                <button
                  type="button"
                  id="rx-repeat-last-btn"
                  class="button compact"
                  (click)="repeatLastPrescription(prevRx)"
                >
                  <app-icon [name]="'copy'" [size]="15" />
                  Repetir última receita ({{ prevRx.documentDate | date:'dd/MM/yyyy' }})
                </button>
              }

              @if (selectedType() === 'PRESCRIPTION') {
                <button
                  type="button"
                  class="button compact rx-preview-toggle"
                  (click)="showMobilePreview.set(!showMobilePreview())"
                >
                  <app-icon [name]="showMobilePreview() ? 'eye-off' : 'eye'" [size]="15" />
                  {{ showMobilePreview() ? 'Ocultar prévia A4' : 'Ver prévia A4' }}
                </button>
              }
            </div>
          </div>

          @if (!effectiveEncounterId && selectedPatientSummary) {
            <div class="rx-patient-meta">
              Selecionado: <strong>{{ selectedPatientSummary.socialName || selectedPatientSummary.name }}</strong>
              @if (selectedPatientSummary.cpf) {
                · CPF: {{ selectedPatientSummary.cpf | cpf }}
              }
              @if (selectedPatientSummary.dob) {
                · Nasc.: {{ selectedPatientSummary.dob | date:'dd/MM/yyyy' }}
              }
            </div>
          }

          @if (effectivePatientId) {
            <div class="allergy-banner" [class.registered]="activeAllergyTexts().length > 0">
              <app-icon [name]="activeAllergyTexts().length > 0 ? 'alert' : 'info'" [size]="17" />
              <div>
                <strong>Alergias: {{ allergyBannerSummary() }}</strong>
                @if (activeAllergyTexts().length === 0) {
                  <small>Ausência de registro não substitui confirmação verbal antes da prescrição.</small>
                }
              </div>
            </div>
          }
        </section>

        <!-- ==================== EDITOR DE RECEITA (SPLIT-VIEW) ==================== -->
        @if (selectedType() === 'PRESCRIPTION') {
          <div class="rx-workspace">
            <!-- Coluna Esquerda: Favoritos, Busca Hero e Cartões Inteligentes -->
            <div class="rx-editor-col">

              <!-- Receitas Favoritas e Itens Favoritos -->
              <section class="rx-favorites-box" aria-label="Favoritos do médico">
                <div class="rx-fav-section">
                  <div class="rx-fav-label">
                    <span>Minhas receitas salvas (modelos)</span>
                    @if (validPrescriptionCount() > 0) {
                      <button
                        type="button"
                        class="text-btn"
                        style="margin: 0; font-weight: 600;"
                        (click)="openSaveTemplateModal()"
                      >
                        + Salvar receita atual como modelo
                      </button>
                    }
                  </div>
                  @if (templates().length > 0) {
                    <div class="rx-fav-list">
                      @for (tpl of templates(); track tpl.id) {
                        <div class="rx-fav-chip">
                          <button
                            type="button"
                            class="rx-fav-apply"
                            (click)="applyPrescriptionTemplate(tpl)"
                          >
                            <app-icon [name]="'star'" [size]="13" />
                            <span>{{ tpl.name }}</span>
                            <small>({{ tpl.items.length }})</small>
                          </button>
                          <button
                            type="button"
                            class="rx-fav-del"
                            [attr.aria-label]="'Excluir modelo ' + tpl.name"
                            title="Excluir modelo"
                            (click)="deletePrescriptionTemplate(tpl, $event)"
                          >
                            <app-icon [name]="'close'" [size]="12" />
                          </button>
                        </div>
                      }
                    </div>
                  } @else {
                    <p class="rx-fav-empty">
                      Nenhuma receita salva ainda. Monte uma prescrição abaixo e clique em <strong>Salvar receita como modelo</strong> para reutilizar em outros pacientes.
                    </p>
                  }
                </div>

                <div class="rx-fav-section">
                  <div class="rx-fav-label">
                    <span>Meus itens favoritos (1 clique para inserir na receita)</span>
                  </div>
                  @if (favoriteItems().length > 0) {
                    <div class="rx-fav-list">
                      @for (fav of favoriteItems(); track fav.id) {
                        <div class="rx-fav-chip">
                          <button
                            type="button"
                            class="rx-fav-apply"
                            (click)="applyFavoriteItem(fav)"
                          >
                            <app-icon [name]="'plus'" [size]="13" />
                            <span>{{ fav.label || fav.name }}</span>
                            @if (fav.frequency) {
                              <small>· {{ fav.frequency }}</small>
                            }
                          </button>
                          <button
                            type="button"
                            class="rx-fav-del"
                            [attr.aria-label]="'Excluir item favorito ' + (fav.label || fav.name)"
                            title="Excluir item favorito"
                            (click)="deleteFavoriteItem(fav, $event)"
                          >
                            <app-icon [name]="'close'" [size]="12" />
                          </button>
                        </div>
                      }
                    </div>
                  } @else {
                    <p class="rx-fav-empty">
                      Salve medicamentos com sua posologia preferida clicando em <strong>Salvar item</strong> dentro de qualquer card abaixo.
                    </p>
                  }
                </div>
              </section>

              <!-- Busca Hero Anvisa -->
              <section class="rx-hero-search" aria-label="Adicionar medicamento">
                <div class="rx-hero-header">
                  <strong>Adicionar medicamento à receita</strong>
                  <small>Busca oficial Anvisa · pressione Enter para fórmula livre</small>
                </div>

                <app-medicine-search-autocomplete
                  placeholder="Digite o nome comercial ou princípio ativo (ex: Paracetamol, Amoxicilina)..."
                  [clearOnSelect]="true"
                  (medicineSelected)="onHeroMedicineSelected($event)"
                  (customTermSubmitted)="onHeroCustomMedicine($event)"
                />

                <div class="rx-hero-footer">
                  <span>Ou adicione manualmente caso prefira preencher em branco:</span>
                  <button
                    type="button"
                    class="button compact"
                    (click)="addBlankPrescriptionItem()"
                  >
                    <app-icon [name]="'plus'" [size]="14" />
                    Item manual em branco
                  </button>
                </div>
              </section>

              <!-- Cartões de Medicamentos da Receita -->
              <div formArrayName="items" style="display: flex; flex-direction: column; gap: 14px;">
                @if (itemsFormArray.length === 0) {
                  <div class="rx-items-empty">
                    Nenhum medicamento adicionado nesta receita ainda. Use a busca acima, clique em um item favorito ou aplique um modelo salvo.
                  </div>
                }

                @for (itemGroup of itemsFormArray.controls; track getItemUid(itemGroup); let itemIdx = $index) {
                  @let itemUid = getItemUid(itemGroup);
                  @let allergyConflict = getItemAllergyConflict(itemGroup);
                  @let isAcknowledged = isAllergyAcknowledged(itemUid);
                  @let isExpanded = isItemFineTuneOpen(itemUid);

                  <article
                    [formGroupName]="itemIdx"
                    class="rx-item-card"
                    [class.has-allergy]="!!allergyConflict && !isAcknowledged"
                  >
                    <div class="rx-item-head">
                      <div class="rx-item-title">
                        <span class="rx-item-num">{{ itemIdx + 1 }}</span>
                        <div>
                          <strong>{{ itemGroup.get('name')?.value?.trim() || 'Novo medicamento' }}</strong>
                          @if (itemGroup.get('presentation')?.value?.trim()) {
                            <span class="rx-item-pres"> — {{ itemGroup.get('presentation')?.value }}</span>
                          }
                        </div>
                        @if (itemGroup.get('route')?.value?.trim()) {
                          <span class="rx-route-tag">{{ itemGroup.get('route')?.value }}</span>
                        }
                      </div>

                      <div class="rx-item-controls">
                        <button
                          type="button"
                          class="button compact"
                          [disabled]="itemIdx === 0"
                          title="Mover para cima"
                          (click)="moveItemUp(itemIdx)"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          class="button compact"
                          [disabled]="itemIdx === itemsFormArray.length - 1"
                          title="Mover para baixo"
                          (click)="moveItemDown(itemIdx)"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          class="button compact"
                          [disabled]="!itemGroup.get('name')?.value?.trim() || savingFavoriteUid() === itemUid"
                          (click)="saveItemAsFavorite(itemIdx)"
                        >
                          <app-icon [name]="'star'" [size]="13" />
                          {{ savingFavoriteUid() === itemUid ? 'Salvando...' : 'Salvar item' }}
                        </button>
                        <button
                          type="button"
                          class="button compact danger"
                          (click)="removeItem(itemIdx)"
                        >
                          Remover
                        </button>
                      </div>
                    </div>

                    @if (allergyConflict; as conflictText) {
                      <div class="rx-allergy-alert" role="alert">
                        <div>
                          <strong>Possível conflito de alergia ({{ conflictText }}).</strong>
                          @if (isAcknowledged) {
                            <span style="margin-left: 6px; color: var(--muted);">(Mantido sob critério médico)</span>
                          }
                        </div>
                        <div class="rx-allergy-alert-actions">
                          <button
                            type="button"
                            class="button compact danger"
                            (click)="removeItemImmediate(itemIdx)"
                          >
                            Remover item
                          </button>
                          @if (!isAcknowledged) {
                            <button
                              type="button"
                              class="button compact"
                              (click)="acknowledgeAllergy(itemUid)"
                            >
                              Manter sob critério médico
                            </button>
                          }
                        </div>
                      </div>
                    }

                    <!-- Frase Posológica Automática -->
                    <div class="rx-posology-summary">
                      <span>Posologia:</span>
                      {{ formatItemPosology(itemGroup.getRawValue()) }}
                    </div>

                    <!-- Chips de 1 clique -->
                    <div class="rx-chip-rows">
                      <div class="rx-chip-row">
                        <span>Frequência:</span>
                        @for (opt of frequencyOptions; track opt.value) {
                          <button
                            type="button"
                            class="rx-chip"
                            [class.active]="itemGroup.get('frequency')?.value === opt.value"
                            (click)="applyChipValue(itemIdx, 'frequency', opt.value)"
                          >
                            {{ opt.label }}
                          </button>
                        }
                      </div>

                      <div class="rx-chip-row">
                        <span>Duração:</span>
                        @for (opt of durationOptions; track opt.value) {
                          <button
                            type="button"
                            class="rx-chip"
                            [class.active]="itemGroup.get('duration')?.value === opt.value"
                            (click)="applyChipValue(itemIdx, 'duration', opt.value)"
                          >
                            {{ opt.label }}
                          </button>
                        }
                      </div>

                      <div class="rx-item-actions-bar">
                        <div class="rx-chip-row">
                          <span>Quantidade:</span>
                          @for (opt of quantityOptions; track opt) {
                            <button
                              type="button"
                              class="rx-chip"
                              [class.active]="itemGroup.get('quantity')?.value === opt"
                              (click)="applyChipValue(itemIdx, 'quantity', opt)"
                            >
                              {{ opt }}
                            </button>
                          }
                        </div>

                        <button
                          type="button"
                          class="text-btn"
                          style="margin: 0; font-weight: 600;"
                          (click)="toggleFineTune(itemUid)"
                        >
                          {{ isExpanded ? 'Ocultar ajuste fino' : 'Ajuste fino / campos completos' }}
                        </button>
                      </div>
                    </div>

                    <!-- Campos completos (recolhível) -->
                    @if (isExpanded) {
                      <div class="rx-fine-tune">
                        <div class="document-grid" style="gap: 12px;">
                          <div class="field" style="grid-column: 1 / -1; margin-bottom: 4px;">
                            <label>Medicamento *</label>
                            <app-medicine-search-autocomplete
                              [value]="itemGroup.get('name')?.value || ''"
                              placeholder="Ex: Paracetamol, Amoxicilina..."
                              (valueChange)="onMedicineNameChange(itemIdx, $event)"
                              (medicineSelected)="onMedicineSelected(itemIdx, $event)"
                            />
                          </div>
                          <label class="field" style="margin-bottom: 4px;">
                            Apresentação / Concentração
                            <input type="text" formControlName="presentation" placeholder="Ex: 750mg comprimido" />
                          </label>
                          <label class="field" style="margin-bottom: 4px;">
                            Dose
                            <input type="text" formControlName="dose" placeholder="Ex: 1 comprimido" />
                          </label>
                          <label class="field" style="margin-bottom: 4px;">
                            Via de administração
                            <input type="text" formControlName="route" placeholder="Ex: Oral, Nasal, Tópica" />
                          </label>
                          <label class="field" style="margin-bottom: 4px;">
                            Frequência
                            <input type="text" formControlName="frequency" placeholder="Ex: De 8 em 8 horas" />
                          </label>
                          <label class="field" style="margin-bottom: 4px;">
                            Duração
                            <input type="text" formControlName="duration" placeholder="Ex: Por 7 dias" />
                          </label>
                          <label class="field" style="margin-bottom: 4px;">
                            Quantidade exata
                            <input type="text" formControlName="quantity" placeholder="Ex: 1 caixa com 20 cp" />
                          </label>
                        </div>

                        <label class="field" style="margin-top: 8px; margin-bottom: 0;">
                          Orientações específicas do medicamento (opcional)
                          <textarea
                            formControlName="notes"
                            rows="2"
                            placeholder="Ex: Tomar após as refeições..."
                          ></textarea>
                        </label>
                      </div>
                    }
                  </article>
                }
              </div>

              <!-- Orientações gerais da receita -->
              <section class="rx-general-notes">
                <label class="field" for="doc-rx-general-notes">
                  Orientações gerais da receita (opcional)
                  <div class="rx-note-chips">
                    @for (note of quickGeneralNotes; track note.label) {
                      <button
                        type="button"
                        class="rx-chip"
                        (click)="appendGeneralNote(note.text)"
                      >
                        + {{ note.label }}
                      </button>
                    }
                  </div>
                  <textarea
                    id="doc-rx-general-notes"
                    formControlName="justification"
                    rows="2"
                    placeholder="Ex: Retornar ao serviço em caso de sinais de alarme..."
                  ></textarea>
                </label>
              </section>
            </div>

            <!-- Coluna Direita: Prévia A4 em Tempo Real -->
            <aside class="rx-preview-panel" [class.mobile-hidden]="!showMobilePreview()" aria-label="Prévia da receita em A4">
              <div class="rx-preview-bar">
                <span>Prévia ao vivo (Folha A4)</span>
              </div>

              <div class="rx-a4-sheet">
                <div>
                  <div class="rx-a4-head">
                    <div>
                      <strong>{{ effectiveDocument?.clinicName || 'AppClin Clínica Médica' }}</strong>
                      <small>{{ effectiveDocument?.unitName || 'Receituário Médico Digital' }}</small>
                    </div>
                    <div style="text-align: right;">
                      <strong style="font-size: 12px;">{{ docForm.get('title')?.value || 'Receita Médica' }}</strong>
                      <small>{{ (docForm.get('documentDate')?.value | date:'dd/MM/yyyy') || '' }}</small>
                    </div>
                  </div>

                  <div class="rx-a4-patient">
                    <span>
                      <strong>Paciente:</strong>
                      {{ displayPatientName() || 'Selecione um paciente' }}
                    </span>
                    @if (selectedPatientSummary?.cpf) {
                      <span>CPF: {{ selectedPatientSummary!.cpf | cpf }}</span>
                    }
                  </div>

                  @if (rxPreviewGroups().length === 0) {
                    <p style="text-align: center; color: var(--muted); font-style: italic; padding: 48px 12px;">
                      Os medicamentos inseridos aparecerão aqui organizados por via de administração conforme você preenche à esquerda.
                    </p>
                  } @else {
                    @for (group of rxPreviewGroups(); track group.route) {
                      <div class="rx-a4-route-group">
                        <div class="rx-a4-route-title">{{ group.route }}</div>
                        @for (it of group.items; track it.order) {
                          <div class="rx-a4-med-row">
                            <div class="rx-a4-med-top">
                              <span>
                                {{ it.order }}. {{ it.name }}@if (it.presentation) { — {{ it.presentation }} }
                              </span>
                              <span class="rx-a4-leader"></span>
                              @if (it.quantity) {
                                <span>{{ it.quantity }}</span>
                              }
                            </div>
                            <div class="rx-a4-posology">{{ it.posology }}</div>
                          </div>
                        }
                      </div>
                    }
                  }

                  @if (previewJustification()) {
                    <div style="margin-top: 16px; padding-top: 10px; border-top: 1px solid var(--line); font-size: 12px;">
                      <strong>Orientações gerais:</strong>
                      <p style="margin: 4px 0 0; white-space: pre-wrap;">{{ previewJustification() }}</p>
                    </div>
                  }
                </div>

                <div class="rx-a4-footer">
                  <div class="rx-a4-sign-line"></div>
                  <div><strong>{{ displayDoctorName() }}</strong></div>
                  <div>Documento em elaboração · Conferência prévia à conclusão</div>
                </div>
              </div>
            </aside>
          </div>
        }

        <!-- ==================== CAMPOS DE ATESTADO ==================== -->
        @if (selectedType() === 'CERTIFICATE') {
          <div style="margin-top: 20px;">
            <div class="document-grid" style="gap: 16px;">
              <label class="field" for="doc-start-date">
                Data inicial do afastamento *
                <input id="doc-start-date" type="date" formControlName="startDate" />
              </label>

              <label class="field" for="doc-days">
                Quantidade de dias (1 a 365) *
                <input id="doc-days" type="number" min="1" max="365" formControlName="days" />
              </label>
            </div>

            @if (returnDateSummary) {
              <div style="margin: 10px 0; padding: 10px 14px; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 6px; font-size: 13px; color: #065f46; font-weight: 500;">
                {{ returnDateSummary }}
              </div>
            }

            <div style="margin: 14px 0;">
              <span style="display: block; font-size: 11px; font-weight: 600; text-transform: uppercase; color: var(--muted); margin-bottom: 6px;">
                Modelos Rápidos de Atestado:
              </span>
              <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                <button type="button" class="button compact" (click)="applyCertificateTemplate('AFAS')">
                  Afastamento / Repouso
                </button>
                <button type="button" class="button compact" (click)="applyCertificateTemplate('COMP')">
                  Comparecimento
                </button>
                <button type="button" class="button compact" (click)="applyCertificateTemplate('APTI')">
                  Aptidão Física / Laboral
                </button>
                <button type="button" class="button compact" (click)="applyCertificateTemplate('ACOM')">
                  Acompanhante
                </button>
              </div>
            </div>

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
          </div>
        }

        <!-- ==================== CAMPOS DE PEDIDO DE EXAMES ==================== -->
        @if (selectedType() === 'EXAMS') {
          <fieldset class="patient-fieldset" style="margin-top: 24px;">
            <legend>Exames Solicitados</legend>

            <div formArrayName="items" style="display: flex; flex-direction: column; gap: 16px;">
              @for (itemGroup of itemsFormArray.controls; track getItemUid(itemGroup)) {
                <div [formGroupName]="$index" class="document-item" style="border: 1px solid var(--line); border-radius: 8px; padding: 16px; background: #fff; margin: 0;">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; gap: 8px; flex-wrap: wrap;">
                    <strong>Exame {{ $index + 1 }}</strong>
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

                  <label class="field">
                    Nome do exame *
                    <input type="text" formControlName="name" placeholder="Ex: Hemograma Completo, Glicemia em Jejum" />
                  </label>

                  <label class="field" style="margin-top: 10px; margin-bottom: 0;">
                    Orientações / Preparo (opcional)
                    <textarea formControlName="notes" rows="2" placeholder="Instruções de preparo em jejum..."></textarea>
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
              Adicionar exame
            </button>
          </fieldset>

          <label class="field" style="margin-top: 20px;">
            Justificativa clínica (opcional)
            <textarea formControlName="justification" rows="2" placeholder="Indicação médica para os exames solicitados..."></textarea>
          </label>
        }

        <!-- Rodapé de ações -->
        <div class="document-editor-actions" style="justify-content: space-between;">
          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <button type="button" class="button" (click)="cancel.emit()">
              Voltar
            </button>
            @if (documentToEdit()?.id && documentToEdit()?.status === 'DRAFT') {
              <button type="button" class="button danger" (click)="confirmDiscard()">
                Descartar rascunho
              </button>
            }
            @if (selectedType() === 'PRESCRIPTION' && validPrescriptionCount() > 0) {
              <button type="button" class="button" (click)="openSaveTemplateModal()">
                <app-icon [name]="'star'" [size]="15" />
                Salvar receita como modelo
              </button>
            }
          </div>

          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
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
              {{ isSubmitting() ? 'Concluindo...' : 'Concluir documento' }}
            </button>
          </div>
        </div>
      </form>
    </div>

    <!-- Modal In-App para Salvar Receita Completa como Modelo -->
    @if (isSaveTemplateModalOpen()) {
      <div class="modal-backdrop" (click)="closeSaveTemplateModal()">
        <div class="modal-container" style="width: min(460px, 100%);" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <span class="eyebrow" style="margin-bottom: 2px;">Favoritos de Prescrição</span>
            <h3>Salvar receita como modelo</h3>
          </div>

          <div class="panel-body">
            <p class="form-intro" style="margin-bottom: 16px;">
              O modelo ficará disponível nas suas próximas receitas e poderá ser aplicado em qualquer paciente.
            </p>

            <label class="field">
              Nome do modelo *
              <input
                type="text"
                [(ngModel)]="templateModalName"
                placeholder="Ex: IVAs / Sintomáticos, HAS Uso Contínuo..."
              />
            </label>

            <label class="field" style="margin-bottom: 12px;">
              Categoria (opcional)
              <input
                type="text"
                [(ngModel)]="templateModalCategory"
                placeholder="Ex: Clínica Médica, Pediatria..."
              />
            </label>

            <div style="font-size: 12px; color: var(--muted); background: #f8faf9; border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px;">
              <strong>Itens incluídos ({{ validPrescriptionCount() }}):</strong>
              <ul style="margin: 6px 0 0; padding-left: 18px;">
                @for (it of validPrescriptionItems(); track $index) {
                  <li>{{ it.name }}@if (it.presentation) { ({{ it.presentation }}) }</li>
                }
              </ul>
            </div>
          </div>

          <div class="panel-footer">
            <button
              type="button"
              class="button"
              [disabled]="isSavingTemplate()"
              (click)="closeSaveTemplateModal()"
            >
              Cancelar
            </button>
            <button
              type="button"
              class="button primary"
              [disabled]="!templateModalName.trim() || isSavingTemplate()"
              (click)="submitSaveTemplate()"
            >
              {{ isSavingTemplate() ? 'Salvando modelo...' : 'Salvar modelo' }}
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class DocumentEditorComponent implements OnInit, OnDestroy {
  private readonly documentsService = inject(DocumentsService);
  private readonly patientsService = inject(PatientsService, { optional: true });
  private readonly clinicalService = inject(ClinicalService, { optional: true });
  private readonly favoritesService = inject(PrescriptionFavoritesService, { optional: true });
  private readonly authService = inject(AuthService, { optional: true });
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);

  readonly encounterId = input<string>('');
  readonly patientId = input<string>('');
  readonly patients = input<PatientSummaryDto[]>([]);
  readonly documentToEdit = input<DocumentResponseDto | null>(null);
  readonly initialType = input<ClinicalDocumentType>('PRESCRIPTION');

  readonly internalPatients = signal<PatientSummaryDto[]>([]);
  readonly pickedPatient = signal<PatientSummaryDto | null>(null);
  readonly resolvedPatientById = signal<PatientSummaryDto | null>(null);

  readonly patientAllergies = signal<AllergyDto[]>([]);
  readonly previousPrescription = signal<DocumentResponseDto | null>(null);
  readonly templates = signal<PrescriptionTemplateDto[]>([]);
  readonly favoriteItems = signal<PrescriptionFavoriteItemDto[]>([]);

  readonly showMobilePreview = signal<boolean>(false);
  readonly expandedFineTuneUids = signal<Set<string>>(new Set());
  readonly acknowledgedAllergyUids = signal<Set<string>>(new Set());
  readonly savingFavoriteUid = signal<string | null>(null);

  readonly isSaveTemplateModalOpen = signal<boolean>(false);
  readonly isSavingTemplate = signal<boolean>(false);
  templateModalName = '';
  templateModalCategory = '';

  readonly formRevision = signal<number>(0);

  private readonly itemMetaMap = new WeakMap<FormGroup, ItemRuntimeMeta>();
  private uidCounter = 0;
  private lastLoadedPatientId = '';
  private formValueSub?: Subscription;

  readonly frequencyOptions = [
    { label: '6/6h', value: 'De 6 em 6 horas' },
    { label: '8/8h', value: 'De 8 em 8 horas' },
    { label: '12/12h', value: 'De 12 em 12 horas' },
    { label: '1x ao dia', value: '1x ao dia' },
    { label: 'Se dor/febre', value: 'Se dor ou febre' }
  ];

  readonly durationOptions = [
    { label: '3 dias', value: 'Por 3 dias' },
    { label: '5 dias', value: 'Por 5 dias' },
    { label: '7 dias', value: 'Por 7 dias' },
    { label: '10 dias', value: 'Por 10 dias' },
    { label: '30 dias', value: 'Por 30 dias' },
    { label: 'Contínuo', value: 'Uso contínuo' }
  ];

  readonly quantityOptions = ['1 caixa', '2 caixas', '1 frasco'];

  readonly quickGeneralNotes = [
    { label: 'Sinais de alarme', text: 'Retornar ao serviço de urgência se febre persistente por mais de 72h ou falta de ar.' },
    { label: 'Hidratação e repouso', text: 'Manter boa hidratação oral e repouso relativo.' },
    { label: 'Uso contínuo', text: 'Não interromper medicação de uso contínuo sem orientação médica.' }
  ];

  readonly availablePatients = computed(() => {
    return this.patients().length > 0 ? this.patients() : this.internalPatients();
  });

  encounterIdValue = '';
  currentDocument: DocumentResponseDto | null = null;

  get effectiveEncounterId(): string {
    const eid = this.encounterId() || this.encounterIdValue || this.currentDocument?.encounterId || '';
    return eid === '00000000-0000-0000-0000-000000000000' ? '' : eid;
  }

  get effectivePatientId(): string {
    return (
      this.patientId() ||
      this.docForm.get('patientId')?.value ||
      this.currentDocument?.patientId ||
      this.documentToEdit()?.patientId ||
      ''
    );
  }

  get selectedPatientSummary(): PatientSummaryDto | null {
    const pid = this.effectivePatientId;
    if (!pid) return null;
    const picked = this.pickedPatient();
    if (picked && picked.id === pid) return picked;
    const resolved = this.resolvedPatientById();
    if (resolved && resolved.id === pid) return resolved;
    return this.availablePatients().find((p) => p.id === pid) || null;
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

  readonly activeAllergyTexts = computed(() => {
    return this.patientAllergies()
      .filter((a) => a.status === 'REGISTERED' && a.text?.trim())
      .map((a) => a.text!.trim());
  });

  readonly allergyBannerSummary = computed(() => {
    const registered = this.activeAllergyTexts();
    if (registered.length > 0) {
      return registered.join(' · ');
    }
    const denied = this.patientAllergies().some((a) => a.status === 'DENIED');
    return denied ? 'Paciente nega alergias conhecidas' : 'Nenhuma alergia registrada até o momento';
  });

  readonly validPrescriptionItems = computed(() => {
    this.formRevision();
    const rawItems = this.itemsFormArray.getRawValue() as DocumentItemDto[];
    return rawItems.filter((it) => Boolean(it?.name?.trim()));
  });

  readonly validPrescriptionCount = computed(() => this.validPrescriptionItems().length);

  readonly previewJustification = computed(() => {
    this.formRevision();
    return this.docForm.get('justification')?.value?.trim() || '';
  });

  readonly rxPreviewGroups = computed<PreviewRouteGroup[]>(() => {
    this.formRevision();
    const groups = new Map<string, PreviewRouteGroup['items']>();
    let order = 1;

    for (const control of this.itemsFormArray.controls) {
      const val = control.getRawValue() as DocumentItemDto;
      if (!val.name?.trim()) continue;

      const normalizedRoute = this.formatRouteHeading(val.route);
      if (!groups.has(normalizedRoute)) {
        groups.set(normalizedRoute, []);
      }

      groups.get(normalizedRoute)!.push({
        order: order++,
        name: val.name.trim(),
        presentation: val.presentation?.trim() || undefined,
        quantity: val.quantity?.trim() || undefined,
        posology: this.formatItemPosology(val)
      });
    }

    return Array.from(groups.entries()).map(([route, items]) => ({ route, items }));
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
    this.formValueSub = this.docForm.valueChanges.subscribe(() => {
      this.formRevision.update((n) => n + 1);
    });

    effect(() => {
      this.loadDocument(this.documentToEdit());
    });

    effect(() => {
      const pid = this.patientId();
      if (pid && !this.docForm.get('patientId')?.value) {
        this.docForm.patchValue({ patientId: pid });
      }
      if (pid) {
        this.refreshPatientContext(pid);
      }
    });
  }

  ngOnInit(): void {
    if (this.patients().length === 0 && this.patientsService) {
      this.patientsService.search('', true, 0, 50).subscribe({
        next: (res) => {
          this.internalPatients.set(res.content || []);
        },
        error: () => {}
      });
    }

    this.loadDoctorFavorites();

    if (this.effectivePatientId) {
      this.refreshPatientContext(this.effectivePatientId);
    }
  }

  ngOnDestroy(): void {
    this.formValueSub?.unsubscribe();
  }

  isTypeLocked(): boolean {
    return Boolean(this.effectiveDocument?.id);
  }

  displayPatientName(): string {
    return (
      this.selectedPatientSummary?.socialName ||
      this.selectedPatientSummary?.name ||
      this.effectiveDocument?.patientName ||
      ''
    );
  }

  displayPatientMeta(): string {
    const p = this.selectedPatientSummary;
    if (!p) return '';
    const parts: string[] = [];
    if (p.dob) {
      const dt = new Date(p.dob + 'T00:00:00');
      if (!isNaN(dt.getTime())) {
        parts.push(`Nasc.: ${dt.toLocaleDateString('pt-BR')}`);
      }
    }
    if (p.cpf) {
      parts.push(`CPF: ${p.cpf}`);
    }
    return parts.join(' · ');
  }

  displayDoctorName(): string {
    return (
      this.effectiveDocument?.authorName ||
      this.authService?.currentUser()?.professionalName ||
      this.authService?.currentUser()?.name ||
      'Médico Responsável'
    );
  }

  getItemUid(group: FormGroup): string {
    let meta = this.itemMetaMap.get(group);
    if (!meta) {
      meta = { uid: `rx-item-${++this.uidCounter}` };
      this.itemMetaMap.set(group, meta);
    }
    return meta.uid;
  }

  isItemFineTuneOpen(uid: string): boolean {
    return this.expandedFineTuneUids().has(uid);
  }

  toggleFineTune(uid: string): void {
    this.expandedFineTuneUids.update((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) {
        next.delete(uid);
      } else {
        next.add(uid);
      }
      return next;
    });
  }

  isAllergyAcknowledged(uid: string): boolean {
    return this.acknowledgedAllergyUids().has(uid);
  }

  acknowledgeAllergy(uid: string): void {
    this.acknowledgedAllergyUids.update((prev) => {
      const next = new Set(prev);
      next.add(uid);
      return next;
    });
    this.toast.show('Item mantido sob critério médico.');
  }

  private setFineTuneOpen(uid: string, open: boolean): void {
    this.expandedFineTuneUids.update((prev) => {
      const next = new Set(prev);
      if (open) next.add(uid);
      else next.delete(uid);
      return next;
    });
  }

  private loadDoctorFavorites(): void {
    if (!this.favoritesService) return;
    this.favoritesService.listTemplates().subscribe({
      next: (list) => this.templates.set(list || []),
      error: () => {}
    });
    this.favoritesService.listFavoriteItems().subscribe({
      next: (list) => this.favoriteItems.set(list || []),
      error: () => {}
    });
  }

  private refreshPatientContext(patientId: string): void {
    if (!patientId || patientId === this.lastLoadedPatientId) {
      return;
    }
    this.lastLoadedPatientId = patientId;
    this.acknowledgedAllergyUids.set(new Set());
    this.patientAllergies.set([]);
    this.previousPrescription.set(null);

    if (this.clinicalService) {
      this.clinicalService.listAllergies(patientId).subscribe({
        next: (list) => this.patientAllergies.set(list || []),
        error: () => {}
      });
    }

    this.documentsService.listByPatient(patientId).subscribe({
      next: (docs) => {
        const currentId = this.effectiveDocument?.id;
        const candidates = (docs || []).filter(
          (d) =>
            d.type === 'PRESCRIPTION' &&
            d.status !== 'DISCARDED' &&
            d.status !== 'CANCELLED' &&
            d.id !== currentId &&
            Array.isArray(d.items) &&
            d.items.length > 0
        );
        candidates.sort((a, b) => (b.documentDate || '').localeCompare(a.documentDate || ''));
        this.previousPrescription.set(candidates[0] || null);
      },
      error: () => {}
    });

    if (!this.selectedPatientSummary && this.patientsService) {
      this.patientsService.getById(patientId).subscribe({
        next: (pat) => {
          this.resolvedPatientById.set({
            id: pat.id,
            name: pat.name,
            socialName: pat.socialName,
            cpf: pat.cpf,
            dob: pat.dob,
            phone: pat.phone,
            phoneOwner: pat.phoneOwner,
            active: pat.active
          });
        },
        error: () => {}
      });
    }
  }

  onPatientPicked(patient: PatientSummaryDto | null): void {
    this.pickedPatient.set(patient);
    this.docForm.patchValue({ patientId: patient?.id || '' });
    if (patient?.id) {
      this.refreshPatientContext(patient.id);
    } else {
      this.lastLoadedPatientId = '';
      this.patientAllergies.set([]);
      this.previousPrescription.set(null);
      this.acknowledgedAllergyUids.set(new Set());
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
      } else if (doc.type === 'EXAMS') {
        this.addItem();
      }
      if (doc.patientId) {
        this.refreshPatientContext(doc.patientId);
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
        justification: '',
        cidCode: null,
        cidDescription: null,
        showCidOnPrint: false
      });
      this.itemsFormArray.clear();
      if (type === 'EXAMS') {
        this.addItem();
      } else if (type === 'CERTIFICATE') {
        this.applyCertificateTemplate('AFAS');
      }
    }
    this.formRevision.update((n) => n + 1);
  }

  selectDocumentType(type: ClinicalDocumentType): void {
    if (this.isTypeLocked() || this.selectedType() === type) return;
    this.docForm.patchValue({ type });
    this.onTypeChange();
  }

  onTypeChange(): void {
    const type = this.docForm.get('type')?.value || 'PRESCRIPTION';
    this.selectedType.set(type);
    const defaultTitle = DOCUMENT_TYPE_LABELS[type] || 'Documento Clínico';
    this.docForm.patchValue({ title: defaultTitle });

    if (type === 'CERTIFICATE') {
      this.itemsFormArray.clear();
    } else if (type === 'EXAMS' && this.itemsFormArray.length === 0) {
      this.addItem();
    }
    this.formRevision.update((n) => n + 1);
  }

  addItem(initial?: DocumentItemDto, options?: { expandFineTune?: boolean; activeIngredient?: string }): void {
    const isPrescription = this.selectedType() === 'PRESCRIPTION';
    const group = new FormGroup({
      name: new FormControl(initial?.name || initial?.title || '', [Validators.required]),
      presentation: new FormControl(initial?.presentation || ''),
      dose: new FormControl(initial?.dose || initial?.dosage || (isPrescription && initial?.name ? '1 unidade' : '')),
      route: new FormControl(initial?.route || (isPrescription ? 'Oral' : '')),
      frequency: new FormControl(initial?.frequency || ''),
      duration: new FormControl(initial?.duration || ''),
      quantity: new FormControl(initial?.quantity || ''),
      notes: new FormControl(initial?.notes || initial?.instructions || '')
    });
    const uid = `rx-item-${++this.uidCounter}`;
    this.itemMetaMap.set(group, { uid, activeIngredient: options?.activeIngredient });
    this.itemsFormArray.push(group);

    if (options?.expandFineTune) {
      this.setFineTuneOpen(uid, true);
    }
    this.formRevision.update((n) => n + 1);
  }

  addBlankPrescriptionItem(): void {
    this.addItem(
      { name: '', presentation: '', dose: '1 comprimido', route: 'Oral', frequency: '', duration: '', quantity: '', notes: '' },
      { expandFineTune: true }
    );
  }

  onHeroMedicineSelected(medicine: MedicineCatalogDto): void {
    this.addItem(
      {
        name: medicine.name,
        presentation: medicine.presentation || '',
        dose: this.inferDefaultDose(medicine),
        route: medicine.defaultRoute || 'Oral',
        frequency: 'De 8 em 8 horas',
        duration: 'Por 5 dias',
        quantity: '1 caixa'
      },
      { activeIngredient: medicine.activeIngredient }
    );
    this.toast.show(`Adicionado: ${medicine.name}`);
  }

  onHeroCustomMedicine(term: string): void {
    this.addItem(
      {
        name: term.trim(),
        presentation: '',
        dose: '1 dose',
        route: 'Oral',
        frequency: '1x ao dia',
        duration: 'Por 30 dias',
        quantity: '1 frasco'
      },
      { expandFineTune: true }
    );
    this.toast.show(`Fórmula livre adicionada: ${term.trim()}`);
  }

  private inferDefaultDose(medicine: MedicineCatalogDto): string {
    const form = (medicine.dosageForm || medicine.presentation || '').toLowerCase();
    if (form.includes('spray')) return '2 jatos';
    if (form.includes('gota') || form.includes('solu')) return '20 gotas';
    if (form.includes('caps')) return '1 cápsula';
    if (form.includes('pomada') || form.includes('creme')) return '1 aplicação';
    return '1 comprimido';
  }

  applyChipValue(index: number, controlName: string, value: string): void {
    const item = this.itemsFormArray.at(index);
    if (!item) return;
    item.patchValue({ [controlName]: value });
    item.markAsDirty();
    this.formRevision.update((n) => n + 1);
  }

  async removeItem(index: number): Promise<void> {
    const itemName = this.itemsFormArray.at(index)?.get('name')?.value?.trim();
    if (!itemName && this.selectedType() === 'PRESCRIPTION') {
      this.removeItemImmediate(index);
      return;
    }
    const confirmed = await this.dialog.confirm({
      title: 'Remover item?',
      message: 'Remover este item do documento?',
      confirmText: 'Remover'
    });
    if (confirmed) {
      this.removeItemImmediate(index);
    }
  }

  removeItemImmediate(index: number): void {
    this.itemsFormArray.removeAt(index);
    this.formRevision.update((n) => n + 1);
  }

  moveItemUp(index: number): void {
    if (index > 0) {
      const current = this.itemsFormArray.at(index);
      this.itemsFormArray.removeAt(index);
      this.itemsFormArray.insert(index - 1, current);
      this.formRevision.update((n) => n + 1);
    }
  }

  moveItemDown(index: number): void {
    if (index < this.itemsFormArray.length - 1) {
      const current = this.itemsFormArray.at(index);
      this.itemsFormArray.removeAt(index);
      this.itemsFormArray.insert(index + 1, current);
      this.formRevision.update((n) => n + 1);
    }
  }

  onMedicineNameChange(index: number, name: string): void {
    const item = this.itemsFormArray.at(index);
    if (item) {
      item.patchValue({ name });
      item.markAsDirty();
      this.formRevision.update((n) => n + 1);
    }
  }

  onMedicineSelected(index: number, medicine: MedicineCatalogDto): void {
    const item = this.itemsFormArray.at(index);
    if (item) {
      const meta = this.itemMetaMap.get(item);
      if (meta) {
        meta.activeIngredient = medicine.activeIngredient;
      }
      item.patchValue({
        name: medicine.name,
        presentation: medicine.presentation || item.get('presentation')?.value,
        route: medicine.defaultRoute || item.get('route')?.value || 'Oral'
      });
      item.markAsDirty();
      this.formRevision.update((n) => n + 1);
      this.toast.show(`Medicamento selecionado: ${medicine.name}`);
    }
  }

  // ==================== FAVORITOS E REPETIÇÃO ====================

  saveItemAsFavorite(index: number): void {
    const group = this.itemsFormArray.at(index);
    if (!group || !this.favoritesService) return;

    const raw = group.getRawValue() as DocumentItemDto;
    if (!raw.name?.trim()) {
      this.toast.show('Informe o nome do medicamento antes de salvar como favorito.');
      return;
    }

    const uid = this.getItemUid(group);
    this.savingFavoriteUid.set(uid);

    this.favoritesService
      .createFavoriteItem({
        name: raw.name.trim(),
        presentation: raw.presentation?.trim() || undefined,
        dose: raw.dose?.trim() || undefined,
        route: raw.route?.trim() || undefined,
        frequency: raw.frequency?.trim() || undefined,
        duration: raw.duration?.trim() || undefined,
        quantity: raw.quantity?.trim() || undefined,
        notes: raw.notes?.trim() || undefined
      })
      .subscribe({
        next: (savedItem) => {
          this.savingFavoriteUid.set(null);
          this.favoriteItems.update((list) => [savedItem, ...list]);
          this.toast.show(`Item "${savedItem.label || savedItem.name}" salvo em Meus Favoritos!`);
        },
        error: (err) => {
          this.savingFavoriteUid.set(null);
          this.toast.show(err.error?.detail || 'Não foi possível salvar o item favorito.');
        }
      });
  }

  applyFavoriteItem(fav: PrescriptionFavoriteItemDto): void {
    this.addItem({
      name: fav.name,
      presentation: fav.presentation,
      dose: fav.dose,
      route: fav.route,
      frequency: fav.frequency,
      duration: fav.duration,
      quantity: fav.quantity,
      notes: fav.notes
    });
    this.toast.show(`Item adicionado: ${fav.name}`);
  }

  async deleteFavoriteItem(fav: PrescriptionFavoriteItemDto, event: Event): Promise<void> {
    event.stopPropagation();
    if (!this.favoritesService) return;

    const confirmed = await this.dialog.confirm({
      title: 'Excluir item favorito?',
      message: `Remover "${fav.label || fav.name}" dos seus itens favoritos?`,
      confirmText: 'Excluir',
      danger: true
    });
    if (!confirmed) return;

    this.favoritesService.deleteFavoriteItem(fav.id).subscribe({
      next: () => {
        this.favoriteItems.update((list) => list.filter((item) => item.id !== fav.id));
        this.toast.show('Item favorito removido.');
      },
      error: (err) => {
        this.toast.show(err.error?.detail || 'Erro ao excluir item favorito.');
      }
    });
  }

  openSaveTemplateModal(): void {
    if (this.validPrescriptionCount() === 0) {
      this.toast.show('Adicione ao menos um medicamento antes de salvar a receita como modelo.');
      return;
    }
    this.templateModalName = '';
    this.templateModalCategory = '';
    this.isSaveTemplateModalOpen.set(true);
  }

  closeSaveTemplateModal(): void {
    if (this.isSavingTemplate()) return;
    this.isSaveTemplateModalOpen.set(false);
  }

  submitSaveTemplate(): void {
    if (!this.favoritesService || !this.templateModalName.trim()) return;
    const validItems = this.validPrescriptionItems().map((it, idx) => ({
      ...it,
      itemOrder: idx + 1
    }));
    if (validItems.length === 0) {
      this.toast.show('Adicione ao menos um medicamento válido.');
      return;
    }

    this.isSavingTemplate.set(true);
    this.favoritesService
      .createTemplate({
        name: this.templateModalName.trim(),
        category: this.templateModalCategory.trim() || undefined,
        generalNotes: this.docForm.get('justification')?.value?.trim() || undefined,
        items: validItems
      })
      .subscribe({
        next: (created) => {
          this.isSavingTemplate.set(false);
          this.isSaveTemplateModalOpen.set(false);
          this.templates.update((list) => [created, ...list]);
          this.toast.show(`Modelo "${created.name}" salvo com sucesso!`);
        },
        error: (err) => {
          this.isSavingTemplate.set(false);
          this.toast.show(err.error?.detail || 'Não foi possível salvar o modelo.');
        }
      });
  }

  async applyPrescriptionTemplate(tpl: PrescriptionTemplateDto): Promise<void> {
    if (this.validPrescriptionCount() > 0) {
      const confirmed = await this.dialog.confirm({
        title: 'Aplicar modelo de receita?',
        message: `Substituir os medicamentos atuais pelo modelo "${tpl.name}"?`,
        confirmText: 'Aplicar modelo'
      });
      if (!confirmed) return;
    }

    this.itemsFormArray.clear();
    for (const item of tpl.items || []) {
      this.addItem(item);
    }
    if (tpl.generalNotes) {
      this.docForm.patchValue({ justification: tpl.generalNotes });
    }
    this.formRevision.update((n) => n + 1);
    this.toast.show(`Modelo "${tpl.name}" aplicado (${tpl.items.length} itens).`);
  }

  async deletePrescriptionTemplate(tpl: PrescriptionTemplateDto, event: Event): Promise<void> {
    event.stopPropagation();
    if (!this.favoritesService) return;

    const confirmed = await this.dialog.confirm({
      title: 'Excluir receita modelo?',
      message: `Remover o modelo "${tpl.name}" dos seus favoritos?`,
      confirmText: 'Excluir',
      danger: true
    });
    if (!confirmed) return;

    this.favoritesService.deleteTemplate(tpl.id).subscribe({
      next: () => {
        this.templates.update((list) => list.filter((item) => item.id !== tpl.id));
        this.toast.show('Modelo de receita removido.');
      },
      error: (err) => {
        this.toast.show(err.error?.detail || 'Erro ao excluir modelo.');
      }
    });
  }

  async repeatLastPrescription(prevRx: DocumentResponseDto): Promise<void> {
    if (!prevRx.items || prevRx.items.length === 0) return;
    if (this.validPrescriptionCount() > 0) {
      const confirmed = await this.dialog.confirm({
        title: 'Repetir última receita?',
        message: `Carregar os ${prevRx.items.length} medicamentos da receita anterior (${prevRx.documentDate}) nesta prescrição?`,
        confirmText: 'Carregar receita'
      });
      if (!confirmed) return;
    }

    this.itemsFormArray.clear();
    for (const item of prevRx.items) {
      this.addItem(item);
    }
    if (prevRx.justification) {
      this.docForm.patchValue({ justification: prevRx.justification });
    }
    this.formRevision.update((n) => n + 1);
    this.toast.show(`Última receita carregada (${prevRx.items.length} itens).`);
  }

  // ==================== ALERGIAS E POSOLOGIA ====================

  getItemAllergyConflict(group: FormGroup): string | null {
    this.formRevision();
    const allergies = this.activeAllergyTexts();
    if (allergies.length === 0) return null;

    const val = group.getRawValue() as DocumentItemDto;
    const activeIng = this.itemMetaMap.get(group)?.activeIngredient || '';
    const itemText = this.normalizeText(`${val.name || ''} ${val.presentation || ''} ${activeIng}`);
    if (!itemText) return null;

    for (const allergyRaw of allergies) {
      const normalizedAllergy = this.normalizeText(allergyRaw);
      const tokens = normalizedAllergy
        .split(/[\s,;\/+|()]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 3 && !ALLERGY_STOPWORDS.has(t));

      for (const token of tokens) {
        if (token.length >= 4 && itemText.includes(token)) {
          return allergyRaw;
        }
      }

      for (const synonymGroup of ALLERGY_SYNONYM_GROUPS) {
        const allergyInGroup = synonymGroup.some((kw) => normalizedAllergy.includes(kw));
        const itemInGroup = synonymGroup.some((kw) => itemText.includes(kw));
        if (allergyInGroup && itemInGroup) {
          return allergyRaw;
        }
      }
    }

    return null;
  }

  hasUnacknowledgedAllergyConflicts(): boolean {
    if (this.selectedType() !== 'PRESCRIPTION') return false;
    for (const group of this.itemsFormArray.controls) {
      const conflict = this.getItemAllergyConflict(group);
      if (conflict && !this.isAllergyAcknowledged(this.getItemUid(group))) {
        return true;
      }
    }
    return false;
  }

  formatItemPosology(val: Partial<DocumentItemDto>): string {
    const routeRaw = (val.route || 'Oral').trim();
    const routeNorm = this.normalizeText(routeRaw);
    let verb = 'Tomar';
    if (routeNorm.includes('nasal')) verb = 'Aplicar';
    else if (routeNorm.includes('topic') || routeNorm.includes('dermat')) verb = 'Aplicar';
    else if (routeNorm.includes('oftalm') || routeNorm.includes('ocular')) verb = 'Instilar';
    else if (routeNorm.includes('inalat')) verb = 'Inalar';

    const dosePart = val.dose?.trim() || '';
    const freqPart = val.frequency?.trim() || '';
    const durPart = val.duration?.trim() || '';
    const routePart = routeRaw ? `(Via ${routeRaw})` : '';

    const segments = [
      dosePart ? `${verb} ${dosePart}` : '',
      routePart,
      freqPart,
      durPart
    ].filter(Boolean);

    const base = segments.join(', ');
    const notes = val.notes?.trim() ? ` ${val.notes.trim()}` : '';
    return base ? `${base}.${notes}` : notes.trim() || 'Posologia a definir.';
  }

  appendGeneralNote(text: string): void {
    const ctrl = this.docForm.get('justification');
    const current = (ctrl?.value || '').trim();
    if (current.includes(text)) return;
    ctrl?.setValue(current ? `${current}\n${text}` : text);
    ctrl?.markAsDirty();
  }

  private formatRouteHeading(route?: string): string {
    const raw = (route || 'Oral').trim();
    const norm = this.normalizeText(raw);
    if (norm.startsWith('uso ') || norm.startsWith('via ')) {
      return raw.toUpperCase();
    }
    return `USO ${raw.toUpperCase()}`;
  }

  private normalizeText(text: string): string {
    return (text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  // ==================== ATESTADOS E CID ====================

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

  // ==================== PERSISTÊNCIA DO DOCUMENTO ====================

  private buildDraftPayload(version: number): DocumentDraftDto {
    const f = this.docForm.getRawValue();
    const type = f.type!;

    const items: DocumentItemDto[] =
      type !== 'CERTIFICATE'
        ? (f.items || [])
            .filter((it: any) => Boolean(it?.name?.trim()))
            .map((it: any, idx: number) => ({
              itemOrder: idx + 1,
              name: it.name.trim(),
              presentation: it.presentation?.trim() || undefined,
              dose: it.dose?.trim() || undefined,
              route: it.route?.trim() || undefined,
              frequency: it.frequency?.trim() || undefined,
              duration: it.duration?.trim() || undefined,
              quantity: it.quantity?.trim() || undefined,
              notes: it.notes?.trim() || undefined
            }))
        : [];

    return {
      version,
      title: f.title?.trim() || 'Documento',
      documentDate: f.documentDate || formatLocalDate(),
      startDate: type === 'CERTIFICATE' ? f.startDate || null : null,
      days: type === 'CERTIFICATE' ? Number(f.days) : null,
      text: type === 'CERTIFICATE' ? f.text?.trim() || null : null,
      justification: f.justification?.trim() || null,
      cidCode: type === 'CERTIFICATE' ? f.cidCode || null : null,
      cidDescription: type === 'CERTIFICATE' ? f.cidDescription || null : null,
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

    const hasEncounter = Boolean(
      this.effectiveEncounterId && this.effectiveEncounterId !== '00000000-0000-0000-0000-000000000000'
    );
    if (!hasEncounter && !this.effectivePatientId) {
      this.toast.show('Selecione um paciente para o documento.');
      return;
    }

    this.isSubmitting.set(true);
    const doc = this.effectiveDocument;

    if (doc && doc.id) {
      const payload = this.buildDraftPayload(doc.version);
      this.documentsService.updateDraft(doc.id, payload).subscribe({
        next: (updated) => {
          this.isSubmitting.set(false);
          this.toast.show('Rascunho salvo com sucesso.');
          this.saved.emit(updated);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          if (err?.status !== 422) {
            this.toast.show(err.error?.detail || 'Erro ao salvar rascunho.');
          }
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
          if (err?.status !== 422) {
            this.toast.show(err.error?.detail || 'Erro ao criar documento.');
          }
        }
      });
    }
  }

  async confirmComplete(): Promise<void> {
    const f = this.docForm.getRawValue();
    if (!f.title?.trim()) {
      this.toast.show('Informe um título para o documento.');
      return;
    }

    const hasEncounter = Boolean(
      this.effectiveEncounterId && this.effectiveEncounterId !== '00000000-0000-0000-0000-000000000000'
    );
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
      if (this.hasUnacknowledgedAllergyConflicts()) {
        this.toast.show('Resolva ou confirme o alerta de alergia antes de concluir a receita.');
        return;
      }
    }

    if (
      !(await this.dialog.confirm({
        title: 'Concluir documento?',
        message: 'Após a conclusão, o conteúdo ficará imutável.',
        confirmText: 'Concluir documento'
      }))
    ) {
      return;
    }

    this.isSubmitting.set(true);
    const doc = this.effectiveDocument;

    if (doc && doc.id) {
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
              if (err?.status !== 422) {
                this.toast.show(err.error?.detail || 'Erro ao concluir documento.');
              }
            }
          });
        },
        error: (err) => {
          this.isSubmitting.set(false);
          if (err?.status !== 422) {
            this.toast.show(err.error?.detail || 'Erro ao salvar rascunho.');
          }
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
              if (err?.status !== 422) {
                this.toast.show(err.error?.detail || 'Erro ao concluir documento.');
              }
            }
          });
        },
        error: (err) => {
          this.isSubmitting.set(false);
          if (err?.status !== 422) {
            this.toast.show(err.error?.detail || 'Erro ao criar documento.');
          }
        }
      });
    }
  }

  async confirmDiscard(): Promise<void> {
    const doc = this.effectiveDocument;
    if (!doc || !doc.id) return;

    const confirmed = await this.dialog.confirm({
      title: 'Descartar rascunho?',
      message: 'Descartar este rascunho? Alterações não salvas serão perdidas e o rascunho ficará arquivado.',
      confirmText: 'Descartar rascunho',
      danger: true
    });
    if (confirmed) {
      this.isSubmitting.set(true);
      this.documentsService.discard(doc.id, doc.version).subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.toast.show('Rascunho descartado.');
          this.discarded.emit();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          if (err?.status !== 422) {
            this.toast.show(err.error?.detail || 'Erro ao descartar rascunho.');
          }
        }
      });
    }
  }
}
