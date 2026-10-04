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
import { Cid10Dto } from '../../../models/document.models';
import { CidCatalogService } from '../services/cid-catalog.service';

interface FrequentChip {
  code: string;
  label: string;
  description: string;
}

@Component({
  selector: 'app-cid-search-autocomplete',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <div class="cid-autocomplete-container">
      <!-- Chips de atalho rápido para diagnósticos frequentes -->
      @if (!selectedCidCode && showFrequentChips) {
        <div class="cid-chips-container">
          <span class="cid-chips-label">Diagnósticos frequentes:</span>
          <div class="cid-chips-list">
            @for (chip of frequentChips; track chip.code) {
              <button
                type="button"
                class="cid-chip"
                (click)="selectChip(chip)"
                [disabled]="disabled"
              >
                <span class="chip-code">{{ chip.code }}</span>
                <span class="chip-label">{{ chip.label }}</span>
              </button>
            }
          </div>
        </div>
      }

      <!-- Quando um CID já está selecionado -->
      @if (selectedCidCode) {
        <div class="cid-selected-card">
          <div class="cid-selected-info">
            <span class="cid-code-badge">{{ selectedCidCode }}</span>
            <span class="cid-desc-text">{{ selectedCidDescription || 'Diagnóstico selecionado' }}</span>
          </div>
          @if (!disabled) {
            <button
              type="button"
              class="cid-remove-button"
              (click)="clearSelection()"
              title="Remover ou alterar CID"
            >
              ✕ Remover CID
            </button>
          }
        </div>
      } @else {
        <!-- Input de busca interativo -->
        <div class="cid-input-wrapper">
          <input
            type="text"
            class="cid-input"
            [placeholder]="placeholder"
            [disabled]="disabled"
            [value]="query"
            (input)="onInput($event)"
            (focus)="onFocus()"
            (keydown)="onKeydown($event)"
            autocomplete="off"
          />
          <span class="cid-input-icon">
            @if (isLoading()) {
              <span class="cid-spinner"></span>
            } @else {
              <app-icon [name]="'search'" [size]="16" />
            }
          </span>
        </div>

        <!-- Dropdown com resultados -->
        @if (isOpen() && (items().length > 0 || hasSearched())) {
          <div class="cid-dropdown" (mousedown)="$event.preventDefault()">
            <div class="cid-dropdown-header">
              <span>Classificação Estatística Internacional (CID-10)</span>
              <small>{{ items().length }} opções encontradas</small>
            </div>

            <div class="cid-dropdown-list">
              @for (item of items(); track item.code; let idx = $index) {
                <div
                  class="cid-dropdown-item"
                  [class.is-selected]="selectedIndex() === idx"
                  (mouseenter)="selectedIndex.set(idx)"
                  (click)="selectCid(item)"
                >
                  <div class="cid-item-top">
                    <span class="cid-badge">{{ item.code }}</span>
                    <strong class="cid-item-desc">{{ item.description }}</strong>
                  </div>

                  @if (item.popularTerms || item.chapter) {
                    <div class="cid-item-details">
                      @if (item.popularTerms) {
                        <span class="cid-popular-terms">Termos comuns: {{ item.popularTerms }}</span>
                      }
                      @if (item.chapter) {
                        <span class="cid-chapter">· {{ item.chapter }}</span>
                      }
                    </div>
                  }
                </div>
              }

              @if (items().length === 0 && hasSearched()) {
                <div class="cid-empty-state">
                  <p>Nenhum código CID-10 encontrado para "<strong>{{ query }}</strong>".</p>
                  <small>Tente buscar por sinônimos ou pelo código alfanumérico (ex: J06, M54).</small>
                </div>
              }
            </div>
          </div>
        }
      }
    </div>
  `,
  styles: [`
    .cid-autocomplete-container {
      position: relative;
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .cid-chips-container {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 4px;
    }

    .cid-chips-label {
      font-size: 11px;
      font-weight: 600;
      color: var(--muted);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .cid-chips-list {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .cid-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 16px;
      border: 1px solid var(--line);
      background: #f8fafc;
      font-size: 12px;
      cursor: pointer;
      transition: all 0.15s ease;
      color: var(--ink);
    }

    .cid-chip:hover:not(:disabled) {
      background: #eef2ff;
      border-color: #6366f1;
      color: #3730a3;
    }

    .cid-chip:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .chip-code {
      font-weight: 700;
      color: #4f46e5;
      font-size: 11px;
      background: #e0e7ff;
      padding: 1px 6px;
      border-radius: 4px;
    }

    .chip-label {
      font-weight: 500;
    }

    .cid-selected-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 14px;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 6px;
    }

    .cid-selected-info {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .cid-code-badge {
      display: inline-block;
      font-weight: 800;
      font-size: 13px;
      background: #166534;
      color: #ffffff;
      padding: 2px 8px;
      border-radius: 4px;
      letter-spacing: 0.5px;
    }

    .cid-desc-text {
      font-size: 14px;
      font-weight: 600;
      color: #14532d;
    }

    .cid-remove-button {
      background: transparent;
      border: 1px solid #86efac;
      color: #15803d;
      font-size: 12px;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 4px;
      cursor: pointer;
      transition: all 0.15s;
    }

    .cid-remove-button:hover {
      background: #dc2626;
      border-color: #dc2626;
      color: #ffffff;
    }

    .cid-input-wrapper {
      position: relative;
      width: 100%;
      display: flex;
      align-items: center;
    }

    .cid-input {
      width: 100%;
      box-sizing: border-box;
      padding: 8px 36px 8px 12px;
      font-size: 14px;
      border: 1px solid var(--line);
      border-radius: 6px;
      outline: none;
      background: #ffffff;
      color: var(--ink);
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }

    .cid-input:focus {
      border-color: var(--primary);
      box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.15);
    }

    .cid-input:disabled {
      background: #f3f4f6;
      color: #9ca3af;
      cursor: not-allowed;
    }

    .cid-input-icon {
      position: absolute;
      right: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--muted);
      pointer-events: none;
    }

    .cid-spinner {
      display: inline-block;
      width: 14px;
      height: 14px;
      border: 2px solid #e5e7eb;
      border-top-color: var(--primary);
      border-radius: 50%;
      animation: spin 0.6s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .cid-dropdown {
      position: absolute;
      top: calc(100% + 4px);
      left: 0;
      right: 0;
      background: #ffffff;
      border: 1px solid var(--line);
      border-radius: 8px;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.05);
      z-index: 1000;
      overflow: hidden;
      max-height: 320px;
      display: flex;
      flex-direction: column;
    }

    .cid-dropdown-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 12px;
      background: #f8fafc;
      border-bottom: 1px solid var(--line);
      font-size: 11px;
      font-weight: 600;
      color: var(--muted);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .cid-dropdown-list {
      overflow-y: auto;
      max-height: 270px;
    }

    .cid-dropdown-item {
      padding: 10px 12px;
      border-bottom: 1px solid #f1f5f9;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 4px;
      transition: background-color 0.1s ease;
    }

    .cid-dropdown-item:last-child {
      border-bottom: none;
    }

    .cid-dropdown-item:hover,
    .cid-dropdown-item.is-selected {
      background: #f0fdf4;
    }

    .cid-item-top {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .cid-badge {
      font-weight: 700;
      font-size: 12px;
      color: #1e40af;
      background: #dbeafe;
      padding: 2px 6px;
      border-radius: 4px;
      white-space: nowrap;
    }

    .cid-item-desc {
      font-size: 13px;
      color: var(--ink);
    }

    .cid-item-details {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      font-size: 11px;
      color: var(--muted);
    }

    .cid-popular-terms {
      color: #64748b;
    }

    .cid-chapter {
      color: #94a3b8;
    }

    .cid-empty-state {
      padding: 16px;
      text-align: center;
      color: var(--muted);
      font-size: 13px;
    }

    .cid-empty-state p {
      margin: 0 0 4px;
    }

    .cid-empty-state small {
      font-size: 11px;
      color: #94a3b8;
    }
  `]
})
export class CidSearchAutocompleteComponent implements OnInit, OnDestroy {
  @Input() placeholder = 'Buscar por código CID-10 (ex: M54.5) ou diagnóstico (ex: lombalgia, gripe)...';
  @Input() disabled = false;
  @Input() selectedCidCode?: string | null = null;
  @Input() selectedCidDescription?: string | null = null;
  @Input() showFrequentChips = true;

  @Output() cidSelected = new EventEmitter<Cid10Dto>();
  @Output() cidCleared = new EventEmitter<void>();

  private cidService = inject(CidCatalogService);
  private elementRef = inject(ElementRef);

  query = '';
  items = signal<Cid10Dto[]>([]);
  isLoading = signal<boolean>(false);
  isOpen = signal<boolean>(false);
  selectedIndex = signal<number>(-1);
  hasSearched = signal<boolean>(false);

  frequentChips: FrequentChip[] = [
    { code: 'J06.9', label: 'Gripe / Resfriado', description: 'Infecção aguda das vias aéreas superiores, não especificada' },
    { code: 'M54.5', label: 'Lombalgia', description: 'Dor lombar baixa' },
    { code: 'A09', label: 'Diarreia / Gastroenterite', description: 'Diarreia e gastroenterite de origem infecciosa presumível' },
    { code: 'R51', label: 'Cefaleia', description: 'Cefaleia' },
    { code: 'J03.9', label: 'Amigdalite', description: 'Amigdalite aguda, não especificada' },
    { code: 'A90', label: 'Dengue', description: 'Dengue [dengue clássico]' },
    { code: 'F41.1', label: 'Ansiedade', description: 'Ansiedade generalizada' },
    { code: 'Z00.0', label: 'Exame de rotina', description: 'Exame médico geral' }
  ];

  private searchSubject = new Subject<string>();
  private searchSubscription?: Subscription;

  ngOnInit(): void {
    this.searchSubscription = this.searchSubject
      .pipe(
        debounceTime(200),
        distinctUntilChanged(),
        switchMap((term) => {
          this.isLoading.set(true);
          return this.cidService.search(term, 10);
        })
      )
      .subscribe({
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
    this.searchSubscription?.unsubscribe();
  }

  onInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.query = value;
    this.isOpen.set(true);
    this.searchSubject.next(value);
  }

  onFocus(): void {
    if (!this.disabled) {
      this.isOpen.set(true);
      if (this.items().length === 0) {
        this.isLoading.set(true);
        this.cidService.getFrequent(10).subscribe({
          next: (res) => {
            this.items.set(res);
            this.isLoading.set(false);
            this.selectedIndex.set(res.length > 0 ? 0 : -1);
          },
          error: () => {
            this.isLoading.set(false);
          }
        });
      }
    }
  }

  onKeydown(event: KeyboardEvent): void {
    if (!this.isOpen()) {
      if (event.key === 'ArrowDown' || event.key === 'Enter') {
        this.isOpen.set(true);
        event.preventDefault();
      }
      return;
    }

    const currentItems = this.items();
    const currentIdx = this.selectedIndex();

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (currentItems.length > 0) {
          const next = currentIdx < currentItems.length - 1 ? currentIdx + 1 : 0;
          this.selectedIndex.set(next);
        }
        break;

      case 'ArrowUp':
        event.preventDefault();
        if (currentItems.length > 0) {
          const prev = currentIdx > 0 ? currentIdx - 1 : currentItems.length - 1;
          this.selectedIndex.set(prev);
        }
        break;

      case 'Enter':
        event.preventDefault();
        if (currentIdx >= 0 && currentIdx < currentItems.length) {
          this.selectCid(currentItems[currentIdx]);
        }
        break;

      case 'Escape':
        event.preventDefault();
        this.isOpen.set(false);
        break;
    }
  }

  selectCid(cid: Cid10Dto): void {
    this.selectedCidCode = cid.code;
    this.selectedCidDescription = cid.description;
    this.query = '';
    this.isOpen.set(false);
    this.cidSelected.emit(cid);
  }

  selectChip(chip: FrequentChip): void {
    const cid: Cid10Dto = {
      code: chip.code,
      description: chip.description,
      isFrequent: true
    };
    this.selectCid(cid);
  }

  clearSelection(): void {
    this.selectedCidCode = null;
    this.selectedCidDescription = null;
    this.query = '';
    this.cidCleared.emit();
  }

  @HostListener('document:click', ['$event'])
  onClickOutside(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.isOpen.set(false);
    }
  }
}
