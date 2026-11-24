import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { MedicineSearchAutocompleteComponent } from './medicine-search-autocomplete.component';
import { MedicineCatalogService } from '../services/medicine-catalog.service';
import { MedicineCatalogDto } from '../../../models/document.models';

describe('MedicineSearchAutocompleteComponent', () => {
  let component: MedicineSearchAutocompleteComponent;
  let fixture: ComponentFixture<MedicineSearchAutocompleteComponent>;
  let catalogService: MedicineCatalogService;

  const mockMedicines: MedicineCatalogDto[] = [
    {
      id: 'med-1',
      name: 'PARACETAMOL',
      activeIngredient: 'Paracetamol',
      presentation: '500 mg Comprimido',
      defaultRoute: 'Oral',
      regulatoryCategory: 'Genérico',
      manufacturer: 'Medley'
    },
    {
      id: 'med-2',
      name: 'PARACETAMOL',
      activeIngredient: 'Paracetamol',
      presentation: '750 mg Comprimido',
      defaultRoute: 'Oral',
      regulatoryCategory: 'Genérico',
      manufacturer: 'EMS'
    }
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MedicineSearchAutocompleteComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        MedicineCatalogService
      ]
    }).compileComponents();

    catalogService = TestBed.inject(MedicineCatalogService);
    fixture = TestBed.createComponent(MedicineSearchAutocompleteComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should search medicines and update items signal', async () => {
    vi.spyOn(catalogService, 'search').mockReturnValue(of(mockMedicines));

    const event = { target: { value: 'parac' } } as unknown as Event;
    component.onInput(event);

    await new Promise(resolve => setTimeout(resolve, 300)); // debounce is 250ms

    expect(catalogService.search).toHaveBeenCalledWith('parac', 10);
    expect(component.items().length).toBe(2);
    expect(component.isOpen()).toBe(true);
  });

  it('should select medicine and emit events', () => {
    const selectedSpy = vi.spyOn(component.medicineSelected, 'emit');
    const valueSpy = vi.spyOn(component.valueChange, 'emit');

    component.selectMedicine(mockMedicines[0]);

    expect(component.query).toBe('PARACETAMOL');
    expect(selectedSpy).toHaveBeenCalledWith(mockMedicines[0]);
    expect(valueSpy).toHaveBeenCalledWith('PARACETAMOL');
    expect(component.isOpen()).toBe(false);
  });

  it('should navigate through items with keyboard arrows', () => {
    component.items.set(mockMedicines);
    component.isOpen.set(true);
    component.selectedIndex.set(0);

    const downEvent = new KeyboardEvent('keydown', { key: 'ArrowDown' });
    component.onKeydown(downEvent);
    expect(component.selectedIndex()).toBe(1);

    const upEvent = new KeyboardEvent('keydown', { key: 'ArrowUp' });
    component.onKeydown(upEvent);
    expect(component.selectedIndex()).toBe(0);
  });

  it('should sync external @Input() value via ngOnChanges and recover search after API error', async () => {
    fixture.componentRef.setInput('value', 'Dipirona');
    fixture.detectChanges();
    expect(component.query).toBe('Dipirona');

    const spy = vi.spyOn(catalogService, 'search')
      .mockReturnValueOnce(throwError(() => new Error('Network error')))
      .mockReturnValueOnce(of(mockMedicines));

    component.onInput({ target: { value: 'Paracetamol' } } as unknown as Event);
    await new Promise(resolve => setTimeout(resolve, 300));
    expect(component.items()).toEqual([]);

    component.onInput({ target: { value: 'Paracetamol' } } as unknown as Event);
    await new Promise(resolve => setTimeout(resolve, 300));
    expect(spy).toHaveBeenCalledTimes(2);
    expect(component.items().length).toBe(2);
    expect(component.items()[0].name).toBe('PARACETAMOL');
  });

  it('should clear input on clearOnSelect, emit custom term on Enter without selection, and reset on clearQuery', () => {
    fixture.componentRef.setInput('clearOnSelect', true);
    fixture.detectChanges();

    const valueSpy = vi.spyOn(component.valueChange, 'emit');
    const customSpy = vi.spyOn(component.customTermSubmitted, 'emit');

    component.selectMedicine(mockMedicines[0]);
    expect(component.query).toBe('');
    expect(valueSpy).toHaveBeenLastCalledWith('');

    component.query = '  Fórmula Manipulada  ';
    component.items.set([]);
    component.isOpen.set(true);
    component.selectedIndex.set(-1);
    component.onKeydown(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(customSpy).toHaveBeenCalledWith('Fórmula Manipulada');
    expect(component.query).toBe('');
    expect(component.isOpen()).toBe(false);

    component.query = 'Dipirona';
    component.items.set(mockMedicines);
    component.isOpen.set(true);
    component.hasSearched.set(true);

    component.clearQuery();
    expect(component.query).toBe('');
    expect(component.items()).toEqual([]);
    expect(component.hasSearched()).toBe(false);
    expect(component.isOpen()).toBe(false);
  });

  it('should display regulatory control badge for controlled and antimicrobial medicines', () => {
    component.items.set([
      {
        id: 'med-amox',
        name: 'AMOXICILINA',
        presentation: '500 mg Cápsula',
        regulatoryCategory: 'Genérico',
        controlType: 'ANTIMICROBIAL',
        anvisaList: 'RDC471'
      },
      {
        id: 'med-c2',
        name: 'ISOTRETINOÍNA',
        presentation: '20 mg Cápsula',
        regulatoryCategory: 'Referência',
        controlType: 'LIST_C2',
        anvisaList: 'C2'
      }
    ]);
    component.isOpen.set(true);
    fixture.detectChanges();

    const badges = Array.from(fixture.nativeElement.querySelectorAll('.med-control-badge')) as HTMLElement[];
    expect(badges.length).toBe(2);
    expect(badges[0].textContent?.trim()).toBe('Antimicrobiano · 2 vias');
    expect(badges[1].textContent?.trim()).toBe('Lista C2 · Termo');
  });
});
