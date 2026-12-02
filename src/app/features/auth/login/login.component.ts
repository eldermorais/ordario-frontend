import { Component, OnInit, inject, isDevMode, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../core/auth/auth.service';
import { LAST_SLUG_KEY, TenantThemeService } from '../../../core/theme/tenant-theme.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, IconComponent],
  template: `
    <div class="login-wrapper">
      <div class="login-card">
        <div class="login-header">
          @if (tenantTheme.logoUrl(); as logo) {
            <img [src]="logo" [alt]="tenantTheme.brandName()" style="max-height: 52px; max-width: 220px; object-fit: contain; margin-bottom: 12px;" />
          } @else {
            <div class="brand-badge">
              @if (tenantTheme.iconUrl(); as icon) {
                <img [src]="icon" [alt]="tenantTheme.brandName()" style="width: 28px; height: 28px; object-fit: contain; border-radius: 6px;" />
              } @else {
                <app-icon name="plus" [size]="24" />
              }
            </div>
          }
          <h1>{{ tenantTheme.brandName() }}</h1>
          <p>{{ tenantTheme.brandSubtitle() === 'Gestão Clínica' ? 'Gestão Integrada de Clínicas e Consultórios' : tenantTheme.brandSubtitle() }}</p>
        </div>

        @if (errorMessage()) {
          <div class="form-error" role="alert">
            {{ errorMessage() }}
          </div>
        }

        <form [formGroup]="loginForm" (ngSubmit)="onSubmit()" novalidate class="login-form">
          <label class="field" for="login-email">
            E-mail corporativo *
            <input
              id="login-email"
              type="email"
              formControlName="email"
              placeholder="seu.email@clinica.com.br"
              autocomplete="email"
              [attr.aria-invalid]="isFieldInvalid('email')"
            />
            @if (isFieldInvalid('email')) {
              <span class="field-error">Informe um e-mail válido.</span>
            }
          </label>

          <label class="field" for="login-password">
            Senha de acesso *
            <input
              id="login-password"
              type="password"
              formControlName="password"
              placeholder="••••••••"
              autocomplete="current-password"
              [attr.aria-invalid]="isFieldInvalid('password')"
            />
            @if (isFieldInvalid('password')) {
              <span class="field-error">A senha deve ter no mínimo 6 caracteres.</span>
            }
          </label>

          <button
            type="submit"
            class="button primary full"
            [disabled]="loginForm.invalid || isLoading()"
          >
            @if (isLoading()) {
              <span class="spinner" style="width: 16px; height: 16px; border-width: 2px;"></span>
              Autenticando...
            } @else {
              Acessar Sistema
            }
          </button>

          <div style="margin-top: 12px; text-align: right; font-size: 13px;">
            <a routerLink="/esqueci-senha" style="color: var(--primary); font-weight: 600; text-decoration: none;">
              Esqueci minha senha
            </a>
          </div>
        </form>

        <div style="margin-top: 18px; text-align: center; font-size: 13px; color: var(--muted);">
          Ainda não usa o Ordário?
          <a routerLink="/cadastro" style="color: var(--primary); font-weight: 600; text-decoration: none;">
            Cadastre sua clínica gratuitamente
          </a>
        </div>

        @if (showDemoHints) {
          <div class="demo-hints">
            <strong>Contas de Demonstração / Homologação:</strong>
            <ul>
              <li>
                <button type="button" class="text-btn" (click)="fillDemo('admin@horizonte.com', 'Clinica@2026')">
                  Administrador do Sistema (ADMIN) · admin&#64;horizonte.com
                </button>
              </li>
              <li>
                <button type="button" class="text-btn" (click)="fillDemo('recepcao@horizonte.com', 'Clinica@2026')">
                  Flávia Recepção (RECEPÇÃO) · recepcao&#64;horizonte.com
                </button>
              </li>
              <li>
                <button type="button" class="text-btn" (click)="fillDemo('helena@horizonte.com', 'Clinica@2026')">
                  Dra. Helena Ramos (MÉDICA) · helena&#64;horizonte.com
                </button>
              </li>
              <li>
                <button type="button" class="text-btn" (click)="fillDemo('rafael@horizonte.com', 'Clinica@2026')">
                  Dr. Rafael Albuquerque (MÉDICO) · rafael&#64;horizonte.com
                </button>
              </li>
            </ul>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .login-wrapper {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--bg);
      padding: 20px;
    }
    .login-card {
      background: white;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      box-shadow: 0 4px 20px #123c1e08;
      width: 100%;
      max-width: 440px;
      padding: 36px 32px;
    }
    .login-header {
      text-align: center;
      margin-bottom: 28px;
    }
    .brand-badge {
      width: 48px;
      height: 48px;
      background: var(--primary);
      border-radius: 12px;
      color: white;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 14px;
    }
    .login-header h1 {
      font-size: 26px;
      letter-spacing: -0.5px;
      margin: 0;
      color: var(--primary);
      font-weight: 750;
    }
    .login-header p {
      font-size: 13px;
      color: var(--muted);
      margin: 6px 0 0;
    }
    .login-form {
      margin-top: 20px;
    }
    .demo-hints {
      margin-top: 28px;
      padding-top: 20px;
      border-top: 1px solid var(--line);
      font-size: 12px;
      color: var(--muted);
    }
    .demo-hints strong {
      display: block;
      margin-bottom: 8px;
      color: var(--ink);
    }
    .demo-hints ul {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .demo-hints .text-btn {
      text-align: left;
      font-size: 12px;
      color: var(--primary);
      cursor: pointer;
      margin-bottom: 0;
      padding: 4px 0;
      line-height: 1.4;
    }
  `]
})
export class LoginComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly tenantTheme = inject(TenantThemeService);

  ngOnInit(): void {
    const slugFromQuery = this.route.snapshot.queryParams['clinic'];
    let lastSlug: string | null = null;
    try {
      lastSlug = localStorage.getItem(LAST_SLUG_KEY);
    } catch {
      lastSlug = null;
    }
    const slug = slugFromQuery || lastSlug;
    if (slug) {
      this.tenantTheme.loadPublicBrandingBySlug(slug);
    }
  }

  readonly showDemoHints = isDevMode();
  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  readonly loginForm = new FormGroup({
    email: new FormControl('', [Validators.required, Validators.email]),
    password: new FormControl('', [Validators.required, Validators.minLength(6)])
  });

  isFieldInvalid(fieldName: 'email' | 'password'): boolean {
    const field = this.loginForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  fillDemo(email: string, pass: string): void {
    this.loginForm.setValue({
      email,
      password: pass
    });
    this.errorMessage.set(null);
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const { email, password } = this.loginForm.getRawValue();

    this.auth.login({ email: email!, password: password! }).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        const returnUrl = this.route.snapshot.queryParams['returnUrl'];
        if (returnUrl) {
          this.router.navigateByUrl(returnUrl);
        } else if (res.user.role === 'SUPER_ADMIN') {
          this.router.navigate(['/plataforma']);
        } else if (res.user.role === 'DOCTOR') {
          this.router.navigate(['/atendimento']);
        } else {
          this.router.navigate(['/agenda']);
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        const problem = err.error;
        if (err.status === 0 || err.status >= 500) {
          this.errorMessage.set('Não foi possível conectar ao serviço. Tente novamente em instantes.');
        } else if (problem?.detail) {
          this.errorMessage.set(problem.detail);
        } else {
          this.errorMessage.set('Falha na autenticação. Verifique e-mail e senha.');
        }
      }
    });
  }
}
