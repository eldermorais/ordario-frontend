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
  ClinicBrandingDto,
  ClinicBrandingUpdateDto,
  ClinicResponseDto,
  ClinicUpdateDto,
  UnitRequestDto,
  UnitResponseDto
} from '../../../models/clinic.models';
import {
  ProcedureDto,
  ProfessionalResponseDto,
  ProfessionalUpsertDto,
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

  // --- Identidade Visual (White-Label) ---
  getBranding(): Observable<ClinicBrandingDto> {
    return this.http.get<ClinicBrandingDto>('/api/clinic/branding');
  }

  updateBranding(dto: ClinicBrandingUpdateDto): Observable<ClinicBrandingDto> {
    return this.http.put<ClinicBrandingDto>('/api/clinic/branding', dto);
  }

  uploadBrandingLogo(file: File): Observable<ClinicBrandingDto> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<ClinicBrandingDto>('/api/clinic/branding/logo', formData);
  }

  deleteBrandingLogo(): Observable<ClinicBrandingDto> {
    return this.http.delete<ClinicBrandingDto>('/api/clinic/branding/logo');
  }

  uploadBrandingIcon(file: File): Observable<ClinicBrandingDto> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<ClinicBrandingDto>('/api/clinic/branding/icon', formData);
  }

  deleteBrandingIcon(): Observable<ClinicBrandingDto> {
    return this.http.delete<ClinicBrandingDto>('/api/clinic/branding/icon');
  }

  resetBranding(): Observable<ClinicBrandingDto> {
    return this.http.post<ClinicBrandingDto>('/api/clinic/branding/reset', {});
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
  private mapProfessional(p: ProfessionalResponseDto): ProfessionalResponseDto {
    const regNum = p.registrationNumber || (p.licenseNumber ? `${p.licenseNumber}${p.licenseState ? '-' + p.licenseState : ''}` : '');
    return {
      ...p,
      name: p.name || p.displayName || p.fullName || '',
      specialtyId: p.specialtyId || (p.specialties && p.specialties[0]?.id) || '',
      specialtyName: p.specialtyName || (p.specialties && p.specialties.map(s => s.name).join(', ')) || 'Não informada',
      professionalCouncil: p.professionalCouncil || p.council || 'CRM',
      registrationNumber: regNum,
      color: p.color || 'teal'
    };
  }

  listProfessionals(activeOnly?: boolean): Observable<ProfessionalResponseDto[]> {
    let params = new HttpParams();
    if (activeOnly !== undefined) params = params.set('activeOnly', activeOnly.toString());
    return this.http.get<ProfessionalResponseDto[]>('/api/catalog/professionals', { params }).pipe(
      map(list => list.map(p => this.mapProfessional(p)))
    );
  }

  createProfessional(dto: ProfessionalUpsertDto): Observable<ProfessionalResponseDto> {
    return this.http.post<ProfessionalResponseDto>('/api/catalog/professionals', dto).pipe(
      map(p => this.mapProfessional(p))
    );
  }

  updateProfessional(id: string, dto: ProfessionalUpsertDto): Observable<ProfessionalResponseDto> {
    return this.http.put<ProfessionalResponseDto>(`/api/catalog/professionals/${id}`, dto).pipe(
      map(p => this.mapProfessional(p))
    );
  }

  toggleProfessionalActive(id: string): Observable<ProfessionalResponseDto> {
    return this.http.patch<ProfessionalResponseDto>(`/api/catalog/professionals/${id}/toggle-active`, {}).pipe(
      map(p => this.mapProfessional(p))
    );
  }

  listProcedures(activeOnly?: boolean): Observable<ProcedureDto[]> {
    let params = new HttpParams();
    if (activeOnly !== undefined) params = params.set('activeOnly', activeOnly.toString());
    return this.http.get<ProcedureDto[]>('/api/catalog/procedures', { params });
  }

  createProcedure(dto: ProcedureDto): Observable<ProcedureDto> {
    return this.http.post<ProcedureDto>('/api/catalog/procedures', dto);
  }

  updateProcedure(id: string, dto: ProcedureDto): Observable<ProcedureDto> {
    return this.http.put<ProcedureDto>(`/api/catalog/procedures/${id}`, dto);
  }

  listSpecialties(): Observable<SpecialtyDto[]> {
    return this.http.get<SpecialtyDto[]>('/api/catalog/specialties');
  }

  createSpecialty(dto: SpecialtyDto): Observable<SpecialtyDto> {
    return this.http.post<SpecialtyDto>('/api/catalog/specialties', dto);
  }
}
