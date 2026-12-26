import { Component, HostListener, computed, effect, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { TenantThemeService } from '../../../core/theme/tenant-theme.service';
import { merge } from 'rxjs';
import { SiteInboxService } from '../../../features/platform/services/site-inbox.service';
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
      <a class="brand" [routerLink]="isSuperAdmin() ? '/plataforma' : '/agenda'" [attr.aria-label]="tenantTheme.brandName() + ' Início'" (click)="closeMobileMenu()">
        @if (tenantTheme.logoUrl(); as logo) {
          <img [src]="logo" [alt]="tenantTheme.brandName()" class="brand-logo-img" />
        } @else {
          <span class="brandmark">
            @if (tenantTheme.iconUrl(); as icon) {
              <img [src]="icon" [alt]="tenantTheme.brandName()" style="width: 22px; height: 22px; object-fit: contain; border-radius: 4px;" />
            } @else {
              <app-icon name="plus" [size]="20" />
            }
          </span>
          <span class="brand-text" [title]="tenantTheme.brandName()">
            {{ tenantTheme.brandName() }}
          </span>
        }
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

      <div class="workspace-label">{{ isSuperAdmin() ? 'PLATAFORMA SAAS' : 'GESTÃO DA CLÍNICA' }}</div>

      @if (mobileMenuOpen()) {
        <div class="sidebar-backdrop" (click)="closeMobileMenu()"></div>
      }

      <nav aria-label="Menu principal">
        @for (item of navItems(); track item.route) {
          <a
            [routerLink]="item.route"
            routerLinkActive="active"
            [routerLinkActiveOptions]="{ exact: item.route === '/plataforma' }"
            ariaCurrentWhenActive="page"
            class="nav-item"
            [attr.aria-label]="item.count ? item.label + ', ' + item.count + (item.count === 1 ? ' novo' : ' novos') : item.label"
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
        <div class="sidebar-bottom-info">
          <strong [title]="tenantTheme.brandName()">{{ tenantTheme.brandName() }}</strong>
          <small [title]="tenantTheme.brandSubtitle()">{{ tenantTheme.brandSubtitle() }}</small>
          @if (tenantTheme.showPoweredBy() && tenantTheme.brandName() !== 'Ordário') {
            <small style="opacity: 0.72; font-size: 10px;">Powered by Ordário</small>
          }
        </div>
      </div>
    </aside>
  `
})
export class SidebarComponent {
  private readonly siteInbox = inject(SiteInboxService);
  readonly auth = inject(AuthService);
  readonly tenantTheme = inject(TenantThemeService);
  readonly mobileMenuOpen = signal<boolean>(false);
  readonly isSuperAdmin = computed(() => this.auth.currentUser()?.role === 'SUPER_ADMIN');

  constructor() {
    effect(onCleanup => {
      if (this.isSuperAdmin()) {
        const subscription = merge(this.siteInbox.unreadUpdates('lestia'), this.siteInbox.unreadUpdates('ordario')).subscribe();
        onCleanup(() => subscription.unsubscribe());
      }
    });
  }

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

    if (role === 'SUPER_ADMIN') {
      return [
        { label: 'Gestão de clínicas', icon: 'clinic', route: '/plataforma' },
        { label: 'Contatos da Léstia', icon: 'mail', route: '/plataforma/contatos-lestia', count: this.siteInbox.unread('lestia') ?? undefined },
        { label: 'Contatos do Ordário', icon: 'mail', route: '/plataforma/contatos-ordario', count: this.siteInbox.unread('ordario') ?? undefined }
      ];
    }

    if (role === 'FINANCE_MANAGER') {
      return [
        { label: 'Painel gerencial', icon: 'chart', route: '/dashboard' },
        { label: 'Financeiro', icon: 'wallet', route: '/financeiro' },
        { label: 'Relatórios', icon: 'chart', route: '/relatorios' }
      ];
    }

    if (role === 'TISS_BILLER') {
      return [
        { label: 'Financeiro (TISS)', icon: 'wallet', route: '/financeiro' }
      ];
    }

    if (role === 'DOCTOR') {
      return [
        { label: 'Atendimentos', icon: 'user-doctor', route: '/atendimento' },
        { label: 'Agenda', icon: 'calendar', route: '/agenda' },
        { label: 'Pacientes', icon: 'users', route: '/pacientes' },
        { label: 'Confirmações', icon: 'clock', route: '/confirmacoes' },
        { label: 'Documentos', icon: 'document', route: '/documentos' },
        { label: 'Meus Repasses', icon: 'wallet', route: '/meus-repasses' }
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
        { label: 'Relatórios', icon: 'chart', route: '/relatorios' },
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
