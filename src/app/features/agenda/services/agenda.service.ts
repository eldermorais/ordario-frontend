import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import {
  AppointmentCancelDto,
  AppointmentCreateDto,
  AppointmentHistoryLogDto,
  AppointmentRescheduleDto,
  AppointmentResponseDto,
  AppointmentStatus
} from '../../../models/scheduling.models';
import {
  EligibleSlotDto,
  ProcedureDto,
  ProfessionalResponseDto,
  ScheduleBlockDto
} from '../../../models/catalog.models';

@Injectable({
  providedIn: 'root'
})
export class AgendaService {
  private readonly http = inject(HttpClient);

  listAppointments(
    unitId?: string,
    doctorId?: string,
    patientId?: string,
    startDate?: string,
    endDate?: string,
    status?: AppointmentStatus
  ): Observable<AppointmentResponseDto[]> {
    let params = new HttpParams();
    if (unitId) params = params.set('unitId', unitId);
    if (doctorId) params = params.set('doctorId', doctorId);
    if (patientId) params = params.set('patientId', patientId);
    if (startDate) params = params.set('startDate', startDate);
    if (endDate) params = params.set('endDate', endDate);
    if (status) params = params.set('status', status);

    return this.http.get<AppointmentResponseDto[]>('/api/appointments', { params });
  }

  getById(id: string): Observable<AppointmentResponseDto> {
    return this.http.get<AppointmentResponseDto>(`/api/appointments/${id}`);
  }

  getHistory(id: string): Observable<AppointmentHistoryLogDto[]> {
    return this.http.get<AppointmentHistoryLogDto[]>(`/api/appointments/${id}/history`);
  }

  create(dto: AppointmentCreateDto): Observable<AppointmentResponseDto> {
    return this.http.post<AppointmentResponseDto>('/api/appointments', dto);
  }

  reschedule(id: string, dto: AppointmentRescheduleDto): Observable<AppointmentResponseDto> {
    return this.http.put<AppointmentResponseDto>(`/api/appointments/${id}/reschedule`, dto);
  }

  cancel(id: string, dto: AppointmentCancelDto): Observable<AppointmentResponseDto> {
    return this.http.post<AppointmentResponseDto>(`/api/appointments/${id}/cancel`, dto);
  }

  getProfessionals(activeOnly = true): Observable<ProfessionalResponseDto[]> {
    const params = new HttpParams().set('activeOnly', activeOnly.toString());
    return this.http.get<ProfessionalResponseDto[]>('/api/catalog/professionals', { params }).pipe(
      map(list => list.map(p => ({
        ...p,
        name: p.name || p.displayName || p.fullName || '',
        specialtyName: p.specialtyName || (p.specialties && p.specialties[0]?.name) || '',
        professionalCouncil: p.professionalCouncil || p.council || 'CRM',
        registrationNumber: p.registrationNumber || (p.licenseNumber ? `${p.licenseNumber}` : ''),
        color: p.color || 'teal'
      })))
    );
  }

  getProcedures(activeOnly = true): Observable<ProcedureDto[]> {
    const params = new HttpParams().set('activeOnly', activeOnly.toString());
    return this.http.get<ProcedureDto[]>('/api/catalog/procedures', { params });
  }

  getScheduleBlocks(
    unitId?: string,
    professionalId?: string,
    startDate?: string,
    endDate?: string
  ): Observable<ScheduleBlockDto[]> {
    let params = new HttpParams();
    if (unitId) params = params.set('unitId', unitId);
    if (professionalId) params = params.set('professionalId', professionalId);
    if (startDate) params = params.set('startDate', startDate);
    if (endDate) params = params.set('endDate', endDate);

    return this.http.get<ScheduleBlockDto[]>('/api/catalog/schedule-blocks', { params });
  }

  createScheduleBlock(dto: ScheduleBlockDto): Observable<ScheduleBlockDto> {
    return this.http.post<ScheduleBlockDto>('/api/catalog/schedule-blocks', dto);
  }

  deleteScheduleBlock(id: string): Observable<void> {
    return this.http.delete<void>(`/api/catalog/schedule-blocks/${id}`);
  }

  getAvailableSlots(
    unitId: string,
    doctorId: string,
    procedureId: string,
    date: string
  ): Observable<EligibleSlotDto[]> {
    const params = new HttpParams()
      .set('unitId', unitId)
      .set('doctorId', doctorId)
      .set('procedureId', procedureId)
      .set('date', date);

    return this.http.get<EligibleSlotDto[]>('/api/catalog/slots', { params });
  }
}
