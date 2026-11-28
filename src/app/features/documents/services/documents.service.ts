import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  ClinicalDocumentStatus,
  ClinicalDocumentType,
  DocumentCancelDto,
  DocumentCompleteDto,
  DocumentCreateDto,
  DocumentDeliveryResponseDto,
  DocumentDraftDto,
  DocumentResponseDto,
  PrescriptionSplitRequestDto,
  PublicDocumentVerificationDto,
  SendDocumentWhatsappRequestDto
} from '../../../models/document.models';

@Injectable({
  providedIn: 'root'
})
export class DocumentsService {
  private readonly http = inject(HttpClient);

  listDocuments(
    patientId?: string,
    encounterId?: string,
    type?: string,
    status?: string
  ): Observable<DocumentResponseDto[]> {
    let params = new HttpParams();
    if (patientId) params = params.set('patientId', patientId);
    if (encounterId) params = params.set('encounterId', encounterId);
    if (type && type !== 'all') params = params.set('type', type);
    if (status && status !== 'all') params = params.set('status', status);

    return this.http.get<DocumentResponseDto[]>('/api/documents', { params });
  }

  getById(id: string): Observable<DocumentResponseDto> {
    return this.http.get<DocumentResponseDto>(`/api/documents/${id}`);
  }

  listByEncounter(encounterId: string): Observable<DocumentResponseDto[]> {
    return this.http.get<DocumentResponseDto[]>(`/api/documents/by-encounter/${encounterId}`);
  }

  listByPatient(patientId: string): Observable<DocumentResponseDto[]> {
    return this.http.get<DocumentResponseDto[]>(`/api/documents/by-patient/${patientId}`);
  }

  create(encounterId: string | null | undefined, dto: DocumentCreateDto): Observable<DocumentResponseDto> {
    const hasValidEncounter = encounterId && encounterId !== '00000000-0000-0000-0000-000000000000';
    if (hasValidEncounter) {
      return this.http.post<DocumentResponseDto>(`/api/documents/by-encounter/${encounterId}`, dto);
    }
    if (dto.patientId) {
      return this.http.post<DocumentResponseDto>(`/api/documents/by-patient/${dto.patientId}`, dto);
    }
    return this.http.post<DocumentResponseDto>('/api/documents', dto);
  }

  createStandalone(patientId: string, unitId?: string, originalDocumentId?: string, dto?: DocumentCreateDto): Observable<DocumentResponseDto> {
    let params = new HttpParams();
    if (unitId) params = params.set('unitId', unitId);
    if (originalDocumentId) params = params.set('originalDocumentId', originalDocumentId);
    return this.http.post<DocumentResponseDto>(`/api/documents/by-patient/${patientId}`, dto || null, { params });
  }

  updateDraft(id: string, dto: DocumentDraftDto): Observable<DocumentResponseDto> {
    return this.http.put<DocumentResponseDto>(`/api/documents/${id}/draft`, dto);
  }

  complete(id: string, dto: DocumentCompleteDto): Observable<DocumentResponseDto> {
    return this.http.post<DocumentResponseDto>(`/api/documents/${id}/complete`, dto);
  }

  cancel(id: string, dto: DocumentCancelDto): Observable<DocumentResponseDto> {
    return this.http.post<DocumentResponseDto>(`/api/documents/${id}/cancel`, dto);
  }

  discard(id: string, version?: number): Observable<DocumentResponseDto> {
    let params = new HttpParams();
    if (version != null) params = params.set('version', version.toString());
    return this.http.post<DocumentResponseDto>(`/api/documents/${id}/discard`, null, { params });
  }

  splitPrescription(dto: PrescriptionSplitRequestDto): Observable<DocumentResponseDto[]> {
    return this.http.post<DocumentResponseDto[]>('/api/documents/split-prescription', dto);
  }

  signDocument(id: string, providerCode?: string): Observable<DocumentResponseDto> {
    return this.http.post<DocumentResponseDto>(`/api/documents/${id}/sign`, providerCode ? { providerCode } : {});
  }

  downloadSignedPdf(id: string): Observable<Blob> {
    return this.http.get(`/api/documents/${id}/signed-pdf`, { responseType: 'blob' });
  }

  verifyPublicDocument(code: string): Observable<PublicDocumentVerificationDto> {
    return this.http.get<PublicDocumentVerificationDto>(
      `/api/public/documents/verify/${encodeURIComponent(code.trim().toUpperCase())}`
    );
  }

  sendDocumentWhatsapp(id: string, dto: SendDocumentWhatsappRequestDto): Observable<DocumentDeliveryResponseDto> {
    return this.http.post<DocumentDeliveryResponseDto>(`/api/documents/${id}/send-whatsapp`, dto);
  }

  sendDocumentEmail(
    id: string,
    dto: { deliveryMode: 'SECURE_LINK' | 'PDF_DIRECT'; recipientEmail?: string; customMessage?: string }
  ): Observable<DocumentDeliveryResponseDto> {
    return this.http.post<DocumentDeliveryResponseDto>(`/api/documents/${id}/send-email`, dto);
  }

  listDeliveries(id: string): Observable<DocumentDeliveryResponseDto[]> {
    return this.http.get<DocumentDeliveryResponseDto[]>(`/api/documents/${id}/deliveries`);
  }
}
