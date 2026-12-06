import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { ClinicContextService } from '../../../core/context/clinic-context.service';
import { ToastService } from '../../../core/services/toast.service';
import { DEFAULT_PRIMARY_COLOR } from '../../../core/theme/tenant-theme.service';
import { LoginResponseDto } from '../../../models/auth.models';
import { IconComponent } from '../../../shared/components/icon/icon.component';

interface ColorPreset {
  name: string;
  hex: string;
}

const ONBOARDING_PRESETS: ColorPreset[] = [
  { name: 'Verde Ordário', hex: '#17665b' },
  { name: 'Azul Médico', hex: '#1d4ed8' },
  { name: 'Petróleo', hex: '#0f766e' },
  { name: 'Índigo', hex: '#4338ca' },
  { name: 'Ameixa', hex: '#6d28d9' },
  { name: 'Grafite', hex: '#334155' }
];

@Component({
  selector: 'app-clinic-onboarding',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, IconComponent],
  template: `
    <div class="onboarding-wrapper">
      <div class="onboarding-card">
        <div class="onboarding-header">
          <div class="brand-badge" [style.background]="primaryColor()">
            <app-icon name="plus" [size]="24" />
          </div>
          <h1>Crie sua conta no Ordário</h1>
          <p>Teste grátis por 14 dias com agenda, prontuário eletrônico, receitas e financeiro integrados.</p>
        </div>

        <!-- Stepper -->
        <div class="stepper" role="tablist" aria-label="Etapas do cadastro">
          <div class="step-item" [class.active]="step() === 1" [class.done]="step() > 1">
            <span class="step-num">1</span>
            <span>Clínica</span>
          </div>
          <div class="step-line"></div>
          <div class="step-item" [class.active]="step() === 2" [class.done]="step() > 2">
            <span class="step-num">2</span>
            <span>Unidade & Cor</span>
          </div>
          <div class="step-line"></div>
          <div class="step-item" [class.active]="step() === 3">
            <span class="step-num">3</span>
            <span>Administrador</span>
          </div>
        </div>

        @if (errorMessage()) {
          <div class="form-error" role="alert" style="margin-bottom: 18px;">
            {{ errorMessage() }}
          </div>
        }

        <!-- PASSO 1: DADOS DA CLÍNICA -->
        @if (step() === 1) {
          <div class="step-body">
            <label class="field">
              Nome da Clínica <span class="required">*</span>
              <input
                type="text"
                name="clinicName"
                maxlength="150"
                placeholder="Ex.: Clínica Saúde Plena"
                [ngModel]="clinicName()"
                (ngModelChange)="onClinicNameChange($event)"
              />
            </label>

            <div class="form-row">
              <label class="field">
                Razão Social
                <input
                  type="text"
                  name="legalName"
                  maxlength="150"
                  placeholder="Opcional"
                  [ngModel]="legalName()"
                  (ngModelChange)="legalName.set($event)"
                />
              </label>

              <label class="field">
                CNPJ
                <input
                  type="text"
                  name="cnpj"
                  maxlength="18"
                  placeholder="00.000.000/0001-00"
                  [ngModel]="cnpj()"
                  (ngModelChange)="cnpj.set($event)"
                />
              </label>
            </div>

            <div class="form-row">
              <label class="field">
                Telefone / WhatsApp
                <input
                  type="text"
                  name="phone"
                  maxlength="20"
                  placeholder="(11) 99999-9999"
                  [ngModel]="phone()"
                  (ngModelChange)="phone.set($event)"
                />
              </label>

              <label class="field">
                Identificador na URL (Slug) <span class="required">*</span>
                <input
                  type="text"
                  name="slug"
                  maxlength="80"
                  placeholder="clinica-saude-plena"
                  [ngModel]="slug()"
                  (ngModelChange)="onSlugChange($event)"
                />
              </label>
            </div>

            @if (slugStatusMessage()) {
              <p class="availability-hint" [class.invalid]="slugAvailable() === false">
                {{ slugStatusMessage() }}
              </p>
            }

            <div class="step-actions">
              <a routerLink="/login" class="button">Já tenho conta</a>
              <button
                type="button"
                class="button primary"
                [style.background]="primaryColor()"
                [style.border-color]="primaryColor()"
                (click)="goToStep2()"
              >
                Continuar
              </button>
            </div>
          </div>
        }

        <!-- PASSO 2: UNIDADE E IDENTIDADE VISUAL -->
        @if (step() === 2) {
          <div class="step-body">
            <label class="field">
              Nome da Unidade Inicial
              <input
                type="text"
                name="unitName"
                maxlength="120"
                placeholder="Unidade Matriz"
                [ngModel]="unitName()"
                (ngModelChange)="unitName.set($event)"
              />
              <span class="help" style="margin-top: 6px;">Você poderá adicionar outras filiais depois em Configurações.</span>
            </label>

            <div class="field">
              <span>Cor Principal da Marca</span>
              <div class="preset-grid">
                @for (preset of presets; track preset.hex) {
                  <button
                    type="button"
                    class="preset-chip"
                    [class.selected]="primaryColor() === preset.hex"
                    (click)="primaryColor.set(preset.hex)"
                  >
                    <span class="swatch-dot" [style.background]="preset.hex"></span>
                    <span>{{ preset.name }}</span>
                  </button>
                }
              </div>
            </div>

            <label class="check-field" style="margin-top: 8px;">
              <input
                type="checkbox"
                name="seedInitialCatalog"
                [ngModel]="seedInitialCatalog()"
                (ngModelChange)="seedInitialCatalog.set($event)"
              />
              <span>Criar especialidades, procedimentos (Consulta/Retorno) e categorias financeiras iniciais automaticamente</span>
            </label>

            <div class="step-actions">
              <button type="button" class="button" (click)="step.set(1)">Voltar</button>
              <button
                type="button"
                class="button primary"
                [style.background]="primaryColor()"
                [style.border-color]="primaryColor()"
                (click)="step.set(3)"
              >
                Continuar
              </button>
            </div>
          </div>
        }

        <!-- PASSO 3: CONTA DO ADMINISTRADOR -->
        @if (step() === 3) {
          <div class="step-body">
            <label class="field">
              Nome do Administrador <span class="required">*</span>
              <input
                type="text"
                name="adminName"
                maxlength="150"
                placeholder="Seu nome completo"
                [ngModel]="adminName()"
                (ngModelChange)="adminName.set($event)"
              />
            </label>

            <label class="field">
              E-mail Corporativo <span class="required">*</span>
              <input
                type="email"
                name="adminEmail"
                maxlength="150"
                placeholder="voce@suaclinica.com.br"
                [ngModel]="adminEmail()"
                (ngModelChange)="onEmailChange($event)"
              />
            </label>

            @if (emailStatusMessage()) {
              <p class="availability-hint" [class.invalid]="emailAvailable() === false">
                {{ emailStatusMessage() }}
              </p>
            }

            <div class="form-row">
              <label class="field">
                Senha <span class="required">*</span>
                <input
                  type="password"
                  name="adminPassword"
                  placeholder="Mínimo 8 caracteres"
                  [ngModel]="adminPassword()"
                  (ngModelChange)="adminPassword.set($event)"
                />
              </label>

              <label class="field">
                Confirmar Senha <span class="required">*</span>
                <input
                  type="password"
                  name="confirmPassword"
                  placeholder="Repita a senha"
                  [ngModel]="confirmPassword()"
                  (ngModelChange)="confirmPassword.set($event)"
                />
              </label>
            </div>

            <label class="check-field" style="margin-top: 6px;">
              <input
                type="checkbox"
                name="acceptedTerms"
                [ngModel]="acceptedTerms()"
                (ngModelChange)="acceptedTerms.set($event)"
              />
              <span>
                Declaro estar ciente dos Termos de Uso e Política de Privacidade (LGPD) do Ordário.
              </span>
            </label>

            <div class="step-actions">
              <button type="button" class="button" (click)="step.set(2)" [disabled]="isSubmitting()">Voltar</button>
              <button
                type="button"
                class="button primary"
                [style.background]="primaryColor()"
                [style.border-color]="primaryColor()"
                [disabled]="isSubmitting()"
                (click)="submit()"
              >
                {{ isSubmitting() ? 'Criando clínica...' : 'Concluir Cadastro e Entrar' }}
              </button>
            </div>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .onboarding-wrapper {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--bg);
      padding: 24px 16px;
    }
    .onboarding-card {
      background: #fff;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      box-shadow: 0 4px 20px #123c1e08;
      width: 100%;
      max-width: 560px;
      padding: 34px 32px;
    }
    .onboarding-header {
      text-align: center;
      margin-bottom: 24px;
    }
    .brand-badge {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      color: #fff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 14px;
    }
    .onboarding-header h1 {
      font-size: 24px;
      margin: 0;
      color: var(--ink);
    }
    .onboarding-header p {
      font-size: 13px;
      color: var(--muted);
      margin: 8px 0 0;
      line-height: 1.5;
    }
    .stepper {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 24px;
      padding: 12px 14px;
      background: #f8faf8;
      border: 1px solid var(--line);
      border-radius: 10px;
    }
    .step-item {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      font-weight: 600;
      color: var(--muted);
    }
    .step-item.active, .step-item.done {
      color: var(--ink);
    }
    .step-num {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: #e2e9e6;
      color: var(--ink);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
    }
    .step-item.active .step-num {
      background: var(--primary);
      color: #fff;
    }
    .step-item.done .step-num {
      background: #287158;
      color: #fff;
    }
    .step-line {
      flex: 1;
      height: 1px;
      background: var(--line);
    }
    .preset-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
      margin-top: 10px;
    }
    .preset-chip {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 9px 10px;
      border: 1px solid var(--line);
      background: #fff;
      border-radius: 8px;
      font-size: 13px;
      min-height: 44px;
    }
    .preset-chip.selected {
      border-color: var(--primary);
      background: #f2f8f5;
      font-weight: 600;
    }
    .swatch-dot {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .availability-hint {
      font-size: 12px;
      margin: -8px 0 16px;
      color: #287158;
    }
    .availability-hint.invalid {
      color: #a43636;
    }
    .step-actions {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      margin-top: 24px;
      padding-top: 18px;
      border-top: 1px solid var(--line);
    }
    .step-actions .button {
      min-height: 44px;
      text-decoration: none;
    }
    @media (max-width: 600px) {
      .onboarding-card {
        padding: 24px 18px;
      }
      .form-row, .preset-grid {
        grid-template-columns: 1fr;
      }
      .step-item span:last-child {
        display: none;
      }
    }
  `]
})
export class ClinicOnboardingComponent {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly clinicContext = inject(ClinicContextService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly presets = ONBOARDING_PRESETS;
  readonly step = signal<1 | 2 | 3>(1);
  readonly isSubmitting = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  readonly clinicName = signal<string>('');
  readonly legalName = signal<string>('');
  readonly cnpj = signal<string>('');
  readonly phone = signal<string>('');
  readonly slug = signal<string>('');
  readonly slugEditedManually = signal<boolean>(false);
  readonly slugAvailable = signal<boolean | null>(null);

  readonly unitName = signal<string>('Unidade Matriz');
  readonly primaryColor = signal<string>(DEFAULT_PRIMARY_COLOR);
  readonly seedInitialCatalog = signal<boolean>(true);

  readonly adminName = signal<string>('');
  readonly adminEmail = signal<string>('');
  readonly emailAvailable = signal<boolean | null>(null);
  readonly adminPassword = signal<string>('');
  readonly confirmPassword = signal<string>('');
  readonly acceptedTerms = signal<boolean>(false);

  readonly slugStatusMessage = computed(() => {
    const av = this.slugAvailable();
    if (av === true) return `Endereço disponível: /login?clinic=${this.slug()}`;
    if (av === false) return 'Este identificador já está em uso ou é inválido.';
    return '';
  });

  readonly emailStatusMessage = computed(() => {
    const av = this.emailAvailable();
    if (av === true) return 'E-mail disponível para cadastro.';
    if (av === false) return 'Este e-mail já está cadastrado na plataforma.';
    return '';
  });

  onClinicNameChange(name: string): void {
    this.clinicName.set(name);
    if (!this.slugEditedManually()) {
      const generated = this.toSlug(name);
      this.slug.set(generated);
      if (generated.length >= 3) {
        this.checkSlugAvailability(generated);
      } else {
        this.slugAvailable.set(null);
      }
    }
  }

  onSlugChange(raw: string): void {
    this.slugEditedManually.set(true);
    const normalized = this.toSlug(raw);
    this.slug.set(normalized);
    if (normalized.length >= 3) {
      this.checkSlugAvailability(normalized);
    } else {
      this.slugAvailable.set(null);
    }
  }

  onEmailChange(email: string): void {
    this.adminEmail.set(email);
    const trimmed = email.trim();
    if (trimmed.includes('@') && trimmed.includes('.')) {
      this.http.get<{ available: boolean }>('/api/public/onboarding/check-email', {
        params: { email: trimmed }
      }).subscribe({
        next: (res) => this.emailAvailable.set(res.available),
        error: () => this.emailAvailable.set(null)
      });
    } else {
      this.emailAvailable.set(null);
    }
  }

  goToStep2(): void {
    this.errorMessage.set(null);
    if (!this.clinicName().trim()) {
      this.errorMessage.set('Informe o nome da clínica para continuar.');
      return;
    }
    if (this.slug().trim().length < 3) {
      this.errorMessage.set('Informe um identificador (slug) com pelo menos 3 caracteres.');
      return;
    }
    if (this.slugAvailable() === false) {
      this.errorMessage.set('Escolha outro identificador (slug) disponível.');
      return;
    }
    this.step.set(2);
  }

  submit(): void {
    this.errorMessage.set(null);
    if (!this.adminName().trim()) {
      this.errorMessage.set('Informe o nome do administrador.');
      return;
    }
    if (!this.adminEmail().trim() || !this.adminEmail().includes('@')) {
      this.errorMessage.set('Informe um e-mail corporativo válido.');
      return;
    }
    if (this.adminPassword().length < 8) {
      this.errorMessage.set('A senha deve ter no mínimo 8 caracteres.');
      return;
    }
    if (this.adminPassword() !== this.confirmPassword()) {
      this.errorMessage.set('As senhas digitadas não coincidem.');
      return;
    }
    if (!this.acceptedTerms()) {
      this.errorMessage.set('Aceite os termos de uso para criar sua clínica.');
      return;
    }

    this.isSubmitting.set(true);
    this.http.post<LoginResponseDto>('/api/public/onboarding/register', {
      clinicName: this.clinicName().trim(),
      legalName: this.legalName().trim() || null,
      cnpj: this.cnpj().trim() || null,
      phone: this.phone().trim() || null,
      slug: this.slug().trim(),
      unitName: this.unitName().trim() || 'Unidade Matriz',
      primaryColor: this.primaryColor(),
      adminName: this.adminName().trim(),
      adminEmail: this.adminEmail().trim(),
      adminPassword: this.adminPassword(),
      acceptedTerms: true,
      seedInitialCatalog: this.seedInitialCatalog()
    }).subscribe({
      next: (res) => {
        this.auth.completeSession(res);
        this.clinicContext.loadContext().subscribe();
        this.isSubmitting.set(false);
        this.toast.success('Clínica criada com sucesso! Seu período de teste de 14 dias começou.');
        this.router.navigate(['/configuracoes']);
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.errorMessage.set(err?.error?.detail || 'Não foi possível concluir o cadastro. Verifique os dados.');
      }
    });
  }

  private checkSlugAvailability(slugValue: string): void {
    this.http.get<{ available: boolean }>('/api/public/onboarding/check-slug', {
      params: { slug: slugValue }
    }).subscribe({
      next: (res) => this.slugAvailable.set(res.available),
      error: () => this.slugAvailable.set(null)
    });
  }

  private toSlug(raw: string): string {
    return (raw || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
}
