import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  ConfirmationEligibilityDto,
  ConfirmationReminderDto,
  ConfirmationSettingsDto,
  RescheduleRequestDto,
  SendReminderRequestDto,
  SimulateResponseRequestDto
} from '../../../models/confirmations.models';

@Injectable({
  providedIn: 'root'
})
export class ConfirmationsService {
  private readonly http = inject(HttpClient);

  getSettings(): Observable<ConfirmationSettingsDto> {
    return this.http.get<ConfirmationSettingsDto>('/api/confirmations/settings');
  }

  updateSettings(dto: ConfirmationSettingsDto): Observable<ConfirmationSettingsDto> {
    return this.http.put<ConfirmationSettingsDto>('/api/confirmations/settings', dto);
  }

  checkEligibility(appointmentId: string, requireWindow = true): Observable<ConfirmationEligibilityDto> {
    const params = new HttpParams().set('requireWindow', requireWindow.toString());
    return this.http.get<ConfirmationEligibilityDto>(`/api/confirmations/eligibility/${appointmentId}`, { params });
  }

  prepareReminder(appointmentId: string, manual = false): Observable<ConfirmationReminderDto> {
    const params = new HttpParams().set('manual', manual.toString());
    return this.http.post<ConfirmationReminderDto>(`/api/confirmations/prepare/${appointmentId}`, null, { params });
  }

  sendReminder(reminderId: string, dto: SendReminderRequestDto): Observable<ConfirmationReminderDto> {
    return this.http.post<ConfirmationReminderDto>(`/api/confirmations/send/${reminderId}`, dto);
  }

  recordResponse(reminderId: string, dto: SimulateResponseRequestDto): Observable<ConfirmationReminderDto> {
    return this.http.post<ConfirmationReminderDto>(`/api/confirmations/response/${reminderId}`, dto);
  }

  closeRescheduleRequest(requestId: string, reason: string): Observable<RescheduleRequestDto> {
    return this.http.post<RescheduleRequestDto>(`/api/confirmations/reschedule/${requestId}/close`, { reason });
  }
}
