import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AttachmentService } from './attachment.service';

describe('AttachmentService', () => {
  let service: AttachmentService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), AttachmentService]
    });
    service = TestBed.inject(AttachmentService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should list patient attachments via GET /api/patients/:id/attachments', () => {
    service.listByPatient('pat-1').subscribe((items) => {
      expect(items.length).toBe(1);
      expect(items[0].name).toBe('exame.pdf');
    });

    const req = httpMock.expectOne('/api/patients/pat-1/attachments');
    expect(req.request.method).toBe('GET');
    req.flush([{ id: 'att-1', name: 'exame.pdf', mimeType: 'application/pdf', hasBinaryContent: true }]);
  });

  it('should upload multipart FormData with category and description', () => {
    const file = new File(['%PDF-1.4'], 'hemograma.pdf', { type: 'application/pdf' });

    service.upload('pat-1', file, {
      encounterId: 'enc-1',
      description: 'Hemograma completo',
      category: 'EXAM_RESULT'
    }).subscribe((res) => {
      expect(res.id).toBe('att-2');
    });

    const req = httpMock.expectOne((r) =>
      r.url === '/api/patients/pat-1/attachments/upload'
      && r.params.get('encounterId') === 'enc-1'
      && r.params.get('description') === 'Hemograma completo'
      && r.params.get('category') === 'EXAM_RESULT'
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body instanceof FormData).toBe(true);
    req.flush({ id: 'att-2', name: 'hemograma.pdf', mimeType: 'application/pdf', hasBinaryContent: true });
  });

  it('should fetch content as blob and format file sizes', () => {
    service.fetchContentBlob('att-1', true).subscribe((blob) => {
      expect(blob.size).toBeGreaterThan(0);
    });

    const req = httpMock.expectOne('/api/attachments/att-1/content?download=true');
    expect(req.request.method).toBe('GET');
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['pdf'], { type: 'application/pdf' }));

    expect(service.formatFileSize(512)).toBe('512 B');
    expect(service.formatFileSize(2048)).toBe('2.0 KB');
    expect(service.formatFileSize(1572864)).toBe('1.50 MB');
  });
});
