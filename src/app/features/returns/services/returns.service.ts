import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import {
  CloseReturnTaskDto,
  LinkReturnAppointmentDto,
  ReopenReturnTaskDto,
  ReturnTaskDetailDto,
  ReturnTaskResponseDto
} from '../../../models/returns.models';

function normalizeTask(task: ReturnTaskResponseDto): ReturnTaskResponseDto {
  return { ...task, status: task.status.toLowerCase() as ReturnTaskResponseDto['status'] };
}

@Injectable({
  providedIn: 'root'
})
export class ReturnsService {
  private readonly http = inject(HttpClient);

  listTasks(filters?: {
    unitId?: string;
    doctorId?: string;
    status?: string;
    from?: string;
    to?: string;
    query?: string;
  }): Observable<ReturnTaskResponseDto[]> {
    let params = new HttpParams();
    if (filters?.unitId && filters.unitId !== 'all') params = params.set('unitId', filters.unitId);
    if (filters?.doctorId && filters.doctorId !== 'all') params = params.set('doctorId', filters.doctorId);
    if (filters?.status && filters.status !== 'all') params = params.set('status', filters.status.toUpperCase());
    if (filters?.from) params = params.set('from', filters.from);
    if (filters?.to) params = params.set('to', filters.to);
    if (filters?.query) params = params.set('query', filters.query.trim());

    return this.http.get<ReturnTaskResponseDto[]>('/api/returns', { params }).pipe(map(tasks => tasks.map(normalizeTask)));
  }

  getTaskDetail(id: string): Observable<ReturnTaskDetailDto> {
    return this.http.get<ReturnTaskDetailDto>(`/api/returns/${id}`).pipe(map(detail => ({ ...detail, task: normalizeTask(detail.task) })));
  }

  linkAppointment(id: string, dto: LinkReturnAppointmentDto): Observable<ReturnTaskResponseDto> {
    return this.http.post<ReturnTaskResponseDto>(`/api/returns/${id}/link`, dto).pipe(map(normalizeTask));
  }

  closeTask(id: string, dto: CloseReturnTaskDto): Observable<ReturnTaskResponseDto> {
    return this.http.post<ReturnTaskResponseDto>(`/api/returns/${id}/close`, dto).pipe(map(normalizeTask));
  }

  reopenTask(id: string, dto: ReopenReturnTaskDto): Observable<ReturnTaskResponseDto> {
    return this.http.post<ReturnTaskResponseDto>(`/api/returns/${id}/reopen`, dto).pipe(map(normalizeTask));
  }

  sendWhatsappInvite(id: string): Observable<{ taskId: string; sent: boolean; providerCode: string; recipientPhone: string; message: string; whatsappUrl?: string | null }> {
    return this.http.post<{ taskId: string; sent: boolean; providerCode: string; recipientPhone: string; message: string; whatsappUrl?: string | null }>(
      `/api/returns/${id}/send-whatsapp`,
      {}
    );
  }
}
