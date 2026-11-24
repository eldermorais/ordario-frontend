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
import { catchError, debounceTime, switchMap } from 'rxjs/operators';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { MedicineCatalogDto, MedicineControlType, getMedicineControlBadgeLabel } from '../../../models/document.models';
import { MedicineCatalogService } from '../services/medicine-catalog.service';

@Component({
  selector: 'app-medicine-search-autocomplete',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <div class="med-autocomplete-container">
      <div class="med-input-wrapper">
        <input
          type="text"
          class="med-input"
          [class.has-value]="!!query.trim()"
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
        <div class="med-input-actions">
          @if (!disabled && query) {
            <button
              type="button"
              class="med-input-clear"
              aria-label="Limpar busca de medicamento"
              title="Limpar busca"
              (mousedown)="$event.preventDefault()"
              (click)="clearQuery()"
            >
              <app-icon [name]="'close'" [size]="14" />
            </button>
          }
          <span class="med-input-icon" aria-hidden="true">
            @if (isLoading()) {
              <span class="med-spinner"></span>
            } @else {
              <app-icon [name]="'search'" [size]="16" />
            }
          </span>
        </div>
      </div>

      @if (isOpen() && (items().length > 0 || hasSearched())) {
        <div class="med-dropdown" (mousedown)="$event.preventDefault()">
          <div class="med-dropdown-header">
            <span>Medicamentos Anvisa / Catálogo</span>
            <small>{{ items().length }} opções</small>
          </div>

          <div class="med-dropdown-list">
            @for (item of items(); track item.id; let idx = $index) {
              <button
                type="button"
                class="med-dropdown-item"
                [class.is-selected]="selectedIndex() === idx"
                (mouseenter)="selectedIndex.set(idx)"
                (click)="selectMedicine(item)"
              >
                <div class="med-item-top">
                  <strong class="med-item-name">{{ item.name }}</strong>
                  <div class="med-badges-row">
                    @if (getControlBadge(item); as ctrlLabel) {
                      <span
                        class="med-badge med-control-badge"
                        [ngClass]="getControlBadgeClass(item.controlType)"
                      >
                        {{ ctrlLabel }}
                      </span>
                    }
                    @if (item.regulatoryCategory) {
                      <span
                        class="med-badge"
                        [class.badge-generic]="item.regulatoryCategory === 'Genérico'"
                        [class.badge-reference]="item.regulatoryCategory === 'Referência'"
                        [class.badge-similar]="item.regulatoryCategory === 'Similar'"
                      >
                        {{ item.regulatoryCategory }}
                      </span>
                    }
                  </div>
                </div>

                <div class="med-item-details">
                  @if (item.presentation) {
                    <span class="med-presentation">{{ item.presentation }}</span>
                  }
                  @if (item.activeIngredient && item.activeIngredient !== item.name) {
                    <span class="med-active-ing">Princípio: {{ item.activeIngredient }}</span>
                  }
                  @if (item.manufacturer) {
                    <span class="med-mfr">· {{ item.manufacturer }}</span>
                  }
                </div>
              </button>
            }

            @if (items().length === 0 && hasSearched()) {
              <div class="med-empty">
                Nenhum medicamento encontrado para <em>"{{ query }}"</em> na base oficial.
              </div>
            }
          </div>

          @if (query.trim().length > 0) {
            <button type="button" class="med-dropdown-footer" (click)="useCustomTerm()">
              <app-icon [name]="'plus'" [size]="14" />
              <span>Usar <strong>"{{ query }}"</strong> como fórmula manipulada ou medicamento avulso</span>
              <kbd>Enter</kbd>
            </button>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
    }
    :host-context(.field) .med-autocomplete-container {
      margin-top: 9px;
    }
    .med-autocomplete-container {
      position: relative;
      width: 100%;
      min-width: 0;
    }
    .med-input-wrapper {
      position: relative;
      display: flex;
      align-items: center;
      width: 100%;
    }
    .med-input {
      display: block;
      width: 100%;
      max-width: 100%;
      box-sizing: border-box;
      margin-top: 0 !important;
      min-height: 44px;
      padding: 11px 64px 11px 12px;
      background: #fff;
      border: 1px solid #d3ddd6;
      border-radius: 7px;
      color: var(--ink, #233735);
      font: inherit;
      font-size: 14px;
      line-height: 1.4;
      text-overflow: ellipsis;
    }
    .med-input::placeholder {
      color: var(--muted, #677874);
      opacity: 0.85;
    }
    .med-input:focus {
      border-color: var(--primary, #17665b);
    }
    .med-input.has-value {
      border-color: var(--primary, #17665b);
      background: #f8fbfa;
    }
    .med-input-actions {
      position: absolute;
      right: 10px;
      top: 50%;
      transform: translateY(-50%);
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .med-input-clear {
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
      cursor: pointer;
    }
    .med-input-clear:hover {
      background: #dce6e1;
    }
    .med-input-icon {
      display: flex;
      align-items: center;
      color: var(--muted, #677874);
      pointer-events: none;
    }
    .med-spinner {
      width: 14px;
      height: 14px;
      border: 2px solid var(--line, #e2e9e6);
      border-top-color: var(--primary, #17665b);
      border-radius: 50%;
      animation: spin 0.6s linear infinite;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    .med-dropdown {
      position: absolute;
      top: calc(100% + 4px);
      left: 0;
      right: 0;
      background: #fff;
      border: 1px solid var(--line, #e2e9e6);
      border-radius: 10px;
      box-shadow: 0 10px 26px rgba(18, 52, 42, 0.12);
      z-index: 60;
      max-height: 340px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .med-dropdown-header {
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
    .med-dropdown-list {
      overflow-y: auto;
      max-height: 260px;
    }
    .med-dropdown-item {
      display: block;
      width: 100%;
      text-align: left;
      border: 0;
      border-bottom: 1px solid #f0f4f1;
      background: #fff;
      padding: 10px 14px;
      cursor: pointer;
    }
    .med-dropdown-item:last-child {
      border-bottom: none;
    }
    .med-dropdown-item:hover,
    .med-dropdown-item.is-selected {
      background: #eaf3ee;
    }
    .med-item-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .med-item-name {
      font-size: 14px;
      font-weight: 600;
      color: var(--ink, #233735);
    }
    .med-badges-row {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      justify-content: flex-end;
    }
    .med-badge {
      font-size: 11px;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 4px;
      background: #eef2f0;
      color: var(--ink, #233735);
      white-space: nowrap;
    }
    .badge-control-antimicrobial {
      background: #e4f5f1;
      color: #0f5b4e;
      border: 1px solid #b6dfd5;
    }
    .badge-control-c1 {
      background: #fef3dc;
      color: #844e06;
      border: 1px solid #f2d59b;
    }
    .badge-control-b {
      background: #e6f0fd;
      color: #1c4e8a;
      border: 1px solid #bcd4f6;
    }
    .badge-control-a {
      background: #fef8d6;
      color: #6b5300;
      border: 1px solid #e6cb5c;
    }
    .badge-control-c2 {
      background: #fdecec;
      color: #8f2323;
      border: 1px solid #f4c2c2;
    }
    .badge-generic {
      background: var(--blue, #edf3fd);
      color: #3b5c89;
    }
    .badge-reference {
      background: var(--teal, #eaf6f1);
      color: var(--primary-dark, #105247);
    }
    .badge-similar {
      background: #eef0ef;
      color: #52635f;
    }
    .med-item-details {
      margin-top: 3px;
      font-size: 12px;
      color: var(--muted, #677874);
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }
    .med-presentation {
      font-weight: 500;
      color: var(--ink, #233735);
    }
    .med-empty {
      padding: 16px 14px;
      font-size: 13px;
      color: var(--muted, #677874);
      text-align: center;
    }
    .med-dropdown-footer {
      width: 100%;
      border: 0;
      border-top: 1px solid var(--line, #e2e9e6);
      padding: 10px 14px;
      background: #f8faf8;
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      font-weight: 500;
      color: var(--primary, #17665b);
      text-align: left;
      cursor: pointer;
    }
    .med-dropdown-footer:hover {
      background: #eaf6f1;
    }
    .med-dropdown-footer kbd {
      margin-left: auto;
      font-size: 11px;
      background: #e2e9e6;
      padding: 2px 6px;
      border-radius: 4px;
      color: var(--ink, #233735);
    }
  `]
})
export class MedicineSearchAutocompleteComponent implements OnInit, OnChanges, OnDestroy {
  private medicineCatalogService = inject(MedicineCatalogService);
  private elementRef = inject(ElementRef);

  @Input() value = '';
  @Input() placeholder = 'Buscar por nome comercial ou princípio ativo (Anvisa)...';
  @Input() disabled = false;
  @Input() clearOnSelect = false;

  @Output() valueChange = new EventEmitter<string>();
  @Output() medicineSelected = new EventEmitter<MedicineCatalogDto>();
  @Output() customTermSubmitted = new EventEmitter<string>();

  query = '';
  items = signal<MedicineCatalogDto[]>([]);
  isOpen = signal<boolean>(false);
  isLoading = signal<boolean>(false);
  hasSearched = signal<boolean>(false);
  selectedIndex = signal<number>(-1);

  private searchSubject = new Subject<string>();
  private searchSub?: Subscription;
  private searchFailed = false;

  ngOnInit(): void {
    this.query = this.value || '';

    this.searchSub = this.searchSubject.pipe(
      debounceTime(250),
      switchMap(term => {
        this.isLoading.set(true);
        this.searchFailed = false;
        return this.medicineCatalogService.search(term, 10).pipe(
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
    if (changes['value']) {
      const nextValue = changes['value'].currentValue || '';
      if (nextValue !== this.query) {
        this.query = nextValue;
      }
    }
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }

  onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.query = input.value;
    this.valueChange.emit(this.query);
    this.isOpen.set(true);
    this.searchSubject.next(this.query);
  }

  onFocus(): void {
    this.isOpen.set(true);
    if (!this.hasSearched() || this.items().length === 0) {
      this.searchSubject.next(this.query);
    }
  }

  onKeydown(event: KeyboardEvent): void {
    if (!this.isOpen()) {
      if (event.key === 'ArrowDown' || event.key === 'Enter') {
        this.isOpen.set(true);
        this.searchSubject.next(this.query);
      }
      return;
    }

    const currentItems = this.items();

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (currentItems.length > 0) {
          const next = (this.selectedIndex() + 1) % currentItems.length;
          this.selectedIndex.set(next);
        }
        break;

      case 'ArrowUp':
        event.preventDefault();
        if (currentItems.length > 0) {
          const prev = (this.selectedIndex() - 1 + currentItems.length) % currentItems.length;
          this.selectedIndex.set(prev);
        }
        break;

      case 'Enter':
        event.preventDefault();
        if (this.selectedIndex() >= 0 && this.selectedIndex() < currentItems.length) {
          this.selectMedicine(currentItems[this.selectedIndex()]);
        } else {
          this.useCustomTerm();
        }
        break;

      case 'Escape':
        event.preventDefault();
        this.isOpen.set(false);
        break;
    }
  }

  selectMedicine(item: MedicineCatalogDto): void {
    this.medicineSelected.emit(item);
    if (this.clearOnSelect) {
      this.query = '';
      this.valueChange.emit('');
    } else {
      this.query = item.name;
      this.valueChange.emit(this.query);
    }
    this.isOpen.set(false);
  }

  useCustomTerm(): void {
    const term = this.query.trim();
    if (!term) {
      this.isOpen.set(false);
      return;
    }
    this.customTermSubmitted.emit(term);
    if (this.clearOnSelect) {
      this.query = '';
      this.valueChange.emit('');
    } else {
      this.valueChange.emit(this.query);
    }
    this.isOpen.set(false);
  }

  clearQuery(): void {
    this.query = '';
    this.items.set([]);
    this.hasSearched.set(false);
    this.isOpen.set(false);
    this.valueChange.emit('');
  }

  getControlBadge(item: MedicineCatalogDto): string | null {
    return getMedicineControlBadgeLabel(item.controlType, item.anvisaList);
  }

  getControlBadgeClass(controlType?: MedicineControlType): string {
    switch (controlType) {
      case 'ANTIMICROBIAL':
        return 'badge-control-antimicrobial';
      case 'CONTROLLED_C1':
        return 'badge-control-c1';
      case 'LIST_B1':
      case 'LIST_B2':
        return 'badge-control-b';
      case 'LIST_A':
        return 'badge-control-a';
      case 'LIST_C2':
        return 'badge-control-c2';
      default:
        return '';
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.isOpen.set(false);
    }
  }
}
