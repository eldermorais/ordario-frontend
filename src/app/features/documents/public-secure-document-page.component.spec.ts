import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PublicSecureDocumentPageComponent } from './public-secure-document-page.component';

describe('PublicSecureDocumentPageComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublicSecureDocumentPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => 'tok-123' } } }
        }
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  it('should load masked preview, unlock with 4 digits, hide Imprimir button and download PDF', () => {
    const fixture = TestBed.createComponent(PublicSecureDocumentPageComponent);
    fixture.detectChanges();

    const previewReq = httpMock.expectOne('/api/public/documents/secure/tok-123');
    previewReq.flush({
      clinicName: 'Clínica Horizonte',
      maskedPatientName: 'Larissa N*** d*** A***',
      maskedCode: 'AC26-••••-••••',
      documentTitle: 'Receita Médica',
      documentType: 'PRESCRIPTION',
      challengeType: 'PHONE_SUFFIX',
      challengeHint: 'Informe os 4 últimos dígitos do celular (83) 99846-****',
      expiresAt: '2026-12-10T12:00:00Z'
    });
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.preview()?.clinicName).toBe('Clínica Horizonte');

    comp.answer = '3209';
    comp.unlock();

    const unlockReq = httpMock.expectOne('/api/public/documents/secure/tok-123/unlock');
    expect(unlockReq.request.body).toEqual({ answer: '3209' });
    unlockReq.flush({
      validationCode: 'AC26-YTF2-M8V9',
      documentType: 'PRESCRIPTION',
      title: 'Receita Médica',
      status: 'COMPLETED',
      clinicName: 'Clínica Horizonte',
      unitName: 'Unidade Centro',
      patientName: 'Larissa Nascimento de Araújo',
      authorName: 'Helena Ramos',
      authorCrm: 'CRM-SP 12345',
      issuedAt: '2026-12-02T12:00:00Z',
      signed: true,
      certificateSubject: 'HELENA RAMOS:12345SP',
      items: []
    });
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Receita Médica');
    expect(text).toContain('Baixar PDF');
    expect(text).not.toContain('Imprimir');

    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-pdf');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    comp.downloadPdf();
    const pdfReq = httpMock.expectOne('/api/public/documents/secure/tok-123/pdf');
    expect(pdfReq.request.body).toEqual({ answer: '3209' });
    pdfReq.flush(new Blob(['%PDF-1.4'], { type: 'application/pdf' }));

    expect(comp.downloadingPdf()).toBe(false);
  });
});
