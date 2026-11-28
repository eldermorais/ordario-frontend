import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { DocumentsService } from './services/documents.service';
import { PublicDocumentVerificationDto } from '../../models/document.models';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-public-document-verify',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IconComponent],
  template: `
    <div class="verify-shell">
      <header class="verify-header">
        <div class="verify-brand">
          <span class="verify-logo">AppClin</span>
          <span class="verify-subtitle">Portal Público de Autenticidade Documental</span>
        </div>
        <a routerLink="/login" class="button compact">Acesso da Clínica</a>
      </header>

      <main class="verify-main">
        <section class="verify-search-card">
          <div class="eyebrow">VALIDAÇÃO PÚBLICA (ICP-BRASIL / HASH SHA-256)</div>
          <h1>Verificar Autenticidade de Documento</h1>
          <p>
            Informe o código impresso abaixo do QR Code do receituário, atestado ou laudo para confirmar
            se o documento foi emitido pela clínica e se permanece válido.
          </p>

          <form class="verify-form" (ngSubmit)="submitCode()">
            <input
              type="text"
              [(ngModel)]="codeInput"
              name="codeInput"
              placeholder="Ex.: AC26-7K9P-3M4X"
              aria-label="Código de validação"
              autocomplete="off"
            />
            <button type="submit" class="button primary" [disabled]="loading() || !codeInput.trim()">
              {{ loading() ? 'Verificando...' : 'Validar Documento' }}
            </button>
          </form>
        </section>

        @if (loading()) {
          <div class="verify-state-card">
            <p>Consultando registro de autenticidade...</p>
          </div>
        } @else if (errorMessage()) {
          <div class="verify-state-card error">
            <strong>Não foi possível consultar o código.</strong>
            <p>{{ errorMessage() }}</p>
          </div>
        } @else if (result(); as res) {
          <section class="verify-result-card" [attr.data-status]="res.status">
            <div class="verify-status-banner" [class]="statusToneClass()">
              <app-icon [name]="res.status === 'VALID' ? 'check' : 'alert'" [size]="22" />
              <div>
                <div class="status-title">{{ statusHeadline() }}</div>
                <small>Código consultado: <strong>{{ res.validationCode || codeInput }}</strong></small>
              </div>
            </div>

            @if (res.found) {
              <div class="verify-grid">
                <div class="verify-field">
                  <span class="field-label">Documento</span>
                  <strong>{{ res.documentTitle || 'Documento Clínico' }}</strong>
                </div>
                <div class="verify-field">
                  <span class="field-label">Paciente (Mascarado LGPD)</span>
                  <strong>{{ res.patientMaskedName }}</strong>
                </div>
                <div class="verify-field">
                  <span class="field-label">Profissional Emitente</span>
                  <strong>{{ res.doctorName }} · {{ res.doctorRegistration || 'CRM' }}</strong>
                </div>
                <div class="verify-field">
                  <span class="field-label">Clínica / Unidade</span>
                  <strong>{{ res.clinicName }}@if (res.unitName) { · {{ res.unitName }} }</strong>
                </div>
                <div class="verify-field">
                  <span class="field-label">Data de Emissão</span>
                  <strong>{{ res.issuedDate ? (res.issuedDate | date:'dd/MM/yyyy') : '—' }}</strong>
                </div>
                <div class="verify-field">
                  <span class="field-label">Validade</span>
                  <strong>{{ res.validUntil ? (res.validUntil | date:'dd/MM/yyyy') : 'Sem prazo específico' }}</strong>
                </div>
              </div>

              @if (res.status === 'CANCELLED' && res.cancelReason) {
                <div class="verify-alert danger">
                  <strong>Motivo do cancelamento:</strong> {{ res.cancelReason }}
                </div>
              }

              <div class="verify-crypto-box">
                <div class="crypto-row">
                  <span class="field-label">Assinatura Digital</span>
                  <span class="badge" [class.status-1]="res.signatureStatus === 'SIGNED'">
                    {{ res.signatureStatus === 'SIGNED' ? 'ASSINADO DIGITALMENTE' : 'SEM ASSINATURA PAdES ANEXADA' }}
                  </span>
                </div>
                @if (res.signerCertificateCn) {
                  <p><strong>Certificado:</strong> {{ res.signerCertificateCn }}</p>
                }
                @if (res.signedAt) {
                  <p><strong>Carimbo de tempo:</strong> {{ res.signedAt | date:'dd/MM/yyyy HH:mm:ss' }}</p>
                }
                @if (res.contentHashSha256) {
                  <p class="hash-line"><strong>Hash SHA-256:</strong> <code>{{ res.contentHashSha256 }}</code></p>
                }
              </div>
            } @else {
              <p style="margin: 16px 0 0; color: var(--muted);">
                Nenhum documento clínico foi localizado com o código informado. Confira se todos os caracteres foram digitados corretamente.
              </p>
            }

            <div class="verify-privacy-note">
              <app-icon [name]="'lock'" [size]="15" />
              <span>{{ res.privacyNotice || 'Dados clínicos detalhados, CPF e CID são protegidos por sigilo médico e LGPD.' }}</span>
            </div>
          </section>
        }
      </main>
    </div>
  `,
  styles: [`
    .verify-shell {
      min-height: 100vh;
      background: var(--bg);
      color: var(--ink);
      display: flex;
      flex-direction: column;
    }
    .verify-header {
      background: #ffffff;
      border-bottom: 1px solid var(--line);
      padding: 14px 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .verify-header a.button {
      text-decoration: none;
      color: var(--ink);
      white-space: nowrap;
      flex-shrink: 0;
    }
    .verify-brand {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .verify-logo {
      font-weight: 800;
      font-size: 18px;
      color: var(--primary);
      letter-spacing: -0.02em;
    }
    .verify-subtitle {
      font-size: 13px;
      color: var(--muted);
    }
    .verify-main {
      width: 100%;
      max-width: 780px;
      margin: 32px auto;
      padding: 0 16px 48px;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .verify-search-card,
    .verify-result-card,
    .verify-state-card {
      background: #ffffff;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      padding: 24px;
      box-shadow: 0 2px 3px #123c1e03;
    }
    .verify-search-card h1 {
      margin: 6px 0 8px;
      font-size: 22px;
      color: var(--ink);
    }
    .verify-search-card p {
      margin: 0 0 16px;
      color: var(--muted);
      font-size: 14px;
      line-height: 1.5;
    }
    .verify-form {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }
    .verify-form input {
      flex: 1 1 240px;
      min-height: 44px;
      padding: 0 14px;
      border: 1px solid #d3ddd6;
      border-radius: 7px;
      font-size: 15px;
      font-family: monospace;
      text-transform: uppercase;
      color: var(--ink);
    }
    .verify-form input::placeholder {
      text-transform: none;
      font-family: inherit;
    }
    @media (max-width: 600px) {
      .verify-header {
        padding: 12px 16px;
      }
      .verify-form button {
        width: 100%;
      }
    }
    .verify-status-banner {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 16px;
      border-radius: 10px;
      margin-bottom: 18px;
    }
    .verify-status-banner.tone-valid {
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
    }
    .verify-status-banner.tone-warn {
      background: #fffbeb;
      color: #92400e;
      border: 1px solid #fde68a;
    }
    .verify-status-banner.tone-danger {
      background: #fef2f2;
      color: #991b1b;
      border: 1px solid #fecaca;
    }
    .status-title {
      font-weight: 700;
      font-size: 15px;
    }
    .verify-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 14px;
      margin-bottom: 18px;
    }
    .verify-field {
      display: flex;
      flex-direction: column;
      gap: 3px;
      padding: 10px 12px;
      background: #f8fafc;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
    }
    .field-label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #64748b;
      font-weight: 600;
    }
    .verify-crypto-box {
      padding: 14px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      font-size: 13px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .crypto-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .hash-line code {
      word-break: break-all;
      font-size: 12px;
      color: #0f172a;
    }
    .verify-alert.danger {
      padding: 12px;
      background: #fef2f2;
      border: 1px solid #fecaca;
      border-radius: 8px;
      color: #991b1b;
      font-size: 13px;
      margin-bottom: 14px;
    }
    .verify-privacy-note {
      margin-top: 16px;
      padding-top: 12px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      color: #64748b;
    }
  `]
})
export class PublicDocumentVerifyComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly documentsService = inject(DocumentsService);

  codeInput = '';
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly result = signal<PublicDocumentVerificationDto | null>(null);

  readonly statusHeadline = computed(() => {
    const status = this.result()?.status;
    switch (status) {
      case 'VALID':
        return 'DOCUMENTO VÁLIDO E AUTÊNTICO';
      case 'CANCELLED':
        return 'DOCUMENTO CANCELADO PELO EMITENTE';
      case 'REPLACED':
        return 'DOCUMENTO SUBSTITUÍDO POR RETIFICAÇÃO';
      case 'EXPIRED':
        return 'DOCUMENTO COM VALIDADE EXPIRADA';
      default:
        return 'DOCUMENTO NÃO ENCONTRADO';
    }
  });

  readonly statusToneClass = computed(() => {
    const status = this.result()?.status;
    if (status === 'VALID') return 'verify-status-banner tone-valid';
    if (status === 'EXPIRED' || status === 'REPLACED') return 'verify-status-banner tone-warn';
    return 'verify-status-banner tone-danger';
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const code = params.get('code');
      if (code && code.trim()) {
        this.codeInput = code.trim().toUpperCase();
        this.lookup(this.codeInput);
      }
    });
  }

  submitCode(): void {
    const code = this.codeInput.trim().toUpperCase();
    if (!code) return;
    this.router.navigate(['/validar', code]);
    this.lookup(code);
  }

  private lookup(code: string): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.documentsService.verifyPublicDocument(code).subscribe({
      next: (dto) => {
        this.loading.set(false);
        this.result.set(dto);
      },
      error: () => {
        this.loading.set(false);
        this.result.set(null);
        this.errorMessage.set('Falha temporária de comunicação com o servidor de validação.');
      }
    });
  }
}
