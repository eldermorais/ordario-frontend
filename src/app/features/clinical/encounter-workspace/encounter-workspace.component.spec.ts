import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { EncounterWorkspaceComponent } from './encounter-workspace.component';
import { ClinicalService } from '../services/clinical.service';
import { AttachmentService } from '../../../core/services/attachment.service';
import { AgendaService } from '../../agenda/services/agenda.service';
import { DocumentsService } from '../../documents/services/documents.service';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { EncounterResponseDto } from '../../../models/medical.models';
import { DocumentResponseDto } from '../../../models/document.models';

describe('EncounterWorkspaceComponent', () => {
  let clinicalService: ClinicalService;
  let attachmentService: AttachmentService;
  let documentsService: DocumentsService;
  let agendaService: AgendaService;

  const mockEncounter: EncounterResponseDto = {
    id: 'enc-123',
    appointmentId: 'app-1',
    patientId: 'pat-1',
    patientName: 'Maria Silva',
    patientDob: '1985-05-15',
    doctorId: 'doc-1',
    doctorName: 'Dr. Roberto',
    unitId: 'unit-1',
    status: 'DRAFT',
    startedAt: '2026-03-20T10:00:00Z',
    version: 1,
    chiefComplaint: 'Dor de cabeça e febre',
    plan: 'Dipirona 500mg se dor',
    addenda: []
  };

  const mockDocs: DocumentResponseDto[] = [
    {
      id: 'doc-1',
      encounterId: 'enc-123',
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
      items: [{ itemOrder: 1, name: 'Dipirona 500mg' }]
    }
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EncounterWorkspaceComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        ClinicalService,
        AttachmentService,
        AgendaService,
        DocumentsService,
        ToastService,
        DialogService
      ]
    }).compileComponents();

    clinicalService = TestBed.inject(ClinicalService);
    attachmentService = TestBed.inject(AttachmentService);
    documentsService = TestBed.inject(DocumentsService);
    agendaService = TestBed.inject(AgendaService);

    vi.spyOn(clinicalService, 'getEncounterById').mockReturnValue(of(mockEncounter));
    vi.spyOn(clinicalService, 'getPatientChart').mockReturnValue(of({ encounters: [], allergies: [], medications: [] } as any));
    vi.spyOn(clinicalService, 'getPatientAiBriefing').mockReturnValue(of(null));
    vi.spyOn(attachmentService, 'listByPatient').mockReturnValue(of([]));
    vi.spyOn(agendaService, 'getProfessionals').mockReturnValue(of([]));
    vi.spyOn(agendaService, 'getProcedures').mockReturnValue(of([]));
    vi.spyOn(documentsService, 'listByEncounter').mockReturnValue(of(mockDocs));
  });

  it('should create and load encounter with its clinical documents', () => {
    const fixture = TestBed.createComponent(EncounterWorkspaceComponent);
    const component = fixture.componentInstance;
    (component as any).id = () => 'enc-123';
    component.loadEncounter();
    fixture.detectChanges();

    expect(component).toBeTruthy();
    expect(component.encounter()?.id).toBe('enc-123');
    expect(component.encounterDocuments().length).toBe(1);
    expect(component.encounterDocuments()[0].title).toBe('Receita Médica');
  });

  it('should open new document editor when openNewDocument is called', () => {
    const fixture = TestBed.createComponent(EncounterWorkspaceComponent);
    const component = fixture.componentInstance;
    (component as any).id = () => 'enc-123';
    component.loadEncounter();
    fixture.detectChanges();

    component.openNewDocument('PRESCRIPTION');

    expect(component.isDocumentEditing()).toBe(true);
    expect(component.documentInitialType()).toBe('PRESCRIPTION');
    expect(component.editingDocument()).toBeNull();

    component.closeDocumentEditor();
    expect(component.isDocumentEditing()).toBe(false);
  });

  it('should open document preview when viewDocument is called', () => {
    const fixture = TestBed.createComponent(EncounterWorkspaceComponent);
    const component = fixture.componentInstance;
    (component as any).id = () => 'enc-123';
    component.loadEncounter();
    fixture.detectChanges();

    component.viewDocument(mockDocs[0]);

    expect(component.previewingDocument()).toEqual(mockDocs[0]);

    component.closeDocumentPreview();
    expect(component.previewingDocument()).toBeNull();
  });

  it('should open quick allergy modal without window.prompt and submit via clinicalService', () => {
    const promptSpy = vi.spyOn(window, 'prompt');
    const addAllergySpy = vi.spyOn(clinicalService, 'addAllergy').mockReturnValue(of({ id: 'a1' } as any));

    const fixture = TestBed.createComponent(EncounterWorkspaceComponent);
    const component = fixture.componentInstance;
    (component as any).id = () => 'enc-123';
    component.loadEncounter();
    fixture.detectChanges();

    component.openQuickAllergy('pat-1');

    expect(promptSpy).not.toHaveBeenCalled();
    expect(component.quickModalMode()).toBe('allergy');

    component.quickModalText = 'Dipirona';
    component.submitQuickModal();

    expect(addAllergySpy).toHaveBeenCalledWith('pat-1', {
      status: 'REGISTERED',
      text: 'Dipirona'
    });
    expect(component.quickModalMode()).toBeNull();
  });

  it('should append CID-10 code and description to diagnosis without duplicating', () => {
    const fixture = TestBed.createComponent(EncounterWorkspaceComponent);
    const component = fixture.componentInstance;
    (component as any).id = () => 'enc-123';
    component.loadEncounter();
    fixture.detectChanges();

    component.onDiagnosisCidSelected({ code: 'M54.5', description: 'Dor lombar baixa' });
    expect(component.clinicalForm.controls.diagnosis.value).toBe('M54.5 - Dor lombar baixa');
    expect(component.clinicalForm.dirty).toBe(true);

    component.onDiagnosisCidSelected({ code: 'M54.5', description: 'Dor lombar baixa' });
    expect(component.clinicalForm.controls.diagnosis.value).toBe('M54.5 - Dor lombar baixa');

    component.onDiagnosisCidSelected({ code: 'R51', description: 'Cefaleia' });
    expect(component.clinicalForm.controls.diagnosis.value).toBe('M54.5 - Dor lombar baixa\nR51 - Cefaleia');
  });

  it('should upload clinical attachment via multipart AttachmentService and open viewer', () => {
    const uploadSpy = vi.spyOn(attachmentService, 'upload').mockReturnValue(
      of({
        id: 'att-1',
        patientId: 'pat-1',
        encounterId: 'enc-123',
        name: 'hemograma-paciente.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1200,
        category: 'EXAM_RESULT',
        description: 'Hemograma completo',
        hasBinaryContent: true
      })
    );

    const fixture = TestBed.createComponent(EncounterWorkspaceComponent);
    const component = fixture.componentInstance;
    (component as any).id = () => 'enc-123';
    component.loadEncounter();
    fixture.detectChanges();

    const file = new File(['%PDF-1.4'], 'hemograma-paciente.pdf', { type: 'application/pdf' });
    component.selectedAttachmentFile = file;
    component.attachmentDescription = '   Hemograma completo   ';
    component.attachmentCategory = 'EXAM_RESULT';
    const enc = component.encounter()!;

    component.submitAttachment(enc);

    expect(uploadSpy).toHaveBeenCalledWith('pat-1', file, {
      encounterId: 'enc-123',
      description: 'Hemograma completo',
      category: 'EXAM_RESULT'
    });
    expect(component.attachments().length).toBe(1);
    expect(component.selectedAttachmentFile).toBeNull();
    expect(component.attachmentDescription).toBe('');

    component.openAttachmentViewer(component.attachments()[0]);
    expect(component.viewingAttachment()?.id).toBe('att-1');
  });
});
