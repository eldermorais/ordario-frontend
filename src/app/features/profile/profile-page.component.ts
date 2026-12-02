import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { IconComponent } from '../../shared/components/icon/icon.component';

interface ProfessionalCertificateStatusDto {
  configured: boolean;
  providerCode?: string | null;
  certificateCn?: string | null;
  issuerCn?: string | null;
  serialNumber?: string | null;
  validFrom?: string | null;
  validUntil?: string | null;
  expired: boolean;
  updatedAt?: string | null;
  cloudCpf?: string | null;
  cloudAlias?: string | null;
  clinicProviderCode?: string | null;
}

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

      @if (isDoctor()) {
        <!-- Card 3: Assinatura Digital Pessoal (Certificado A1) -->
        <section class="profile-card profile-card-wide">
          <div class="profile-card-title">
            <app-icon name="shield" [size]="20" />
            <div>
              <h2>Assinatura Digital (Certificado A1)</h2>
              <p class="profile-subtitle">
                Seu certificado pessoal (.pfx / .p12) é armazenado com criptografia AES-256 e usado exclusivamente nos documentos emitidos por você.
              </p>
            </div>
          </div>

          @if (loadingCertificate()) {
            <p class="profile-subtitle">Carregando status do certificado...</p>
          } @else {
            <div class="cert-clinic-pill">
              <span>Provedor configurado pela clínica:</span>
              <strong>{{ clinicProviderLabel() }}</strong>
            </div>

            @if (isClinicSandboxMode()) {
              <div class="cert-empty-box">
                A clínica está utilizando o modo <strong>Sandbox (Homologação Local)</strong> para assinatura digital. Não é necessário cadastrar certificado neste perfil.
              </div>
            } @else if (isClinicCloudMode()) {
              @if (certificateStatus()?.configured && isCloudProvider(certificateStatus()?.providerCode)) {
                <div class="cert-status-box">
                  <div class="cert-status-head">
                    <strong>{{ certificateStatus()?.certificateCn }}</strong>
                    <span class="badge status-1">Vinculado ({{ clinicProviderLabel() }})</span>
                  </div>
                  <div class="cert-meta-row">
                    @if (certificateStatus()?.cloudCpf) {
                      <span><strong>CPF:</strong> {{ certificateStatus()?.cloudCpf }}</span>
                    }
                    @if (certificateStatus()?.cloudAlias) {
                      <span><strong>Nome:</strong> {{ certificateStatus()?.cloudAlias }}</span>
                    }
                  </div>
                </div>
              } @else {
                <div class="cert-empty-box">
                  Informe seu CPF titular do certificado em nuvem para assinar seus documentos com <strong>{{ clinicProviderLabel() }}</strong>.
                </div>
              }

              <form (ngSubmit)="saveCloudCertificate()" class="profile-form cert-form">
                <div class="cert-fields-grid">
                  <label class="field">
                    CPF do Médico (Titular do Certificado) <span class="required">*</span>
                    <input
                      type="text"
                      name="cloudCpf"
                      [ngModel]="cloudCpf()"
                      (ngModelChange)="cloudCpf.set($event)"
                      placeholder="000.000.000-00"
                      maxlength="14"
                    />
                  </label>

                  <label class="field">
                    Nome / Identificação (opcional)
                    <input
                      type="text"
                      name="cloudAlias"
                      [ngModel]="cloudAlias()"
                      (ngModelChange)="cloudAlias.set($event)"
                      placeholder="Ex.: Dra. Helena Ramos"
                      maxlength="120"
                    />
                  </label>
                </div>

                @if (certificateError()) {
                  <div class="form-error">{{ certificateError() }}</div>
                }

                <div class="profile-actions cert-actions">
                  @if (certificateStatus()?.configured) {
                    <button
                      type="button"
                      class="button ghost"
                      [disabled]="removingCertificate()"
                      (click)="removeCertificate()"
                    >
                      {{ removingCertificate() ? 'Removendo...' : 'Remover Vínculo' }}
                    </button>
                  }
                  <button
                    type="submit"
                    class="button primary"
                    [disabled]="uploadingCertificate() || cloudCpf().trim().length < 11"
                  >
                    <app-icon name="check" [size]="16" />
                    {{ uploadingCertificate() ? 'Salvando...' : 'Salvar CPF em Nuvem' }}
                  </button>
                </div>
              </form>
            } @else {
              @if (certificateStatus()?.configured && certificateStatus()?.providerCode === 'A1_PFX') {
                <div class="cert-status-box" [class.is-expired]="certificateStatus()?.expired">
                  <div class="cert-status-head">
                    <strong>{{ certificateStatus()?.certificateCn }}</strong>
                    <span class="badge" [class.status-1]="!certificateStatus()?.expired" [class.status-err]="certificateStatus()?.expired">
                      {{ certificateStatus()?.expired ? 'Expirado' : 'Ativo (A1 PAdES)' }}
                    </span>
                  </div>
                  <div class="cert-meta-row">
                    @if (certificateStatus()?.issuerCn) {
                      <span><strong>Emissor:</strong> {{ certificateStatus()?.issuerCn }}</span>
                    }
                    @if (certificateStatus()?.validUntil) {
                      <span><strong>Válido até:</strong> {{ certificateStatus()?.validUntil | date:'dd/MM/yyyy' }}</span>
                    }
                    @if (certificateStatus()?.serialNumber) {
                      <span><strong>Série:</strong> <code>{{ certificateStatus()?.serialNumber }}</code></span>
                    }
                  </div>
                </div>
              } @else {
                <div class="cert-empty-box">
                  Nenhum certificado A1 cadastrado para o seu perfil. Envie seu arquivo <code>.pfx</code> ou <code>.p12</code> para assinar seus documentos.
                </div>
              }

              <form (ngSubmit)="uploadA1Certificate()" class="profile-form cert-form">
                <div class="cert-fields-grid">
                  <label class="field">
                    Arquivo do Certificado (.pfx ou .p12) <span class="required">*</span>
                    <input
                      type="file"
                      accept=".pfx,.p12,application/x-pkcs12"
                      (change)="onCertificateFileSelected($event)"
                    />
                  </label>

                  <label class="field">
                    Senha do Certificado <span class="required">*</span>
                    <input
                      type="password"
                      name="certificatePassword"
                      autocomplete="off"
                      [ngModel]="certificatePassword()"
                      (ngModelChange)="certificatePassword.set($event)"
                      placeholder="Senha do arquivo .pfx / .p12"
                    />
                  </label>
                </div>

                @if (certificateError()) {
                  <div class="form-error">{{ certificateError() }}</div>
                }

                <div class="profile-actions cert-actions">
                  @if (certificateStatus()?.configured) {
                    <button
                      type="button"
                      class="button ghost"
                      [disabled]="removingCertificate()"
                      (click)="removeCertificate()"
                    >
                      {{ removingCertificate() ? 'Removendo...' : 'Remover Certificado' }}
                    </button>
                  }
                  <button
                    type="submit"
                    class="button primary"
                    [disabled]="uploadingCertificate() || !selectedCertificateFile() || !certificatePassword()"
                  >
                    <app-icon name="check" [size]="16" />
                    {{ uploadingCertificate() ? 'Validando e Salvando...' : (certificateStatus()?.configured ? 'Substituir Certificado A1' : 'Cadastrar Certificado A1') }}
                  </button>
                </div>
              </form>
            }
          }
        </section>
      }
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
    .profile-card-wide {
      grid-column: 1 / -1;
    }
    .cert-status-box {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 10px;
      padding: 14px 16px;
      margin-bottom: 18px;
    }
    .cert-status-box.is-expired {
      background: #fef2f2;
      border-color: #fecaca;
    }
    .cert-status-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 6px;
    }
    .cert-meta-row {
      display: flex;
      gap: 16px;
      flex-wrap: wrap;
      font-size: 13px;
      color: var(--muted);
    }
    .cert-empty-box {
      background: #f8fafc;
      border: 1px dashed var(--line);
      border-radius: 10px;
      padding: 12px 14px;
      font-size: 13px;
      color: var(--muted);
      margin-bottom: 18px;
    }
    .cert-fields-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 16px;
    }
    .cert-actions {
      gap: 10px;
    }
    .cert-clinic-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      background: #f1f5f9;
      border-radius: 999px;
      font-size: 12px;
      color: var(--muted);
      margin-bottom: 14px;
    }
    .cert-clinic-pill strong {
      color: var(--ink);
    }
    .status-err {
      background: #fee2e2;
      color: #991b1b;
    }
  `]
})
export class ProfilePageComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly http = inject(HttpClient);

  readonly fullName = signal(this.auth.currentUser()?.name || '');
  readonly savingProfile = signal(false);
  readonly profileError = signal('');

  readonly currentPassword = signal('');
  readonly newPassword = signal('');
  readonly confirmPassword = signal('');
  readonly savingPassword = signal(false);
  readonly passwordError = signal('');

  readonly isDoctor = computed(() => this.auth.currentUser()?.role === 'DOCTOR');
  readonly loadingCertificate = signal(false);
  readonly certificateStatus = signal<ProfessionalCertificateStatusDto | null>(null);
  readonly selectedCertificateFile = signal<File | null>(null);
  readonly certificatePassword = signal('');
  readonly uploadingCertificate = signal(false);
  readonly removingCertificate = signal(false);
  readonly certificateError = signal('');
  readonly cloudCpf = signal('');
  readonly cloudAlias = signal('');

  readonly clinicProviderCode = computed(() =>
    (this.certificateStatus()?.clinicProviderCode || 'A1_PFX').toUpperCase()
  );
  readonly isClinicCloudMode = computed(() => this.isCloudProvider(this.clinicProviderCode()));
  readonly isClinicSandboxMode = computed(() => this.clinicProviderCode() === 'SANDBOX_PADES');
  readonly clinicProviderLabel = computed(() => {
    switch (this.clinicProviderCode()) {
      case 'VIDAAS': return 'Valid VIDaaS (Nuvem ICP-Brasil)';
      case 'BIRD_ID': return 'Soluti BirdID (Nuvem ICP-Brasil)';
      case 'SAFE_ID': return 'Safeweb SafeID (Nuvem ICP-Brasil)';
      case 'SANDBOX_PADES': return 'Sandbox PAdES (Homologação Local)';
      default: return 'Certificado A1 (.pfx / .p12)';
    }
  });

  ngOnInit(): void {
    if (this.isDoctor()) {
      this.loadCertificateStatus();
    }
  }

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

  loadCertificateStatus(): void {
    this.loadingCertificate.set(true);
    this.http.get<ProfessionalCertificateStatusDto>('/api/profile/certificate').subscribe({
      next: (res) => {
        this.loadingCertificate.set(false);
        this.certificateStatus.set(res);
        if (res.cloudAlias) {
          this.cloudAlias.set(res.cloudAlias);
        }
      },
      error: () => {
        this.loadingCertificate.set(false);
      }
    });
  }

  isCloudProvider(code?: string | null): boolean {
    const c = (code || '').toUpperCase();
    return c === 'VIDAAS' || c === 'BIRD_ID' || c === 'SAFE_ID';
  }

  saveCloudCertificate(): void {
    const cpfDigits = this.cloudCpf().replace(/\D/g, '');
    if (cpfDigits.length !== 11) {
      this.certificateError.set('Informe um CPF válido com 11 dígitos.');
      return;
    }
    this.certificateError.set('');
    this.uploadingCertificate.set(true);
    this.http.post<ProfessionalCertificateStatusDto>('/api/profile/certificate/cloud', {
      providerCode: this.clinicProviderCode(),
      cpf: cpfDigits,
      alias: this.cloudAlias().trim() || null
    }).subscribe({
      next: (res) => {
        this.uploadingCertificate.set(false);
        this.certificateStatus.set(res);
        this.toast.success('Identidade em nuvem vinculada com sucesso!');
      },
      error: (err) => {
        this.uploadingCertificate.set(false);
        const msg = err?.error?.detail || 'Não foi possível vincular o certificado em nuvem.';
        this.certificateError.set(msg);
        this.toast.error(msg);
      }
    });
  }

  onCertificateFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files.length > 0 ? input.files[0] : null;
    this.selectedCertificateFile.set(file);
    this.certificateError.set('');
  }

  uploadA1Certificate(): void {
    const file = this.selectedCertificateFile();
    const password = this.certificatePassword();
    if (!file || !password) {
      this.certificateError.set('Selecione o arquivo .pfx/.p12 e informe a senha do certificado.');
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    formData.append('password', password);

    this.certificateError.set('');
    this.uploadingCertificate.set(true);
    this.http.post<ProfessionalCertificateStatusDto>('/api/profile/certificate/a1', formData).subscribe({
      next: (res) => {
        this.uploadingCertificate.set(false);
        this.certificateStatus.set(res);
        this.selectedCertificateFile.set(null);
        this.certificatePassword.set('');
        this.toast.success('Certificado digital A1 cadastrado com sucesso!');
      },
      error: (err) => {
        this.uploadingCertificate.set(false);
        const msg = err?.error?.detail || 'Não foi possível validar o certificado A1.';
        this.certificateError.set(msg);
        this.toast.error(msg);
      }
    });
  }

  removeCertificate(): void {
    this.removingCertificate.set(true);
    this.certificateError.set('');
    this.http.delete('/api/profile/certificate').subscribe({
      next: () => {
        this.removingCertificate.set(false);
        this.certificateStatus.set({
          configured: false,
          expired: false,
          clinicProviderCode: this.clinicProviderCode()
        });
        this.toast.success('Certificado digital removido.');
      },
      error: (err) => {
        this.removingCertificate.set(false);
        const msg = err?.error?.detail || 'Não foi possível remover o certificado.';
        this.certificateError.set(msg);
        this.toast.error(msg);
      }
    });
  }
}
