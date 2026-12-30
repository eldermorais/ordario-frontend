import { Component, ElementRef, HostListener, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { ClinicContextService } from '../../../core/context/clinic-context.service';
import { CommandPaletteService } from '../../../core/services/command-palette.service';
import { ShellLayoutService } from '../../../core/services/shell-layout.service';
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
        <button
          type="button"
          id="btn-mobile-menu-topbar"
          class="topbar-mobile-menu-btn"
          aria-label="Abrir menu de navegação"
          [attr.aria-expanded]="shellLayout.mobileMenuOpen()"
          (click)="shellLayout.toggleMobileMenu()"
        >
          <app-icon [name]="shellLayout.mobileMenuOpen() ? 'close' : 'menu'" [size]="20" />
        </button>
        <app-icon name="reception" [size]="20" />
        @if (isSuperAdmin()) {
          <span class="clinic-brand-name">Plataforma Ordário · Gestão SaaS</span>
        } @else {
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
          <div class="user-menu-wrap">
            <button
              type="button"
              id="btn-user-menu"
              class="profile-trigger"
              aria-haspopup="menu"
              [attr.aria-expanded]="userMenuOpen()"
              aria-label="Menu do usuário"
              (click)="toggleUserMenu()"
            >
              <app-avatar [initials]="userInitials()" [color]="userColor()" size="small" />
              <div class="profile-trigger-text">
                <strong>{{ user.name }}</strong>
                <small>{{ roleLabel() }}</small>
              </div>
              <app-icon name="chevron" [size]="14" customClass="profile-trigger-chevron" />
            </button>

            @if (userMenuOpen()) {
              <div class="user-menu-popover" role="menu" aria-label="Opções da conta">
                <div class="user-menu-header">
                  <strong>{{ user.name }}</strong>
                  <small>{{ roleLabel() }}{{ user.email ? ' · ' + user.email : '' }}</small>
                </div>
                <a
                  routerLink="/perfil"
                  class="user-menu-item"
                  role="menuitem"
                  (click)="closeUserMenu()"
                >
                  <app-icon name="user" [size]="15" />
                  <span>Meu Perfil e Senha</span>
                </a>
                <button
                  type="button"
                  class="user-menu-item danger"
                  role="menuitem"
                  aria-label="Encerrar sessão"
                  (click)="closeUserMenu(); auth.logout()"
                >
                  <app-icon name="lock" [size]="15" />
                  <span>Sair da conta</span>
                </button>
              </div>
            }
          </div>
        }
      </div>
    </header>
  `
})
export class TopbarComponent {
  private readonly el = inject(ElementRef<HTMLElement>);
  readonly auth = inject(AuthService);
  readonly context = inject(ClinicContextService);
  readonly commandPalette = inject(CommandPaletteService);
  readonly tenantTheme = inject(TenantThemeService);
  readonly shellLayout = inject(ShellLayoutService);
  readonly userMenuOpen = signal(false);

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

  toggleUserMenu(): void {
    this.userMenuOpen.update(open => !open);
  }

  closeUserMenu(): void {
    this.userMenuOpen.set(false);
  }

  @HostListener('window:keydown.escape')
  onEscape(): void {
    if (this.userMenuOpen()) {
      this.closeUserMenu();
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.userMenuOpen()) return;
    const target = event.target as Node | null;
    if (target && !this.el.nativeElement.contains(target)) {
      this.closeUserMenu();
    }
  }
}
