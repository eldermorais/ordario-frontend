import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { ClinicContextService } from '../../../core/context/clinic-context.service';
import { CommandPaletteService } from '../../../core/services/command-palette.service';
import { TenantThemeService } from '../../../core/theme/tenant-theme.service';
import { IconComponent } from '../icon/icon.component';
import { AvatarComponent } from '../avatar/avatar.component';

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, IconComponent, AvatarComponent],
  template: `
    <header class="topbar">
      <div class="clinic">
        <app-icon name="reception" [size]="20" />
        @if (isSuperAdmin()) {
          <span class="clinic-brand-name">Plataforma Ordário · Gestão SaaS</span>
        } @else {
          <span
            class="clinic-brand-name"
            [title]="tenantTheme.brandName() !== 'Ordário' ? tenantTheme.brandName() : (context.clinic()?.name || context.clinic()?.tradeName || context.clinic()?.legalName || 'Ordário')"
          >
            {{ tenantTheme.brandName() !== 'Ordário' ? tenantTheme.brandName() : (context.clinic()?.name || context.clinic()?.tradeName || context.clinic()?.legalName || 'Ordário') }}
          </span>
          <span class="divider"></span>
          <label class="unit-context">
            <span class="sr-only">Unidade Operacional</span>
            <select
              id="unit-selector"
              aria-label="Unidade Operacional"
              [ngModel]="context.selectedUnitId()"
              (ngModelChange)="onUnitSelect($event)"
            >
              @if (!context.selectedUnitId()) {
                <option value="" disabled>Selecione uma unidade</option>
              }
              @for (unit of context.units(); track unit.id) {
                <option [value]="unit.id">
                  {{ unit.name }}{{ unit.active ? '' : ' · Inativa (histórico)' }}
                </option>
              }
            </select>
          </label>
        }
      </div>

      <div class="profile">
        @if (auth.currentUser(); as user) {
          @if (!isSuperAdmin()) {
            <button
              type="button"
              id="btn-open-command-palette"
              class="topbar-search-trigger"
              aria-label="Busca rápida e atalhos (Ctrl+K)"
              (click)="commandPalette.open()"
            >
              <app-icon name="search" [size]="15" />
              <span class="topbar-search-label">Buscar paciente ou ir para...</span>
              <span class="topbar-search-label-mobile">Buscar</span>
              <kbd class="topbar-search-kbd">Ctrl+K</kbd>
            </button>
          }
          <a
            routerLink="/perfil"
            class="profile-link"
            title="Meu Perfil e Alterar Senha"
            aria-label="Abrir Meu Perfil"
          >
            <app-avatar [initials]="userInitials()" [color]="userColor()" size="small" />
            <div>
              <strong>{{ user.name }}</strong>
              <small>{{ roleLabel() }}</small>
            </div>
          </a>
          <button
            type="button"
            class="button compact"
            style="margin-left: 8px;"
            aria-label="Encerrar sessão"
            (click)="auth.logout()"
          >
            Sair
          </button>
        }
      </div>
    </header>
  `
})
export class TopbarComponent {
  readonly auth = inject(AuthService);
  readonly context = inject(ClinicContextService);
  readonly commandPalette = inject(CommandPaletteService);
  readonly tenantTheme = inject(TenantThemeService);

  readonly isSuperAdmin = computed(() => this.auth.currentUser()?.role === 'SUPER_ADMIN');

  readonly userInitials = computed(() => {
    const rawName = (this.auth.currentUser()?.name || 'U')
      .trim()
      .replace(/^(?:dr\.?|dra\.?|sr\.?|sra\.?)\s+/i, '');
    const parts = rawName.split(/\s+/).filter(Boolean);
    if (parts.length > 1) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return rawName.slice(0, 2).toUpperCase();
  });

  readonly userColor = computed(() => {
    const role = this.auth.currentUser()?.role;
    if (role === 'DOCTOR') return 'teal';
    if (role === 'ADMIN') return 'violet';
    return 'blue';
  });

  readonly roleLabel = computed(() => {
    const user = this.auth.currentUser();
    const role = user?.role;
    if (role === 'SUPER_ADMIN') return 'SuperAdmin';
    if (role === 'ADMIN') return 'Administrador';
    if (role === 'DOCTOR') {
      const prof = user?.professionalName?.trim();
      const nameLower = (user?.name || '').toLowerCase();
      return prof && !nameLower.includes(prof.toLowerCase()) ? `Médico · ${prof}` : 'Médico';
    }
    if (role === 'RECEPTIONIST') return 'Recepção';
    return 'Usuário';
  });

  onUnitSelect(unitId: string): void {
    this.context.setUnit(unitId || '');
  }
}
