import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  AiConversationMessageDto,
  AiConversationSessionDto,
  AiConversationStatus,
  AiSchedulingSettingsDto,
  AiSchedulingSettingsUpdateDto,
  AiSchedulingSimulateRequestDto,
  AiSchedulingSimulateResponseDto
} from '../../../models/ai-scheduling.models';

@Injectable({
  providedIn: 'root'
})
export class AiSchedulingService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/ai-scheduling';

  getSettings(): Observable<AiSchedulingSettingsDto> {
    return this.http.get<AiSchedulingSettingsDto>(`${this.apiUrl}/settings`);
  }

  updateSettings(dto: AiSchedulingSettingsUpdateDto): Observable<AiSchedulingSettingsDto> {
    return this.http.put<AiSchedulingSettingsDto>(`${this.apiUrl}/settings`, dto);
  }

  listSessions(status?: AiConversationStatus | null): Observable<AiConversationSessionDto[]> {
    let params = new HttpParams();
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<AiConversationSessionDto[]>(`${this.apiUrl}/sessions`, { params });
  }

  getSessionMessages(sessionId: string): Observable<AiConversationMessageDto[]> {
    return this.http.get<AiConversationMessageDto[]>(`${this.apiUrl}/sessions/${sessionId}/messages`);
  }

  pauseSession(sessionId: string): Observable<AiConversationSessionDto> {
    return this.http.post<AiConversationSessionDto>(`${this.apiUrl}/sessions/${sessionId}/pause`, {});
  }

  resumeSession(sessionId: string): Observable<AiConversationSessionDto> {
    return this.http.post<AiConversationSessionDto>(`${this.apiUrl}/sessions/${sessionId}/resume`, {});
  }

  simulate(dto: AiSchedulingSimulateRequestDto): Observable<AiSchedulingSimulateResponseDto> {
    return this.http.post<AiSchedulingSimulateResponseDto>(`${this.apiUrl}/simulate`, dto);
  }
}
