import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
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
});
