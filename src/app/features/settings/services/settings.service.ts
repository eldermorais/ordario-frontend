import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import {
  UserCreateDto,
  UserResponseDto,
  UserRole,
  UserUpdateDto
} from '../../../models/auth.models';
import {
  ClinicResponseDto,
  ClinicUpdateDto,
  UnitRequestDto,
  UnitResponseDto
} from '../../../models/clinic.models';
import {
  ProcedureDto,
  ProfessionalResponseDto,
  SpecialtyDto
} from '../../../models/catalog.models';

@Injectable({
  providedIn: 'root'
})
export class SettingsService {
  private readonly http = inject(HttpClient);

  // --- Clínica ---
  getClinic(): Observable<ClinicResponseDto> {
    return this.http.get<ClinicResponseDto>('/api/clinic');
  }

  updateClinic(id: string, dto: ClinicUpdateDto): Observable<ClinicResponseDto> {
    return this.http.put<ClinicResponseDto>(`/api/clinic/${id}`, dto);
  }

  // --- Usuários ---
  listUsers(clinicId?: string, role?: UserRole): Observable<UserResponseDto[]> {
    let params = new HttpParams();
    if (clinicId) params = params.set('clinicId', clinicId);
    if (role) params = params.set('role', role);
    return this.http.get<UserResponseDto[]>('/api/users', { params });
  }

  getUserById(id: string): Observable<UserResponseDto> {
    return this.http.get<UserResponseDto>(`/api/users/${id}`);
  }

  createUser(clinicId: string | undefined, dto: UserCreateDto): Observable<UserResponseDto> {
    let params = new HttpParams();
    if (clinicId) params = params.set('clinicId', clinicId);
    return this.http.post<UserResponseDto>('/api/users', dto, { params });
  }

  updateUser(id: string, dto: UserUpdateDto): Observable<UserResponseDto> {
    return this.http.put<UserResponseDto>(`/api/users/${id}`, dto);
  }

  setStatus(id: string, active: boolean): Observable<UserResponseDto> {
    const params = new HttpParams().set('active', active.toString());
    return this.http.patch<UserResponseDto>(`/api/users/${id}/status`, {}, { params });
  }

  resetPassword(id: string, newPassword: string): Observable<void> {
    const params = new HttpParams().set('newPassword', newPassword);
    return this.http.post<void>(`/api/users/${id}/reset-password`, {}, { params });
  }

  // --- Unidades ---
  listUnits(activeOnly = false): Observable<UnitResponseDto[]> {
    const params = new HttpParams().set('activeOnly', activeOnly.toString());
    return this.http.get<UnitResponseDto[]>('/api/units', { params });
  }

  createUnit(dto: UnitRequestDto): Observable<UnitResponseDto> {
    return this.http.post<UnitResponseDto>('/api/units', dto);
  }

  updateUnit(id: string, dto: UnitRequestDto): Observable<UnitResponseDto> {
    return this.http.put<UnitResponseDto>(`/api/units/${id}`, dto);
  }

  toggleUnitActive(id: string): Observable<UnitResponseDto> {
    return this.http.patch<UnitResponseDto>(`/api/units/${id}/toggle-active`, {});
  }

  // --- Catálogo ---
  listProfessionals(activeOnly?: boolean): Observable<ProfessionalResponseDto[]> {
    let params = new HttpParams();
    if (activeOnly !== undefined) params = params.set('activeOnly', activeOnly.toString());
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

  toggleProfessionalActive(id: string): Observable<ProfessionalResponseDto> {
    return this.http.patch<ProfessionalResponseDto>(`/api/catalog/professionals/${id}/toggle-active`, {}).pipe(
      map(p => ({
        ...p,
        name: p.name || p.displayName || p.fullName || '',
        specialtyName: p.specialtyName || (p.specialties && p.specialties[0]?.name) || '',
        professionalCouncil: p.professionalCouncil || p.council || 'CRM',
        registrationNumber: p.registrationNumber || (p.licenseNumber ? `${p.licenseNumber}` : ''),
        color: p.color || 'teal'
      }))
    );
  }

  listProcedures(activeOnly?: boolean): Observable<ProcedureDto[]> {
    let params = new HttpParams();
    if (activeOnly !== undefined) params = params.set('activeOnly', activeOnly.toString());
    return this.http.get<ProcedureDto[]>('/api/catalog/procedures', { params });
  }

  listSpecialties(): Observable<SpecialtyDto[]> {
    return this.http.get<SpecialtyDto[]>('/api/catalog/specialties');
  }
}
