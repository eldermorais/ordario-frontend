import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { CidSearchAutocompleteComponent } from './cid-search-autocomplete.component';
import { CidCatalogService } from '../services/cid-catalog.service';
import { Cid10Dto } from '../../../models/document.models';

describe('CidSearchAutocompleteComponent', () => {
  let component: CidSearchAutocompleteComponent;
  let fixture: ComponentFixture<CidSearchAutocompleteComponent>;
  let cidService: CidCatalogService;

  const mockCids: Cid10Dto[] = [
    {
      code: 'M54.5',
      description: 'Dor lombar baixa',
      category: 'M54',
      chapter: 'Doenças do aparelho osteomuscular',
      popularTerms: 'lombalgia, dor nas costas',
      isFrequent: true
    },
    {
      code: 'J06.9',
      description: 'Infecção aguda das vias aéreas superiores, não especificada',
      category: 'J06',
      chapter: 'Doenças do aparelho respiratório',
      popularTerms: 'gripe, resfriado',
      isFrequent: true
    }
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CidSearchAutocompleteComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        CidCatalogService
      ]
    }).compileComponents();

    cidService = TestBed.inject(CidCatalogService);
    fixture = TestBed.createComponent(CidSearchAutocompleteComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  it('should search CIDs and update items signal', async () => {
    vi.spyOn(cidService, 'search').mockReturnValue(of(mockCids));

    const event = { target: { value: 'lomb' } } as unknown as Event;
    component.onInput(event);

    await new Promise((resolve) => setTimeout(resolve, 250));

    expect(cidService.search).toHaveBeenCalledWith('lomb', 10);
    expect(component.items().length).toBe(2);
    expect(component.items()[0].code).toBe('M54.5');
  });

  it('should emit cidSelected when selecting a CID from list', () => {
    const emitSpy = vi.spyOn(component.cidSelected, 'emit');

    component.selectCid(mockCids[0]);

    expect(emitSpy).toHaveBeenCalledWith(mockCids[0]);
    expect(component.selectedCidCode).toBe('M54.5');
    expect(component.selectedCidDescription).toBe('Dor lombar baixa');
    expect(component.isOpen()).toBe(false);
  });

  it('should emit cidSelected when clicking a frequent chip', () => {
    const emitSpy = vi.spyOn(component.cidSelected, 'emit');

    const chip = component.frequentChips[0]; // J06.9
    component.selectChip(chip);

    expect(emitSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'J06.9',
        description: chip.description
      })
    );
    expect(component.selectedCidCode).toBe('J06.9');
  });

  it('should clear selection and emit cidCleared', () => {
    const clearSpy = vi.spyOn(component.cidCleared, 'emit');
    component.selectedCidCode = 'M54.5';
    component.selectedCidDescription = 'Dor lombar baixa';

    component.clearSelection();

    expect(component.selectedCidCode).toBeNull();
    expect(component.selectedCidDescription).toBeNull();
    expect(clearSpy).toHaveBeenCalled();
  });

  it('should handle keyboard navigation (ArrowDown, ArrowUp, Enter)', () => {
    component.items.set(mockCids);
    component.isOpen.set(true);
    component.selectedIndex.set(0);

    const emitSpy = vi.spyOn(component.cidSelected, 'emit');

    // ArrowDown moves to next index
    const downEvent = new KeyboardEvent('keydown', { key: 'ArrowDown' });
    component.onKeydown(downEvent);
    expect(component.selectedIndex()).toBe(1);

    // Enter selects the active index
    const enterEvent = new KeyboardEvent('keydown', { key: 'Enter' });
    component.onKeydown(enterEvent);
    expect(emitSpy).toHaveBeenCalledWith(mockCids[1]);
  });
});
