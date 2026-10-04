import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnDestroy,
  OnInit,
  Output,
  inject,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap } from 'rxjs/operators';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { MedicineCatalogDto } from '../../../models/document.models';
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
          [placeholder]="placeholder"
          [disabled]="disabled"
          [value]="query"
          (input)="onInput($event)"
          (focus)="onFocus()"
          (keydown)="onKeydown($event)"
          autocomplete="off"
        />
        <span class="med-input-icon">
          @if (isLoading()) {
            <span class="med-spinner"></span>
          } @else {
            <app-icon [name]="'search'" [size]="16" />
          }
        </span>
      </div>

      @if (isOpen() && (items().length > 0 || hasSearched())) {
        <div class="med-dropdown" (mousedown)="$event.preventDefault()">
          <div class="med-dropdown-header">
            <span>Medicamentos Anvisa / Catálogo</span>
            <small>{{ items().length }} opções</small>
          </div>

          <div class="med-dropdown-list">
            @for (item of items(); track item.id; let idx = $index) {
              <div
                class="med-dropdown-item"
                [class.is-selected]="selectedIndex() === idx"
                (mouseenter)="selectedIndex.set(idx)"
                (click)="selectMedicine(item)"
              >
                <div class="med-item-top">
                  <strong class="med-item-name">{{ item.name }}</strong>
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
              </div>
            }

            @if (items().length === 0 && hasSearched()) {
              <div class="med-empty">
                Nenhum medicamento encontrado para <em>"{{ query }}"</em> na base oficial.
              </div>
            }
          </div>

          @if (query.trim().length > 0) {
            <div class="med-dropdown-footer" (click)="useCustomTerm()">
              <app-icon [name]="'plus'" [size]="14" />
              <span>Usar <strong>"{{ query }}"</strong> como fórmula manipulada ou medicamento avulso</span>
              <kbd>Enter</kbd>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .med-autocomplete-container {
      position: relative;
      width: 100%;
    }
    .med-input-wrapper {
      position: relative;
      display: flex;
      align-items: center;
      width: 100%;
    }
    .med-input {
      width: 100%;
      padding-right: 36px !important;
    }
    .med-input-icon {
      position: absolute;
      right: 12px;
      display: flex;
      align-items: center;
      color: var(--muted, #64748b);
      pointer-events: none;
    }
    .med-spinner {
      width: 14px;
      height: 14px;
      border: 2px solid var(--line, #e2e8f0);
      border-top-color: var(--primary, #0d9488);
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
      background: #ffffff;
      border: 1px solid var(--line, #cbd5e1);
      border-radius: 8px;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.05);
      z-index: 100;
      max-height: 340px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .med-dropdown-header {
      padding: 8px 12px;
      background: #f8fafc;
      border-bottom: 1px solid var(--line, #e2e8f0);
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      font-weight: 700;
      color: var(--muted, #64748b);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .med-dropdown-list {
      overflow-y: auto;
      max-height: 260px;
    }
    .med-dropdown-item {
      padding: 10px 14px;
      cursor: pointer;
      border-bottom: 1px solid #f1f5f9;
      transition: background-color 0.12s ease;
    }
    .med-dropdown-item:last-child {
      border-bottom: none;
    }
    .med-dropdown-item:hover,
    .med-dropdown-item.is-selected {
      background-color: #f0fdfa;
    }
    .med-item-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .med-item-name {
      font-size: 14px;
      color: var(--ink, #0f172a);
    }
    .med-badge {
      font-size: 11px;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 4px;
      background: #f1f5f9;
      color: #475569;
    }
    .badge-generic {
      background: #e0f2fe;
      color: #0369a1;
    }
    .badge-reference {
      background: #dcfce7;
      color: #15803d;
    }
    .badge-similar {
      background: #f3f4f6;
      color: #4b5563;
    }
    .med-item-details {
      margin-top: 4px;
      font-size: 12px;
      color: var(--muted, #64748b);
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }
    .med-presentation {
      font-weight: 500;
      color: #334155;
    }
    .med-empty {
      padding: 18px 14px;
      font-size: 13px;
      color: var(--muted, #64748b);
      text-align: center;
    }
    .med-dropdown-footer {
      padding: 9px 12px;
      background: #f8fafc;
      border-top: 1px solid var(--line, #e2e8f0);
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      color: var(--primary, #0d9488);
      cursor: pointer;
      transition: background 0.15s;
    }
    .med-dropdown-footer:hover {
      background: #edfafa;
    }
    .med-dropdown-footer kbd {
      margin-left: auto;
      font-size: 10px;
      background: #e2e8f0;
      padding: 2px 5px;
      border-radius: 3px;
      color: #475569;
    }
  `]
})
export class MedicineSearchAutocompleteComponent implements OnInit, OnDestroy {
  private medicineCatalogService = inject(MedicineCatalogService);
  private elementRef = inject(ElementRef);

  @Input() value = '';
  @Input() placeholder = 'Buscar por nome comercial ou princípio ativo (Anvisa)...';
  @Input() disabled = false;

  @Output() valueChange = new EventEmitter<string>();
  @Output() medicineSelected = new EventEmitter<MedicineCatalogDto>();

  query = '';
  items = signal<MedicineCatalogDto[]>([]);
  isOpen = signal<boolean>(false);
  isLoading = signal<boolean>(false);
  hasSearched = signal<boolean>(false);
  selectedIndex = signal<number>(-1);

  private searchSubject = new Subject<string>();
  private searchSub?: Subscription;

  ngOnInit(): void {
    this.query = this.value || '';

    this.searchSub = this.searchSubject.pipe(
      debounceTime(250),
      distinctUntilChanged(),
      switchMap(term => {
        this.isLoading.set(true);
        return this.medicineCatalogService.search(term, 10);
      })
    ).subscribe({
      next: (results) => {
        this.items.set(results);
        this.isLoading.set(false);
        this.hasSearched.set(true);
        this.selectedIndex.set(results.length > 0 ? 0 : -1);
      },
      error: () => {
        this.items.set([]);
        this.isLoading.set(false);
        this.hasSearched.set(true);
      }
    });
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
    this.query = item.name;
    this.valueChange.emit(this.query);
    this.medicineSelected.emit(item);
    this.isOpen.set(false);
  }

  useCustomTerm(): void {
    this.valueChange.emit(this.query);
    this.isOpen.set(false);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.isOpen.set(false);
    }
  }
}
