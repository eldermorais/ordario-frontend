import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { TenantThemeService } from '../../../core/theme/tenant-theme.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, IconComponent],
  template: `
    <div class="auth-wrapper">
      <div class="auth-card">
        <div class="auth-header">
          <div class="brand-badge">
            <app-icon name="lock" [size]="24" />
          </div>
          <h1>Recuperar senha</h1>
          <p>{{ tenantTheme.brandName() }} · Informe seu e-mail para receber o link de redefinição.</p>
        </div>

        @if (errorMessage()) {
          <div class="form-error" role="alert">
            {{ errorMessage() }}
          </div>
        }

        @if (submittedMessage()) {
          <div class="success-box" role="status">
            <strong>Solicitação enviada</strong>
            <p>{{ submittedMessage() }}</p>
            <a routerLink="/login" class="button primary full" style="margin-top: 14px; text-decoration: none;">
              Voltar para o login
            </a>
          </div>
        } @else {
          <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
            <label class="field" for="forgot-email">
              E-mail corporativo *
              <input
                id="forgot-email"
                type="email"
                formControlName="email"
                placeholder="seu.email@clinica.com.br"
                autocomplete="email"
              />
              @if (form.controls.email.invalid && (form.controls.email.dirty || form.controls.email.touched)) {
                <span class="field-error">Informe um e-mail válido.</span>
              }
            </label>

            <button type="submit" class="button primary full" [disabled]="form.invalid || isLoading()">
              {{ isLoading() ? 'Enviando...' : 'Enviar link de redefinição' }}
            </button>
          </form>

          <div style="margin-top: 18px; text-align: center; font-size: 13px;">
            <a routerLink="/login" style="color: var(--primary); font-weight: 600; text-decoration: none;">
              Voltar para o login
            </a>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .auth-wrapper {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--bg);
      padding: 20px;
    }
    .auth-card {
      background: white;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      box-shadow: 0 4px 20px #123c1e08;
      width: 100%;
      max-width: 440px;
      padding: 36px 32px;
    }
    .auth-header {
      text-align: center;
      margin-bottom: 24px;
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
    .auth-header h1 {
      font-size: 24px;
      margin: 0;
      color: var(--primary);
      font-weight: 750;
    }
    .auth-header p {
      font-size: 13px;
      color: var(--muted);
      margin: 6px 0 0;
    }
    .success-box {
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      border-radius: 10px;
      padding: 16px;
      color: #065f46;
      font-size: 14px;
    }
    .success-box p {
      margin: 8px 0 0;
      line-height: 1.5;
    }
  `]
})
export class ForgotPasswordComponent {
  private readonly auth = inject(AuthService);
  readonly tenantTheme = inject(TenantThemeService);

  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly submittedMessage = signal<string | null>(null);

  readonly form = new FormGroup({
    email: new FormControl('', [Validators.required, Validators.email])
  });

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.isLoading.set(true);
    this.errorMessage.set(null);
    const email = this.form.controls.email.value!.trim();
    this.auth.forgotPassword(email).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.submittedMessage.set(
          res?.message || 'Se o e-mail informado estiver cadastrado e ativo, enviaremos as instruções de redefinição.'
        );
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err?.error?.detail || 'Não foi possível processar sua solicitação no momento.');
      }
    });
  }
}
