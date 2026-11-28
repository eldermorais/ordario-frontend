import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, forkJoin, tap } from 'rxjs';
import { ClinicBrandingDto, ClinicResponseDto, UnitResponseDto } from '../../models/clinic.models';
import { TenantThemeService } from '../theme/tenant-theme.service';

const SELECTED_UNIT_KEY = 'ordario_selected_unit';

@Injectable({
  providedIn: 'root'
})
export class ClinicContextService {
  private readonly http = inject(HttpClient);
  private readonly tenantTheme = inject(TenantThemeService);

  readonly clinic = signal<ClinicResponseDto | null>(null);
  readonly units = signal<UnitResponseDto[]>([]);
  readonly selectedUnitId = signal<string>(localStorage.getItem(SELECTED_UNIT_KEY) || localStorage.getItem('appclin_selected_unit') || '');

  readonly activeUnits = computed(() => this.units().filter(u => u.active));
  readonly currentClinic = computed(() => this.clinic());
  readonly selectedUnit = computed(() => {
    const id = this.selectedUnitId();
    return this.units().find(u => u.id === id) ?? null;
  });

  loadContext(): Observable<{ clinic: ClinicResponseDto; units: UnitResponseDto[] }> {
    return forkJoin({
      clinic: this.http.get<ClinicResponseDto>('/api/clinic'),
      units: this.http.get<UnitResponseDto[]>('/api/units')
    }).pipe(
      tap(({ clinic, units }) => {
        this.clinic.set(clinic);
        this.units.set(units);
        this.tenantTheme.applyBranding(clinic.branding ?? null);

        // Se nenhuma unidade selecionada ou se a selecionada não existe mais nesta clínica, seleciona a primeira ativa
        const currentId = this.selectedUnitId();
        const exists = units.some(u => u.id === currentId);
        if (!exists || !currentId) {
          const firstActive = units.find(u => u.active);
          if (firstActive) {
            this.setUnit(firstActive.id);
          }
        }
      })
    );
  }

  updateClinicBranding(branding: ClinicBrandingDto): void {
    this.tenantTheme.applyBranding(branding);
    this.clinic.update((current) => current ? { ...current, branding } : current);
  }

  clearContext(): void {
    this.clinic.set(null);
    this.units.set([]);
    this.setUnit('');
    this.tenantTheme.resetTheme();
  }

  setUnit(unitId: string): void {
    this.selectedUnitId.set(unitId);
    if (unitId) {
      localStorage.setItem(SELECTED_UNIT_KEY, unitId);
    } else {
      localStorage.removeItem(SELECTED_UNIT_KEY);
    }
  }
}
