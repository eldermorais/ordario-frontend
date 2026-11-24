import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  inject,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, Subscription, of } from 'rxjs';
import { catchError, debounceTime, map, switchMap } from 'rxjs/operators';
import { IconComponent } from '../icon/icon.component';
import { CpfPipe } from '../../pipes/cpf.pipe';
import { PatientSummaryDto } from '../../../models/patient.models';
import { PatientsService } from '../../../features/patients/services/patients.service';

@Component({
  selector: 'app-patient-search-autocomplete',
  standalone: true,
  imports: [CommonModule, IconComponent, CpfPipe],
  template: `
    <div class="patient-autocomplete">
      <div class="patient-ac-input-wrap">
        <input
          [attr.id]="inputId || null"
          type="text"
          class="patient-ac-input"
          [class.has-selection]="!!selectedPatientId"
          [placeholder]="placeholder"
          [disabled]="disabled"
          [value]="query"
          (input)="onInput($event)"
          (focus)="onFocus()"
          (keydown)="onKeydown($event)"
          autocomplete="off"
          role="combobox"
          [attr.aria-expanded]="isOpen()"
          aria-autocomplete="list"
        />

        <div class="patient-ac-actions">
          @if (!disabled && (query || selectedPatientId)) {
            <button
              type="button"
              class="patient-ac-clear"
              aria-label="Limpar paciente selecionado"
              title="Limpar seleção"
              (mousedown)="$event.preventDefault()"
              (click)="clearSelection()"
            >
              <app-icon [name]="'close'" [size]="14" />
            </button>
          }
          <span class="patient-ac-icon" aria-hidden="true">
            @if (isLoading()) {
              <span class="patient-ac-spinner"></span>
            } @else {
              <app-icon [name]="'search'" [size]="16" />
            }
          </span>
        </div>
      </div>

      @if (isOpen() && (items().length > 0 || hasSearched() || (allowEmpty && selectedPatientId))) {
        <div class="patient-ac-dropdown" (mousedown)="$event.preventDefault()">
          <div class="patient-ac-header">
            <span>Pacientes</span>
            <small>{{ items().length }} encontrado(s)</small>
          </div>

          @if (allowEmpty && (selectedPatientId || query.trim())) {
            <button
              type="button"
              class="patient-ac-option patient-ac-all"
              (click)="clearSelection()"
            >
              Todos os pacientes (limpar filtro)
            </button>
          }

          <div class="patient-ac-list">
            @for (patient of items(); track patient.id; let idx = $index) {
              <button
                type="button"
                class="patient-ac-option"
                [class.is-selected]="selectedIndex() === idx"
                [class.is-current]="selectedPatientId === patient.id"
                (mouseenter)="selectedIndex.set(idx)"
                (click)="selectPatient(patient)"
              >
                <div class="patient-ac-top">
                  <strong class="patient-ac-name">
                    {{ patient.socialName || patient.name }}
                  </strong>
                  @if (!patient.active) {
                    <span class="patient-ac-badge inactive">Inativo</span>
                  }
                </div>
                <div class="patient-ac-meta">
                  @if (patient.socialName && patient.socialName !== patient.name) {
                    <span>Civil: {{ patient.name }}</span>
                  }
                  @if (patient.cpf) {
                    <span>CPF: {{ patient.cpf | cpf }}</span>
                  }
                  @if (patient.dob) {
                    <span>Nasc.: {{ patient.dob | date:'dd/MM/yyyy' }}</span>
                  }
                </div>
              </button>
            }

            @if (items().length === 0 && hasSearched()) {
              <div class="patient-ac-empty">
                Nenhum paciente encontrado@if (query.trim()) { para <em>"{{ query }}"</em> }.
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .patient-autocomplete {
      position: relative;
      width: 100%;
      min-width: 0;
    }
    .patient-ac-input-wrap {
      position: relative;
      display: flex;
      align-items: center;
      width: 100%;
      margin-top: 9px;
    }
    .patient-ac-input {
      width: 100%;
      max-width: 100%;
      box-sizing: border-box;
      margin-top: 0 !important;
      padding-right: 64px !important;
      text-overflow: ellipsis;
    }
    .patient-ac-input.has-selection {
      font-weight: 600;
      border-color: var(--primary, #17665b);
      background: #f8fbfa;
    }
    .patient-ac-actions {
      position: absolute;
      right: 10px;
      top: 50%;
      transform: translateY(-50%);
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .patient-ac-clear {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border: 0;
      border-radius: 50%;
      background: #eaf0ed;
      color: var(--ink, #233735);
      padding: 0;
    }
    .patient-ac-clear:hover {
      background: #dce6e1;
    }
    .patient-ac-icon {
      display: inline-flex;
      align-items: center;
      color: var(--muted, #677874);
      pointer-events: none;
    }
    .patient-ac-spinner {
      width: 14px;
      height: 14px;
      border: 2px solid var(--line, #e2e9e6);
      border-top-color: var(--primary, #17665b);
      border-radius: 50%;
      animation: patient-ac-spin 0.6s linear infinite;
    }
    @keyframes patient-ac-spin {
      to { transform: rotate(360deg); }
    }
    .patient-ac-dropdown {
      position: absolute;
      top: calc(100% + 4px);
      left: 0;
      right: 0;
      background: #fff;
      border: 1px solid var(--line, #e2e9e6);
      border-radius: 10px;
      box-shadow: 0 10px 26px rgba(18, 52, 42, 0.12);
      z-index: 60;
      max-height: 320px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .patient-ac-header {
      padding: 8px 12px;
      background: #f8faf8;
      border-bottom: 1px solid var(--line, #e2e9e6);
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      font-weight: 700;
      color: var(--muted, #677874);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .patient-ac-list {
      overflow-y: auto;
      max-height: 260px;
    }
    .patient-ac-option {
      display: block;
      width: 100%;
      text-align: left;
      border: 0;
      border-bottom: 1px solid #f0f4f1;
      background: #fff;
      padding: 10px 14px;
      cursor: pointer;
    }
    .patient-ac-option:last-child {
      border-bottom: 0;
    }
    .patient-ac-option:hover,
    .patient-ac-option.is-selected {
      background: #eaf3ee;
    }
    .patient-ac-option.is-current {
      background: #eaf6f1;
    }
    .patient-ac-all {
      font-size: 13px;
      font-weight: 600;
      color: var(--primary, #17665b);
      background: #f9fbfa;
    }
    .patient-ac-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .patient-ac-name {
      font-size: 14px;
      color: var(--ink, #233735);
      font-weight: 600;
    }
    .patient-ac-badge {
      font-size: 11px;
      padding: 2px 7px;
      border-radius: 4px;
      font-weight: 600;
    }
    .patient-ac-badge.inactive {
      background: #eef0ef;
      color: #63716a;
    }
    .patient-ac-meta {
      margin-top: 3px;
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      font-size: 12px;
      color: var(--muted, #677874);
    }
    .patient-ac-empty {
      padding: 16px 14px;
      text-align: center;
      font-size: 13px;
      color: var(--muted, #677874);
    }
  `]
})
export class PatientSearchAutocompleteComponent implements OnInit, OnChanges, OnDestroy {
  private readonly patientsService = inject(PatientsService);
  private readonly elementRef = inject(ElementRef);

  @Input() inputId = '';
  @Input() selectedPatientId = '';
  @Input() selectedPatient: PatientSummaryDto | null = null;
  @Input() initialName = '';
  @Input() placeholder = 'Buscar paciente por nome ou CPF...';
  @Input() activeOnly: boolean | undefined = undefined;
  @Input() allowEmpty = false;
  @Input() disabled = false;

  @Output() patientSelected = new EventEmitter<PatientSummaryDto | null>();

  query = '';
  items = signal<PatientSummaryDto[]>([]);
  isOpen = signal<boolean>(false);
  isLoading = signal<boolean>(false);
  hasSearched = signal<boolean>(false);
  selectedIndex = signal<number>(-1);

  private readonly searchSubject = new Subject<string>();
  private searchSub?: Subscription;
  private searchFailed = false;
  private lookupSub?: Subscription;

  ngOnInit(): void {
    this.syncDisplayFromInputs();

    this.searchSub = this.searchSubject.pipe(
      debounceTime(250),
      switchMap((term) => {
        this.isLoading.set(true);
        this.searchFailed = false;
        return this.patientsService.search(term, this.activeOnly, 0, 12).pipe(
          map((res) => res?.content || []),
          catchError(() => {
            this.searchFailed = true;
            return of([]);
          })
        );
      })
    ).subscribe({
      next: (results) => {
        this.items.set(results);
        this.isLoading.set(false);
        this.hasSearched.set(!this.searchFailed);
        this.selectedIndex.set(results.length > 0 ? 0 : -1);
      }
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['selectedPatientId'] && !this.selectedPatientId) {
      this.selectedPatient = null;
      this.query = '';
      return;
    }
    if (changes['selectedPatientId'] || changes['selectedPatient'] || changes['initialName']) {
      this.syncDisplayFromInputs();
    }
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
    this.lookupSub?.unsubscribe();
  }

  private syncDisplayFromInputs(): void {
    if (!this.selectedPatientId) {
      if (this.selectedPatient === null && !this.isOpen()) {
        this.query = '';
      }
      return;
    }

    if (this.selectedPatient && this.selectedPatient.id === this.selectedPatientId) {
      this.query = this.formatSelectedLabel(this.selectedPatient);
      return;
    }

    if (this.initialName) {
      this.query = this.initialName;
      return;
    }

    this.lookupSub?.unsubscribe();
    this.lookupSub = this.patientsService.getById(this.selectedPatientId).pipe(
      catchError(() => of(null))
    ).subscribe((patient) => {
      if (patient && this.selectedPatientId === patient.id) {
        this.query = this.formatSelectedLabel({
          id: patient.id,
          name: patient.name,
          socialName: patient.socialName,
          cpf: patient.cpf,
          dob: patient.dob,
          phone: patient.phone,
          phoneOwner: patient.phoneOwner,
          active: patient.active
        });
      }
    });
  }

  private formatSelectedLabel(patient: PatientSummaryDto): string {
    return patient.socialName || patient.name || '';
  }

  onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.query = input.value;
    this.isOpen.set(true);
    this.searchSubject.next(this.query);
  }

  onFocus(): void {
    this.isOpen.set(true);
    const term = this.selectedPatientId ? '' : this.query;
    this.searchSubject.next(term);
  }

  onKeydown(event: KeyboardEvent): void {
    if (!this.isOpen()) {
      if (event.key === 'ArrowDown' || event.key === 'Enter') {
        event.preventDefault();
        this.isOpen.set(true);
        this.searchSubject.next(this.selectedPatientId ? '' : this.query);
      }
      return;
    }

    const currentItems = this.items();

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (currentItems.length > 0) {
          this.selectedIndex.set((this.selectedIndex() + 1) % currentItems.length);
        }
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (currentItems.length > 0) {
          this.selectedIndex.set((this.selectedIndex() - 1 + currentItems.length) % currentItems.length);
        }
        break;
      case 'Enter':
        event.preventDefault();
        if (this.selectedIndex() >= 0 && this.selectedIndex() < currentItems.length) {
          this.selectPatient(currentItems[this.selectedIndex()]);
        }
        break;
      case 'Escape':
        event.preventDefault();
        this.isOpen.set(false);
        break;
    }
  }

  selectPatient(patient: PatientSummaryDto): void {
    this.query = this.formatSelectedLabel(patient);
    this.selectedPatientId = patient.id;
    this.selectedPatient = patient;
    this.isOpen.set(false);
    this.patientSelected.emit(patient);
  }

  clearSelection(): void {
    this.query = '';
    this.selectedPatientId = '';
    this.selectedPatient = null;
    this.isOpen.set(false);
    this.patientSelected.emit(null);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.isOpen.set(false);
      if (this.selectedPatientId && this.selectedPatient) {
        this.query = this.formatSelectedLabel(this.selectedPatient);
      }
    }
  }
}
