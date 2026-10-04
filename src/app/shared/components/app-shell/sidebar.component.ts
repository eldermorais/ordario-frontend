import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { IconComponent } from '../icon/icon.component';

interface NavItem {
  label: string;
  icon: string;
  route: string;
  count?: number;
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, IconComponent],
  template: `
    <aside class="sidebar">
      <a class="brand" routerLink="/agenda" aria-label="AppClin Início">
        <span class="brandmark">
          <app-icon name="plus" [size]="20" />
        </span>
        clara<span class="brand-dot">.</span>
      </a>

      <div class="workspace-label">GESTÃO DA CLÍNICA</div>

      <nav aria-label="Menu principal">
        @for (item of navItems(); track item.route) {
          <a
            [routerLink]="item.route"
            routerLinkActive="active"
            class="nav-item"
            [attr.aria-label]="item.label"
            [attr.data-page]="item.label"
          >
            <app-icon [name]="item.icon" [size]="18" />
            <span>{{ item.label }}</span>
            @if (item.count != null && item.count > 0) {
              <span class="nav-count">{{ item.count }}</span>
            }
          </a>
        }
      </nav>

      <div class="sidebar-bottom">
        <span class="prototype-dot"></span>
        <div>
          <strong>Ambiente Conectado</strong>
          <small>Spring Boot 3 API</small>
        </div>
      </div>
    </aside>
  `
})
export class SidebarComponent {
  readonly auth = inject(AuthService);

  readonly navItems = computed<NavItem[]>(() => {
    const role = this.auth.currentUser()?.role;

    if (role === 'DOCTOR') {
      return [
        { label: 'Atendimentos', icon: 'reception', route: '/atendimento' },
        { label: 'Agenda', icon: 'calendar', route: '/agenda' },
        { label: 'Pacientes', icon: 'users', route: '/pacientes' },
        { label: 'Confirmações', icon: 'clock', route: '/confirmacoes' },
        { label: 'Documentos', icon: 'calendar', route: '/documentos' },
        { label: 'Financeiro', icon: 'wallet', route: '/financeiro' }
      ];
    }

    if (role === 'ADMIN') {
      return [
        { label: 'Painel gerencial', icon: 'chart', route: '/dashboard' },
        { label: 'Agenda', icon: 'calendar', route: '/agenda' },
        { label: 'Pacientes', icon: 'users', route: '/pacientes' },
        { label: 'Recepção', icon: 'reception', route: '/recepcao' },
        { label: 'Retornos', icon: 'refresh', route: '/retornos' },
        { label: 'Confirmações', icon: 'clock', route: '/confirmacoes' },
        { label: 'Financeiro', icon: 'wallet', route: '/financeiro' },
        { label: 'Documentos', icon: 'calendar', route: '/documentos' },
        { label: 'Configurações', icon: 'settings', route: '/configuracoes' }
      ];
    }

    // RECEPTIONIST (default)
    return [
      { label: 'Agenda', icon: 'calendar', route: '/agenda' },
      { label: 'Pacientes', icon: 'users', route: '/pacientes' },
      { label: 'Recepção', icon: 'reception', route: '/recepcao' },
      { label: 'Retornos', icon: 'refresh', route: '/retornos' },
      { label: 'Confirmações', icon: 'clock', route: '/confirmacoes' },
      { label: 'Documentos', icon: 'calendar', route: '/documentos' },
      { label: 'Financeiro', icon: 'wallet', route: '/financeiro' }
    ];
  });
}
