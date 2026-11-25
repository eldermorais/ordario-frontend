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

  it('should sign document via API and display signed state', () => {
    const fixture = TestBed.createComponent(DocumentPrintPreviewComponent);
    fixture.componentRef.setInput('document', {
      ...mockCompletedDoc,
      validationCode: 'AC26-7K9P-3M4X',
      contentHashSha256: 'a'.repeat(64)
    });
    const component = fixture.componentInstance;

    expect(component.isSigned()).toBe(false);
    const signSpy = vi.spyOn(documentsService, 'signDocument').mockReturnValue(of({
      ...mockCompletedDoc,
      signatureStatus: 'SIGNED',
      signedAt: '2026-11-25T18:00:00Z',
      signerCertificateCn: 'CN=Dr. Roberto:CRM 12345/SP (ICP-Brasil Sandbox)',
      hasSignedPdf: true
    }));

    component.simulateSignature();

    expect(signSpy).toHaveBeenCalledWith('doc-1');
    expect(component.isSigning()).toBe(false);
    expect(component.isSigned()).toBe(true);
    expect(component.hasSignedPdf()).toBe(true);
    expect(component.signedAt()).toBe('2026-11-25T18:00:00Z');

    fixture.detectChanges();
    const html = fixture.nativeElement.innerHTML as string;
    expect(html).toContain('AC26-7K9P-3M4X');
    expect(fixture.nativeElement.querySelector('app-qr-code svg path')).toBeTruthy();
  });

  it('should send document via WhatsApp API and prepend to delivery history', () => {
    const fixture = TestBed.createComponent(DocumentPrintPreviewComponent);
    fixture.componentRef.setInput('document', mockCompletedDoc);
    const component = fixture.componentInstance;

    const sendSpy = vi.spyOn(documentsService, 'sendDocumentWhatsapp').mockReturnValue(of({
      id: 'del-1',
      documentId: 'doc-1',
      patientId: 'pat-1',
      channel: 'WHATSAPP',
      deliveryMode: 'SECURE_LINK',
      recipientPhone: '(11) 99999-8888',
      providerCode: 'SANDBOX',
      providerMessageId: 'wamid.sbx.1',
      deliveryStatus: 'DELIVERED',
      sentBy: 'Dr. Roberto',
      sentAt: '2026-11-25T18:45:00Z'
    }));

    component.recipientChecked.set(true);
    component.deliveryMode = 'SECURE_LINK';
    component.confirmSendWhatsapp();

    expect(sendSpy).toHaveBeenCalledWith('doc-1', { deliveryMode: 'SECURE_LINK' });
    expect(component.isSentWhatsapp()).toBe(true);
    expect(component.deliveries().length).toBe(1);
    expect(component.deliveries()[0].deliveryStatus).toBe('DELIVERED');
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

  it('CA-04: should render 2 official copies with Comprador/Fornecedor boxes for SPECIAL_CONTROL_C1', () => {
    const fixture = TestBed.createComponent(DocumentPrintPreviewComponent);
    fixture.componentRef.setInput('document', {
      ...mockCompletedDoc,
      prescriptionType: 'SPECIAL_CONTROL_C1',
      copiesCount: 2,
      validUntil: '2026-04-19',
      patientFullAddress: 'Rua das Flores, 120 - São Paulo/SP',
      issuerAddress: 'Av. Paulista, 1000 - São Paulo/SP',
      issuerPhone: '(11) 3000-1000',
      items: [{ itemOrder: 1, name: 'Sertralina 50mg', dose: '1 cp', route: 'Oral', frequency: '1x/dia' }]
    });
    fixture.detectChanges();

    const papers = fixture.nativeElement.querySelectorAll('.rx-official-paper');
    expect(papers.length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('1ª VIA — RETENÇÃO DA FARMÁCIA');
    expect(fixture.nativeElement.textContent).toContain('2ª VIA — ORIENTAÇÃO AO PACIENTE');
    expect(fixture.nativeElement.textContent).toContain('Identificação do Comprador');
    expect(fixture.nativeElement.textContent).toContain('Identificação do Fornecedor');
  });

  it('should render age, sex and 10-day validity for ANTIMICROBIAL in 2 copies', () => {
    const fixture = TestBed.createComponent(DocumentPrintPreviewComponent);
    fixture.componentRef.setInput('document', {
      ...mockCompletedDoc,
      prescriptionType: 'ANTIMICROBIAL',
      copiesCount: 2,
      validUntil: '2026-03-30',
      patientSex: 'FEMALE',
      patientAgeLabel: '40 anos'
    });
    fixture.detectChanges();

    const papers = fixture.nativeElement.querySelectorAll('.rx-official-paper');
    expect(papers.length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('Sexo: Feminino');
    expect(fixture.nativeElement.textContent).toContain('Idade: 40 anos');
    expect(fixture.nativeElement.textContent).toContain('RDC Anvisa nº 471/2021');
  });

  it('CA-07: should render extra consent term page for SPECIAL_RETINOID_C2', () => {
    const fixture = TestBed.createComponent(DocumentPrintPreviewComponent);
    fixture.componentRef.setInput('document', {
      ...mockCompletedDoc,
      prescriptionType: 'SPECIAL_RETINOID_C2',
      copiesCount: 2,
      validUntil: '2026-04-19',
      notificationNumber: 'C2-00912',
      consentTermAcknowledged: true,
      patientSex: 'FEMALE',
      patientFullAddress: 'Rua das Flores, 120 - São Paulo/SP',
      items: [{ itemOrder: 1, name: 'ISOTRETINOÍNA', presentation: '20 mg Cápsula' }]
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.rx-consent-paper')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('TERMO DE CONHECIMENTO DE RISCO E CONSENTIMENTO PÓS-INFORMAÇÃO');
    expect(fixture.nativeElement.textContent).toContain('C2-00912');
  });

  it('IMP-03: should render REFERRAL with targetSpecialty and counter-referral block', () => {
    const fixture = TestBed.createComponent(DocumentPrintPreviewComponent);
    fixture.componentRef.setInput('document', {
      ...mockCompletedDoc,
      type: 'REFERRAL',
      title: 'Guia de Encaminhamento Médico',
      targetSpecialty: 'Cardiologia',
      referralUrgency: 'PRIORITARIO',
      text: 'Paciente com palpitações recorrentes.',
      justification: 'ECG em anexo.'
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Cardiologia');
    expect(fixture.nativeElement.textContent).toContain('Prioritário');
    expect(fixture.nativeElement.textContent).toContain('CONTRARREFERÊNCIA');
  });

  it('IMP-03: should render ATTENDANCE_DECLARATION, MEDICAL_REPORT and CONSENT_TERM', () => {
    const fixture = TestBed.createComponent(DocumentPrintPreviewComponent);
    fixture.componentRef.setInput('document', {
      ...mockCompletedDoc,
      type: 'ATTENDANCE_DECLARATION',
      title: 'Declaração de Comparecimento',
      arrivalTime: '08:30',
      departureTime: '10:00',
      companionName: 'Ana Paula',
      text: 'Compareceu para consulta.'
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('08:30');
    expect(fixture.nativeElement.textContent).toContain('10:00');
    expect(fixture.nativeElement.textContent).toContain('Ana Paula');

    fixture.componentRef.setInput('document', {
      ...mockCompletedDoc,
      type: 'MEDICAL_REPORT',
      title: 'Relatório Médico',
      reportPurpose: 'Perícia INSS',
      text: 'Relato clínico detalhado.'
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Perícia INSS');

    fixture.componentRef.setInput('document', {
      ...mockCompletedDoc,
      type: 'CONSENT_TERM',
      title: 'Termo de Consentimento (TCLE)',
      patientAcceptedTerm: true,
      text: 'Termo de teleconsulta.'
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Paciente / Responsável');
    expect(fixture.nativeElement.textContent).toContain('aceite livre e esclarecido');
  });
});
