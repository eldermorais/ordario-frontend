import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { DocumentPrintPreviewComponent } from './document-print-preview.component';
import { DocumentsService } from '../services/documents.service';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { AuthService } from '../../../core/auth/auth.service';
import { DocumentResponseDto } from '../../../models/document.models';

describe('DocumentPrintPreviewComponent', () => {
  let documentsService: DocumentsService;
  let toastService: ToastService;
  let dialogService: DialogService;
  let authService: AuthService;

  const mockCompletedDoc: DocumentResponseDto = {
    id: 'doc-1',
    encounterId: 'enc-1',
    patientId: 'pat-1',
    patientName: 'Maria Silva',
    patientDob: '1985-05-12',
    authorId: 'doc-1',
    authorName: 'Dr. Roberto',
    doctorRegistration: 'CRM 12345/SP',
    clinicId: 'clinic-1',
    clinicName: 'Clara Clínica',
    unitId: 'unit-1',
    unitName: 'Unidade Centro',
    type: 'PRESCRIPTION',
    status: 'COMPLETED',
    title: 'Receita Médica Especial',
    documentDate: '2026-03-20',
    version: 1,
    items: [
      { itemOrder: 1, name: 'Amoxicilina 500mg', dose: '1 cp', frequency: '8/8h', route: 'Oral', quantity: '1 cx' }
    ]
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DocumentPrintPreviewComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        DocumentsService,
        ToastService,
        AuthService
      ]
    }).compileComponents();

    documentsService = TestBed.inject(DocumentsService);
    toastService = TestBed.inject(ToastService);
    dialogService = TestBed.inject(DialogService);
    authService = TestBed.inject(AuthService);
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(DocumentPrintPreviewComponent);
    fixture.componentRef.setInput('document', mockCompletedDoc);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should return correct status label', () => {
    const fixture = TestBed.createComponent(DocumentPrintPreviewComponent);
    fixture.componentRef.setInput('document', mockCompletedDoc);
    const component = fixture.componentInstance;

    expect(component.getStatusLabel('COMPLETED')).toBe('Concluído');
    expect(component.getStatusLabel('CANCELLED')).toBe('Cancelado');
    expect(component.getStatusLabel('DRAFT')).toBe('Rascunho');
  });

  it('should simulate digital signature', async () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(DocumentPrintPreviewComponent);
    fixture.componentRef.setInput('document', mockCompletedDoc);
    const component = fixture.componentInstance;

    expect(component.isSigned()).toBe(false);

    component.simulateSignature();
    expect(component.isSigning()).toBe(true);

    vi.advanceTimersByTime(700);

    expect(component.isSigning()).toBe(false);
    expect(component.isSigned()).toBe(true);
    expect(component.signedAt()).toBeDefined();
    vi.useRealTimers();
  });

  it('should cancel document with reason', async () => {
    const fixture = TestBed.createComponent(DocumentPrintPreviewComponent);
    fixture.componentRef.setInput('document', mockCompletedDoc);
    const component = fixture.componentInstance;

    vi.spyOn(dialogService, 'confirm').mockResolvedValue(true);
    const cancelSpy = vi.spyOn(documentsService, 'cancel').mockReturnValue(of({
      ...mockCompletedDoc,
      status: 'CANCELLED',
      cancelReason: 'Erro de dosagem'
    }));

    component.cancelReason = 'Erro de dosagem';
    await component.confirmCancelDocument(mockCompletedDoc);

    expect(cancelSpy).toHaveBeenCalledWith('doc-1', {
      reason: 'Erro de dosagem',
      version: 1
    });
  });

  it('should require recipientChecked to send WhatsApp and restrict author actions to DOCTOR', () => {
    const fixture = TestBed.createComponent(DocumentPrintPreviewComponent);
    fixture.componentRef.setInput('document', mockCompletedDoc);
    const component = fixture.componentInstance;

    expect(component.recipientChecked()).toBe(false);
    component.confirmSendWhatsapp();
    expect(component.isSendingWhatsapp()).toBe(false);

    vi.spyOn(authService, 'isDoctor').mockReturnValue(false);
    expect(component.canPerformAuthorActions()).toBe(false);
  });
});
