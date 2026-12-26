import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  AddendumCreateDto,
  AllergyDto,
  AttachmentDto,
  ChartAccessLogDto,
  ChartSummaryDto,
  ClinicalAiStatusDto,
  ClinicalDraftDto,
  EncounterResponseDto,
  FinalizeEncounterDto,
  MedicationDto,
  PatientAiBriefingDto,
  SoapVoiceSuggestionDto,
  StartEncounterDto
} from '../../../models/medical.models';

@Injectable({
  providedIn: 'root'
})
export class ClinicalService {
  private readonly http = inject(HttpClient);

  getEncounterById(id: string): Observable<EncounterResponseDto> {
    return this.http.get<EncounterResponseDto>(`/api/encounters/${id}`);
  }

  getByAppointmentId(appointmentId: string): Observable<EncounterResponseDto | null> {
    return this.http.get<EncounterResponseDto>(`/api/encounters/by-appointment/${appointmentId}`);
  }

  startEncounter(dto: StartEncounterDto): Observable<EncounterResponseDto> {
    return this.http.post<EncounterResponseDto>('/api/encounters/start', dto);
  }

  saveDraft(id: string, dto: ClinicalDraftDto): Observable<EncounterResponseDto> {
    const payload = {
      version: dto.version,
      chiefComplaint: dto.content?.chief,
      hpi: dto.content?.hpi,
      background: dto.content?.background,
      physicalExam: dto.content?.exam,
      evolution: dto.content?.evolution,
      diagnosis: dto.content?.diagnosis,
      plan: dto.content?.plan,
      returnNotes: dto.content?.returnNote,
      vitals: dto.content?.vitals,
      returnPlan: dto.content?.returnPlan
    };
    return this.http.put<EncounterResponseDto>(`/api/encounters/${id}/draft`, payload);
  }

  finalizeEncounter(id: string, dto: FinalizeEncounterDto): Observable<EncounterResponseDto> {
    const payload = {
      version: dto.version,
      chiefComplaint: dto.content?.chief,
      hpi: dto.content?.hpi,
      background: dto.content?.background,
      physicalExam: dto.content?.exam,
      evolution: dto.content?.evolution,
      diagnosis: dto.content?.diagnosis,
      plan: dto.content?.plan,
      returnNotes: dto.content?.returnNote,
      vitals: dto.content?.vitals,
      returnPlan: dto.returnPlan
    };
    return this.http.post<EncounterResponseDto>(`/api/encounters/${id}/finalize`, payload);
  }

  createAddendum(id: string, dto: AddendumCreateDto): Observable<EncounterResponseDto> {
    return this.http.post<EncounterResponseDto>(`/api/encounters/${id}/addenda`, dto);
  }

  getPatientChart(patientId: string, doctorId?: string): Observable<ChartSummaryDto> {
    let params = new HttpParams();
    if (doctorId) {
      params = params.set('doctorId', doctorId);
    }
    return this.http.get<ChartSummaryDto>(`/api/medical/patients/${patientId}/chart`, { params });
  }

  listAllergies(patientId: string): Observable<AllergyDto[]> {
    return this.http.get<AllergyDto[]>(`/api/medical/patients/${patientId}/allergies`);
  }

  addAllergy(patientId: string, dto: AllergyDto): Observable<AllergyDto> {
    return this.http.post<AllergyDto>(`/api/medical/patients/${patientId}/allergies`, {
      status: dto.status,
      text: dto.text
    });
  }

  listMedications(patientId: string): Observable<MedicationDto[]> {
    return this.http.get<MedicationDto[]>(`/api/medical/patients/${patientId}/medications`);
  }

  addMedication(patientId: string, dto: MedicationDto): Observable<MedicationDto> {
    return this.http.post<MedicationDto>(`/api/medical/patients/${patientId}/medications`, {
      status: dto.status,
      text: dto.text
    });
  }

  listAccessLogs(patientId: string): Observable<ChartAccessLogDto[]> {
    return this.http.get<ChartAccessLogDto[]>(`/api/medical/patients/${patientId}/access-logs`);
  }

  listAttachments(patientId: string): Observable<AttachmentDto[]> {
    return this.http.get<AttachmentDto[]>(`/api/medical/patients/${patientId}/attachments`);
  }

  addAttachment(patientId: string, encounterId: string | undefined, dto: AttachmentDto): Observable<AttachmentDto> {
    let params = new HttpParams();
    if (encounterId) params = params.set('encounterId', encounterId);
    return this.http.post<AttachmentDto>(`/api/medical/patients/${patientId}/attachments`, dto, { params });
  }

  getAiStatus(): Observable<ClinicalAiStatusDto> {
    return this.http.get<ClinicalAiStatusDto>('/api/medical/ai/status');
  }

  getPatientAiBriefing(patientId: string): Observable<PatientAiBriefingDto | null> {
    return this.http.get<PatientAiBriefingDto | null>(`/api/medical/patients/${patientId}/ai-briefing`);
  }

  generatePatientAiBriefing(patientId: string, force = false): Observable<PatientAiBriefingDto> {
    const params = new HttpParams().set('force', String(force));
    return this.http.post<PatientAiBriefingDto>(`/api/medical/patients/${patientId}/ai-briefing`, {}, { params });
  }

  generateSoapFromAudio(encounterId: string, audioBlob: Blob, durationSeconds?: number): Observable<SoapVoiceSuggestionDto> {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'ditado.webm');
    let params = new HttpParams();
    if (durationSeconds != null) {
      params = params.set('durationSeconds', String(durationSeconds));
    }
    return this.http.post<SoapVoiceSuggestionDto>(`/api/encounters/${encounterId}/ai-soap-audio`, formData, { params });
  }
}
