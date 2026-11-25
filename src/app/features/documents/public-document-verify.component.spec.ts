import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { PublicDocumentVerifyComponent } from './public-document-verify.component';
import { DocumentsService } from './services/documents.service';

describe('PublicDocumentVerifyComponent', () => {
  let documentsService: DocumentsService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublicDocumentVerifyComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(new Map([['code', 'AC26-7K9P-3M4X']])) }
        }
      ]
    }).compileComponents();

    documentsService = TestBed.inject(DocumentsService);
  });

  it('should display VALID document with LGPD masked patient name', () => {
    vi.spyOn(documentsService, 'verifyPublicDocument').mockReturnValue(of({
      found: true,
      status: 'VALID',
      validationCode: 'AC26-7K9P-3M4X',
      documentTitle: 'Receita Médica',
      issuedDate: '2026-11-25',
      doctorName: 'Dra. Helena Souza',
      doctorRegistration: 'CRM 12345/SP',
      clinicName: 'Clínica Horizonte',
      unitName: 'Unidade Centro',
      patientMaskedName: 'Maria C*** S***',
      signatureStatus: 'SIGNED',
      signerCertificateCn: 'CN=Dra. Helena Souza (ICP-Brasil Sandbox)',
      contentHashSha256: 'a'.repeat(64),
      privacyNotice: 'LGPD ativo'
    }));

    const fixture = TestBed.createComponent(PublicDocumentVerifyComponent);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('DOCUMENTO VÁLIDO E AUTÊNTICO');
    expect(text).toContain('Maria C*** S***');
    expect(text).toContain('ASSINADO DIGITALMENTE');
  });

  it('should display NOT_FOUND state when code does not exist', () => {
    vi.spyOn(documentsService, 'verifyPublicDocument').mockReturnValue(of({
      found: false,
      status: 'NOT_FOUND',
      validationCode: 'AC26-0000-0000',
      signatureStatus: 'UNSIGNED',
      privacyNotice: 'LGPD ativo'
    }));

    const fixture = TestBed.createComponent(PublicDocumentVerifyComponent);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('DOCUMENTO NÃO ENCONTRADO');
  });
});
