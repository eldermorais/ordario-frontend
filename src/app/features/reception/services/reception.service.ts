import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  CheckinRequestDto,
  QueueItemDto,
  ReasonRequestDto,
  ReceptionMetricsDto
} from '../../../models/reception.models';
import { AppointmentResponseDto } from '../../../models/scheduling.models';

@Injectable({
  providedIn: 'root'
})
export class ReceptionService {
  private readonly http = inject(HttpClient);

  getQueue(unitId: string, date?: string): Observable<QueueItemDto[]> {
    let params = new HttpParams().set('unitId', unitId);
    if (date) params = params.set('date', date);
    return this.http.get<QueueItemDto[]>('/api/reception/queue', { params });
  }

  getMetrics(unitId: string, date?: string): Observable<ReceptionMetricsDto> {
    let params = new HttpParams().set('unitId', unitId);
    if (date) params = params.set('date', date);
    return this.http.get<ReceptionMetricsDto>('/api/reception/metrics', { params });
  }

  checkin(appointmentId: string, dto?: CheckinRequestDto): Observable<AppointmentResponseDto> {
    return this.http.post<AppointmentResponseDto>(`/api/reception/appointments/${appointmentId}/checkin`, dto || {});
  }

  undoCheckin(appointmentId: string, dto: ReasonRequestDto): Observable<AppointmentResponseDto> {
    return this.http.post<AppointmentResponseDto>(`/api/reception/appointments/${appointmentId}/undo-checkin`, dto);
  }

  markDeparture(appointmentId: string, dto?: ReasonRequestDto): Observable<AppointmentResponseDto> {
    return this.http.post<AppointmentResponseDto>(`/api/reception/appointments/${appointmentId}/departure`, dto || {});
  }

  confirmAppointment(appointmentId: string): Observable<AppointmentResponseDto> {
    return this.http.post<AppointmentResponseDto>(`/api/reception/appointments/${appointmentId}/confirm`, {});
  }

  markAbsent(appointmentId: string): Observable<AppointmentResponseDto> {
    return this.http.post<AppointmentResponseDto>(`/api/reception/appointments/${appointmentId}/absent`, {});
  }
}
