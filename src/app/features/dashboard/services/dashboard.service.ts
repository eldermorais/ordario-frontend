import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { DashboardResponseDto, MonthlyGoalDto } from '../../../models/dashboard.models';

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private readonly http = inject(HttpClient);

  getDashboardData(filters?: {
    unitId?: string;
    doctorId?: string;
    procedureId?: string;
    preset?: string;
    from?: string;
    to?: string;
  }): Observable<DashboardResponseDto> {
    let params = new HttpParams();
    if (filters?.unitId && filters.unitId !== 'all') params = params.set('unitId', filters.unitId);
    if (filters?.doctorId && filters.doctorId !== 'all') params = params.set('doctorId', filters.doctorId);
    if (filters?.procedureId && filters.procedureId !== 'all') params = params.set('procedureId', filters.procedureId);
    if (filters?.preset) params = params.set('preset', filters.preset);
    if (filters?.from) params = params.set('from', filters.from);
    if (filters?.to) params = params.set('to', filters.to);

    return this.http.get<DashboardResponseDto>('/api/dashboard', { params });
  }

  getMonthlyGoal(yearMonth?: string, unitId?: string): Observable<MonthlyGoalDto> {
    let params = new HttpParams();
    if (yearMonth) params = params.set('yearMonth', yearMonth);
    if (unitId && unitId !== 'all') params = params.set('unitId', unitId);
    return this.http.get<MonthlyGoalDto>('/api/dashboard/goals', { params });
  }

  saveMonthlyGoal(dto: {
    unitId?: string | null;
    yearMonth: string;
    revenueGoalCents: number;
    finishedAppointmentsGoal?: number | null;
    maxNoshowPercent?: number | null;
  }): Observable<MonthlyGoalDto> {
    return this.http.put<MonthlyGoalDto>('/api/dashboard/goals', dto);
  }

  exportCsv(filters?: {
    unitId?: string;
    doctorId?: string;
    procedureId?: string;
    preset?: string;
    from?: string;
    to?: string;
  }): Observable<Blob> {
    let params = new HttpParams();
    if (filters?.unitId && filters.unitId !== 'all') params = params.set('unitId', filters.unitId);
    if (filters?.doctorId && filters.doctorId !== 'all') params = params.set('doctorId', filters.doctorId);
    if (filters?.procedureId && filters.procedureId !== 'all') params = params.set('procedureId', filters.procedureId);
    if (filters?.preset) params = params.set('preset', filters.preset);
    if (filters?.from) params = params.set('from', filters.from);
    if (filters?.to) params = params.set('to', filters.to);

    return this.http.get('/api/dashboard/export', {
      params,
      responseType: 'blob'
    });
  }
}
