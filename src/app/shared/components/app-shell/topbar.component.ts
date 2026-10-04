import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../core/auth/auth.service';
import { ClinicContextService } from '../../../core/context/clinic-context.service';
import { IconComponent } from '../icon/icon.component';
import { AvatarComponent } from '../avatar/avatar.component';

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [CommonModule, IconComponent, AvatarComponent],
  template: `
    <header class="topbar">
      <div class="clinic">
        <app-icon name="reception" [size]="20" />
        <span style="font-weight: 600; color: var(--ink);">
          {{ context.clinic()?.tradeName || context.clinic()?.name || 'AppClin' }}
        </span>
        <span class="divider"></span>
        <label class="unit-context">
          <span class="sr-only">Unidade Operacional</span>
          <select
            id="unit-selector"
            aria-label="Unidade Operacional"
            [value]="context.selectedUnitId()"
            (change)="onUnitSelect($event)"
          >
            <option value="">Selecione uma unidade</option>
            @for (unit of context.units(); track unit.id) {
              <option [value]="unit.id">
                {{ unit.name }}{{ unit.active ? '' : ' · Inativa (histórico)' }}
              </option>
            }
          </select>
        </label>
      </div>

      <div class="profile">
        @if (auth.currentUser(); as user) {
          <app-avatar [initials]="userInitials()" [color]="userColor()" size="small" />
          <div>
            <strong>{{ user.name }}</strong>
            <small>{{ roleLabel() }}</small>
          </div>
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

  readonly userInitials = computed(() => {
    const name = this.auth.currentUser()?.name || 'U';
    const parts = name.trim().split(' ');
    if (parts.length > 1) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  });

  readonly userColor = computed(() => {
    const role = this.auth.currentUser()?.role;
    if (role === 'DOCTOR') return 'teal';
    if (role === 'ADMIN') return 'violet';
    return 'blue';
  });

  readonly roleLabel = computed(() => {
    const role = this.auth.currentUser()?.role;
    if (role === 'ADMIN') return 'Administrador';
    if (role === 'DOCTOR') return this.auth.currentUser()?.professionalName ? `Médico · ${this.auth.currentUser()?.professionalName}` : 'Médico';
    if (role === 'RECEPTIONIST') return 'Recepção';
    return 'Usuário';
  });

  onUnitSelect(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.context.setUnit(select.value);
  }
}
