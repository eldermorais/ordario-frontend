import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [CommonModule, FormsModule, AvatarComponent, IconComponent],
  template: `
    <div class="page-heading">
      <div>
        <div class="eyebrow">CONTA E SEGURANÇA</div>
        <h1>Meu Perfil</h1>
        <p>Gerencie seus dados pessoais e a senha de acesso ao Ordário.</p>
      </div>
    </div>

    <div class="profile-grid">
      <!-- Card 1: Dados da Conta -->
      <section class="profile-card">
        <div class="profile-card-header">
          <app-avatar [initials]="userInitials()" [color]="userColor()" size="large" />
          <div>
            <h2>Dados da Conta</h2>
            <span class="badge status-1">{{ roleLabel() }}</span>
          </div>
        </div>

        <form (ngSubmit)="saveProfile()" class="profile-form">
          <label class="field">
            E-mail de Acesso
            <input
              type="email"
              [value]="auth.currentUser()?.email || ''"
              disabled
              readonly
              aria-label="E-mail de Acesso"
            />
          </label>

          <label class="field">
            Nome Completo <span class="required">*</span>
            <input
              type="text"
              name="fullName"
              [ngModel]="fullName()"
              (ngModelChange)="fullName.set($event)"
              placeholder="Seu nome completo"
              minlength="2"
              maxlength="150"
              required
            />
          </label>

          @if (profileError()) {
            <div class="form-error">{{ profileError() }}</div>
          }

          <div class="profile-actions">
            <button
              type="submit"
              class="button primary"
              [disabled]="savingProfile() || fullName().trim().length < 2"
            >
              <app-icon name="check" [size]="16" />
              {{ savingProfile() ? 'Salvando...' : 'Salvar Dados' }}
            </button>
          </div>
        </form>
      </section>

      <!-- Card 2: Alterar Senha -->
      <section class="profile-card">
        <div class="profile-card-title">
          <app-icon name="lock" [size]="20" />
          <div>
            <h2>Alterar Senha</h2>
            <p class="profile-subtitle">Use uma senha forte com no mínimo 8 caracteres.</p>
          </div>
        </div>

        <form (ngSubmit)="submitPasswordChange()" class="profile-form">
          <label class="field">
            Senha Atual <span class="required">*</span>
            <input
              type="password"
              name="currentPassword"
              autocomplete="current-password"
              [ngModel]="currentPassword()"
              (ngModelChange)="currentPassword.set($event)"
              placeholder="Digite sua senha atual"
              required
            />
          </label>

          <label class="field">
            Nova Senha <span class="required">*</span>
            <input
              type="password"
              name="newPassword"
              autocomplete="new-password"
              [ngModel]="newPassword()"
              (ngModelChange)="newPassword.set($event)"
              placeholder="Mínimo 8 caracteres"
              minlength="8"
              required
            />
          </label>

          <label class="field">
            Confirmar Nova Senha <span class="required">*</span>
            <input
              type="password"
              name="confirmPassword"
              autocomplete="new-password"
              [ngModel]="confirmPassword()"
              (ngModelChange)="confirmPassword.set($event)"
              placeholder="Repita a nova senha"
              minlength="8"
              required
            />
          </label>

          @if (passwordError()) {
            <div class="form-error">{{ passwordError() }}</div>
          }

          <div class="profile-actions">
            <button
              type="submit"
              class="button primary"
              [disabled]="savingPassword()"
            >
              <app-icon name="lock" [size]="16" />
              {{ savingPassword() ? 'Atualizando...' : 'Alterar Senha' }}
            </button>
          </div>
        </form>
      </section>
    </div>
  `,
  styles: [`
    .profile-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
      gap: 24px;
      max-width: 980px;
    }
    .profile-card {
      background: #fff;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      padding: 28px;
      box-shadow: 0 2px 4px rgba(18, 60, 30, 0.03);
    }
    .profile-card-header {
      display: flex;
      align-items: center;
      gap: 16px;
      padding-bottom: 22px;
      margin-bottom: 22px;
      border-bottom: 1px solid var(--line);
    }
    .profile-card-header h2,
    .profile-card-title h2 {
      margin: 0 0 6px;
      font-size: 18px;
      font-weight: 650;
      color: var(--ink);
    }
    .profile-card-title {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding-bottom: 22px;
      margin-bottom: 22px;
      border-bottom: 1px solid var(--line);
      color: var(--primary);
    }
    .profile-subtitle {
      margin: 0;
      font-size: 13px;
      color: var(--muted);
    }
    .profile-form {
      display: flex;
      flex-direction: column;
    }
    .profile-actions {
      margin-top: 8px;
      display: flex;
      justify-content: flex-end;
    }
  `]
})
export class ProfilePageComponent {
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly fullName = signal(this.auth.currentUser()?.name || '');
  readonly savingProfile = signal(false);
  readonly profileError = signal('');

  readonly currentPassword = signal('');
  readonly newPassword = signal('');
  readonly confirmPassword = signal('');
  readonly savingPassword = signal(false);
  readonly passwordError = signal('');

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

  readonly userColor = computed<'teal' | 'violet' | 'blue'>(() => {
    const role = this.auth.currentUser()?.role;
    if (role === 'DOCTOR') return 'teal';
    if (role === 'ADMIN') return 'violet';
    return 'blue';
  });

  readonly roleLabel = computed(() => {
    const role = this.auth.currentUser()?.role;
    if (role === 'SUPER_ADMIN') return 'SuperAdmin';
    if (role === 'ADMIN') return 'Administrador';
    if (role === 'DOCTOR') return 'Médico';
    if (role === 'RECEPTIONIST') return 'Recepção';
    return 'Usuário';
  });

  saveProfile(): void {
    const cleanName = this.fullName().trim();
    if (cleanName.length < 2) {
      this.profileError.set('Informe um nome válido (mínimo 2 caracteres).');
      return;
    }

    this.profileError.set('');
    this.savingProfile.set(true);

    this.auth.updateProfile(cleanName).subscribe({
      next: (user) => {
        this.fullName.set(user.name);
        this.savingProfile.set(false);
        this.toast.success('Dados do perfil atualizados com sucesso!');
      },
      error: (err) => {
        this.savingProfile.set(false);
        const msg = err?.error?.detail || 'Não foi possível atualizar os dados.';
        this.profileError.set(msg);
        this.toast.error(msg);
      }
    });
  }

  submitPasswordChange(): void {
    const current = this.currentPassword();
    const next = this.newPassword();
    const confirm = this.confirmPassword();

    if (!current || !next || !confirm) {
      this.passwordError.set('Preencha todos os campos de senha.');
      return;
    }
    if (next.length < 8) {
      this.passwordError.set('A nova senha deve ter no mínimo 8 caracteres.');
      return;
    }
    if (next !== confirm) {
      this.passwordError.set('A confirmação da nova senha não confere.');
      return;
    }

    this.passwordError.set('');
    this.savingPassword.set(true);

    this.auth.changePassword(current, next).subscribe({
      next: () => {
        this.currentPassword.set('');
        this.newPassword.set('');
        this.confirmPassword.set('');
        this.savingPassword.set(false);
        this.toast.success('Senha alterada com sucesso!');
      },
      error: (err) => {
        this.savingPassword.set(false);
        const msg = err?.error?.detail || 'Não foi possível alterar a senha.';
        this.passwordError.set(msg);
        this.toast.error(msg);
      }
    });
  }
}
