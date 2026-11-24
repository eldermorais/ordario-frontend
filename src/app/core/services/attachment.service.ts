import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AttachmentCategory, AttachmentDto } from '../../models/medical.models';

export interface AttachmentUploadOptions {
  encounterId?: string;
  description?: string;
  category?: AttachmentCategory;
}

@Injectable({
  providedIn: 'root'
})
export class AttachmentService {
  private readonly http = inject(HttpClient);

  listByPatient(patientId: string): Observable<AttachmentDto[]> {
    return this.http.get<AttachmentDto[]>(`/api/patients/${patientId}/attachments`);
  }

  upload(patientId: string, file: File, options?: AttachmentUploadOptions): Observable<AttachmentDto> {
    const formData = new FormData();
    formData.append('file', file, file.name);

    let params = new HttpParams();
    if (options?.encounterId) {
      params = params.set('encounterId', options.encounterId);
    }
    if (options?.description && options.description.trim()) {
      params = params.set('description', options.description.trim().slice(0, 250));
    }
    if (options?.category) {
      params = params.set('category', options.category);
    }

    return this.http.post<AttachmentDto>(`/api/patients/${patientId}/attachments/upload`, formData, { params });
  }

  fetchContentBlob(attachmentId: string, download = false): Observable<Blob> {
    const params = new HttpParams().set('download', String(download));
    return this.http.get(`/api/attachments/${attachmentId}/content`, {
      params,
      responseType: 'blob'
    });
  }

  delete(attachmentId: string): Observable<void> {
    return this.http.delete<void>(`/api/attachments/${attachmentId}`);
  }

  formatFileSize(bytes?: number | null): string {
    if (bytes == null || bytes <= 0) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
}
