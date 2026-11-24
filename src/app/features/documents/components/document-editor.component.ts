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
import { CepLookupService } from '../../../core/services/cep-lookup.service';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { CpfPipe } from '../../../shared/pipes/cpf.pipe';
import { PatientSearchAutocompleteComponent } from '../../../shared/components/patient-search-autocomplete/patient-search-autocomplete.component';
import {
  Cid10Dto,
  ClinicalDocumentType,
  DOCUMENT_TYPE_LABELS,
  DOCUMENT_TYPE_ORDER,
  DocumentCreateDto,
  DocumentDraftDto,
  DocumentItemDto,
  DocumentResponseDto,
  MedicineCatalogDto,
  MedicineControlType,
  PRESCRIPTION_TYPE_META,
  PRESCRIPTION_TYPE_ORDER,
  PrescriptionFavoriteItemDto,
  PrescriptionSplitGroupDto,
  PrescriptionTemplateDto,
  PrescriptionType,
  mapMedicineControlToPrescriptionType
} from '../../../models/document.models';
import { AllergyDto } from '../../../models/medical.models';
import { PATIENT_SEX_LABELS, PatientResponseDto, PatientSex, PatientSummaryDto } from '../../../models/patient.models';
import { formatLocalDate } from '../../../shared/utils/date-utils';
import { MedicineSearchAutocompleteComponent } from './medicine-search-autocomplete.component';
import { CidSearchAutocompleteComponent } from './cid-search-autocomplete.component';

interface ItemRuntimeMeta {
  uid: string;
  activeIngredient?: string;
  controlType?: MedicineControlType;
}

interface PendingSplitGroup {
  prescriptionType: PrescriptionType;
  label: string;
  items: DocumentItemDto[];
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
              Preencha os campos ou aplique modelos e pacotes rápidos com prévia A4 em tempo real. A conclusão tornará o documento imutável.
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
        <!-- Tipo de documento em barra dedicada -->
        <div class="rx-doc-type-bar-wrap">
          <span class="rx-doc-type-bar-label">Tipo de documento</span>
          <div id="doc-type-bar" class="rx-doc-type-bar" role="tablist" aria-label="Tipo de documento">
            @for (docType of documentTypeOrder; track docType) {
              <button
                type="button"
                role="tab"
                class="rx-doc-type-btn"
                [class.selected]="selectedType() === docType"
                [attr.data-doc-type]="docType"
                [attr.aria-selected]="selectedType() === docType"
                [disabled]="isTypeLocked()"
                (click)="selectDocumentType(docType)"
              >
                {{ documentTypeLabels[docType] }}
              </button>
            }
          </div>
        </div>

        <!-- Título e Data -->
        <div class="rx-topbar-grid rx-topbar-grid-2">
          <label class="field" for="doc-title">
            Título do documento *
            <input
              id="doc-title"
              type="text"
              formControlName="title"
              placeholder="Ex: Receita Médica, Atestado, Encaminhamento..."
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

              <button
                type="button"
                class="button compact rx-preview-toggle"
                (click)="showMobilePreview.set(!showMobilePreview())"
              >
                <app-icon [name]="showMobilePreview() ? 'eye-off' : 'eye'" [size]="15" />
                {{ showMobilePreview() ? 'Ocultar prévia A4' : 'Ver prévia A4' }}
              </button>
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
          <!-- Seletor de Subtipo Regulatório Anvisa -->
          <section class="rx-subtype-section" aria-label="Tipo de receituário Anvisa">
            <div class="rx-subtype-header">
              <span>Modelo de receituário (Anvisa)</span>
              <small>{{ activePrescriptionMeta().legalBasis }}</small>
            </div>
            <div id="rx-subtype-bar" class="rx-subtype-bar" role="radiogroup" aria-label="Subtipo de receituário">
              @for (subType of prescriptionTypeOrder; track subType) {
                @let meta = prescriptionTypeMetaMap[subType];
                <button
                  type="button"
                  role="radio"
                  class="rx-subtype-btn"
                  [class.selected]="selectedPrescriptionType() === subType"
                  [attr.data-rx-type]="subType"
                  [attr.aria-checked]="selectedPrescriptionType() === subType"
                  (click)="selectPrescriptionType(subType)"
                >
                  <span>{{ meta.label }}</span>
                  <small>{{ meta.copiesCount === 2 ? '2 vias' : '1 via' }}@if (meta.validityDays) { · {{ meta.validityDays }}d }</small>
                </button>
              }
            </div>
            <div class="rx-regulatory-strip" [attr.data-tone]="activePrescriptionMeta().tone">
              <div>
                <strong>{{ activePrescriptionMeta().officialHeader }}</strong>
                <span>
                  · {{ activePrescriptionMeta().copiesCount === 2 ? 'Impressão em 2 vias (Farmácia + Paciente)' : 'Via única' }}
                  @if (calculatedValidUntil(); as validDate) {
                    · Válida até <strong>{{ validDate | date:'dd/MM/yyyy' }}</strong>
                  }
                  @if (activePrescriptionMeta().maxItems; as maxIt) {
                    · Máx. {{ maxIt }} {{ maxIt === 1 ? 'item' : 'substâncias' }} por folha
                  }
                </span>
              </div>
            </div>
          </section>

          <!-- Banner de Pendências Cadastrais + Edição Rápida Inline (RN-07b) -->
          @if (effectivePatientId && missingRegulatoryRequirements().length > 0) {
            <div id="rx-regulatory-banner" class="rx-regulatory-banner" role="alert">
              <div class="rx-regulatory-banner-main">
                <app-icon [name]="'alert'" [size]="18" />
                <div>
                  <strong>Pendência cadastral para {{ activePrescriptionMeta().shortLabel }}:</strong>
                  {{ ' ' }}<span>{{ missingRegulatorySummary() }}</span>
                </div>
              </div>
              <button
                type="button"
                id="btn-open-inline-patient-fix"
                class="button compact"
                (click)="openInlinePatientFix()"
              >
                {{ showInlinePatientFix() ? 'Fechar ajuste rápido' : 'Completar cadastro aqui' }}
              </button>
            </div>

            @if (showInlinePatientFix()) {
              <section id="rx-inline-patient-fix" class="rx-inline-fix" aria-label="Completar dados obrigatórios do paciente">
                <div class="rx-inline-fix-head">
                  <strong>Completar cadastro de {{ displayPatientName() }} sem perder a receita</strong>
                  <small>Salva diretamente no prontuário cadastral do paciente.</small>
                </div>
                <div class="rx-inline-fix-grid">
                  <label class="field" for="inline-pat-sex">
                    Sexo cadastral *
                    <select id="inline-pat-sex" [(ngModel)]="inlineFixSex" [ngModelOptions]="{standalone: true}">
                      <option value="">Selecione...</option>
                      <option value="FEMALE">Feminino</option>
                      <option value="MALE">Masculino</option>
                      <option value="OTHER">Outro</option>
                      <option value="NOT_INFORMED">Não informado</option>
                    </select>
                  </label>
                  <label class="field" for="inline-pat-cep">
                    CEP
                    <div style="display: flex; gap: 6px; margin-top: 9px;">
                      <input
                        id="inline-pat-cep"
                        type="text"
                        [(ngModel)]="inlineFixAddress.postalCode"
                        [ngModelOptions]="{standalone: true}"
                        placeholder="00000-000"
                        maxlength="9"
                        style="margin-top: 0; flex: 1;"
                        (blur)="lookupInlineCep(true)"
                      />
                      <button
                        type="button"
                        id="btn-inline-cep-lookup"
                        class="button compact"
                        [disabled]="isLookingUpInlineCep()"
                        (click)="lookupInlineCep(false)"
                      >
                        {{ isLookingUpInlineCep() ? '...' : 'CEP' }}
                      </button>
                    </div>
                  </label>
                  <label class="field" for="inline-pat-street" style="grid-column: span 2;">
                    Logradouro *
                    <input
                      id="inline-pat-street"
                      type="text"
                      [(ngModel)]="inlineFixAddress.street"
                      [ngModelOptions]="{standalone: true}"
                      placeholder="Rua, Avenida..."
                    />
                  </label>
                  <label class="field" for="inline-pat-number">
                    Número
                    <input id="inline-pat-number" type="text" [(ngModel)]="inlineFixAddress.number" [ngModelOptions]="{standalone: true}" />
                  </label>
                  <label class="field" for="inline-pat-neighborhood">
                    Bairro
                    <input id="inline-pat-neighborhood" type="text" [(ngModel)]="inlineFixAddress.neighborhood" [ngModelOptions]="{standalone: true}" />
                  </label>
                  <label class="field" for="inline-pat-city">
                    Cidade *
                    <input id="inline-pat-city" type="text" [(ngModel)]="inlineFixAddress.city" [ngModelOptions]="{standalone: true}" />
                  </label>
                  <label class="field" for="inline-pat-state">
                    UF *
                    <input id="inline-pat-state" type="text" [(ngModel)]="inlineFixAddress.state" [ngModelOptions]="{standalone: true}" maxlength="2" placeholder="SP" />
                  </label>
                </div>
                <div class="rx-inline-fix-actions">
                  <button type="button" class="button compact" (click)="showInlinePatientFix.set(false)" [disabled]="isSavingInlineFix()">
                    Cancelar
                  </button>
                  <button
                    type="button"
                    id="btn-save-inline-patient-fix"
                    class="button primary compact"
                    [disabled]="isSavingInlineFix()"
                    (click)="saveInlinePatientFix()"
                  >
                    {{ isSavingInlineFix() ? 'Salvando...' : 'Salvar e liberar receita' }}
                  </button>
                </div>
              </section>
            }
          }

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

                    @if (getItemDurationWarning(itemGroup); as durWarn) {
                      <div class="rx-duration-warning" role="status">
                        <app-icon [name]="'alert'" [size]="15" />
                        <span>{{ durWarn }}</span>
                      </div>
                    }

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

              <!-- Bloco Específico de Talonário / Termo para Notificações A/B/C2 -->
              @if (activePrescriptionMeta().requiresNotificationNumber) {
                <section id="rx-notification-card" class="rx-general-notes rx-notification-card" aria-label="Dados do talonário oficial Anvisa">
                  <div class="rx-fav-label" style="margin-bottom: 10px;">
                    <span>Dados do Talonário Oficial ({{ activePrescriptionMeta().shortLabel }})</span>
                  </div>
                  <div class="document-grid" style="gap: 12px;">
                    <label class="field" for="rx-notification-number" style="margin: 0;">
                      Nº da Notificação / Talonário *
                      <input
                        id="rx-notification-number"
                        type="text"
                        formControlName="notificationNumber"
                        placeholder="Ex: SP-2026-000148"
                        maxlength="60"
                      />
                    </label>
                    <label class="field" for="rx-notification-series" style="margin: 0;">
                      Série / UF (opcional)
                      <input
                        id="rx-notification-series"
                        type="text"
                        formControlName="notificationSeries"
                        placeholder="Ex: Série A / SP"
                        maxlength="30"
                      />
                    </label>
                  </div>
                  <small style="display: block; color: var(--muted); margin-top: 8px; font-size: 12px;">
                    Enquanto a integração SNCR (RDC 873/2024) e ICP-Brasil não estiver ativa, utilize o número do talonário oficial azul/amarelo e imprima o espelho de orientação ao paciente.
                  </small>

                  @if (activePrescriptionMeta().requiresConsentTerm) {
                    <label class="check-field" style="display: flex; align-items: flex-start; gap: 8px; margin-top: 12px; font-size: 13px; cursor: pointer;">
                      <input id="rx-consent-term" type="checkbox" formControlName="consentTermAcknowledged" style="margin-top: 3px;" />
                      <span>
                        <strong>Confirmo que o Termo de Conhecimento de Risco e Consentimento (2 vias — Lista C2)</strong> foi explicado e será assinado junto ao paciente na impressão.
                      </span>
                    </label>
                  }
                </section>
              }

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
                @if (activePrescriptionMeta().copiesCount === 2) {
                  <div class="rx-preview-copy-switch" role="group" aria-label="Alternar via na prévia">
                    <button
                      type="button"
                      class="rx-chip"
                      [class.active]="previewCopyIndex() === 1"
                      (click)="previewCopyIndex.set(1)"
                    >
                      1ª Via (Farmácia)
                    </button>
                    <button
                      type="button"
                      class="rx-chip"
                      [class.active]="previewCopyIndex() === 2"
                      (click)="previewCopyIndex.set(2)"
                    >
                      2ª Via (Paciente)
                    </button>
                  </div>
                }
              </div>

              <div class="rx-a4-sheet" [attr.data-rx-tone]="activePrescriptionMeta().tone">
                <div>
                  <div class="rx-a4-head">
                    <div>
                      <strong>{{ effectiveDocument?.clinicName || 'AppClin Clínica Médica' }}</strong>
                      <small>{{ effectiveDocument?.unitName || 'Receituário Médico Digital' }}</small>
                    </div>
                    <div style="text-align: right;">
                      <strong style="font-size: 12px;">{{ activePrescriptionMeta().officialHeader }}</strong>
                      <small>
                        {{ (docForm.get('documentDate')?.value | date:'dd/MM/yyyy') || '' }}
                        @if (activePrescriptionMeta().copiesCount === 2) {
                          · {{ previewCopyIndex() === 1 ? '1ª VIA — FARMÁCIA' : '2ª VIA — PACIENTE' }}
                        }
                      </small>
                      @if (calculatedValidUntil(); as validDate) {
                        <small style="display: block; font-weight: 600; color: var(--primary-dark);">
                          Válida até {{ validDate | date:'dd/MM/yyyy' }}
                        </small>
                      }
                    </div>
                  </div>

                  <div class="rx-a4-patient">
                    <div>
                      <span>
                        <strong>Paciente:</strong>
                        {{ displayPatientName() || 'Selecione um paciente' }}
                      </span>
                      @if (selectedPrescriptionType() === 'ANTIMICROBIAL' || selectedPrescriptionType() === 'SPECIAL_RETINOID_C2') {
                        <div style="margin-top: 2px; font-size: 11px; color: var(--muted);">
                          Sexo: {{ formatPatientSexLabel(selectedPatientDetail()?.sex || selectedPatientSummary?.sex) || 'Pendente' }}
                          @if (displayPatientAgeLabel(); as ageLbl) {
                            · Idade: {{ ageLbl }}
                          }
                        </div>
                      }
                      @if (activePrescriptionMeta().requiresPatientAddress) {
                        <div style="margin-top: 2px; font-size: 11px; color: var(--muted);">
                          Endereço: {{ displayPatientAddressFormatted() || 'Endereço completo pendente' }}
                        </div>
                      }
                    </div>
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
                  @if (selectedPrescriptionType() === 'SPECIAL_CONTROL_C1') {
                    <div class="rx-a4-c1-mini">
                      <span><strong>Comprador:</strong> Nome / RG / Endereço / Telefone</span>
                      <span><strong>Fornecedor:</strong> Carimbo / Assinatura / Data</span>
                    </div>
                  }
                  @if (activePrescriptionMeta().requiresNotificationNumber && docForm.get('notificationNumber')?.value) {
                    <div style="margin-bottom: 8px; font-size: 11px; font-weight: 600; color: var(--ink);">
                      Notificação nº {{ docForm.get('notificationNumber')?.value }}
                      @if (docForm.get('notificationSeries')?.value) {
                        ({{ docForm.get('notificationSeries')?.value }})
                      }
                    </div>
                  }
                  <div class="rx-a4-sign-line"></div>
                  <div><strong>{{ displayDoctorName() }}</strong></div>
                  <div>Documento em elaboração · Conferência prévia à conclusão</div>
                </div>
              </div>
            </aside>
          </div>
        }

        <!-- ==================== DEMAIS DOCUMENTOS (SPLIT-VIEW COM PRÉVIA A4 AO VIVO) ==================== -->
        @if (selectedType() !== 'PRESCRIPTION') {
          <div class="rx-workspace" id="doc-non-rx-workspace">
            <div class="rx-editor-col">
              <!-- ==================== CAMPOS DE ATESTADO ==================== -->
              @if (selectedType() === 'CERTIFICATE') {
                <div style="margin-top: 8px;">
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

                  <div class="rx-note-chips" style="margin: 4px 0 12px;" aria-label="Atalhos de dias de afastamento">
                    @for (d of certificateDayPresets; track d) {
                      <button
                        type="button"
                        class="rx-chip"
                        [class.active]="Number(docForm.get('days')?.value) === d"
                        (click)="applyCertificateDaysPreset(d)"
                      >
                        {{ d }} {{ d === 1 ? 'dia' : 'dias' }}
                      </button>
                    }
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
                      <button type="button" class="button compact" (click)="applyCertificatePreset('GRIPAL_2D')">
                        Afastamento 2 dias (Síndrome Gripal)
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
                <section id="exam-packages-box" class="rx-favorites-box" aria-label="Pacotes rápidos de exames">
                  <div class="rx-fav-section">
                    <div class="rx-fav-label">
                      <span>Pacotes de exames (1 clique)</span>
                    </div>
                    <div class="rx-fav-list">
                      @for (pkg of examPackages; track pkg.id) {
                        <div class="rx-fav-chip">
                          <button
                            type="button"
                            class="rx-fav-apply"
                            [attr.data-exam-pkg]="pkg.id"
                            (click)="applyExamPackage(pkg)"
                          >
                            <app-icon [name]="'star'" [size]="13" />
                            <span>{{ pkg.name }}</span>
                            <small>({{ pkg.items.length }})</small>
                          </button>
                        </div>
                      }
                    </div>
                  </div>

                  <div class="rx-fav-section">
                    <div class="rx-fav-label">
                      <span>Exames frequentes (adicionar rápido)</span>
                    </div>
                    <div class="rx-note-chips" style="margin: 0;">
                      @for (quickExam of quickExamItems; track quickExam.name) {
                        <button
                          type="button"
                          class="rx-chip"
                          (click)="appendQuickExam(quickExam.name, quickExam.notes)"
                        >
                          + {{ quickExam.name }}
                        </button>
                      }
                    </div>
                  </div>
                </section>

                <fieldset class="patient-fieldset" style="margin-top: 8px;">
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

                <label class="field" style="margin-top: 12px;">
                  Justificativa clínica (opcional)
                  <textarea formControlName="justification" rows="2" placeholder="Indicação médica para os exames solicitados..."></textarea>
                </label>
              }

              <!-- ==================== DECLARAÇÃO DE COMPARECIMENTO ==================== -->
              @if (selectedType() === 'ATTENDANCE_DECLARATION') {
                <section id="doc-attendance-section" class="rx-general-notes" style="margin-top: 8px;">
                  <div class="rx-fav-label" style="margin-bottom: 10px;">
                    <span>Horário de permanência e acompanhante (sem exposição de CID ou dias de afastamento)</span>
                  </div>

                  <div class="rx-note-chips" style="margin-bottom: 12px;">
                    <button type="button" class="rx-chip" (click)="applyAttendancePreset('08:00', '11:30')">Manhã (08:00–11:30)</button>
                    <button type="button" class="rx-chip" (click)="applyAttendancePreset('13:30', '17:00')">Tarde (13:30–17:00)</button>
                    <button type="button" class="rx-chip" (click)="applyAttendancePreset('09:00', '10:00')">Consulta 1h (09:00–10:00)</button>
                  </div>

                  <div class="document-grid" style="gap: 12px; margin-bottom: 14px;">
                    <label class="field" for="att-arrival-time">
                      Horário de entrada *
                      <input id="att-arrival-time" type="time" formControlName="arrivalTime" />
                    </label>
                    <label class="field" for="att-departure-time">
                      Horário de saída *
                      <input id="att-departure-time" type="time" formControlName="departureTime" />
                    </label>
                    <label class="field" for="att-companion-name">
                      Nome do acompanhante (opcional)
                      <input id="att-companion-name" type="text" formControlName="companionName" placeholder="Se houver acompanhante..." maxlength="150" />
                    </label>
                    <label class="field" for="att-companion-doc">
                      Documento do acompanhante (opcional)
                      <input id="att-companion-doc" type="text" formControlName="companionDocument" placeholder="RG ou CPF do acompanhante" maxlength="40" />
                    </label>
                  </div>

                  <div style="margin-bottom: 10px;">
                    <button type="button" id="btn-sync-attendance-text" class="button compact" (click)="syncAttendanceDeclarationText()">
                      Atualizar texto com horários e acompanhante
                    </button>
                  </div>

                  <label class="field" for="doc-attendance-text">
                    Texto da declaração *
                    <textarea
                      id="doc-attendance-text"
                      formControlName="text"
                      rows="4"
                      placeholder="Declaro para os devidos fins que o(a) paciente compareceu..."
                    ></textarea>
                  </label>
                </section>
              }

              <!-- ==================== GUIA DE ENCAMINHAMENTO ==================== -->
              @if (selectedType() === 'REFERRAL') {
                <section id="doc-referral-section" class="rx-general-notes" style="margin-top: 8px;">
                  <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 12px;">
                    <span class="rx-fav-label" style="margin: 0;">Guia de Referência e Contrarreferência</span>
                    @if (effectiveEncounterId) {
                      <button
                        type="button"
                        id="btn-pull-encounter-summary"
                        class="button compact"
                        [disabled]="isPullingEncounterSummary()"
                        (click)="pullEncounterSummaryToReferral()"
                      >
                        {{ isPullingEncounterSummary() ? 'Importando...' : 'Puxar resumo e sinais vitais do atendimento' }}
                      </button>
                    }
                  </div>

                  <div class="document-grid" style="gap: 12px; margin-bottom: 14px;">
                    <label class="field" for="ref-target-specialty">
                      Especialidade / Serviço de destino *
                      <input
                        id="ref-target-specialty"
                        type="text"
                        formControlName="targetSpecialty"
                        list="referral-specialties-list"
                        placeholder="Ex: Cardiologia, Ortopedia, Psicologia..."
                        maxlength="120"
                      />
                      <datalist id="referral-specialties-list">
                        <option value="Cardiologia"></option>
                        <option value="Endocrinologia"></option>
                        <option value="Neurologia"></option>
                        <option value="Ortopedia"></option>
                        <option value="Dermatologia"></option>
                        <option value="Ginecologia e Obstetrícia"></option>
                        <option value="Psiquiatria"></option>
                        <option value="Psicologia"></option>
                        <option value="Fisioterapia"></option>
                        <option value="Nutrição"></option>
                      </datalist>
                    </label>

                    <label class="field" for="ref-urgency">
                      Prioridade clínica
                      <select id="ref-urgency" formControlName="referralUrgency">
                        <option value="ELETIVO">Eletivo / Rotina</option>
                        <option value="PRIORITARIO">Prioritário / Breve</option>
                        <option value="URGENCIA">Urgência</option>
                      </select>
                    </label>
                  </div>

                  <label class="field" for="doc-referral-text" style="margin-bottom: 14px;">
                    Motivo do encaminhamento e resumo clínico *
                    <textarea
                      id="doc-referral-text"
                      formControlName="text"
                      rows="5"
                      placeholder="Descreva o quadro clínico, sinais vitais relevantes, hipótese diagnóstica e objetivo da avaliação especializada..."
                    ></textarea>
                  </label>

                  <label class="field" for="doc-referral-notes" style="margin-bottom: 0;">
                    Exames realizados / medicações em uso (opcional)
                    <textarea
                      id="doc-referral-notes"
                      formControlName="justification"
                      rows="2"
                      placeholder="Ex: ECG e perfil lipídico anexados; em uso de Losartana 50mg..."
                    ></textarea>
                  </label>
                </section>
              }

              <!-- ==================== RELATÓRIO / LAUDO MÉDICO ==================== -->
              @if (selectedType() === 'MEDICAL_REPORT') {
                <section id="doc-report-section" class="rx-general-notes" style="margin-top: 8px;">
                  <div class="rx-fav-label" style="margin-bottom: 8px;">
                    <span>Finalidade e conteúdo do relatório/laudo</span>
                  </div>

                  <div class="rx-note-chips" style="margin-bottom: 10px;">
                    @for (purpose of reportPurposeOptions; track purpose) {
                      <button
                        type="button"
                        class="rx-chip"
                        [class.active]="docForm.get('reportPurpose')?.value === purpose"
                        (click)="docForm.patchValue({ reportPurpose: purpose })"
                      >
                        {{ purpose }}
                      </button>
                    }
                  </div>

                  <label class="field" for="rep-purpose" style="margin-bottom: 14px;">
                    Finalidade do relatório *
                    <input
                      id="rep-purpose"
                      type="text"
                      formControlName="reportPurpose"
                      placeholder="Ex: Perícia Médica / INSS, Operadora / Convênio, Pré-operatório..."
                      maxlength="120"
                    />
                  </label>

                  <div class="rx-note-chips" style="margin-bottom: 10px;">
                    <button type="button" class="rx-chip" (click)="applyMedicalReportTemplate('INSS')">+ Estrutura Pericial / INSS</button>
                    <button type="button" class="rx-chip" (click)="applyMedicalReportTemplate('CLINICO')">+ Evolução Clínica</button>
                    <button type="button" class="rx-chip" (click)="applyMedicalReportTemplate('PRE_OP')">+ Parecer Pré-operatório</button>
                  </div>

                  <div style="margin: 14px 0;">
                    <label style="font-size: 13px; font-weight: 600; display: block; margin-bottom: 6px; color: var(--ink);">
                      CID-10 relacionado (opcional)
                    </label>
                    <app-cid-search-autocomplete
                      [selectedCidCode]="docForm.get('cidCode')?.value"
                      [selectedCidDescription]="docForm.get('cidDescription')?.value"
                      (cidSelected)="onCidSelected($event)"
                      (cidCleared)="onCidCleared()"
                    />
                  </div>

                  @if (docForm.get('cidCode')?.value) {
                    <div style="margin: 10px 0 14px; padding: 10px 14px; background: #f8fafc; border: 1px solid var(--line); border-radius: 6px;">
                      <label style="display: flex; align-items: flex-start; gap: 8px; cursor: pointer; font-size: 13px; font-weight: 500; color: var(--ink);">
                        <input type="checkbox" formControlName="showCidOnPrint" style="margin-top: 3px;" />
                        <span>
                          <strong>Imprimir código CID-10 no relatório/laudo</strong>
                          <small style="display: block; color: var(--muted); margin-top: 2px;">
                            Mediante autorização expressa do paciente (Resoluções CFM nº 1.658/2002 e 1.851/2008).
                          </small>
                        </span>
                      </label>
                    </div>
                  }

                  <label class="field" for="doc-report-text" style="margin-bottom: 14px;">
                    Descrição clínica / laudo *
                    <textarea
                      id="doc-report-text"
                      formControlName="text"
                      rows="6"
                      placeholder="Descreva o histórico clínico, achados relevantes, tratamentos instituídos e estado atual..."
                    ></textarea>
                  </label>

                  <label class="field" for="doc-report-conclusion" style="margin-bottom: 0;">
                    Conclusão / Recomendações (opcional)
                    <textarea
                      id="doc-report-conclusion"
                      formControlName="justification"
                      rows="2"
                      placeholder="Conclusão objetiva para a finalidade solicitada..."
                    ></textarea>
                  </label>
                </section>
              }

              <!-- ==================== TERMO DE CONSENTIMENTO (TCLE) ==================== -->
              @if (selectedType() === 'CONSENT_TERM') {
                <section id="doc-consent-section" class="rx-general-notes" style="margin-top: 8px;">
                  <div class="rx-fav-label" style="margin-bottom: 8px;">
                    <span>Biblioteca de Termos de Consentimento (TCLE)</span>
                  </div>

                  <div class="rx-note-chips" style="margin-bottom: 12px;">
                    <button type="button" class="rx-chip" (click)="applyConsentTemplate('PROC')">Procedimento Ambulatorial</button>
                    <button type="button" class="rx-chip" (click)="applyConsentTemplate('TELE')">Teleconsulta (CFM 2.314/2022)</button>
                    <button type="button" class="rx-chip" (click)="applyConsentTemplate('INJETAVEL')">Aplicação Injetável / Infiltração</button>
                    <button type="button" class="rx-chip" (click)="applyConsentTemplate('IMAGEM')">Uso Clínico de Imagem</button>
                  </div>

                  <label class="field" for="doc-consent-text" style="margin-bottom: 14px;">
                    Conteúdo do Termo de Consentimento *
                    <textarea
                      id="doc-consent-text"
                      formControlName="text"
                      rows="7"
                      placeholder="Selecione um modelo acima ou redija o termo livre e esclarecido..."
                    ></textarea>
                  </label>

                  <label class="field" for="doc-consent-notes" style="margin-bottom: 14px;">
                    Riscos ou observações específicas discutidas (opcional)
                    <textarea
                      id="doc-consent-notes"
                      formControlName="justification"
                      rows="2"
                      placeholder="Ex: Esclarecido sobre edema local transitório e alternativas terapêuticas..."
                    ></textarea>
                  </label>

                  <label class="check-field" style="display: flex; align-items: flex-start; gap: 8px; padding: 10px 12px; background: #f3f8f6; border: 1px solid #cde0d8; border-radius: 8px; font-size: 13px; cursor: pointer;">
                    <input id="doc-patient-accepted-term" type="checkbox" formControlName="patientAcceptedTerm" style="margin-top: 3px;" />
                    <span>
                      <strong>Confirmo que o paciente (ou responsável legal) recebeu esclarecimento verbal, compreendeu os riscos/benefícios e manifestou aceite livre e esclarecido. *</strong>
                    </span>
                  </label>
                </section>
              }
            </div>

            <!-- Coluna Direita: Prévia A4 em Tempo Real para Exames, Atestados e Demais Documentos -->
            <aside id="doc-live-preview-panel" class="rx-preview-panel" [class.mobile-hidden]="!showMobilePreview()" aria-label="Prévia do documento em A4">
              <div class="rx-preview-bar">
                <span>Prévia ao vivo (Folha A4)</span>
                <span class="doc-status-pill">{{ documentTypeLabels[selectedType()] }}</span>
              </div>

              <div class="rx-a4-sheet">
                <div>
                  <div class="rx-a4-head">
                    <div>
                      <strong>{{ effectiveDocument?.clinicName || 'AppClin Clínica Médica' }}</strong>
                      <small>{{ effectiveDocument?.unitName || 'Documento Clínico Digital' }}</small>
                    </div>
                    <div style="text-align: right;">
                      <strong style="font-size: 12px;">{{ previewDocTitle() }}</strong>
                      <small>{{ (docForm.get('documentDate')?.value | date:'dd/MM/yyyy') || '' }}</small>
                    </div>
                  </div>

                  <div class="rx-a4-patient">
                    <div>
                      <span>
                        <strong>Paciente:</strong>
                        {{ displayPatientName() || 'Selecione um paciente' }}
                      </span>
                    </div>
                    @if (selectedPatientSummary?.cpf) {
                      <span>CPF: {{ selectedPatientSummary!.cpf | cpf }}</span>
                    }
                  </div>

                  @if (selectedType() === 'CERTIFICATE') {
                    <div style="margin-bottom: 12px; padding: 8px 10px; background: #f4f9f6; border: 1px solid #cde0d8; border-radius: 6px; font-size: 12px; color: #0f5b4e;">
                      {{ returnDateSummary || ('Afastamento de ' + (docForm.get('days')?.value || 1) + ' dia(s)') }}
                    </div>
                    <p style="white-space: pre-wrap; margin: 10px 0; font-size: 13px; line-height: 1.65;">
                      {{ previewBodyText() || 'Preencha ou aplique um modelo rápido de atestado à esquerda para visualizar o texto oficial.' }}
                    </p>
                    @if (previewCid(); as cidInfo) {
                      @if (cidInfo.showOnPrint) {
                        <div style="margin-top: 10px; font-size: 12px; font-weight: 600;">
                          CID-10: {{ cidInfo.code }}@if (cidInfo.description) { — {{ cidInfo.description }} }
                        </div>
                      } @else {
                        <div style="margin-top: 10px; font-size: 11px; color: var(--muted); font-style: italic;">
                          CID-10 registrado em prontuário (oculto na impressão conforme sigilo CFM).
                        </div>
                      }
                    }
                    @if (previewJustification()) {
                      <div style="margin-top: 12px; padding-top: 8px; border-top: 1px solid var(--line); font-size: 12px;">
                        <strong>Observações complementares:</strong>
                        <p style="margin: 4px 0 0; white-space: pre-wrap;">{{ previewJustification() }}</p>
                      </div>
                    }
                  } @else if (selectedType() === 'EXAMS') {
                    @if (validExamItems().length === 0) {
                      <p style="text-align: center; color: var(--muted); font-style: italic; padding: 40px 12px;">
                        Adicione exames ou selecione um pacote ao lado para visualizar a solicitação em A4.
                      </p>
                    } @else {
                      <ol style="padding-left: 18px; margin: 8px 0 14px; font-size: 13px;">
                        @for (ex of validExamItems(); track ex.order) {
                          <li style="margin-bottom: 10px;">
                            <strong>{{ ex.name }}</strong>
                            @if (ex.notes) {
                              <div style="font-size: 11.5px; color: var(--muted); margin-top: 2px;">Preparo: {{ ex.notes }}</div>
                            }
                          </li>
                        }
                      </ol>
                    }
                    @if (previewJustification()) {
                      <div style="margin-top: 12px; padding-top: 8px; border-top: 1px solid var(--line); font-size: 12px;">
                        <strong>Justificativa clínica:</strong>
                        <p style="margin: 4px 0 0; white-space: pre-wrap;">{{ previewJustification() }}</p>
                      </div>
                    }
                  } @else if (selectedType() === 'ATTENDANCE_DECLARATION') {
                    <div style="margin-bottom: 12px; padding: 8px 10px; background: #f4f9f6; border: 1px solid #cde0d8; border-radius: 6px; font-size: 12px;">
                      <strong>Permanência:</strong> {{ docForm.get('arrivalTime')?.value || '--:--' }} às {{ docForm.get('departureTime')?.value || '--:--' }}
                      @if (docForm.get('companionName')?.value?.trim()) {
                        <span> · Acompanhante: {{ docForm.get('companionName')?.value }}</span>
                      }
                    </div>
                    <p style="white-space: pre-wrap; margin: 10px 0; font-size: 13px; line-height: 1.65;">
                      {{ previewBodyText() || 'Informe os horários e o texto da declaração à esquerda.' }}
                    </p>
                  } @else if (selectedType() === 'REFERRAL') {
                    <div style="margin-bottom: 12px; padding: 8px 10px; background: #f4f9f6; border: 1px solid #cde0d8; border-radius: 6px; font-size: 12px; display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap;">
                      <span><strong>Destino:</strong> {{ docForm.get('targetSpecialty')?.value?.trim() || 'Especialidade a definir' }}</span>
                      <span><strong>Prioridade:</strong> {{ previewReferralUrgencyLabel() }}</span>
                    </div>
                    <p style="white-space: pre-wrap; margin: 10px 0; font-size: 13px; line-height: 1.65;">
                      {{ previewBodyText() || 'Descreva o motivo clínico e resumo do caso à esquerda.' }}
                    </p>
                    @if (previewJustification()) {
                      <div style="margin-top: 12px; padding-top: 8px; border-top: 1px solid var(--line); font-size: 12px;">
                        <strong>Exames / Medicações em uso:</strong>
                        <p style="margin: 4px 0 0; white-space: pre-wrap;">{{ previewJustification() }}</p>
                      </div>
                    }
                  } @else if (selectedType() === 'MEDICAL_REPORT') {
                    @if (docForm.get('reportPurpose')?.value?.trim()) {
                      <div style="margin-bottom: 10px; font-size: 12px;">
                        <strong>Finalidade:</strong> {{ docForm.get('reportPurpose')?.value }}
                      </div>
                    }
                    <p style="white-space: pre-wrap; margin: 10px 0; font-size: 13px; line-height: 1.65;">
                      {{ previewBodyText() || 'Preencha o conteúdo do relatório ou aplique uma estrutura ao lado.' }}
                    </p>
                    @if (previewCid(); as cidInfo) {
                      @if (cidInfo.showOnPrint) {
                        <div style="margin-top: 10px; font-size: 12px; font-weight: 600;">
                          CID-10: {{ cidInfo.code }}@if (cidInfo.description) { — {{ cidInfo.description }} }
                        </div>
                      }
                    }
                    @if (previewJustification()) {
                      <div style="margin-top: 12px; padding-top: 8px; border-top: 1px solid var(--line); font-size: 12px;">
                        <strong>Conclusão / Recomendações:</strong>
                        <p style="margin: 4px 0 0; white-space: pre-wrap;">{{ previewJustification() }}</p>
                      </div>
                    }
                  } @else if (selectedType() === 'CONSENT_TERM') {
                    <p style="white-space: pre-wrap; margin: 10px 0; font-size: 13px; line-height: 1.65;">
                      {{ previewBodyText() || 'Selecione um modelo de Termo de Consentimento (TCLE) ao lado.' }}
                    </p>
                    @if (previewJustification()) {
                      <div style="margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--line); font-size: 12px;">
                        <strong>Observações discutidas:</strong>
                        <p style="margin: 4px 0 0; white-space: pre-wrap;">{{ previewJustification() }}</p>
                      </div>
                    }
                    <div style="margin-top: 12px; padding: 8px 10px; background: #eef8f4; border: 1px solid #b5dad0; border-radius: 6px; font-size: 11.5px; color: #0f5b4e;">
                      <strong>Aceite:</strong> {{ docForm.get('patientAcceptedTerm')?.value ? 'Confirmado pelo paciente / responsável' : 'Aguardando confirmação' }}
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

    <!-- Modal de Desmembramento Inteligente de Receita Mista (RN-04) -->
    @if (pendingSplitProposal(); as splitInfo) {
      <div id="rx-split-modal" class="modal-backdrop" (click)="cancelPendingSplit()">
        <div class="modal-container" style="width: min(560px, 100%);" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <span class="eyebrow" style="margin-bottom: 2px;">Conformidade Sanitária Anvisa</span>
            <h3>Receita com medicamentos de regimes diferentes</h3>
          </div>

          <div class="panel-body">
            <p class="form-intro" style="margin-bottom: 14px;">
              {{ splitInfo.reason }}
            </p>
            <p style="font-size: 13px; color: var(--ink); margin: 0 0 10px;">
              Podemos desmembrar automaticamente em receituários separados vinculados a este atendimento:
            </p>
            <div style="display: flex; flex-direction: column; gap: 10px;">
              @for (grp of splitInfo.groups; track grp.prescriptionType + '-' + $index) {
                <div style="border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; background: #f8faf9;">
                  <strong style="font-size: 13px; color: var(--primary-dark);">{{ grp.label }}</strong>
                  <ul style="margin: 6px 0 0; padding-left: 18px; font-size: 12px; color: var(--ink);">
                    @for (it of grp.items; track $index) {
                      <li>{{ it.name }}@if (it.presentation) { — {{ it.presentation }} }</li>
                    }
                  </ul>
                </div>
              }
            </div>
          </div>

          <div class="panel-footer">
            <button
              type="button"
              id="btn-cancel-split-rx"
              class="button"
              [disabled]="isSplittingPrescription()"
              (click)="cancelPendingSplit()"
            >
              Manter item atual
            </button>
            <button
              type="button"
              id="btn-confirm-split-rx"
              class="button primary"
              [disabled]="isSplittingPrescription()"
              (click)="confirmSplitPrescription()"
            >
              {{ isSplittingPrescription() ? 'Desmembrando...' : 'Desmembrar automaticamente' }}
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
  private readonly cepLookup = inject(CepLookupService, { optional: true });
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
  readonly selectedPatientDetail = signal<PatientResponseDto | null>(null);

  readonly patientAllergies = signal<AllergyDto[]>([]);
  readonly previousPrescription = signal<DocumentResponseDto | null>(null);
  readonly templates = signal<PrescriptionTemplateDto[]>([]);
  readonly favoriteItems = signal<PrescriptionFavoriteItemDto[]>([]);

  readonly showMobilePreview = signal<boolean>(false);
  readonly previewCopyIndex = signal<1 | 2>(1);
  readonly expandedFineTuneUids = signal<Set<string>>(new Set());
  readonly acknowledgedAllergyUids = signal<Set<string>>(new Set());
  readonly savingFavoriteUid = signal<string | null>(null);

  readonly showInlinePatientFix = signal<boolean>(false);
  readonly isSavingInlineFix = signal<boolean>(false);
  readonly isLookingUpInlineCep = signal<boolean>(false);
  inlineFixSex: PatientSex | '' = '';
  inlineFixAddress = {
    postalCode: '',
    street: '',
    number: '',
    complement: '',
    neighborhood: '',
    city: '',
    state: ''
  };

  readonly pendingSplitProposal = signal<{
    reason: string;
    groups: PendingSplitGroup[];
  } | null>(null);
  readonly isSplittingPrescription = signal<boolean>(false);

  readonly isSaveTemplateModalOpen = signal<boolean>(false);
  readonly isSavingTemplate = signal<boolean>(false);
  templateModalName = '';
  templateModalCategory = '';

  readonly formRevision = signal<number>(0);

  readonly prescriptionTypeOrder = PRESCRIPTION_TYPE_ORDER;
  readonly prescriptionTypeMetaMap = PRESCRIPTION_TYPE_META;
  readonly documentTypeOrder = DOCUMENT_TYPE_ORDER;
  readonly documentTypeLabels = DOCUMENT_TYPE_LABELS;
  readonly isPullingEncounterSummary = signal<boolean>(false);
  readonly reportPurposeOptions = [
    'Perícia Médica / INSS',
    'Operadora / Convênio',
    'Avaliação Pré-operatória',
    'Aptidão Física / Esportiva',
    'Relatório Assistencial'
  ];
  readonly Number = Number;
  readonly certificateDayPresets = [1, 2, 3, 5, 7, 15];
  readonly examPackages: Array<{
    id: string;
    name: string;
    justification: string;
    items: Array<{ name: string; notes?: string }>;
  }> = [
    {
      id: 'CHECKUP_METABOLICO',
      name: 'Check-up Metabólico',
      justification: 'Rastreamento metabólico, tireoidiano e função hepato-renal de rotina.',
      items: [
        { name: 'Hemograma Completo', notes: 'Jejum de 8 horas.' },
        { name: 'Glicemia em Jejum', notes: 'Jejum de 8 a 12 horas.' },
        { name: 'Hemoglobina Glicada (HbA1c)' },
        { name: 'Colesterol Total e Frações (HDL, LDL, VLDL)', notes: 'Jejum de 8 a 12 horas.' },
        { name: 'Triglicerídeos', notes: 'Jejum de 8 a 12 horas.' },
        { name: 'TSH Ultrassensível e T4 Livre' },
        { name: 'Creatinina e Ureia Séricas' },
        { name: 'TGO (AST) e TGP (ALT)' }
      ]
    },
    {
      id: 'PRE_OP_BASICO',
      name: 'Pré-operatório Básico',
      justification: 'Avaliação clínica pré-operatória de risco cirúrgico.',
      items: [
        { name: 'Hemograma Completo' },
        { name: 'Coagulograma Completo (TAP / TTPA)' },
        { name: 'Glicemia em Jejum', notes: 'Jejum de 8 a 12 horas.' },
        { name: 'Creatinina Sérica' },
        { name: 'Sódio e Potássio Séricos' },
        { name: 'Eletrocardiograma (ECG) de Repouso' },
        { name: 'Radiografia de Tórax (PA e Perfil)' }
      ]
    },
    {
      id: 'TIREOIDE',
      name: 'Rastreio Tireoide',
      justification: 'Investigação de função tireoidiana.',
      items: [
        { name: 'TSH Ultrassensível' },
        { name: 'T4 Livre' },
        { name: 'Anti-TPO (Antiperoxidase Tireoidiana)' },
        { name: 'Ultrassonografia de Tireoide com Doppler' }
      ]
    },
    {
      id: 'URINARIO_RENAL',
      name: 'Investigação Urinária / Renal',
      justification: 'Investigação de sintomas urinários e função renal.',
      items: [
        { name: 'Urina Tipo I (EAS)', notes: 'Colher primeiro jato médio da manhã após higiene local.' },
        { name: 'Urocultura com Antibiograma', notes: 'Colher antes do início de antimicrobiano.' },
        { name: 'Creatinina Sérica' }
      ]
    },
    {
      id: 'HEPATICO_LIPIDICO',
      name: 'Perfil Hepático e Lipídico',
      justification: 'Avaliação de enzimas hepáticas e perfil lipídico.',
      items: [
        { name: 'TGO (AST) e TGP (ALT)' },
        { name: 'Gama-GT e Fosfatase Alcalina' },
        { name: 'Bilirrubinas Totais e Frações' },
        { name: 'Perfil Lipídico Completo', notes: 'Jejum de 8 a 12 horas.' }
      ]
    }
  ];
  readonly quickExamItems: Array<{ name: string; notes?: string }> = [
    { name: 'Hemograma Completo' },
    { name: 'Glicemia em Jejum', notes: 'Jejum de 8 a 12 horas.' },
    { name: 'PCR (Proteína C Reativa)' },
    { name: 'Vitamina D (25-OH)' },
    { name: 'Vitamina B12' },
    { name: 'Ferritina' },
    { name: 'Eletrocardiograma (ECG)' },
    { name: 'Raio-X de Tórax (PA e Perfil)' }
  ];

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
  readonly splitSaved = output<DocumentResponseDto[]>();
  readonly cancel = output<void>();
  readonly discarded = output<void>();

  readonly isSubmitting = signal<boolean>(false);
  readonly selectedType = signal<ClinicalDocumentType>('PRESCRIPTION');
  readonly selectedPrescriptionType = signal<PrescriptionType>('SIMPLE');

  readonly activePrescriptionMeta = computed(() => {
    return PRESCRIPTION_TYPE_META[this.selectedPrescriptionType()] || PRESCRIPTION_TYPE_META.SIMPLE;
  });

  readonly calculatedValidUntil = computed(() => {
    this.formRevision();
    const meta = this.activePrescriptionMeta();
    if (!meta.validityDays) return null;
    const baseStr = this.docForm.get('documentDate')?.value || formatLocalDate();
    const parts = baseStr.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    const dt = new Date(parts[0], parts[1] - 1, parts[2]);
    dt.setDate(dt.getDate() + meta.validityDays);
    const pad = (n: number) => (n < 10 ? '0' + n : String(n));
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  });

  readonly missingRegulatoryRequirements = computed(() => {
    if (this.selectedType() !== 'PRESCRIPTION' || !this.effectivePatientId) return [];
    const meta = this.activePrescriptionMeta();
    const detail = this.selectedPatientDetail();
    if (!detail) return [];

    const missing: Array<'sex' | 'address'> = [];
    if (meta.requiresPatientSex && !detail.sex) {
      missing.push('sex');
    }
    if (meta.requiresPatientAddress) {
      const addr = detail.address;
      if (!addr?.street?.trim() || !addr?.city?.trim() || !addr?.state?.trim()) {
        missing.push('address');
      }
    }
    return missing;
  });

  readonly missingRegulatorySummary = computed(() => {
    const missing = this.missingRegulatoryRequirements();
    const labels: string[] = [];
    if (missing.includes('sex')) labels.push('Sexo cadastral');
    if (missing.includes('address')) labels.push('Endereço completo (logradouro, cidade e UF)');
    return labels.join(' e ');
  });

  readonly docForm = new FormGroup({
    patientId: new FormControl<string>(''),
    type: new FormControl<ClinicalDocumentType>('PRESCRIPTION', [Validators.required]),
    prescriptionType: new FormControl<PrescriptionType>('SIMPLE'),
    notificationNumber: new FormControl<string>(''),
    notificationSeries: new FormControl<string>(''),
    consentTermAcknowledged: new FormControl<boolean>(false),
    title: new FormControl(DOCUMENT_TYPE_LABELS['PRESCRIPTION'], [Validators.required]),
    documentDate: new FormControl(formatLocalDate(), [Validators.required]),
    startDate: new FormControl(formatLocalDate()),
    days: new FormControl<number>(1),
    text: new FormControl(''),
    justification: new FormControl(''),
    cidCode: new FormControl<string | null>(null),
    cidDescription: new FormControl<string | null>(null),
    showCidOnPrint: new FormControl<boolean>(false),
    arrivalTime: new FormControl<string>('08:00'),
    departureTime: new FormControl<string>('09:30'),
    companionName: new FormControl<string>(''),
    companionDocument: new FormControl<string>(''),
    targetSpecialty: new FormControl<string>(''),
    referralUrgency: new FormControl<string>('ELETIVO'),
    reportPurpose: new FormControl<string>(''),
    patientAcceptedTerm: new FormControl<boolean>(false),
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

  readonly validExamItems = computed(() => {
    this.formRevision();
    const rawItems = this.itemsFormArray.getRawValue() as DocumentItemDto[];
    return rawItems
      .filter((it) => Boolean(it?.name?.trim()))
      .map((it, idx) => ({
        order: idx + 1,
        name: it.name!.trim(),
        notes: it.notes?.trim() || undefined
      }));
  });

  readonly previewDocTitle = computed(() => {
    this.formRevision();
    return this.docForm.get('title')?.value?.trim() || DOCUMENT_TYPE_LABELS[this.selectedType()];
  });

  readonly previewBodyText = computed(() => {
    this.formRevision();
    return this.docForm.get('text')?.value?.trim() || '';
  });

  readonly previewCid = computed(() => {
    this.formRevision();
    const code = this.docForm.get('cidCode')?.value?.trim();
    if (!code) return null;
    return {
      code,
      description: this.docForm.get('cidDescription')?.value?.trim() || '',
      showOnPrint: Boolean(this.docForm.get('showCidOnPrint')?.value)
    };
  });

  readonly previewReferralUrgencyLabel = computed(() => {
    this.formRevision();
    switch (this.docForm.get('referralUrgency')?.value) {
      case 'PRIORITARIO':
        return 'Prioritário / Breve';
      case 'URGENCIA':
        return 'Urgência';
      default:
        return 'Eletivo / Rotina';
    }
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
    this.selectedPatientDetail.set(null);
    this.showInlinePatientFix.set(false);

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

    if (this.patientsService) {
      this.patientsService.getById(patientId).subscribe({
        next: (pat) => {
          this.selectedPatientDetail.set(pat);
          if (!this.selectedPatientSummary) {
            this.resolvedPatientById.set({
              id: pat.id,
              name: pat.name,
              socialName: pat.socialName,
              cpf: pat.cpf,
              dob: pat.dob,
              sex: pat.sex,
              phone: pat.phone,
              phoneOwner: pat.phoneOwner,
              active: pat.active
            });
          }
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
      this.selectedPatientDetail.set(null);
      this.showInlinePatientFix.set(false);
      this.acknowledgedAllergyUids.set(new Set());
    }
  }

  loadDocument(doc: DocumentResponseDto | null): void {
    this.currentDocument = doc;
    if (doc?.encounterId) {
      this.encounterIdValue = doc.encounterId;
    }

    if (doc) {
      const rxType: PrescriptionType =
        doc.type === 'PRESCRIPTION' ? (doc.prescriptionType || 'SIMPLE') : 'SIMPLE';
      this.selectedType.set(doc.type);
      this.selectedPrescriptionType.set(rxType);
      this.previewCopyIndex.set(1);
      this.docForm.patchValue({
        patientId: doc.patientId || this.patientId() || '',
        type: doc.type,
        prescriptionType: rxType,
        notificationNumber: doc.notificationNumber || '',
        notificationSeries: doc.notificationSeries || '',
        consentTermAcknowledged: Boolean(doc.consentTermAcknowledged),
        title: doc.title,
        documentDate: doc.documentDate || formatLocalDate(),
        startDate: doc.startDate || formatLocalDate(),
        days: doc.days || 1,
        text: doc.text || '',
        justification: doc.justification || '',
        cidCode: doc.cidCode || null,
        cidDescription: doc.cidDescription || null,
        showCidOnPrint: doc.showCidOnPrint ?? false,
        arrivalTime: doc.arrivalTime || '08:00',
        departureTime: doc.departureTime || '09:30',
        companionName: doc.companionName || '',
        companionDocument: doc.companionDocument || '',
        targetSpecialty: doc.targetSpecialty || '',
        referralUrgency: doc.referralUrgency || 'ELETIVO',
        reportPurpose: doc.reportPurpose || '',
        patientAcceptedTerm: Boolean(doc.patientAcceptedTerm)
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
      this.selectedPrescriptionType.set('SIMPLE');
      this.previewCopyIndex.set(1);
      this.docForm.patchValue({
        patientId: this.patientId() || '',
        type: type,
        prescriptionType: 'SIMPLE',
        notificationNumber: '',
        notificationSeries: '',
        consentTermAcknowledged: false,
        title: DOCUMENT_TYPE_LABELS[type] || 'Documento Clínico',
        documentDate: formatLocalDate(),
        startDate: formatLocalDate(),
        days: 1,
        justification: '',
        cidCode: null,
        cidDescription: null,
        showCidOnPrint: false,
        arrivalTime: '08:00',
        departureTime: '09:30',
        companionName: '',
        companionDocument: '',
        targetSpecialty: '',
        referralUrgency: 'ELETIVO',
        reportPurpose: '',
        patientAcceptedTerm: false
      });
      this.itemsFormArray.clear();
      if (type === 'EXAMS') {
        this.addItem();
      } else if (type === 'CERTIFICATE') {
        this.applyCertificateTemplate('AFAS');
      } else if (type === 'ATTENDANCE_DECLARATION') {
        this.syncAttendanceDeclarationText();
      } else if (type === 'CONSENT_TERM') {
        this.applyConsentTemplate('PROC');
      }
    }
    this.formRevision.update((n) => n + 1);
  }

  selectPrescriptionType(rxType: PrescriptionType, silent = false): void {
    if (this.selectedPrescriptionType() === rxType) return;
    const prevMeta = this.activePrescriptionMeta();
    const nextMeta = PRESCRIPTION_TYPE_META[rxType] || PRESCRIPTION_TYPE_META.SIMPLE;
    this.selectedPrescriptionType.set(rxType);
    this.previewCopyIndex.set(1);

    const currentTitle = (this.docForm.get('title')?.value || '').trim();
    const isDefaultTitle =
      !currentTitle ||
      currentTitle === prevMeta.defaultTitle ||
      currentTitle === DOCUMENT_TYPE_LABELS.PRESCRIPTION ||
      Object.values(PRESCRIPTION_TYPE_META).some((m) => m.defaultTitle === currentTitle);

    this.docForm.patchValue({
      prescriptionType: rxType,
      ...(isDefaultTitle ? { title: nextMeta.defaultTitle } : {})
    });

    if (!silent) {
      const details = nextMeta.copiesCount === 2
        ? `${nextMeta.label} (${nextMeta.copiesCount} vias${nextMeta.validityDays ? ` · validade ${nextMeta.validityDays} dias` : ''})`
        : nextMeta.label;
      this.toast.show(`Receituário definido para ${details}.`);
    }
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
      this.docForm.patchValue({ text: '', justification: '' });
      this.applyCertificateTemplate('AFAS');
    } else if (type === 'ATTENDANCE_DECLARATION') {
      this.itemsFormArray.clear();
      this.docForm.patchValue({ cidCode: null, cidDescription: null, showCidOnPrint: false, justification: '' });
      this.syncAttendanceDeclarationText();
    } else if (type === 'REFERRAL') {
      this.itemsFormArray.clear();
      this.docForm.patchValue({
        text: '',
        justification: '',
        ...(this.docForm.get('referralUrgency')?.value ? {} : { referralUrgency: 'ELETIVO' })
      });
    } else if (type === 'MEDICAL_REPORT') {
      this.itemsFormArray.clear();
      this.docForm.patchValue({ text: '', justification: '' });
    } else if (type === 'CONSENT_TERM') {
      this.itemsFormArray.clear();
      this.docForm.patchValue({ text: '', justification: '', patientAcceptedTerm: false });
      this.applyConsentTemplate('PROC');
    } else if (type === 'EXAMS' && this.itemsFormArray.length === 0) {
      this.addItem();
    }
    this.formRevision.update((n) => n + 1);
  }

  addItem(
    initial?: DocumentItemDto,
    options?: { expandFineTune?: boolean; activeIngredient?: string; controlType?: MedicineControlType }
  ): void {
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
    this.itemMetaMap.set(group, {
      uid,
      activeIngredient: options?.activeIngredient,
      controlType: options?.controlType
    });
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
    const candidateItem: DocumentItemDto = {
      name: medicine.name,
      presentation: medicine.presentation || '',
      dose: this.inferDefaultDose(medicine),
      route: medicine.defaultRoute || 'Oral',
      frequency: 'De 8 em 8 horas',
      duration: medicine.controlType === 'ANTIMICROBIAL' ? 'Por 7 dias' : 'Por 5 dias',
      quantity: '1 caixa'
    };

    const currentType = this.selectedPrescriptionType();
    const itemRequiredType = mapMedicineControlToPrescriptionType(medicine.controlType);
    const existingValidCount = this.validPrescriptionCount();

    if (existingValidCount === 0) {
      if (itemRequiredType !== 'SIMPLE' && currentType === 'SIMPLE') {
        this.selectPrescriptionType(itemRequiredType, true);
        const promotedMeta = PRESCRIPTION_TYPE_META[itemRequiredType];
        this.toast.show(
          `Receita ajustada para ${promotedMeta.label} (${promotedMeta.copiesCount} vias${promotedMeta.validityDays ? ` · validade ${promotedMeta.validityDays} dias` : ''}).`
        );
      }
      this.addItem(candidateItem, {
        activeIngredient: medicine.activeIngredient,
        controlType: medicine.controlType
      });
      this.toast.show(`Adicionado: ${medicine.name}`);
      return;
    }

    const currentMeta = PRESCRIPTION_TYPE_META[currentType];
    const hasClassConflict = medicine.controlType !== undefined && itemRequiredType !== currentType;
    const exceedsItemLimit = currentMeta.maxItems != null && existingValidCount + 1 > currentMeta.maxItems;

    if (hasClassConflict || exceedsItemLimit) {
      this.openMixedSplitModal(candidateItem, medicine, itemRequiredType, currentType, exceedsItemLimit);
      return;
    }

    this.addItem(candidateItem, {
      activeIngredient: medicine.activeIngredient,
      controlType: medicine.controlType
    });
    this.toast.show(`Adicionado: ${medicine.name}`);
  }

  private openMixedSplitModal(
    newItem: DocumentItemDto,
    medicine: MedicineCatalogDto,
    newType: PrescriptionType,
    currentType: PrescriptionType,
    exceedsItemLimit: boolean
  ): void {
    const existingItems = this.validPrescriptionItems().map((it) => ({ ...it }));
    const groupsByType = new Map<PrescriptionType, DocumentItemDto[]>();

    for (const control of this.itemsFormArray.controls) {
      const val = control.getRawValue() as DocumentItemDto;
      if (!val.name?.trim()) continue;
      const meta = this.itemMetaMap.get(control);
      const itemRxType = meta?.controlType ? mapMedicineControlToPrescriptionType(meta.controlType) : currentType;
      const targetList = groupsByType.get(itemRxType) || [];
      targetList.push({
        name: val.name.trim(),
        presentation: val.presentation?.trim() || undefined,
        dose: val.dose?.trim() || undefined,
        route: val.route?.trim() || undefined,
        frequency: val.frequency?.trim() || undefined,
        duration: val.duration?.trim() || undefined,
        quantity: val.quantity?.trim() || undefined,
        notes: val.notes?.trim() || undefined
      });
      groupsByType.set(itemRxType, targetList);
    }

    const newTargetType = exceedsItemLimit ? newType : newType;
    const groups: PendingSplitGroup[] = [];

    for (const [rxType, items] of groupsByType.entries()) {
      const m = PRESCRIPTION_TYPE_META[rxType];
      groups.push({
        prescriptionType: rxType,
        label: `${m.label} (${m.copiesCount} ${m.copiesCount === 2 ? 'vias' : 'via'})`,
        items
      });
    }

    const existingSameGroup = groups.find(
      (g) => g.prescriptionType === newTargetType &&
        (PRESCRIPTION_TYPE_META[g.prescriptionType].maxItems == null ||
          g.items.length < PRESCRIPTION_TYPE_META[g.prescriptionType].maxItems!)
    );

    if (existingSameGroup) {
      existingSameGroup.items.push(newItem);
    } else {
      const nm = PRESCRIPTION_TYPE_META[newTargetType];
      groups.push({
        prescriptionType: newTargetType,
        label: `${nm.label} (${nm.copiesCount} ${nm.copiesCount === 2 ? 'vias' : 'via'})`,
        items: [newItem]
      });
    }

    const reason = exceedsItemLimit
      ? `${PRESCRIPTION_TYPE_META[currentType].label} permite no máximo ${PRESCRIPTION_TYPE_META[currentType].maxItems} medicamento(s) por folha. Ao incluir ${medicine.name} (${existingItems.length + 1} itens), é necessário gerar outro receituário.`
      : `O medicamento ${medicine.name} exige ${PRESCRIPTION_TYPE_META[newType].label}, incompatível na mesma folha com ${PRESCRIPTION_TYPE_META[currentType].label}.`;

    this.pendingSplitProposal.set({ reason, groups });
  }

  cancelPendingSplit(): void {
    if (this.isSplittingPrescription()) return;
    this.pendingSplitProposal.set(null);
  }

  confirmSplitPrescription(): void {
    const proposal = this.pendingSplitProposal();
    if (!proposal || this.isSplittingPrescription()) return;

    const hasEncounter = Boolean(
      this.effectiveEncounterId && this.effectiveEncounterId !== '00000000-0000-0000-0000-000000000000'
    );
    if (!hasEncounter && !this.effectivePatientId) {
      this.toast.show('Selecione o paciente antes de desmembrar o receituário.');
      return;
    }

    const payloadGroups: PrescriptionSplitGroupDto[] = proposal.groups.map((grp) => ({
      prescriptionType: grp.prescriptionType,
      title: PRESCRIPTION_TYPE_META[grp.prescriptionType].defaultTitle,
      justification: this.docForm.get('justification')?.value?.trim() || undefined,
      items: grp.items.map((it, idx) => ({ ...it, itemOrder: idx + 1 }))
    }));

    this.isSplittingPrescription.set(true);
    this.documentsService
      .splitPrescription({
        encounterId: hasEncounter ? this.effectiveEncounterId : undefined,
        patientId: this.effectivePatientId || undefined,
        documentDate: this.docForm.get('documentDate')?.value || formatLocalDate(),
        groups: payloadGroups
      })
      .subscribe({
        next: (docs) => {
          this.isSplittingPrescription.set(false);
          this.pendingSplitProposal.set(null);
          this.toast.show(`${docs.length} receituários separados criados como rascunho!`);
          this.splitSaved.emit(docs);
        },
        error: (err) => {
          this.isSplittingPrescription.set(false);
          if (err?.status !== 422) {
            this.toast.show(err.error?.detail || 'Erro ao desmembrar receituário.');
          }
        }
      });
  }

  openInlinePatientFix(): void {
    const nextState = !this.showInlinePatientFix();
    this.showInlinePatientFix.set(nextState);
    if (nextState) {
      const detail = this.selectedPatientDetail();
      this.inlineFixSex = (detail?.sex || '') as PatientSex | '';
      this.inlineFixAddress = {
        postalCode: detail?.address?.postalCode || detail?.address?.zipCode || '',
        street: detail?.address?.street || '',
        number: detail?.address?.number || '',
        complement: detail?.address?.complement || '',
        neighborhood: detail?.address?.neighborhood || '',
        city: detail?.address?.city || '',
        state: detail?.address?.state || ''
      };
    }
  }

  lookupInlineCep(silentIfMissing = false): void {
    const digits = (this.inlineFixAddress.postalCode || '').replace(/\D/g, '');
    if (digits.length !== 8) {
      if (!silentIfMissing) {
        this.toast.warning('Informe um CEP válido com 8 dígitos.');
      }
      return;
    }
    const formatted = digits.replace(/(\d{5})(\d{3})/, '$1-$2');
    this.inlineFixAddress.postalCode = formatted;
    if (!this.cepLookup) return;

    this.isLookingUpInlineCep.set(true);
    this.cepLookup.lookup(digits).subscribe({
      next: (addr) => {
        this.isLookingUpInlineCep.set(false);
        if (!addr) {
          if (!silentIfMissing) {
            this.toast.warning('CEP não encontrado. Preencha manualmente.');
          }
          return;
        }
        this.inlineFixAddress.street = addr.street || this.inlineFixAddress.street;
        this.inlineFixAddress.neighborhood = addr.neighborhood || this.inlineFixAddress.neighborhood;
        this.inlineFixAddress.city = addr.city || this.inlineFixAddress.city;
        this.inlineFixAddress.state = addr.state || this.inlineFixAddress.state;
        this.toast.success('Endereço preenchido via CEP.');
      },
      error: () => {
        this.isLookingUpInlineCep.set(false);
      }
    });
  }

  saveInlinePatientFix(): void {
    const pid = this.effectivePatientId;
    if (!pid || !this.patientsService) return;

    const missing = this.missingRegulatoryRequirements();
    if (missing.includes('sex') && !this.inlineFixSex) {
      this.toast.show('Selecione o sexo cadastral do paciente.');
      return;
    }
    if (missing.includes('address') && (!this.inlineFixAddress.street.trim() || !this.inlineFixAddress.city.trim() || !this.inlineFixAddress.state.trim())) {
      this.toast.show('Preencha logradouro, cidade e UF do paciente.');
      return;
    }

    this.isSavingInlineFix.set(true);
    this.patientsService
      .updateRegulatoryProfile(pid, {
        sex: this.inlineFixSex ? (this.inlineFixSex as PatientSex) : null,
        address: {
          postalCode: this.inlineFixAddress.postalCode.trim() || undefined,
          street: this.inlineFixAddress.street.trim() || undefined,
          number: this.inlineFixAddress.number.trim() || undefined,
          complement: this.inlineFixAddress.complement.trim() || undefined,
          neighborhood: this.inlineFixAddress.neighborhood.trim() || undefined,
          city: this.inlineFixAddress.city.trim() || undefined,
          state: this.inlineFixAddress.state.trim().toUpperCase() || undefined
        }
      })
      .subscribe({
        next: (updated) => {
          this.isSavingInlineFix.set(false);
          this.selectedPatientDetail.set(updated);
          this.showInlinePatientFix.set(false);
          this.toast.success('Dados cadastrais do paciente atualizados! Receita preservada.');
        },
        error: (err) => {
          this.isSavingInlineFix.set(false);
          this.toast.show(err.error?.detail || 'Não foi possível atualizar o cadastro do paciente.');
        }
      });
  }

  formatPatientSexLabel(sex?: PatientSex | null): string | null {
    return sex ? PATIENT_SEX_LABELS[sex] || null : null;
  }

  displayPatientAgeLabel(): string | null {
    const dob = this.selectedPatientDetail()?.dob || this.selectedPatientSummary?.dob || this.effectiveDocument?.patientDob;
    if (!dob) return null;
    const birth = new Date(dob + 'T00:00:00');
    if (isNaN(birth.getTime())) return null;
    const today = new Date();
    let years = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) years--;
    return `${Math.max(0, years)} anos`;
  }

  displayPatientAddressFormatted(): string | null {
    const addr = this.selectedPatientDetail()?.address;
    if (!addr) return this.effectiveDocument?.patientFullAddress || null;
    const parts = [
      [addr.street?.trim(), addr.number?.trim()].filter(Boolean).join(', '),
      addr.neighborhood?.trim(),
      [addr.city?.trim(), addr.state?.trim()].filter(Boolean).join('/'),
      addr.postalCode?.trim() ? `CEP ${addr.postalCode.trim()}` : ''
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(' - ') : null;
  }

  getItemDurationWarning(group: FormGroup): string | null {
    this.formRevision();
    const maxDays = this.activePrescriptionMeta().maxTreatmentDays;
    if (!maxDays) return null;
    const rawDuration = (group.get('duration')?.value || '').toString();
    const match = rawDuration.match(/(\d+)/);
    if (!match) return null;
    const days = Number(match[1]);
    if (isNaN(days) || days <= maxDays) return null;
    return `Atenção: duração informada (${days} dias) excede o limite padrão de ${maxDays} dias para ${this.activePrescriptionMeta().shortLabel}.`;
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
        prescriptionType: this.selectedPrescriptionType(),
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
    if (tpl.prescriptionType) {
      this.selectPrescriptionType(tpl.prescriptionType, true);
    }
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
    if (prevRx.prescriptionType) {
      this.selectPrescriptionType(prevRx.prescriptionType, true);
    }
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

  // ==================== ATESTADOS, EXAMES E CID ====================

  applyCertificateDaysPreset(days: number): void {
    this.docForm.patchValue({ days });
    const currentText = this.docForm.get('text')?.value?.trim() || '';
    if (!currentText) {
      this.applyCertificateTemplate('AFAS');
      return;
    }
    const updated = currentText.replace(/\b\d+\s+dia\(s\)/i, `${days} dia(s)`);
    if (updated !== currentText) {
      this.docForm.patchValue({ text: updated });
    }
  }

  applyCertificatePreset(kind: 'GRIPAL_2D' | 'REPOUSO_1D'): void {
    if (kind === 'GRIPAL_2D') {
      this.docForm.patchValue({
        title: 'Atestado Médico de Afastamento',
        days: 2,
        text: 'Atesto para os devidos fins que o(a) paciente esteve sob meus cuidados médicos nesta data por quadro respiratório agudo, necessitando de 2 dia(s) de repouso domiciliar e afastamento de suas atividades laborais/escolares.'
      });
      this.toast.show('Modelo de Afastamento (2 dias) aplicado.');
    } else {
      this.docForm.patchValue({ days: 1 });
      this.applyCertificateTemplate('AFAS');
    }
  }

  applyExamPackage(pkg: {
    id: string;
    name: string;
    justification: string;
    items: Array<{ name: string; notes?: string }>;
  }): void {
    const existingValidNames = new Set(
      (this.itemsFormArray.getRawValue() as DocumentItemDto[])
        .map((it) => (it?.name || '').trim().toLowerCase())
        .filter(Boolean)
    );

    if (existingValidNames.size === 0) {
      this.itemsFormArray.clear();
    }

    let addedCount = 0;
    for (const ex of pkg.items) {
      const normalized = ex.name.trim().toLowerCase();
      if (!existingValidNames.has(normalized)) {
        this.addItem({ name: ex.name, notes: ex.notes });
        existingValidNames.add(normalized);
        addedCount++;
      }
    }

    if (!this.docForm.get('justification')?.value?.trim() && pkg.justification) {
      this.docForm.patchValue({ justification: pkg.justification });
    }
    this.formRevision.update((n) => n + 1);
    this.toast.show(
      addedCount > 0
        ? `Pacote "${pkg.name}" aplicado (${addedCount} ${addedCount === 1 ? 'exame adicionado' : 'exames adicionados'}).`
        : `Todos os exames do pacote "${pkg.name}" já estão na solicitação.`
    );
  }

  appendQuickExam(name: string, notes?: string): void {
    const controls = this.itemsFormArray.controls;
    const normalizedTarget = name.trim().toLowerCase();
    const alreadyExists = controls.some(
      (ctrl) => (ctrl.get('name')?.value || '').trim().toLowerCase() === normalizedTarget
    );
    if (alreadyExists) {
      this.toast.show(`O exame "${name}" já está na solicitação.`);
      return;
    }

    if (controls.length === 1 && !(controls[0].get('name')?.value || '').trim()) {
      controls[0].patchValue({ name, notes: notes || '' });
    } else {
      this.addItem({ name, notes });
    }
    this.formRevision.update((n) => n + 1);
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

  // ==================== NOVOS DOCUMENTOS CLÍNICOS (IMP-03) ====================

  applyAttendancePreset(arrival: string, departure: string): void {
    this.docForm.patchValue({ arrivalTime: arrival, departureTime: departure });
    this.syncAttendanceDeclarationText();
  }

  syncAttendanceDeclarationText(): void {
    const arrival = this.docForm.get('arrivalTime')?.value || '08:00';
    const departure = this.docForm.get('departureTime')?.value || '09:30';
    const companion = this.docForm.get('companionName')?.value?.trim();
    const companionDoc = this.docForm.get('companionDocument')?.value?.trim();

    let base = `Declaro para os devidos fins que o(a) paciente compareceu a esta unidade de saúde nesta data, permanecendo em atendimento no período das ${arrival} às ${departure}.`;
    if (companion) {
      base += ` Esteve acompanhado(a) por ${companion}${companionDoc ? ` (Doc.: ${companionDoc})` : ''}.`;
    }
    this.docForm.patchValue({ text: base });
  }

  pullEncounterSummaryToReferral(): void {
    const eid = this.effectiveEncounterId;
    if (!eid || !this.clinicalService || this.isPullingEncounterSummary()) return;

    this.isPullingEncounterSummary.set(true);
    this.clinicalService.getEncounterById(eid).subscribe({
      next: (enc) => {
        this.isPullingEncounterSummary.set(false);
        const c = enc.content || {};
        const v = c.vitals || enc.vitals || {};
        const lines: string[] = [];
        const chief = c.chief || enc.chiefComplaint;
        const hpi = c.hpi || enc.hpi;
        const exam = c.exam || enc.physicalExam;
        const diagnosis = c.diagnosis || enc.diagnosis;
        const plan = c.plan || enc.plan;

        if (chief) lines.push(`Queixa Principal: ${chief}`);
        if (hpi) lines.push(`História Clínica: ${hpi}`);
        const vitalsParts = [
          v.pressure ? `PA ${v.pressure}` : '',
          v.heartRate ? `FC ${v.heartRate}` : '',
          v.temperature ? `Temp ${v.temperature}` : '',
          v.saturation ? `SatO2 ${v.saturation}` : '',
          v.weight ? `Peso ${v.weight}` : '',
          v.height ? `Altura ${v.height}` : ''
        ].filter(Boolean);
        if (vitalsParts.length > 0) lines.push(`Sinais Vitais: ${vitalsParts.join(' · ')}`);
        if (exam) lines.push(`Exame Físico: ${exam}`);
        if (diagnosis) lines.push(`Hipótese Diagnóstica: ${diagnosis}`);

        if (lines.length > 0) {
          this.docForm.patchValue({ text: lines.join('\n') });
        }
        if (plan && !this.docForm.get('justification')?.value?.trim()) {
          this.docForm.patchValue({ justification: plan });
        }
        this.toast.success('Resumo clínico do atendimento importado.');
      },
      error: () => {
        this.isPullingEncounterSummary.set(false);
        this.toast.show('Não foi possível importar os dados do atendimento.');
      }
    });
  }

  applyMedicalReportTemplate(kind: 'INSS' | 'CLINICO' | 'PRE_OP'): void {
    if (kind === 'INSS') {
      this.docForm.patchValue({
        reportPurpose: 'Perícia Médica / INSS',
        text: '1. Identificação e histórico clínico:\nPaciente em acompanhamento médico regular nesta unidade.\n\n2. Quadro clínico atual e achados objetivos:\nApresenta quadro clínico que requer seguimento terapêutico contínuo.\n\n3. Tratamento instituído e prognóstico:\nEm uso de terapia medicamentosa e medidas não farmacológicas, com necessidade de reavaliação periódica.'
      });
    } else if (kind === 'CLINICO') {
      this.docForm.patchValue({
        reportPurpose: 'Relatório Assistencial',
        text: 'Relato para fins assistenciais que o(a) paciente encontra-se em acompanhamento ambulatorial regular, mantendo adesão ao plano terapêutico proposto e evolução clínica monitorada.'
      });
    } else {
      this.docForm.patchValue({
        reportPurpose: 'Avaliação Pré-operatória',
        text: 'Paciente avaliado(a) clinicamente para procedimento cirúrgico eletivo. Sem sinais de descompensação aguda no exame físico atual, apresentando risco cirúrgico compatível para liberação conforme exames complementares anexos.'
      });
    }
    this.toast.show('Modelo estruturado de relatório aplicado.');
  }

  applyConsentTemplate(kind: 'PROC' | 'TELE' | 'INJETAVEL' | 'IMAGEM'): void {
    if (kind === 'PROC') {
      this.docForm.patchValue({
        title: 'Termo de Consentimento — Procedimento Ambulatorial',
        text: 'Declaro que fui devidamente informado(a) pelo(a) médico(a) responsável sobre a indicação, benefícios esperados, alternativas terapêuticas e possíveis riscos ou complicações inerentes ao procedimento ambulatorial proposto. Tive oportunidade de esclarecer todas as minhas dúvidas e concordo livremente com sua realização.'
      });
    } else if (kind === 'TELE') {
      this.docForm.patchValue({
        title: 'Termo de Consentimento para Teleconsulta (CFM 2.314/2022)',
        text: 'Declaro estar ciente e concordar com a realização do atendimento médico na modalidade de Telemedicina (teleconsulta), conforme Resolução CFM nº 2.314/2022, compreendendo suas limitações técnicas quanto ao exame físico presencial e autorizando o registro das informações em prontuário eletrônico seguro.'
      });
    } else if (kind === 'INJETAVEL') {
      this.docForm.patchValue({
        title: 'Termo de Consentimento — Aplicação Injetável / Infiltração',
        text: 'Declaro ter sido esclarecido(a) sobre a técnica, indicação clínica, cuidados pós-aplicação e eventuais reações adversas locais ou sistêmicas associadas à administração de medicamento injetável / infiltração, autorizando sua execução.'
      });
    } else {
      this.docForm.patchValue({
        title: 'Termo de Autorização de Registro Clínico de Imagem',
        text: 'Autorizo o registro de imagens clínicas estritamente para fins de documentação evolutiva em prontuário médico e acompanhamento terapêutico, assegurado o sigilo profissional e a conformidade com a LGPD (Lei nº 13.709/2018).'
      });
    }
    this.toast.show('Modelo de TCLE aplicado.');
  }

  // ==================== PERSISTÊNCIA DO DOCUMENTO ====================

  private buildDraftPayload(version: number): DocumentDraftDto {
    const f = this.docForm.getRawValue();
    const type = f.type!;

    const items: DocumentItemDto[] =
      type === 'PRESCRIPTION' || type === 'EXAMS'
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

    const hasTextBody =
      type === 'CERTIFICATE' ||
      type === 'ATTENDANCE_DECLARATION' ||
      type === 'REFERRAL' ||
      type === 'MEDICAL_REPORT' ||
      type === 'CONSENT_TERM';
    const supportsCid = type === 'CERTIFICATE' || type === 'MEDICAL_REPORT';

    return {
      version,
      title: f.title?.trim() || 'Documento',
      documentDate: f.documentDate || formatLocalDate(),
      prescriptionType: type === 'PRESCRIPTION' ? (f.prescriptionType || 'SIMPLE') : undefined,
      notificationNumber: type === 'PRESCRIPTION' ? (f.notificationNumber?.trim() || null) : null,
      notificationSeries: type === 'PRESCRIPTION' ? (f.notificationSeries?.trim() || null) : null,
      consentTermAcknowledged: type === 'PRESCRIPTION' ? Boolean(f.consentTermAcknowledged) : false,
      startDate: type === 'CERTIFICATE' ? f.startDate || null : null,
      days: type === 'CERTIFICATE' ? Number(f.days) : null,
      text: hasTextBody ? f.text?.trim() || null : null,
      justification: f.justification?.trim() || null,
      cidCode: supportsCid ? f.cidCode || null : null,
      cidDescription: supportsCid ? f.cidDescription || null : null,
      showCidOnPrint: supportsCid ? Boolean(f.showCidOnPrint) : false,
      arrivalTime: type === 'ATTENDANCE_DECLARATION' ? f.arrivalTime || null : null,
      departureTime: type === 'ATTENDANCE_DECLARATION' ? f.departureTime || null : null,
      companionName: type === 'ATTENDANCE_DECLARATION' ? f.companionName?.trim() || null : null,
      companionDocument: type === 'ATTENDANCE_DECLARATION' ? f.companionDocument?.trim() || null : null,
      targetSpecialty: type === 'REFERRAL' ? f.targetSpecialty?.trim() || null : null,
      referralUrgency: type === 'REFERRAL' ? f.referralUrgency || 'ELETIVO' : null,
      reportPurpose: type === 'MEDICAL_REPORT' ? f.reportPurpose?.trim() || null : null,
      patientAcceptedTerm: type === 'CONSENT_TERM' ? Boolean(f.patientAcceptedTerm) : false,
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
        prescriptionType: draftPayload.prescriptionType,
        notificationNumber: draftPayload.notificationNumber,
        notificationSeries: draftPayload.notificationSeries,
        consentTermAcknowledged: draftPayload.consentTermAcknowledged,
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
        arrivalTime: draftPayload.arrivalTime,
        departureTime: draftPayload.departureTime,
        companionName: draftPayload.companionName,
        companionDocument: draftPayload.companionDocument,
        targetSpecialty: draftPayload.targetSpecialty,
        referralUrgency: draftPayload.referralUrgency,
        reportPurpose: draftPayload.reportPurpose,
        patientAcceptedTerm: draftPayload.patientAcceptedTerm,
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
    } else if (this.selectedType() === 'ATTENDANCE_DECLARATION') {
      if (!f.arrivalTime?.trim() || !f.departureTime?.trim()) {
        this.toast.show('Informe os horários de entrada e saída.');
        return;
      }
      if (f.departureTime.trim() < f.arrivalTime.trim()) {
        this.toast.show('O horário de saída não pode ser anterior ao horário de entrada.');
        return;
      }
      if (!f.text?.trim()) {
        this.toast.show('Preencha o texto da declaração de comparecimento.');
        return;
      }
    } else if (this.selectedType() === 'REFERRAL') {
      if (!f.targetSpecialty?.trim()) {
        this.toast.show('Informe a especialidade ou serviço de destino.');
        return;
      }
      if (!f.text?.trim()) {
        this.toast.show('Descreva o motivo clínico do encaminhamento.');
        return;
      }
    } else if (this.selectedType() === 'MEDICAL_REPORT') {
      if (!f.reportPurpose?.trim()) {
        this.toast.show('Informe a finalidade do relatório/laudo médico.');
        return;
      }
      if (!f.text?.trim()) {
        this.toast.show('Preencha o conteúdo clínico do relatório/laudo.');
        return;
      }
    } else if (this.selectedType() === 'CONSENT_TERM') {
      if (!f.text?.trim()) {
        this.toast.show('Preencha o conteúdo do Termo de Consentimento (TCLE).');
        return;
      }
      if (!f.patientAcceptedTerm) {
        this.toast.show('Confirme o esclarecimento e aceite do paciente/responsável.');
        return;
      }
    } else {
      const items = (f.items || []).filter((it: any) => it.name?.trim());
      if (items.length === 0) {
        this.toast.show('Adicione ao menos um item válido.');
        return;
      }
      if (this.hasUnacknowledgedAllergyConflicts()) {
        this.toast.show('Resolva ou confirme o alerta de alergia antes de concluir a receita.');
        return;
      }
      if (this.selectedType() === 'PRESCRIPTION') {
        const meta = this.activePrescriptionMeta();
        if (meta.maxItems != null && items.length > meta.maxItems) {
          this.toast.show(`${meta.label} permite no máximo ${meta.maxItems} item(ns) por folha.`);
          return;
        }
        const missing = this.missingRegulatoryRequirements();
        if (missing.length > 0) {
          if (!this.showInlinePatientFix()) {
            this.openInlinePatientFix();
          }
          this.toast.show(`Complete o cadastro do paciente (${this.missingRegulatorySummary()}) antes de concluir.`);
          return;
        }
        if (meta.requiresNotificationNumber && !f.notificationNumber?.trim()) {
          this.toast.show('Informe o número da notificação (talonário oficial) antes de concluir.');
          return;
        }
        if (meta.requiresConsentTerm && !f.consentTermAcknowledged) {
          this.toast.show('Confirme o Termo de Conhecimento de Risco e Consentimento (Lista C2) para concluir.');
          return;
        }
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
        prescriptionType: draftPayload.prescriptionType,
        notificationNumber: draftPayload.notificationNumber,
        notificationSeries: draftPayload.notificationSeries,
        consentTermAcknowledged: draftPayload.consentTermAcknowledged,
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
        arrivalTime: draftPayload.arrivalTime,
        departureTime: draftPayload.departureTime,
        companionName: draftPayload.companionName,
        companionDocument: draftPayload.companionDocument,
        targetSpecialty: draftPayload.targetSpecialty,
        referralUrgency: draftPayload.referralUrgency,
        reportPurpose: draftPayload.reportPurpose,
        patientAcceptedTerm: draftPayload.patientAcceptedTerm,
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
