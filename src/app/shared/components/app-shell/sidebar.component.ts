import { Component, HostListener, computed, effect, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { ShellLayoutService } from '../../../core/services/shell-layout.service';
import { TenantThemeService } from '../../../core/theme/tenant-theme.service';
import { merge } from 'rxjs';
import { SiteInboxService } from '../../../features/platform/services/site-inbox.service';
import { IconComponent } from '../icon/icon.component';

interface NavItem {
  label: string;
  icon: string;
  route: string;
  count?: number;
  group?: string;
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, IconComponent],
  template: `
    @if (mobileMenuOpen()) {
      <div class="sidebar-backdrop" (click)="closeMobileMenu()"></div>
    }

    <aside class="sidebar" [class.mobile-open]="mobileMenuOpen()" [class.collapsed]="shellLayout.sidebarCollapsed()">
      <div class="sidebar-head">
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
          aria-label="Fechar menu de navegação"
          [attr.aria-expanded]="mobileMenuOpen()"
          (click)="closeMobileMenu()"
        >
          <app-icon name="close" [size]="20" />
        </button>
      </div>

      <div class="workspace-label">{{ isSuperAdmin() ? 'PLATAFORMA SAAS' : 'GESTÃO DA CLÍNICA' }}</div>

      <nav aria-label="Menu principal">
        @for (item of navItems(); track item.route; let idx = $index) {
          @if (item.group && (idx === 0 || navItems()[idx - 1].group !== item.group)) {
            <div class="nav-group-label">{{ item.group }}</div>
          }
          <a
            [routerLink]="item.route"
            routerLinkActive="active"
            [routerLinkActiveOptions]="{ exact: item.route === '/plataforma' }"
            ariaCurrentWhenActive="page"
            class="nav-item"
            [title]="item.label"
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

      <button
        type="button"
        id="btn-toggle-sidebar-collapse"
        class="sidebar-collapse-footer-btn"
        [attr.aria-label]="shellLayout.sidebarCollapsed() ? 'Expandir menu lateral' : 'Recolher menu lateral'"
        [attr.title]="shellLayout.sidebarCollapsed() ? 'Expandir menu' : 'Recolher menu'"
        (click)="shellLayout.toggleSidebarCollapsed()"
      >
        <app-icon name="chevron" [size]="15" [customClass]="shellLayout.sidebarCollapsed() ? '' : 'flip'" />
        <span>Recolher menu</span>
      </button>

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
  readonly shellLayout = inject(ShellLayoutService);
  readonly mobileMenuOpen = this.shellLayout.mobileMenuOpen;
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
    this.shellLayout.toggleMobileMenu();
  }

  closeMobileMenu(): void {
    this.shellLayout.closeMobileMenu();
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
        { label: 'Atendimentos', icon: 'user-doctor', route: '/atendimento', group: 'Consultório' },
        { label: 'Agenda', icon: 'calendar', route: '/agenda', group: 'Consultório' },
        { label: 'Pacientes', icon: 'users', route: '/pacientes', group: 'Consultório' },
        { label: 'Confirmações', icon: 'clock', route: '/confirmacoes', group: 'Consultório' },
        { label: 'Documentos', icon: 'document', route: '/documentos', group: 'Gestão' },
        { label: 'Meus Repasses', icon: 'wallet', route: '/meus-repasses', group: 'Gestão' }
      ];
    }

    if (role === 'ADMIN') {
      return [
        { label: 'Painel gerencial', icon: 'chart', route: '/dashboard', group: 'Visão Geral' },
        { label: 'Agenda', icon: 'calendar', route: '/agenda', group: 'Operação Clínica' },
        { label: 'Pacientes', icon: 'users', route: '/pacientes', group: 'Operação Clínica' },
        { label: 'Recepção', icon: 'reception', route: '/recepcao', group: 'Operação Clínica' },
        { label: 'Retornos', icon: 'refresh', route: '/retornos', group: 'Operação Clínica' },
        { label: 'Confirmações', icon: 'clock', route: '/confirmacoes', group: 'Operação Clínica' },
        { label: 'Financeiro', icon: 'wallet', route: '/financeiro', group: 'Financeiro & Gestão' },
        { label: 'Relatórios', icon: 'chart', route: '/relatorios', group: 'Financeiro & Gestão' },
        { label: 'Documentos', icon: 'document', route: '/documentos', group: 'Sistema' },
        { label: 'Configurações', icon: 'settings', route: '/configuracoes', group: 'Sistema' }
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
