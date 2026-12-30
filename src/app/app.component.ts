import { Component, effect, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { filter, map } from 'rxjs';
import { AuthService } from './core/auth/auth.service';
import { ClinicContextService } from './core/context/clinic-context.service';
import { ShellLayoutService } from './core/services/shell-layout.service';
import { SidebarComponent } from './shared/components/app-shell/sidebar.component';
import { TopbarComponent } from './shared/components/app-shell/topbar.component';
import { ToastComponent } from './shared/components/toast/toast.component';
import { ConfirmModalComponent } from './shared/components/confirm-modal/confirm-modal.component';
import { QuickCommandPaletteComponent } from './shared/components/quick-command-palette/quick-command-palette.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    SidebarComponent,
    TopbarComponent,
    ToastComponent,
    ConfirmModalComponent,
    QuickCommandPaletteComponent
  ],
  template: `
    @if (isLoginPage()) {
      <router-outlet />
    } @else {
      @if (auth.isAssistedMode()) {
        <div
          id="assisted-mode-banner"
          role="status"
          style="position: sticky; top: 0; z-index: 95; background: #0f3d36; color: #fff; padding: 8px 18px; display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 13px; border-bottom: 1px solid rgba(255,255,255,0.18);"
        >
          <span>
            <strong>Modo Implantação Assistida:</strong> {{ auth.assistedClinicName() }} (sessão auditada)
          </span>
          <button
            type="button"
            id="btn-exit-assisted-mode"
            class="button compact"
            style="background: #fff; color: #0f3d36; font-weight: 700;"
            (click)="auth.exitAssistedMode()"
          >
            Voltar para Plataforma
          </button>
        </div>
      }
      <app-sidebar />
      <div class="shell" [class.sidebar-collapsed]="shellLayout.sidebarCollapsed()">
        <app-topbar />
        <main id="main" tabindex="-1">
          <router-outlet />
        </main>
      </div>
    }

    <!-- Feedback e diálogos globais -->
    <app-toast />
    <app-confirm-modal />
    <app-quick-command-palette />
  `
})
export class AppComponent {
  readonly auth = inject(AuthService);
  readonly clinicContext = inject(ClinicContextService);
  readonly shellLayout = inject(ShellLayoutService);
  readonly router = inject(Router);

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects || e.url)
    ),
    { initialValue: this.router.url }
  );

  readonly isLoginPage = computed(() => {
    const url = this.currentUrl() || this.router.url;
    return !this.auth.isAuthenticated()
      || url.includes('/login')
      || url.startsWith('/esqueci-senha')
      || url.startsWith('/redefinir-senha/')
      || url.startsWith('/cadastro')
      || url.startsWith('/validar')
      || url.startsWith('/documento/');
  });

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        // Se já não tiver o usuário carregado, carrega
        if (!this.auth.currentUser()) {
          this.auth.loadCurrentUser().subscribe({
            error: () => this.auth.logout()
          });
        }
        
        // Se não tiver carregado os dados da clínica (ou se mudou de clínica no modo assistido), carrega (exceto SUPER_ADMIN)
        const userClinicId = this.auth.currentUser()?.clinicId;
        const loadedClinicId = this.clinicContext.clinic()?.id;
        if (!this.auth.isSuperAdmin() && (!loadedClinicId || (userClinicId && loadedClinicId !== userClinicId))) {
          this.clinicContext.loadContext().subscribe({
            error: () => {}
          });
        }
      }
    });
  }
}
