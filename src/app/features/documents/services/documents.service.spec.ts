import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DocumentsService } from './documents.service';
import { DocumentCreateDto } from '../../../models/document.models';

describe('DocumentsService', () => {
  let service: DocumentsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        DocumentsService,
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });
    service = TestBed.inject(DocumentsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create document linked to an encounter', () => {
    const dto: DocumentCreateDto = {
      type: 'CERTIFICATE',
      title: 'Atestado Médico',
      days: 3
    };

    service.create('enc-123', dto).subscribe();

    const req = httpMock.expectOne('/api/documents/by-encounter/enc-123');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dto);
  });

  it('should post to by-patient when encounterId is empty or zero-UUID and patientId is present', () => {
    const dto: DocumentCreateDto = {
      type: 'CERTIFICATE',
      title: 'Atestado Avulso',
      patientId: 'pat-999',
      days: 2
    };

    service.create('00000000-0000-0000-0000-000000000000', dto).subscribe();

    const req = httpMock.expectOne('/api/documents/by-patient/pat-999');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dto);
  });

  it('should post to /api/documents when encounterId is empty and no patientId in URL path', () => {
    const dto: DocumentCreateDto = {
      type: 'PRESCRIPTION',
      title: 'Receita'
    };

    service.create(null, dto).subscribe();

    const req = httpMock.expectOne('/api/documents');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dto);
  });
});
