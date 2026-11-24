import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { DocumentsPageComponent } from './documents-page.component';
import { DocumentsService } from './services/documents.service';
import { PatientsService } from '../patients/services/patients.service';
import { AuthService } from '../../core/auth/auth.service';
import { DocumentResponseDto } from '../../models/document.models';

describe('DocumentsPageComponent', () => {
  let documentsService: DocumentsService;
  let patientsService: PatientsService;

  const mockDocs: DocumentResponseDto[] = [
    {
      id: 'doc-1',
      encounterId: 'enc-1',
      patientId: 'pat-1',
      patientName: 'Maria Silva',
      authorId: 'doc-1',
      authorName: 'Dr. Roberto',
      clinicId: 'clinic-1',
      unitId: 'unit-1',
      type: 'PRESCRIPTION',
      status: 'COMPLETED',
      title: 'Receita Médica',
      documentDate: '2026-03-20',
      version: 1,
      items: []
    },
    {
      id: 'doc-2',
      encounterId: 'enc-1',
      patientId: 'pat-1',
      patientName: 'Maria Silva',
      authorId: 'doc-1',
      authorName: 'Dr. Roberto',
      clinicId: 'clinic-1',
      unitId: 'unit-1',
      type: 'CERTIFICATE',
      status: 'DRAFT',
      title: 'Atestado Médico',
      documentDate: '2026-03-20',
      version: 1,
      items: []
    }
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DocumentsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        DocumentsService,
        PatientsService,
        AuthService,
        {
          provide: ActivatedRoute,
          useValue: {
            queryParams: of({ patientId: 'pat-1', encounterId: 'enc-1' })
          }
        }
      ]
    }).compileComponents();

    documentsService = TestBed.inject(DocumentsService);
    patientsService = TestBed.inject(PatientsService);

    vi.spyOn(patientsService, 'search').mockReturnValue(of({
      content: [{ id: 'pat-1', name: 'Maria Silva', cpf: '12345678900' } as any],
      totalElements: 1,
      totalPages: 1,
      pageSize: 10,
      pageNumber: 0,
      last: true
    }));

    vi.spyOn(documentsService, 'listDocuments').mockReturnValue(of(mockDocs));
  });

  it('should create the component and read route params', () => {
    const fixture = TestBed.createComponent(DocumentsPageComponent);
    const component = fixture.componentInstance;
    component.ngOnInit();

    expect(component).toBeTruthy();
    expect(component.selectedPatientId()).toBe('pat-1');
    expect(component.currentEncounterId()).toBe('enc-1');
    expect(component.documents().length).toBe(2);
  });

  it('should filter documents by type', () => {
    const fixture = TestBed.createComponent(DocumentsPageComponent);
    const component = fixture.componentInstance;
    component.ngOnInit();

    expect(component.filteredDocuments().length).toBe(2);

    component.filterType.set('CERTIFICATE');
    expect(component.filteredDocuments().length).toBe(1);
    expect(component.filteredDocuments()[0].type).toBe('CERTIFICATE');
  });

  it('should filter documents by status', () => {
    const fixture = TestBed.createComponent(DocumentsPageComponent);
    const component = fixture.componentInstance;
    component.ngOnInit();

    component.filterStatus.set('DRAFT');
    expect(component.filteredDocuments().length).toBe(1);
    expect(component.filteredDocuments()[0].status).toBe('DRAFT');
  });

  it('should open editor when resuming draft', () => {
    const fixture = TestBed.createComponent(DocumentsPageComponent);
    const component = fixture.componentInstance;
    component.ngOnInit();

    component.openEditorFor(mockDocs[1]);

    expect(component.isEditing()).toBe(true);
    expect(component.editingDocument()?.id).toBe('doc-2');
  });

  it('should open preview when viewing completed document', () => {
    const fixture = TestBed.createComponent(DocumentsPageComponent);
    const component = fixture.componentInstance;
    component.ngOnInit();

    component.openPreviewFor(mockDocs[0]);

    expect(component.previewDocument()?.id).toBe('doc-1');
    expect(component.isEditing()).toBe(false);
  });

  it('should clear selected patientId along with all other filters', () => {
    const fixture = TestBed.createComponent(DocumentsPageComponent);
    const component = fixture.componentInstance;
    component.ngOnInit();
    component.selectedPatientId.set('pat-1');
    component.filterType.set('CERTIFICATE');
    component.filterStatus.set('COMPLETED');

    component.clearFilters();

    expect(component.selectedPatientId()).toBe('');
    expect(component.filterType()).toBe('all');
    expect(component.filterStatus()).toBe('all');
  });

  it('should format prescription subtype badges, expiration status, and handle splitDocumentsCreated', () => {
    const fixture = TestBed.createComponent(DocumentsPageComponent);
    const component = fixture.componentInstance;
    component.ngOnInit();

    expect(component.getPrescriptionBadgeLabel({
      ...mockDocs[0],
      prescriptionType: 'SPECIAL_CONTROL_C1',
      copiesCount: 2
    })).toBe('Controle C1 · 2 vias');

    expect(component.isPrescriptionExpired({
      ...mockDocs[0],
      validUntil: '2020-01-01'
    })).toBe(true);

    expect(component.isPrescriptionExpired({
      ...mockDocs[0],
      validUntil: '2099-12-31'
    })).toBe(false);

    component.isEditing.set(true);
    component.onSplitDocumentsCreated([mockDocs[0], mockDocs[0]]);
    expect(component.isEditing()).toBe(false);
  });

  it('IMP-03: should filter and label new clinical document types', () => {
    const fixture = TestBed.createComponent(DocumentsPageComponent);
    const component = fixture.componentInstance;
    component.ngOnInit();

    component.documents.set([
      ...mockDocs,
      { ...mockDocs[0], id: 'doc-ref', type: 'REFERRAL', title: 'Encaminhamento', targetSpecialty: 'Cardiologia' },
      { ...mockDocs[0], id: 'doc-rep', type: 'MEDICAL_REPORT', title: 'Laudo', reportPurpose: 'INSS' }
    ]);

    component.filterType.set('REFERRAL');
    expect(component.filteredDocuments().length).toBe(1);
    expect(component.getTypeLabel('REFERRAL')).toBe('Encaminhamento Médico');
    expect(component.getTypeLabel('ATTENDANCE_DECLARATION')).toBe('Declaração de Comparecimento');
    expect(component.getTypeLabel('CONSENT_TERM')).toBe('Termo de Consentimento (TCLE)');
  });
});
