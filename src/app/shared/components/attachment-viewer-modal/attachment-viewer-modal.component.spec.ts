import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { AttachmentViewerModalComponent } from './attachment-viewer-modal.component';
import { AttachmentService } from '../../../core/services/attachment.service';
import { ToastService } from '../../../core/services/toast.service';

describe('AttachmentViewerModalComponent', () => {
  let attachmentService: AttachmentService;

  beforeEach(async () => {
    if (!URL.createObjectURL) {
      (URL as any).createObjectURL = vi.fn(() => 'blob:mock-url');
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
    }
    if (!URL.revokeObjectURL) {
      (URL as any).revokeObjectURL = vi.fn();
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    }

    await TestBed.configureTestingModule({
      imports: [AttachmentViewerModalComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        AttachmentService,
        ToastService
      ]
    }).compileComponents();

    attachmentService = TestBed.inject(AttachmentService);
  });

  it('should load image attachment blob and allow zoom controls', () => {
    const fetchSpy = vi.spyOn(attachmentService, 'fetchContentBlob')
      .mockReturnValue(of(new Blob(['png'], { type: 'image/png' })));

    const fixture = TestBed.createComponent(AttachmentViewerModalComponent);
    fixture.componentRef.setInput('attachment', {
      id: 'att-img',
      name: 'raio-x.png',
      mimeType: 'image/png',
      sizeBytes: 2048,
      category: 'EXAM_RESULT',
      hasBinaryContent: true
    });
    fixture.detectChanges();

    expect(fetchSpy).toHaveBeenCalledWith('att-img', false);
    expect(fixture.componentInstance.objectUrl()).toBe('blob:mock-url');
    expect(fixture.componentInstance.zoomPercent()).toBe(100);

    fixture.componentInstance.adjustZoom(25);
    expect(fixture.componentInstance.zoomPercent()).toBe(125);
    fixture.detectChanges();

    const img = fixture.nativeElement.querySelector('.att-viewer-image') as HTMLImageElement;
    expect(img).toBeTruthy();
  });

  it('should show friendly fallback for legacy metadata-only attachments', () => {
    const fetchSpy = vi.spyOn(attachmentService, 'fetchContentBlob');

    const fixture = TestBed.createComponent(AttachmentViewerModalComponent);
    fixture.componentRef.setInput('attachment', {
      id: 'att-legacy',
      name: 'legado.pdf',
      mimeType: 'application/pdf',
      hasBinaryContent: false
    });
    fixture.detectChanges();

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(fixture.componentInstance.errorMessage()).toContain('metadados históricos');
  });
});
