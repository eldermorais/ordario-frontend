import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import {
  AutomationRunSummaryDto,
  ConfirmationEligibilityDto,
  ConfirmationReminderDto,
  ConfirmationSettingsDto,
  RescheduleRequestDto,
  SendReminderRequestDto,
  SimulateResponseRequestDto
} from '../../../models/confirmations.models';

function normalizeReminder(reminder: ConfirmationReminderDto): ConfirmationReminderDto {
  return { ...reminder, state: reminder.state.toLowerCase() as ConfirmationReminderDto['state'] };
}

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
    return this.http.get<ConfirmationEligibilityDto>(`/api/confirmations/eligibility/${appointmentId}`, { params }).pipe(
      map(result => ({ ...result, currentReminder: result.currentReminder ? normalizeReminder(result.currentReminder) : undefined }))
    );
  }

  prepareReminder(appointmentId: string, manual = false): Observable<ConfirmationReminderDto> {
    const params = new HttpParams().set('manual', manual.toString());
    return this.http.post<ConfirmationReminderDto>(`/api/confirmations/prepare/${appointmentId}`, null, { params }).pipe(map(normalizeReminder));
  }

  sendReminder(reminderId: string, dto: SendReminderRequestDto): Observable<ConfirmationReminderDto> {
    return this.http.post<ConfirmationReminderDto>(`/api/confirmations/send/${reminderId}`, dto).pipe(map(normalizeReminder));
  }

  sendReminderByEmail(appointmentId: string): Observable<ConfirmationReminderDto> {
    return this.http.post<ConfirmationReminderDto>(`/api/confirmations/send-email/${appointmentId}`, {}).pipe(map(normalizeReminder));
  }

  sendReminderByWhatsApp(appointmentId: string): Observable<ConfirmationReminderDto> {
    return this.http.post<ConfirmationReminderDto>(`/api/confirmations/send-whatsapp/${appointmentId}`, {}).pipe(map(normalizeReminder));
  }

  recordResponse(reminderId: string, dto: SimulateResponseRequestDto): Observable<ConfirmationReminderDto> {
    return this.http.post<ConfirmationReminderDto>(`/api/confirmations/response/${reminderId}`, dto).pipe(map(normalizeReminder));
  }

  listRescheduleRequests(status: 'OPEN' | 'RESOLVED' | 'CLOSED' | 'ALL' = 'OPEN'): Observable<RescheduleRequestDto[]> {
    const params = new HttpParams().set('status', status);
    return this.http.get<RescheduleRequestDto[]>('/api/confirmations/reschedule-requests', { params });
  }

  closeRescheduleRequest(requestId: string, reason: string): Observable<RescheduleRequestDto> {
    return this.http.post<RescheduleRequestDto>(`/api/confirmations/reschedule/${requestId}/close`, { reason });
  }

  runAutomationNow(ignoreWindow = false): Observable<AutomationRunSummaryDto> {
    const params = new HttpParams().set('ignoreWindow', String(ignoreWindow));
    return this.http.post<AutomationRunSummaryDto>('/api/confirmations/automation/run-now', null, { params });
  }
}
