import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, IconComponent],
  template: `
    <div class="auth-wrapper">
      <div class="auth-card">
        <div class="auth-header">
          <div class="brand-badge">
            <app-icon name="lock" [size]="24" />
          </div>
          <h1>Redefinir senha</h1>
          <p>Crie uma nova senha com pelo menos 8 caracteres.</p>
        </div>

        @if (checkingToken()) {
          <p style="text-align: center; color: var(--muted); font-size: 14px;">Validando link...</p>
        } @else if (!tokenValid()) {
          <div class="form-error" role="alert">
            {{ errorMessage() || 'Este link de redefinição é inválido ou expirou.' }}
          </div>
          <a routerLink="/esqueci-senha" class="button primary full" style="margin-top: 16px; text-decoration: none;">
            Solicitar novo link
          </a>
        } @else {
          @if (errorMessage()) {
            <div class="form-error" role="alert">
              {{ errorMessage() }}
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
            <label class="field" for="reset-new-password">
              Nova senha *
              <input
                id="reset-new-password"
                type="password"
                formControlName="newPassword"
                placeholder="Mínimo 8 caracteres"
                autocomplete="new-password"
              />
              @if (form.controls.newPassword.invalid && (form.controls.newPassword.dirty || form.controls.newPassword.touched)) {
                <span class="field-error">A senha deve ter no mínimo 8 caracteres.</span>
              }
            </label>

            <label class="field" for="reset-confirm-password">
              Confirmar nova senha *
              <input
                id="reset-confirm-password"
                type="password"
                formControlName="confirmPassword"
                placeholder="Repita a nova senha"
                autocomplete="new-password"
              />
            </label>

            <button type="submit" class="button primary full" [disabled]="form.invalid || isSaving()">
              {{ isSaving() ? 'Salvando...' : 'Salvar nova senha' }}
            </button>
          </form>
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
  `]
})
export class ResetPasswordComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly checkingToken = signal(true);
  readonly tokenValid = signal(false);
  readonly isSaving = signal(false);
  readonly errorMessage = signal<string | null>(null);

  private token = '';

  readonly form = new FormGroup({
    newPassword: new FormControl('', [Validators.required, Validators.minLength(8)]),
    confirmPassword: new FormControl('', [Validators.required, Validators.minLength(8)])
  });

  ngOnInit(): void {
    this.token = this.route.snapshot.paramMap.get('token') || '';
    if (!this.token) {
      this.checkingToken.set(false);
      this.tokenValid.set(false);
      return;
    }
    this.auth.validateResetToken(this.token).subscribe({
      next: (res) => {
        this.checkingToken.set(false);
        this.tokenValid.set(!!res?.valid);
      },
      error: () => {
        this.checkingToken.set(false);
        this.tokenValid.set(false);
      }
    });
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const newPassword = this.form.controls.newPassword.value!;
    const confirmPassword = this.form.controls.confirmPassword.value!;
    if (newPassword !== confirmPassword) {
      this.errorMessage.set('As senhas digitadas não conferem.');
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.auth.resetPassword(this.token, newPassword).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.toast.show('Senha redefinida com sucesso! Faça login com a nova senha.');
        this.router.navigate(['/login']);
      },
      error: (err) => {
        this.isSaving.set(false);
        this.errorMessage.set(err?.error?.detail || 'Não foi possível redefinir a senha. Solicite um novo link.');
      }
    });
  }
}
