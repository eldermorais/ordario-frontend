import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { DocumentEditorComponent } from './document-editor.component';
import { DocumentsService } from '../services/documents.service';
import { ToastService } from '../../../core/services/toast.service';
import { DocumentResponseDto } from '../../../models/document.models';

describe('DocumentEditorComponent', () => {
  let documentsService: DocumentsService;
  let toastService: ToastService;

  const mockDoc: DocumentResponseDto = {
    id: 'doc-1',
    encounterId: 'enc-1',
    patientId: 'pat-1',
    patientName: 'Maria Silva',
    authorId: 'doc-1',
    authorName: 'Dr. Roberto',
    clinicId: 'clinic-1',
    unitId: 'unit-1',
    type: 'PRESCRIPTION',
    status: 'DRAFT',
    title: 'Receita Médica',
    documentDate: '2026-03-20',
    version: 1,
    items: [
      { itemOrder: 1, name: 'Amoxicilina 500mg', dose: '1 cp 8/8h', route: 'Oral' }
    ]
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DocumentEditorComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        DocumentsService,
        ToastService
      ]
    }).compileComponents();

    documentsService = TestBed.inject(DocumentsService);
    toastService = TestBed.inject(ToastService);
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should switch type and update default title', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;

    component.docForm.patchValue({ type: 'CERTIFICATE' });
    component.onTypeChange();

    expect(component.selectedType()).toBe('CERTIFICATE');
    expect(component.docForm.value.title).toContain('Atestado');
  });

  it('should insert certificate example text', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;

    component.insertCertificateExample();

    expect(component.docForm.value.text).toContain('Exemplo fictício');
  });

  it('should add, move and remove items in itemsFormArray', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;

    expect(component.itemsFormArray.length).toBe(1);

    component.addItem({ name: 'Paracetamol 750mg' });
    expect(component.itemsFormArray.length).toBe(2);
    expect(component.itemsFormArray.at(1).value.name).toBe('Paracetamol 750mg');

    // Move up
    component.moveItemUp(1);
    expect(component.itemsFormArray.at(0).value.name).toBe('Paracetamol 750mg');

    // Move down
    component.moveItemDown(0);
    expect(component.itemsFormArray.at(1).value.name).toBe('Paracetamol 750mg');

    // Remove item
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    component.removeItem(1);
    expect(component.itemsFormArray.length).toBe(1);
  });

  it('should save draft for an existing document', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    fixture.componentRef.setInput('documentToEdit', mockDoc);
    const component = fixture.componentInstance;
    component.loadDocument(mockDoc);

    const updateSpy = vi.spyOn(documentsService, 'updateDraft').mockReturnValue(of({
      ...mockDoc,
      version: 2
    }));
    const toastSpy = vi.spyOn(toastService, 'show');

    component.saveDraft();

    expect(updateSpy).toHaveBeenCalled();
    expect(toastSpy).toHaveBeenCalledWith('Rascunho salvo com sucesso.');
  });
});
