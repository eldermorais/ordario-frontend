import { Component, ElementRef, OnInit, QueryList, ViewChildren, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

interface PublicSecureDocumentPreviewDto {
  valid: boolean;
  expired: boolean;
  locked: boolean;
  documentStatus: string;
  statusMessage: string;
  clinicName: string;
  unitName: string;
  brandColor: string;
  documentType: string;
  documentTitle: string;
  documentDate: string;
  maskedValidationCode: string;
  maskedAuthorName: string;
  maskedAuthorCrm?: string | null;
  maskedPatientName: string;
  signed: boolean;
  challengeType: string;
  challengeLabel: string;
  challengeHint: string;
}

interface PublicSecureDocumentItemDto {
  itemOrder: number;
  name: string;
  presentation?: string | null;
  dose?: string | null;
  route?: string | null;
  frequency?: string | null;
  duration?: string | null;
  quantity?: string | null;
  notes?: string | null;
}

interface PublicSecureDocumentDetailDto {
  clinicName: string;
  clinicLegalName?: string | null;
  clinicCnpj?: string | null;
  unitName: string;
  unitAddress?: string | null;
  unitPhone?: string | null;
  brandColor: string;
  documentType: string;
  prescriptionType?: string | null;
  title: string;
  documentDate: string;
  validUntil?: string | null;
  validationCode?: string | null;
  contentHashSha256?: string | null;
  signatureStatus: string;
  signerCertificateCn?: string | null;
  signedAt?: string | null;
  notificationNumber?: string | null;
  notificationSeries?: string | null;
  authorName: string;
  authorCrm?: string | null;
  patientName: string;
  patientMaskedCpf?: string | null;
  patientBirthDate?: string | null;
  items: PublicSecureDocumentItemDto[];
  text?: string | null;
  justification?: string | null;
  startDate?: string | null;
  days?: number | null;
  arrivalTime?: string | null;
  departureTime?: string | null;
  companionName?: string | null;
  companionDocument?: string | null;
  cidCode?: string | null;
  cidDescription?: string | null;
  targetSpecialty?: string | null;
  referralUrgency?: string | null;
  reportPurpose?: string | null;
  validationUrl?: string | null;
  qrCodeSvg?: string | null;
}

@Component({
  selector: 'app-public-secure-document-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="sec-shell" [style.--brand]="brandColor()">
      <header class="sec-header no-print">
        <div class="sec-brand">
          <span class="sec-logo-mark">{{ clinicInitial() }}</span>
          <div>
            <strong>{{ clinicTitle() }}</strong>
            <small>Portal Seguro de Documentos · LGPD</small>
          </div>
        </div>
      </header>

      <main class="sec-main">
        @if (loading()) {
          <div class="sec-card sec-center">
            <div class="sec-spinner"></div>
            <p>Verificando link seguro...</p>
          </div>
        } @else if (notFoundError()) {
          <div class="sec-card sec-center">
            <div class="sec-status-banner is-error">
              <strong>Link inválido ou não encontrado</strong>
              <p>{{ notFoundError() }}</p>
            </div>
          </div>
        } @else if (detail(); as doc) {
          <!-- ESTADO DESBLOQUEADO -->
          <div class="sec-unlocked no-print">
            <div class="sec-status-banner is-ok">
              <span>✓</span>
              <div>
                <strong>
                  {{ doc.signatureStatus === 'SIGNED' ? 'Documento assinado digitalmente!' : 'Documento válido e autenticado!' }}
                </strong>
                @if (doc.signerCertificateCn) {
                  <small>Certificado: {{ doc.signerCertificateCn }}</small>
                }
              </div>
            </div>

            <section class="sec-card">
              <div class="sec-doc-top">
                <div>
                  <span class="sec-type-pill">{{ formatDocType(doc.documentType) }}</span>
                  <h1>{{ doc.title }}</h1>
                  <p class="sec-muted">
                    Emissão em {{ doc.documentDate | date:'dd/MM/yyyy' }}
                    @if (doc.validUntil) {
                      · Validade até {{ doc.validUntil | date:'dd/MM/yyyy' }}
                    }
                  </p>
                </div>
                @if (doc.validationCode) {
                  <div class="sec-code-box">
                    <small>Código</small>
                    <code>{{ doc.validationCode }}</code>
                  </div>
                }
              </div>
            </section>

            <section class="sec-card sec-person-card">
              <div class="sec-avatar">{{ doc.authorName.charAt(0) || 'P' }}</div>
              <div>
                <strong>{{ doc.authorName }}</strong>
                <small>
                  @if (doc.authorCrm) { {{ doc.authorCrm }} · }
                  {{ doc.clinicName }}
                  @if (doc.unitName) { · {{ doc.unitName }} }
                </small>
              </div>
            </section>

            <section class="sec-card sec-patient-strip">
              <div>
                <small>PACIENTE</small>
                <strong>{{ doc.patientName }}</strong>
              </div>
              @if (doc.patientMaskedCpf) {
                <div>
                  <small>CPF</small>
                  <strong>{{ doc.patientMaskedCpf }}</strong>
                </div>
              }
              @if (doc.notificationNumber) {
                <div>
                  <small>NOTIFICAÇÃO SNCR</small>
                  <strong>{{ doc.notificationSeries ? doc.notificationSeries + ' · ' : '' }}{{ doc.notificationNumber }}</strong>
                </div>
              }
            </section>

            <!-- PRESCRIÇÃO / EXAMES -->
            @if (doc.items && doc.items.length > 0) {
              <div class="sec-section-title">
                {{ doc.documentType === 'EXAMS' ? 'Exames / Procedimentos Solicitados' : 'Medicamentos Prescritos' }}
              </div>
              <div class="sec-items-list">
                @for (item of doc.items; track item.itemOrder) {
                  <article class="sec-card sec-item-card">
                    <div class="sec-item-icon">{{ doc.documentType === 'EXAMS' ? '🧪' : '💊' }}</div>
                    <div class="sec-item-body">
                      <strong>{{ item.name }}</strong>
                      @if (item.presentation || item.dose || item.route) {
                        <p class="sec-item-sub">
                          {{ joinParts(item.presentation, item.dose, item.route) }}
                        </p>
                      }
                      @if (item.frequency || item.duration) {
                        <p class="sec-item-posology">
                          <strong>Posologia:</strong>
                          {{ joinParts(item.frequency, item.duration) }}
                        </p>
                      }
                      @if (item.quantity) {
                        <p class="sec-item-qty"><strong>Quantidade:</strong> {{ item.quantity }}</p>
                      }
                      @if (item.notes) {
                        <p class="sec-item-notes">{{ item.notes }}</p>
                      }
                    </div>
                  </article>
                }
              </div>
            }

            <!-- CAMPOS ESPECÍFICOS (ATESTADO, DECLARAÇÃO, ENCAMINHAMENTO, LAUDO, TERMO) -->
            @if (doc.startDate || doc.days || doc.arrivalTime || doc.departureTime || doc.companionName || doc.targetSpecialty || doc.reportPurpose || doc.cidCode) {
              <section class="sec-card sec-meta-grid">
                @if (doc.startDate) {
                  <div><small>DATA INICIAL</small><strong>{{ doc.startDate | date:'dd/MM/yyyy' }}</strong></div>
                }
                @if (doc.days) {
                  <div><small>DIAS DE AFASTAMENTO</small><strong>{{ doc.days }} dia(s)</strong></div>
                }
                @if (doc.arrivalTime || doc.departureTime) {
                  <div><small>HORÁRIO</small><strong>{{ doc.arrivalTime || '—' }} às {{ doc.departureTime || '—' }}</strong></div>
                }
                @if (doc.companionName) {
                  <div><small>ACOMPANHANTE</small><strong>{{ doc.companionName }} {{ doc.companionDocument ? '(' + doc.companionDocument + ')' : '' }}</strong></div>
                }
                @if (doc.targetSpecialty) {
                  <div><small>ESPECIALIDADE DESTINO</small><strong>{{ doc.targetSpecialty }}</strong></div>
                }
                @if (doc.referralUrgency) {
                  <div><small>URGÊNCIA</small><strong>{{ doc.referralUrgency }}</strong></div>
                }
                @if (doc.reportPurpose) {
                  <div><small>FINALIDADE</small><strong>{{ doc.reportPurpose }}</strong></div>
                }
                @if (doc.cidCode) {
                  <div><small>CID-10</small><strong>{{ doc.cidCode }} {{ doc.cidDescription ? '— ' + doc.cidDescription : '' }}</strong></div>
                }
              </section>
            }

            @if (doc.justification) {
              <section class="sec-card">
                <small class="sec-label">JUSTIFICATIVA CLÍNICA</small>
                <p class="sec-body-text">{{ doc.justification }}</p>
              </section>
            }

            @if (doc.text) {
              <section class="sec-card">
                <small class="sec-label">CONTEÚDO DO DOCUMENTO</small>
                <p class="sec-body-text">{{ doc.text }}</p>
              </section>
            }

            <div class="sec-actions-bar">
              <button type="button" class="sec-btn sec-btn-primary" [disabled]="downloadingPdf()" (click)="downloadPdf()">
                {{ downloadingPdf() ? 'Gerando PDF...' : 'Baixar PDF' }}
              </button>
              <button type="button" class="sec-btn sec-btn-secondary" (click)="showQrModal.set(true)">
                Ver QR Code
              </button>
            </div>
            @if (downloadError()) {
              <div class="sec-form-err">{{ downloadError() }}</div>
            }
          </div>

          @if (showQrModal()) {
            <div class="sec-modal-backdrop no-print" (click)="showQrModal.set(false)">
              <div class="sec-modal" (click)="$event.stopPropagation()">
                <h3>Validação por QR Code</h3>
                <p>Apresente este código para validar a autenticidade do documento.</p>
                @if (safeQrSvg()) {
                  <div class="sec-qr-wrap" [innerHTML]="safeQrSvg()"></div>
                }
                @if (doc.validationCode) {
                  <p class="sec-qr-code">Código: <strong>{{ doc.validationCode }}</strong></p>
                }
                @if (doc.validationCode) {
                  <a [routerLink]="['/validar', doc.validationCode]" class="sec-btn sec-btn-secondary">
                    Abrir Portal de Validação
                  </a>
                }
                <button type="button" class="sec-btn sec-btn-primary" (click)="showQrModal.set(false)">
                  Fechar
                </button>
              </div>
            </div>
          }
        } @else if (preview(); as prev) {
          <!-- ESTADO BLOQUEADO (LGPD) -->
          <div class="sec-locked">
            <section class="sec-card">
              <span class="sec-type-pill">{{ formatDocType(prev.documentType) }}</span>
              <h1>{{ prev.documentTitle }} ({{ prev.maskedValidationCode }})</h1>
              <p class="sec-muted">Emissão em {{ prev.documentDate | date:'dd/MM/yyyy' }}</p>
            </section>

            <section class="sec-card sec-person-card">
              <div class="sec-avatar is-muted">🔒</div>
              <div>
                <strong>{{ prev.maskedAuthorName }}</strong>
                <small>
                  @if (prev.maskedAuthorCrm) { {{ prev.maskedAuthorCrm }} · }
                  {{ prev.clinicName }}
                </small>
              </div>
            </section>

            <section class="sec-card">
              <div class="sec-status-banner" [class.is-error]="!prev.valid || prev.locked" [class.is-lock]="prev.valid && !prev.locked">
                <span>{{ prev.valid && !prev.locked ? '🔐' : '⚠️' }}</span>
                <div>
                  <strong>{{ prev.valid && !prev.locked ? 'Documento protegido (LGPD)' : 'Acesso indisponível' }}</strong>
                  <p>{{ prev.statusMessage }}</p>
                  <small>Paciente: <strong>{{ prev.maskedPatientName }}</strong></small>
                </div>
              </div>

              @if (prev.valid && !prev.locked) {
                <div class="sec-unlock-cta">
                  <button type="button" class="sec-btn sec-btn-primary sec-btn-lg" (click)="openUnlockModal()">
                    🔓 Desbloquear Documento
                  </button>
                </div>
              }
            </section>
          </div>

          @if (showUnlockForm()) {
            <div class="sec-sheet-backdrop no-print" (click)="closeUnlockModal()">
              <div class="sec-sheet" (click)="$event.stopPropagation()">
                <button type="button" class="sec-sheet-close" aria-label="Fechar" (click)="closeUnlockModal()">✕</button>
                <h3>Desbloquear documento</h3>
                <p class="sec-sheet-desc">
                  As informações pessoais do seu documento estão ocultas para sua segurança.
                </p>

                @if (isOtpChallenge(prev)) {
                  <p class="sec-sheet-prompt">
                    {{ prev.challengeLabel }}
                    <strong class="sec-phone-highlight">{{ prev.challengeHint }}</strong>.
                  </p>
                  <div class="sec-otp-grid" (paste)="onOtpPaste($event)">
                    @for (idx of [0, 1, 2, 3]; track idx) {
                      <input
                        #otpInput
                        type="text"
                        inputmode="numeric"
                        maxlength="1"
                        class="sec-otp-box"
                        [value]="otpDigits[idx]"
                        [disabled]="unlocking()"
                        (input)="onOtpInput(idx, $event)"
                        (keydown)="onOtpKeydown(idx, $event)"
                        autocomplete="one-time-code"
                      />
                    }
                  </div>
                } @else {
                  <form class="sec-unlock-form" (ngSubmit)="unlock()">
                    <label>
                      <strong>{{ prev.challengeLabel }}</strong>
                      <small>{{ prev.challengeHint }}</small>
                      <input
                        type="text"
                        [(ngModel)]="answer"
                        name="unlockAnswer"
                        placeholder="Digite aqui..."
                        autocomplete="off"
                        required
                      />
                    </label>
                    <button type="submit" class="sec-btn sec-btn-primary sec-btn-lg" [disabled]="unlocking()">
                      {{ unlocking() ? 'Verificando...' : 'Confirmar e Visualizar' }}
                    </button>
                  </form>
                }

                @if (unlockError()) {
                  <div class="sec-form-err">{{ unlockError() }}</div>
                }
                @if (unlocking()) {
                  <p class="sec-verifying">Verificando...</p>
                }
              </div>
            </div>
          }
        }
      </main>
    </div>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; background: #f4f7f6; color: #1e293b; font-family: system-ui, -apple-system, sans-serif; }
    .sec-shell { --brand: #17665b; min-height: 100vh; display: flex; flex-direction: column; }
    .sec-header {
      background: #fff; border-bottom: 1px solid #e2e8f0; padding: 14px 24px;
      display: flex; justify-content: center; align-items: center; gap: 12px;
    }
    .sec-brand { display: flex; align-items: center; gap: 10px; }
    .sec-logo-mark {
      width: 36px; height: 36px; border-radius: 10px; background: var(--brand); color: #fff;
      display: grid; place-items: center; font-weight: 700; font-size: 16px;
    }
    .sec-brand strong { display: block; font-size: 15px; }
    .sec-brand small { color: #64748b; font-size: 12px; }
    .sec-login-link {
      font-size: 13px; color: var(--brand); text-decoration: none; font-weight: 600;
      padding: 6px 12px; border: 1px solid #cbd5e1; border-radius: 8px;
    }
    .sec-main { max-width: 720px; width: 100%; margin: 24px auto; padding: 0 16px 48px; display: flex; flex-direction: column; gap: 14px; }
    .sec-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px 18px; }
    .sec-center { text-align: center; padding: 36px 20px; }
    .sec-spinner {
      width: 28px; height: 28px; border: 3px solid #e2e8f0; border-top-color: var(--brand);
      border-radius: 50%; margin: 0 auto 12px; animation: spin 0.8s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .sec-status-banner {
      display: flex; gap: 12px; align-items: flex-start; padding: 14px 16px; border-radius: 10px;
      margin-bottom: 4px; font-size: 14px;
    }
    .sec-status-banner.is-ok { background: #16a34a; color: #fff; }
    .sec-status-banner.is-ok small { display: block; opacity: 0.9; font-size: 12px; margin-top: 2px; }
    .sec-status-banner.is-lock { background: #f0f9f6; border: 1px solid #a7f3d0; color: #065f46; }
    .sec-status-banner.is-error { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; }
    .sec-status-banner p { margin: 4px 0; font-size: 13px; }
    .sec-doc-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
    .sec-doc-top h1, .sec-locked h1 { margin: 6px 0 4px; font-size: 20px; color: #0f172a; }
    .sec-muted { margin: 0; color: #64748b; font-size: 13px; }
    .sec-type-pill {
      display: inline-block; font-size: 11px; font-weight: 700; text-transform: uppercase;
      padding: 3px 9px; border-radius: 999px; background: #ecfdf5; color: var(--brand);
    }
    .sec-code-box { text-align: right; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 6px 10px; }
    .sec-code-box small { display: block; font-size: 10px; color: #64748b; text-transform: uppercase; }
    .sec-code-box code { font-size: 13px; font-weight: 700; color: #0f172a; }
    .sec-person-card { display: flex; align-items: center; gap: 12px; }
    .sec-avatar {
      width: 42px; height: 42px; border-radius: 50%; background: var(--brand); color: #fff;
      display: grid; place-items: center; font-weight: 700; font-size: 16px; flex-shrink: 0;
    }
    .sec-avatar.is-muted { background: #cbd5e1; color: #334155; }
    .sec-person-card strong { display: block; font-size: 15px; }
    .sec-person-card small { color: #64748b; font-size: 13px; }
    .sec-patient-strip { display: flex; gap: 24px; flex-wrap: wrap; }
    .sec-patient-strip small, .sec-meta-grid small, .sec-label { display: block; font-size: 11px; color: #64748b; font-weight: 700; margin-bottom: 2px; }
    .sec-section-title { font-size: 13px; font-weight: 700; color: #475569; margin: 6px 0 -4px 4px; }
    .sec-items-list { display: flex; flex-direction: column; gap: 10px; }
    .sec-item-card { display: flex; gap: 12px; align-items: flex-start; }
    .sec-item-icon {
      width: 36px; height: 36px; border-radius: 50%; background: #ecfdf5;
      display: grid; place-items: center; font-size: 16px; flex-shrink: 0;
    }
    .sec-item-body strong { font-size: 15px; color: #0f172a; }
    .sec-item-sub, .sec-item-posology, .sec-item-qty, .sec-item-notes { margin: 4px 0 0; font-size: 13px; color: #334155; }
    .sec-meta-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
    .sec-body-text { margin: 6px 0 0; white-space: pre-wrap; line-height: 1.55; font-size: 14px; color: #1e293b; }
    .sec-actions-bar { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; margin-top: 8px; }
    .sec-btn {
      border: none; border-radius: 999px; padding: 10px 22px; font-size: 14px; font-weight: 600;
      cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; justify-content: center;
    }
    .sec-btn-primary { background: var(--brand); color: #fff; }
    .sec-btn-secondary { background: #fff; color: var(--brand); border: 1px solid #cbd5e1; }
    .sec-btn-lg { width: 100%; padding: 12px 24px; }
    .sec-unlock-cta { margin-top: 14px; }
    .sec-unlock-form { margin-top: 14px; display: flex; flex-direction: column; gap: 12px; }
    .sec-unlock-form label { display: flex; flex-direction: column; gap: 4px; font-size: 14px; }
    .sec-unlock-form small { color: #64748b; font-size: 12px; }
    .sec-unlock-form input {
      padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 15px; margin-top: 4px;
    }
    .sec-form-err { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; padding: 8px 12px; border-radius: 8px; font-size: 13px; }
    .sec-modal-backdrop {
      position: fixed; inset: 0; background: rgba(15, 23, 42, 0.55); display: grid; place-items: center; padding: 16px; z-index: 50;
    }
    .sec-modal {
      background: #fff; border-radius: 14px; padding: 24px; max-width: 360px; width: 100%;
      text-align: center; display: flex; flex-direction: column; gap: 12px; align-items: center;
    }
    .sec-modal h3 { margin: 0; }
    .sec-modal p { margin: 0; font-size: 13px; color: #64748b; }
    .sec-qr-wrap { padding: 8px; border: 1px solid #e2e8f0; border-radius: 10px; background: #fff; }
    .sec-sheet-backdrop {
      position: fixed; inset: 0; background: rgba(15, 23, 42, 0.5);
      display: flex; align-items: flex-end; justify-content: center; z-index: 60;
    }
    .sec-sheet {
      position: relative; width: 100%; background: #fff;
      border-radius: 20px 20px 0 0; padding: 28px 24px 36px;
      box-shadow: 0 -10px 30px rgba(15, 23, 42, 0.16);
      display: flex; flex-direction: column; align-items: center; text-align: center; gap: 10px;
    }
    .sec-sheet-close {
      position: absolute; top: 14px; left: 50%; transform: translateX(-50%);
      width: 30px; height: 30px; border-radius: 50%; border: 1px solid #e2e8f0;
      background: #fff; color: #e11d48; font-weight: 700; cursor: pointer;
      display: grid; place-items: center; font-size: 13px;
    }
    .sec-sheet h3 { margin: 26px 0 0; font-size: 18px; color: #0f172a; }
    .sec-sheet-desc { margin: 0; font-size: 13px; color: #64748b; max-width: 420px; }
    .sec-sheet-prompt { margin: 2px 0 8px; font-size: 14px; color: #334155; max-width: 420px; }
    .sec-phone-highlight { color: var(--brand); font-weight: 700; }
    .sec-otp-grid { display: flex; gap: 10px; justify-content: center; margin: 6px 0 10px; }
    .sec-otp-box {
      width: 52px; height: 58px; border: 1.5px solid #cbd5e1; border-radius: 10px;
      text-align: center; font-size: 22px; font-weight: 700; color: #0f172a;
      background: #fff; outline: none; transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .sec-otp-box:focus { border-color: var(--brand); box-shadow: 0 0 0 3px rgba(23, 102, 91, 0.15); }
    .sec-verifying { margin: 4px 0 0; font-size: 13px; color: var(--brand); font-weight: 600; }
    .sec-btn:disabled { opacity: 0.65; cursor: not-allowed; }
  `]
})
export class PublicSecureDocumentPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly http = inject(HttpClient);
  private readonly sanitizer = inject(DomSanitizer);

  readonly loading = signal(true);
  readonly notFoundError = signal<string | null>(null);
  readonly preview = signal<PublicSecureDocumentPreviewDto | null>(null);
  readonly detail = signal<PublicSecureDocumentDetailDto | null>(null);
  readonly showUnlockForm = signal(false);
  readonly unlocking = signal(false);
  readonly unlockError = signal<string | null>(null);
  readonly showQrModal = signal(false);
  readonly safeQrSvg = signal<SafeHtml | null>(null);
  readonly downloadingPdf = signal(false);
  readonly downloadError = signal<string | null>(null);

  @ViewChildren('otpInput') otpInputs!: QueryList<ElementRef<HTMLInputElement>>;

  answer = '';
  otpDigits: string[] = ['', '', '', ''];
  private token = '';
  private verifiedAnswer = '';

  ngOnInit(): void {
    this.token = this.route.snapshot.paramMap.get('token') || '';
    if (!this.token) {
      this.loading.set(false);
      this.notFoundError.set('Link de documento não informado.');
      return;
    }
    this.http.get<PublicSecureDocumentPreviewDto>(`/api/public/documents/secure/${encodeURIComponent(this.token)}`).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.preview.set(res);
      },
      error: (err) => {
        this.loading.set(false);
        this.notFoundError.set(err?.error?.detail || 'Não foi possível localizar este link seguro.');
      }
    });
  }

  openUnlockModal(): void {
    this.unlockError.set(null);
    this.otpDigits = ['', '', '', ''];
    this.answer = '';
    this.showUnlockForm.set(true);
    setTimeout(() => {
      const first = this.otpInputs?.first?.nativeElement;
      if (first) first.focus();
    }, 50);
  }

  closeUnlockModal(): void {
    this.showUnlockForm.set(false);
    this.unlockError.set(null);
  }

  isOtpChallenge(prev: PublicSecureDocumentPreviewDto): boolean {
    return prev.challengeType === 'PHONE_SUFFIX' || prev.challengeType === 'CPF_PREFIX';
  }

  onOtpInput(idx: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const digit = input.value.replace(/\D/g, '').slice(-1);
    this.otpDigits[idx] = digit;
    input.value = digit;
    this.unlockError.set(null);

    if (digit && idx < 3) {
      const next = this.otpInputs.get(idx + 1)?.nativeElement;
      if (next) next.focus();
    }
    if (this.otpDigits.every((d) => d.length === 1)) {
      this.answer = this.otpDigits.join('');
      this.unlock();
    }
  }

  onOtpKeydown(idx: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace' && !this.otpDigits[idx] && idx > 0) {
      const prev = this.otpInputs.get(idx - 1)?.nativeElement;
      if (prev) {
        this.otpDigits[idx - 1] = '';
        prev.value = '';
        prev.focus();
      }
    }
  }

  onOtpPaste(event: ClipboardEvent): void {
    const pasted = event.clipboardData?.getData('text')?.replace(/\D/g, '').slice(0, 4) || '';
    if (pasted.length > 0) {
      event.preventDefault();
      for (let i = 0; i < 4; i++) {
        this.otpDigits[i] = pasted[i] || '';
        const el = this.otpInputs.get(i)?.nativeElement;
        if (el) el.value = this.otpDigits[i];
      }
      if (pasted.length === 4) {
        this.answer = pasted;
        this.unlock();
      }
    }
  }

  unlock(): void {
    const trimmed = this.answer.trim();
    if (!trimmed) return;
    this.unlocking.set(true);
    this.unlockError.set(null);
    this.http.post<PublicSecureDocumentDetailDto>(
      `/api/public/documents/secure/${encodeURIComponent(this.token)}/unlock`,
      { answer: trimmed }
    ).subscribe({
      next: (res) => {
        this.unlocking.set(false);
        this.verifiedAnswer = trimmed;
        this.showUnlockForm.set(false);
        this.detail.set(res);
        if (res.qrCodeSvg) {
          this.safeQrSvg.set(this.sanitizer.bypassSecurityTrustHtml(res.qrCodeSvg));
        }
      },
      error: (err) => {
        this.unlocking.set(false);
        this.unlockError.set(err?.error?.detail || 'Não foi possível validar sua identidade.');
        this.otpDigits = ['', '', '', ''];
        this.otpInputs?.forEach((el) => {
          el.nativeElement.value = '';
        });
        setTimeout(() => this.otpInputs?.first?.nativeElement.focus(), 40);
      }
    });
  }

  downloadPdf(): void {
    const doc = this.detail();
    if (!doc || !this.verifiedAnswer || this.downloadingPdf()) return;

    this.downloadingPdf.set(true);
    this.downloadError.set(null);
    this.http.post(
      `/api/public/documents/secure/${encodeURIComponent(this.token)}/pdf`,
      { answer: this.verifiedAnswer },
      { responseType: 'blob' }
    ).subscribe({
      next: (blob) => {
        this.downloadingPdf.set(false);
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const code = (doc.validationCode || 'clinico').replace(/[^A-Za-z0-9_-]/g, '');
        link.href = url;
        link.download = `documento-${code}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: () => {
        this.downloadingPdf.set(false);
        this.downloadError.set('Não foi possível gerar o PDF agora. Tente novamente.');
      }
    });
  }

  brandColor(): string {
    return this.detail()?.brandColor || this.preview()?.brandColor || '#17665b';
  }

  clinicTitle(): string {
    return this.detail()?.clinicName || this.preview()?.clinicName || 'Ordário';
  }

  clinicInitial(): string {
    return this.clinicTitle().charAt(0).toUpperCase() || 'O';
  }

  joinParts(...parts: Array<string | null | undefined>): string {
    return parts.filter((p): p is string => Boolean(p && p.trim())).join(' · ');
  }

  formatDocType(type: string): string {
    switch (type) {
      case 'PRESCRIPTION': return 'Receituário';
      case 'CERTIFICATE': return 'Atestado Médico';
      case 'EXAMS': return 'Solicitação de Exames';
      case 'ATTENDANCE_DECLARATION': return 'Declaração de Comparecimento';
      case 'REFERRAL': return 'Encaminhamento';
      case 'MEDICAL_REPORT': return 'Relatório / Laudo';
      case 'CONSENT_TERM': return 'Termo de Consentimento';
      default: return type;
    }
  }
}
