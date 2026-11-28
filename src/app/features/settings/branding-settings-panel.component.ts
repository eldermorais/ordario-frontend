import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClinicContextService } from '../../core/context/clinic-context.service';
import { DialogService } from '../../core/services/dialog.service';
import { ToastService } from '../../core/services/toast.service';
import {
  DEFAULT_PRIMARY_COLOR,
  MIN_WCAG_AA_CONTRAST,
  TenantThemeService,
  calculateWhiteContrastRatio,
  deriveDarkColor,
  isAccessiblePrimaryColor
} from '../../core/theme/tenant-theme.service';
import { ClinicBrandingDto } from '../../models/clinic.models';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SettingsService } from './services/settings.service';

interface ColorPreset {
  name: string;
  hex: string;
}

const CLINICAL_PRESETS: ColorPreset[] = [
  { name: 'Verde Ordário', hex: '#17665b' },
  { name: 'Azul Médico', hex: '#1d4ed8' },
  { name: 'Petróleo Clínico', hex: '#0f766e' },
  { name: 'Índigo Saúde', hex: '#4338ca' },
  { name: 'Ameixa Care', hex: '#6d28d9' },
  { name: 'Grafite Executivo', hex: '#334155' }
];

@Component({
  selector: 'app-branding-settings-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="branding-panel">
      @if (isLoading()) {
        <div class="settings-card">
          <div class="patient-state" role="status">
            <div class="spinner"></div>
            <h2>Carregando identidade visual...</h2>
          </div>
        </div>
      } @else {
        <div class="branding-grid">
          <!-- Coluna Esquerda: Formulários -->
          <div class="branding-forms">
            <!-- Card 1: Marca e Link de Acesso -->
            <section class="settings-card">
              <div class="card-header-row" style="margin-bottom: 18px;">
                <div>
                  <h2>Marca e Endereço de Acesso</h2>
                  <p class="section-desc">Personalize o nome exibido no sistema, e-mails, receituários e tela de login.</p>
                </div>
              </div>

              <div class="form-row">
                <label class="field">
                  Nome de Exibição (Marca)
                  <input
                    type="text"
                    name="brandName"
                    maxlength="120"
                    placeholder="Ex.: Clínica Vida Prime"
                    [ngModel]="brandName()"
                    (ngModelChange)="brandName.set($event)"
                  />
                </label>

                <label class="field">
                  Subtítulo Institucional
                  <input
                    type="text"
                    name="brandSubtitle"
                    maxlength="160"
                    placeholder="Ex.: Saúde Integrada"
                    [ngModel]="brandSubtitle()"
                    (ngModelChange)="brandSubtitle.set($event)"
                  />
                </label>
              </div>

              <label class="field" style="margin-bottom: 12px;">
                Identificador na URL (Slug)
                <input
                  type="text"
                  name="slug"
                  maxlength="80"
                  placeholder="ex.: clinica-vida-prime"
                  [ngModel]="slug()"
                  (ngModelChange)="slug.set($event)"
                />
                <span class="help" style="margin-top: 6px;">Use apenas letras minúsculas, números e hífens.</span>
              </label>

              <div class="slug-preview-box">
                <span class="slug-preview-url">{{ loginLinkPreview() }}</span>
                <button type="button" class="button compact" (click)="copyLoginLink()">
                  Copiar link
                </button>
              </div>

              <label class="check-field" style="margin-top: 18px;">
                <input type="checkbox" name="showPoweredBy" [ngModel]="showPoweredBy()" (ngModelChange)="showPoweredBy.set($event)" />
                <span>
                  Exibir assinatura discreta "Powered by Ordário" no rodapé da barra lateral
                </span>
              </label>
            </section>

            <!-- Card 2: Logotipo e Ícone -->
            <section class="settings-card">
              <div class="card-header-row" style="margin-bottom: 18px;">
                <div>
                  <h2>Logotipo e Ícone (Favicon)</h2>
                  <p class="section-desc">Formatos aceitos: PNG, JPG ou WEBP (e ICO para ícone), até 2 MB.</p>
                </div>
              </div>

              <div class="asset-upload-grid">
                <!-- Logo Principal -->
                <div class="asset-box">
                  <strong class="asset-title">Logotipo Principal</strong>
                  <p class="asset-desc">Exibido na barra lateral, tela de login e cabeçalho dos documentos A4.</p>
                  <div class="asset-preview-stage">
                    @if (currentBranding()?.logoUrl; as logoUrl) {
                      <img [src]="logoUrl" alt="Logo da clínica" class="asset-preview-logo" />
                    } @else {
                      <span class="asset-placeholder">Sem logotipo customizado</span>
                    }
                  </div>
                  <div class="asset-actions">
                    <label class="button compact" [class.disabled]="isUploadingLogo()">
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        hidden
                        (change)="onLogoSelected($event)"
                        [disabled]="isUploadingLogo()"
                      />
                      {{ isUploadingLogo() ? 'Enviando...' : 'Enviar Logo' }}
                    </label>
                    @if (currentBranding()?.logoUrl) {
                      <button type="button" class="button compact danger" (click)="removeLogo()" [disabled]="isUploadingLogo()">
                        Remover
                      </button>
                    }
                  </div>
                </div>

                <!-- Ícone / Favicon -->
                <div class="asset-box">
                  <strong class="asset-title">Ícone / Favicon</strong>
                  <p class="asset-desc">Exibido na aba do navegador e como emblema reduzido na barra lateral.</p>
                  <div class="asset-preview-stage">
                    @if (currentBranding()?.iconUrl; as iconUrl) {
                      <img [src]="iconUrl" alt="Ícone da clínica" class="asset-preview-icon" />
                    } @else {
                      <span class="asset-placeholder">Ícone padrão Ordário</span>
                    }
                  </div>
                  <div class="asset-actions">
                    <label class="button compact" [class.disabled]="isUploadingIcon()">
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/x-icon,.ico"
                        hidden
                        (change)="onIconSelected($event)"
                        [disabled]="isUploadingIcon()"
                      />
                      {{ isUploadingIcon() ? 'Enviando...' : 'Enviar Ícone' }}
                    </label>
                    @if (currentBranding()?.iconUrl) {
                      <button type="button" class="button compact danger" (click)="removeIcon()" [disabled]="isUploadingIcon()">
                        Remover
                      </button>
                    }
                  </div>
                </div>
              </div>
            </section>

            <!-- Card 3: Paleta de Cores -->
            <section class="settings-card">
              <div class="card-header-row" style="margin-bottom: 18px;">
                <div>
                  <h2>Cor Principal do Sistema</h2>
                  <p class="section-desc">Aplicada nos botões primários, abas ativas, links e cabeçalhos de e-mail.</p>
                </div>
              </div>

              <div class="preset-swatches">
                @for (preset of presets; track preset.hex) {
                  <button
                    type="button"
                    class="preset-chip"
                    [class.selected]="primaryColor().toLowerCase() === preset.hex"
                    (click)="selectPreset(preset.hex)"
                  >
                    <span class="swatch-dot" [style.background]="preset.hex"></span>
                    <span>{{ preset.name }}</span>
                  </button>
                }
              </div>

              <div class="color-picker-row">
                <label class="field" style="margin-bottom: 0; flex: 1;">
                  Cor Personalizada (Hexadecimal)
                  <div class="color-input-group">
                    <input
                      type="color"
                      aria-label="Seletor visual de cor"
                      [ngModel]="validPickerHex()"
                      (ngModelChange)="onColorChange($event)"
                      class="native-color-input"
                    />
                    <input
                      type="text"
                      name="primaryColor"
                      maxlength="7"
                      placeholder="#17665b"
                      [ngModel]="primaryColor()"
                      (ngModelChange)="onColorChange($event)"
                    />
                  </div>
                </label>

                <div class="contrast-badge" [class.invalid]="!isColorAccessible()">
                  <app-icon [name]="isColorAccessible() ? 'check' : 'alert'" [size]="16" />
                  <div>
                    <strong>Contraste WCAG AA: {{ contrastRatio() }}:1</strong>
                    <small>{{ isColorAccessible() ? 'Legibilidade aprovada' : 'Tom muito claro (mín. 4.5:1)' }}</small>
                  </div>
                </div>
              </div>

              <div class="branding-footer-actions">
                <button type="button" class="button" (click)="confirmReset()" [disabled]="isSaving()">
                  Restaurar padrão Ordário
                </button>
                <button
                  type="button"
                  class="button primary"
                  (click)="saveBranding()"
                  [disabled]="isSaving() || !isColorAccessible()"
                >
                  {{ isSaving() ? 'Salvando...' : 'Salvar Identidade Visual' }}
                </button>
              </div>
            </section>
          </div>

          <!-- Coluna Direita: Live Preview -->
          <aside class="branding-preview-col">
            <section class="settings-card preview-sticky">
              <div style="margin-bottom: 16px;">
                <span class="eyebrow">PRÉVIA AO VIVO</span>
                <h2 style="margin: 4px 0 0;">Visualização do Sistema</h2>
                <p class="section-desc">Veja como sua equipe e pacientes verão a marca.</p>
              </div>

              <div class="live-shell-preview">
                <div class="live-sidebar">
                  <div class="live-brand">
                    @if (currentBranding()?.logoUrl; as logo) {
                      <img [src]="logo" alt="Preview Logo" style="max-height: 20px; max-width: 96px; object-fit: contain;" />
                    } @else {
                      <span class="live-brandmark" [style.background]="previewPrimary()">+</span>
                      <strong [style.color]="previewPrimary()">{{ brandName() || 'Ordário' }}</strong>
                    }
                  </div>
                  <div class="live-nav-active" [style.color]="previewPrimary()" [style.background]="previewSoftSurface()">
                    Agenda
                  </div>
                  <div class="live-nav-item">Pacientes</div>
                  <div class="live-nav-item">Documentos</div>
                </div>

                <div class="live-main">
                  <div class="live-topbar">
                    <strong>{{ brandName() || 'Ordário' }}</strong>
                    <span class="live-pill" [style.background]="previewPrimary()">Unidade Matriz</span>
                  </div>
                  <div class="live-a4-card">
                    <div class="live-a4-header" [style.border-bottom-color]="previewPrimary()">
                      @if (currentBranding()?.logoUrl; as logo) {
                        <img [src]="logo" alt="A4 Logo" style="max-height: 22px; max-width: 72px; object-fit: contain;" />
                      }
                      <div>
                        <small>{{ brandName() || 'Ordário' }}</small>
                        <strong>Receituário Médico</strong>
                      </div>
                    </div>
                    <div class="live-a4-lines">
                      <span></span>
                      <span></span>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </aside>
        </div>
      }
    </div>
  `,
  styles: [`
    .branding-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(300px, 0.9fr);
      gap: 22px;
      align-items: start;
    }
    .branding-forms {
      display: flex;
      flex-direction: column;
      gap: 20px;
      min-width: 0;
    }
    .branding-preview-col {
      min-width: 0;
    }
    .preview-sticky {
      position: sticky;
      top: 102px;
    }
    .slug-preview-box {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 14px;
      background: #f8faf8;
      border: 1px solid var(--line);
      border-radius: 8px;
      font-size: 13px;
    }
    .slug-preview-url {
      font-family: monospace;
      color: var(--ink);
      overflow-wrap: anywhere;
    }
    .asset-upload-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
    .asset-box {
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 16px;
      background: #fafcfa;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .asset-title {
      font-size: 14px;
      color: var(--ink);
    }
    .asset-desc {
      margin: 0;
      font-size: 12px;
      color: var(--muted);
      line-height: 1.5;
    }
    .asset-preview-stage {
      height: 76px;
      background: #fff;
      border: 1px dashed #cbd7d0;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 8px;
    }
    .asset-preview-logo {
      max-height: 54px;
      max-width: 180px;
      object-fit: contain;
    }
    .asset-preview-icon {
      width: 40px;
      height: 40px;
      object-fit: contain;
      border-radius: 8px;
    }
    .asset-placeholder {
      font-size: 12px;
      color: var(--muted);
    }
    .asset-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: auto;
    }
    .preset-swatches {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 18px;
    }
    .preset-chip {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border: 1px solid var(--line);
      background: #fff;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 500;
      min-height: 40px;
    }
    .preset-chip.selected {
      border-color: var(--primary);
      background: var(--bg-hover);
      font-weight: 600;
    }
    .swatch-dot {
      width: 16px;
      height: 16px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .color-picker-row {
      display: flex;
      gap: 16px;
      align-items: flex-end;
      flex-wrap: wrap;
    }
    .color-input-group {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-top: 9px;
    }
    .color-input-group input[type="text"] {
      margin-top: 0;
    }
    .native-color-input {
      width: 48px !important;
      height: 44px;
      padding: 4px !important;
      margin-top: 0 !important;
      cursor: pointer;
    }
    .contrast-badge {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 14px;
      border-radius: 8px;
      background: #eaf6f1;
      border: 1px solid #cce3d8;
      color: #17665b;
      min-height: 44px;
    }
    .contrast-badge.invalid {
      background: #fbeaea;
      border-color: #e7cbcb;
      color: #9a3030;
    }
    .contrast-badge strong {
      display: block;
      font-size: 13px;
    }
    .contrast-badge small {
      display: block;
      font-size: 11px;
    }
    .branding-footer-actions {
      display: flex;
      justify-content: flex-end;
      gap: 12px;
      margin-top: 24px;
      padding-top: 20px;
      border-top: 1px solid var(--line);
      flex-wrap: wrap;
    }
    .live-shell-preview {
      display: grid;
      grid-template-columns: 118px minmax(0, 1fr);
      border: 1px solid var(--line);
      border-radius: 10px;
      overflow: hidden;
      background: #f5f7f6;
      min-height: 220px;
    }
    .live-sidebar {
      background: #fff;
      border-right: 1px solid var(--line);
      padding: 12px 8px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .live-brand {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      margin-bottom: 10px;
      padding: 0 4px;
    }
    .live-brandmark {
      width: 20px;
      height: 20px;
      border-radius: 6px;
      color: #fff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      flex-shrink: 0;
    }
    .live-nav-active, .live-nav-item {
      padding: 6px 8px;
      border-radius: 6px;
      font-size: 11px;
    }
    .live-nav-active {
      font-weight: 700;
    }
    .live-nav-item {
      color: var(--muted);
    }
    .live-main {
      display: flex;
      flex-direction: column;
    }
    .live-topbar {
      background: #fff;
      border-bottom: 1px solid var(--line);
      padding: 10px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11px;
      gap: 8px;
    }
    .live-pill {
      color: #fff;
      padding: 3px 8px;
      border-radius: 99px;
      font-size: 10px;
      font-weight: 600;
      white-space: nowrap;
    }
    .live-a4-card {
      margin: 12px;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: 6px;
      padding: 12px;
      flex: 1;
    }
    .live-a4-header {
      display: flex;
      align-items: center;
      gap: 8px;
      padding-bottom: 8px;
      border-bottom: 2px solid var(--primary);
      margin-bottom: 10px;
    }
    .live-a4-header small {
      display: block;
      font-size: 9px;
      color: var(--muted);
      text-transform: uppercase;
    }
    .live-a4-header strong {
      font-size: 12px;
    }
    .live-a4-lines span {
      display: block;
      height: 8px;
      background: #edf2ef;
      border-radius: 4px;
      margin-bottom: 6px;
    }
    .live-a4-lines span:last-child {
      width: 65%;
    }
    @media (max-width: 1050px) {
      .branding-grid {
        grid-template-columns: 1fr;
      }
      .preview-sticky {
        position: static;
      }
    }
    @media (max-width: 650px) {
      .asset-upload-grid {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class BrandingSettingsPanelComponent implements OnInit {
  private readonly settingsService = inject(SettingsService);
  private readonly clinicContext = inject(ClinicContextService);
  private readonly tenantTheme = inject(TenantThemeService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);

  readonly presets = CLINICAL_PRESETS;
  readonly isLoading = signal<boolean>(true);
  readonly isSaving = signal<boolean>(false);
  readonly isUploadingLogo = signal<boolean>(false);
  readonly isUploadingIcon = signal<boolean>(false);
  readonly currentBranding = signal<ClinicBrandingDto | null>(null);

  readonly brandName = signal<string>('');
  readonly brandSubtitle = signal<string>('');
  readonly slug = signal<string>('');
  readonly primaryColor = signal<string>(DEFAULT_PRIMARY_COLOR);
  readonly showPoweredBy = signal<boolean>(true);

  readonly contrastRatio = computed(() => calculateWhiteContrastRatio(this.primaryColor()));
  readonly isColorAccessible = computed(() => isAccessiblePrimaryColor(this.primaryColor()));

  ngOnInit(): void {
    this.loadBranding();
  }

  loadBranding(): void {
    this.isLoading.set(true);
    this.settingsService.getBranding().subscribe({
      next: (dto) => {
        this.applyDtoToForm(dto);
        this.isLoading.set(false);
      },
      error: () => {
        this.toast.error('Não foi possível carregar a identidade visual.');
        this.isLoading.set(false);
      }
    });
  }

  selectPreset(hex: string): void {
    this.primaryColor.set(hex);
  }

  onColorChange(hex: string): void {
    this.primaryColor.set(hex);
  }

  validPickerHex(): string {
    return /^#[0-9a-fA-F]{6}$/.test(this.primaryColor()) ? this.primaryColor() : DEFAULT_PRIMARY_COLOR;
  }

  previewPrimary(): string {
    return this.isColorAccessible() ? this.primaryColor() : DEFAULT_PRIMARY_COLOR;
  }

  previewSoftSurface(): string {
    const hex = this.previewPrimary();
    const dark = deriveDarkColor(hex);
    return dark ? `${hex}18` : '#eaf3ee';
  }

  loginLinkPreview(): string {
    const cleanSlug = (this.slug() || 'sua-clinica').trim().toLowerCase();
    const origin = typeof window !== 'undefined' && window.location ? window.location.origin : 'https://ordario.com.br';
    return `${origin}/login?clinic=${cleanSlug}`;
  }

  copyLoginLink(): void {
    const url = this.loginLinkPreview();
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        this.toast.success('Link de acesso copiado para a área de transferência.');
      }).catch(() => {
        this.toast.info(url);
      });
    } else {
      this.toast.info(url);
    }
  }

  saveBranding(): void {
    if (!this.isColorAccessible()) {
      this.toast.warning(`Escolha uma cor com contraste mínimo WCAG AA (${MIN_WCAG_AA_CONTRAST}:1).`);
      return;
    }

    this.isSaving.set(true);
    this.settingsService.updateBranding({
      slug: this.slug().trim(),
      brandName: this.brandName().trim(),
      brandSubtitle: this.brandSubtitle().trim(),
      primaryColor: this.primaryColor().trim().toLowerCase(),
      showPoweredBy: this.showPoweredBy()
    }).subscribe({
      next: (dto) => {
        this.applyDtoToForm(dto);
        this.clinicContext.updateClinicBranding(dto);
        this.isSaving.set(false);
        this.toast.success('Identidade visual atualizada com sucesso.');
      },
      error: (err) => {
        this.isSaving.set(false);
        this.toast.error(err?.error?.detail || 'Erro ao salvar identidade visual.');
      }
    });
  }

  onLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.isUploadingLogo.set(true);
    this.settingsService.uploadBrandingLogo(file).subscribe({
      next: (dto) => {
        this.applyDtoToForm(dto);
        this.clinicContext.updateClinicBranding(dto);
        this.isUploadingLogo.set(false);
        this.toast.success('Logotipo atualizado com sucesso.');
      },
      error: (err) => {
        this.isUploadingLogo.set(false);
        this.toast.error(err?.error?.detail || 'Falha ao enviar logotipo.');
      }
    });
  }

  removeLogo(): void {
    this.isUploadingLogo.set(true);
    this.settingsService.deleteBrandingLogo().subscribe({
      next: (dto) => {
        this.applyDtoToForm(dto);
        this.clinicContext.updateClinicBranding(dto);
        this.isUploadingLogo.set(false);
        this.toast.success('Logotipo removido.');
      },
      error: () => {
        this.isUploadingLogo.set(false);
        this.toast.error('Falha ao remover logotipo.');
      }
    });
  }

  onIconSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.isUploadingIcon.set(true);
    this.settingsService.uploadBrandingIcon(file).subscribe({
      next: (dto) => {
        this.applyDtoToForm(dto);
        this.clinicContext.updateClinicBranding(dto);
        this.isUploadingIcon.set(false);
        this.toast.success('Ícone atualizado com sucesso.');
      },
      error: (err) => {
        this.isUploadingIcon.set(false);
        this.toast.error(err?.error?.detail || 'Falha ao enviar ícone.');
      }
    });
  }

  removeIcon(): void {
    this.isUploadingIcon.set(true);
    this.settingsService.deleteBrandingIcon().subscribe({
      next: (dto) => {
        this.applyDtoToForm(dto);
        this.clinicContext.updateClinicBranding(dto);
        this.isUploadingIcon.set(false);
        this.toast.success('Ícone removido.');
      },
      error: () => {
        this.isUploadingIcon.set(false);
        this.toast.error('Falha ao remover ícone.');
      }
    });
  }

  async confirmReset(): Promise<void> {
    const confirmed = await this.dialog.confirm({
      title: 'Restaurar padrão Ordário?',
      message: 'Isso removerá logotipo, ícone e cor personalizada, voltando ao visual padrão do Ordário.',
      confirmText: 'Restaurar padrão',
      cancelText: 'Cancelar',
      danger: true
    });
    if (!confirmed) return;

    this.isSaving.set(true);
    this.settingsService.resetBranding().subscribe({
      next: (dto) => {
        this.applyDtoToForm(dto);
        this.clinicContext.updateClinicBranding(dto);
        this.isSaving.set(false);
        this.toast.success('Identidade visual restaurada para o padrão Ordário.');
      },
      error: () => {
        this.isSaving.set(false);
        this.toast.error('Erro ao restaurar identidade visual.');
      }
    });
  }

  private applyDtoToForm(dto: ClinicBrandingDto): void {
    this.currentBranding.set(dto);
    this.brandName.set(dto.brandName || '');
    this.brandSubtitle.set(dto.brandSubtitle || '');
    this.slug.set(dto.slug || '');
    this.primaryColor.set(dto.primaryColor || DEFAULT_PRIMARY_COLOR);
    this.showPoweredBy.set(dto.showPoweredBy ?? true);
    this.tenantTheme.applyBranding(dto);
  }
}
