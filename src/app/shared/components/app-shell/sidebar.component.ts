import { Component, HostListener, computed, inject, signal } from '@angular/core';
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
    <aside class="sidebar" [class.mobile-open]="mobileMenuOpen()">
      <a class="brand" routerLink="/agenda" aria-label="AppClin Início" (click)="closeMobileMenu()">
        <span class="brandmark">
          <app-icon name="plus" [size]="20" />
        </span>
        AppClin
      </a>

      <button
        type="button"
        class="mobile-menu-toggle"
        aria-label="Abrir menu de navegação"
        [attr.aria-expanded]="mobileMenuOpen()"
        (click)="toggleMobileMenu()"
      >
        <app-icon [name]="mobileMenuOpen() ? 'close' : 'menu'" [size]="22" />
      </button>

      <div class="workspace-label">GESTÃO DA CLÍNICA</div>

      @if (mobileMenuOpen()) {
        <div class="sidebar-backdrop" (click)="closeMobileMenu()"></div>
      }

      <nav aria-label="Menu principal">
        @for (item of navItems(); track item.route) {
          <a
            [routerLink]="item.route"
            routerLinkActive="active"
            class="nav-item"
            [attr.aria-label]="item.label"
            [attr.data-page]="item.label"
            (click)="closeMobileMenu()"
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
          <strong>AppClin</strong>
          <small>Gestão Clínica</small>
        </div>
      </div>
    </aside>
  `
})
export class SidebarComponent {
  readonly auth = inject(AuthService);
  readonly mobileMenuOpen = signal<boolean>(false);

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update(open => !open);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  @HostListener('window:keydown.escape')
  onEscape(): void {
    if (this.mobileMenuOpen()) {
      this.closeMobileMenu();
    }
  }

  readonly navItems = computed<NavItem[]>(() => {
    const role = this.auth.currentUser()?.role;

    if (role === 'DOCTOR') {
      return [
        { label: 'Atendimentos', icon: 'user-doctor', route: '/atendimento' },
        { label: 'Agenda', icon: 'calendar', route: '/agenda' },
        { label: 'Pacientes', icon: 'users', route: '/pacientes' },
        { label: 'Confirmações', icon: 'clock', route: '/confirmacoes' },
        { label: 'Documentos', icon: 'document', route: '/documentos' }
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
        { label: 'Documentos', icon: 'document', route: '/documentos' },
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
      { label: 'Documentos', icon: 'document', route: '/documentos' },
      { label: 'Financeiro', icon: 'wallet', route: '/financeiro' }
    ];
  });
}
