import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DocumentsService } from '../services/documents.service';
import { PatientsService } from '../../patients/services/patients.service';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { AuthService } from '../../../core/auth/auth.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { PatientResponseDto } from '../../../models/patient.models';
import {
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_TYPE_LABELS,
  DocumentResponseDto
} from '../../../models/document.models';

@Component({
  selector: 'app-document-print-preview',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    @if (document(); as doc) {
      <div class="document-preview-wrapper" style="max-width: 860px; margin: 0 auto;">
        <!-- Barra de Ferramentas Superior (Oculta na Impressão) -->
        <div class="document-preview-toolbar no-print" style="display: flex; justify-content: space-between; align-items: center; background: white; padding: 16px 20px; border-bottom: 1px solid var(--line); border-radius: 8px 8px 0 0; gap: 12px; flex-wrap: wrap;">
          <div>
            <span class="eyebrow">ÁREA CLÍNICA</span>
            <h3 style="margin: 2px 0 0; font-size: 16px;">{{ doc.title }}</h3>
            <small style="color: var(--muted);">Status: {{ getStatusLabel(doc.status) }} · ID: {{ doc.id }}</small>
          </div>

          <div style="display: flex; gap: 10px; align-items: center;">
            <button type="button" class="button" (click)="close.emit()">
              Voltar
            </button>
            <button type="button" class="button primary" (click)="printDocument()">
              <app-icon [name]="'printer'" [size]="16" />
              Imprimir / Salvar como PDF
            </button>
          </div>
        </div>

        <!-- Layout A4 Fiel ao Protótipo -->
        <div id="document-print-root" style="padding: 24px; background: #eaeded; display: flex; justify-content: center;">
          <article class="document-paper" style="background: white; width: 100%; max-width: 794px; min-height: 1123px; padding: 48px; box-shadow: 0 4px 16px rgba(0,0,0,0.08); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; position: relative;">
            <div class="document-print-layout">
              <!-- Aviso de Demonstração -->
              <div class="document-warning" style="background: #fff8e6; border: 1px dashed #d4a017; color: #7a5800; padding: 10px 14px; border-radius: 6px; font-size: 11px; text-align: center; font-weight: 700; margin-bottom: 24px;">
                DOCUMENTO DE DEMONSTRAÇÃO — SEM VALIDADE CLÍNICA OU JURÍDICA
              </div>

              <!-- Cabeçalho da Clínica / Unidade -->
              <div class="document-paper-header" style="border-bottom: 2px solid var(--ink); padding-bottom: 16px; margin-bottom: 24px;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                  <div>
                    <p style="margin: 0; font-size: 13px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.5px;">
                      {{ doc.clinicName || 'AppClin Clínica Médica' }} · {{ doc.unitName || 'Unidade Central' }}
                    </p>
                    <h1 style="margin: 8px 0 0; font-size: 24px; color: var(--ink);">{{ doc.title }}</h1>
                  </div>
                  <span class="badge" [class.status-1]="doc.status === 'COMPLETED'" [class.status-4]="doc.status === 'CANCELLED'" style="font-size: 12px; font-weight: 700;">
                    {{ getStatusLabel(doc.status).toUpperCase() }}
                  </span>
                </div>
              </div>

              <!-- Identificação do Paciente e Profissional -->
              <dl class="document-identity" style="margin: 0 0 28px; background: #fafbfa; padding: 16px; border-radius: 6px; border: 1px solid var(--line); font-size: 13px;">
                <div>
                  <dt style="color: var(--muted); font-size: 11px; text-transform: uppercase; font-weight: 600;">Paciente</dt>
                  <dd style="margin: 2px 0 0; font-size: 14px; font-weight: 700; color: var(--ink);">{{ doc.patientName }}</dd>
                </div>
                <div>
                  <dt style="color: var(--muted); font-size: 11px; text-transform: uppercase; font-weight: 600;">Nascimento</dt>
                  <dd style="margin: 2px 0 0; font-size: 14px; color: var(--ink);">{{ (doc.patientDob | date:'dd/MM/yyyy') || 'Não informado' }}</dd>
                </div>
                <div>
                  <dt style="color: var(--muted); font-size: 11px; text-transform: uppercase; font-weight: 600;">Médico Autor</dt>
                  <dd style="margin: 2px 0 0; font-size: 14px; font-weight: 600; color: var(--ink);">
                    {{ doc.authorName }}
                    <span style="font-weight: 400; color: var(--muted); font-size: 12px;">({{ doc.doctorRegistration || 'CRM' }})</span>
                  </dd>
                </div>
                <div>
                  <dt style="color: var(--muted); font-size: 11px; text-transform: uppercase; font-weight: 600;">Data do Documento</dt>
                  <dd style="margin: 2px 0 0; font-size: 14px; color: var(--ink);">{{ doc.documentDate | date:'dd/MM/yyyy' }}</dd>
                </div>
              </dl>

              <!-- Conteúdo Clínico Estruturado -->
              <div class="document-paper-content" style="min-height: 400px; font-size: 14px; line-height: 1.7; color: #111;">
                @if (doc.type === 'CERTIFICATE') {
                  <div style="margin: 20px 0;">
                    @if (doc.startDate && doc.days) {
                      <p style="font-size: 15px; font-weight: 600; color: var(--primary-dark); margin-bottom: 12px;">
                        Início do afastamento: {{ doc.startDate | date:'dd/MM/yyyy' }} · Período: {{ doc.days }} dia(s).
                      </p>
                    }

                    <p style="white-space: pre-wrap; margin: 16px 0; font-size: 15px; line-height: 1.8;">
                      {{ doc.text || 'Texto não preenchido.' }}
                    </p>

                    @if (doc.cidCode && doc.showCidOnPrint) {
                      <div style="margin: 18px 0; padding: 10px 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px;">
                        <p style="margin: 0; font-size: 14px; color: #1e293b;">
                          <strong>Diagnóstico (CID-10):</strong> {{ doc.cidCode }} - {{ doc.cidDescription || 'Diagnóstico codificado' }}
                        </p>
                        <p style="margin: 4px 0 0; font-size: 11px; color: #64748b; font-style: italic;">
                          (Divulgação do código CID expressamente autorizada pelo paciente conforme Resolução CFM nº 1.658/2002)
                        </p>
                      </div>
                    }

                    @if (doc.justification) {
                      <p style="margin-top: 20px; font-size: 13px; color: var(--muted); border-left: 3px solid var(--line); padding-left: 12px;">
                        <strong>Observação complementar:</strong> {{ doc.justification }}
                      </p>
                    }
                  </div>
                } @else if (doc.type === 'PRESCRIPTION') {
                  @if (doc.items && doc.items.length > 0) {
                    <ol style="padding-left: 20px; margin: 20px 0;">
                      @for (item of doc.items; track (item.itemOrder || $index)) {
                        <li style="margin-bottom: 20px;">
                          <h3 style="margin: 0; font-size: 16px; color: var(--ink);">{{ item.name }}</h3>
                          <dl class="document-dose" style="margin: 8px 0; font-size: 13px; background: #f8faf8; padding: 10px; border-radius: 6px;">
                            @if (item.presentation) {
                              <div>
                                <dt style="color: var(--muted); font-size: 11px;">Apresentação</dt>
                                <dd style="margin: 0; font-weight: 600;">{{ item.presentation }}</dd>
                              </div>
                            }
                            @if (item.dose) {
                              <div>
                                <dt style="color: var(--muted); font-size: 11px;">Dose</dt>
                                <dd style="margin: 0; font-weight: 600;">{{ item.dose }}</dd>
                              </div>
                            }
                            @if (item.route) {
                              <div>
                                <dt style="color: var(--muted); font-size: 11px;">Via</dt>
                                <dd style="margin: 0; font-weight: 600;">{{ item.route }}</dd>
                              </div>
                            }
                            @if (item.frequency) {
                              <div>
                                <dt style="color: var(--muted); font-size: 11px;">Frequência</dt>
                                <dd style="margin: 0; font-weight: 600;">{{ item.frequency }}</dd>
                              </div>
                            }
                            @if (item.duration) {
                              <div>
                                <dt style="color: var(--muted); font-size: 11px;">Duração</dt>
                                <dd style="margin: 0; font-weight: 600;">{{ item.duration }}</dd>
                              </div>
                            }
                            @if (item.quantity) {
                              <div>
                                <dt style="color: var(--muted); font-size: 11px;">Quantidade</dt>
                                <dd style="margin: 0; font-weight: 600;">{{ item.quantity }}</dd>
                              </div>
                            }
                          </dl>
                          @if (item.notes) {
                            <p style="margin: 4px 0 0; font-size: 13px; color: var(--muted);">
                              <strong>Orientações:</strong> {{ item.notes }}
                            </p>
                          }
                        </li>
                      }
                    </ol>
                  } @else {
                    <p class="time-muted">Nenhum medicamento registrado.</p>
                  }
                  @if (doc.justification) {
                    <div style="margin-top: 24px; padding: 12px; background: #fafbfa; border-radius: 6px; border: 1px solid var(--line);">
                      <strong style="font-size: 13px;">Orientações gerais:</strong>
                      <p style="margin: 4px 0 0; font-size: 13px; white-space: pre-wrap;">{{ doc.justification }}</p>
                    </div>
                  }
                } @else {
                  <!-- EXAMS -->
                  @if (doc.items && doc.items.length > 0) {
                    <ol style="padding-left: 20px; margin: 20px 0;">
                      @for (item of doc.items; track (item.itemOrder || $index)) {
                        <li style="margin-bottom: 14px;">
                          <h3 style="margin: 0; font-size: 15px; color: var(--ink);">{{ item.name }}</h3>
                          @if (item.notes) {
                            <p style="margin: 2px 0 0; font-size: 13px; color: var(--muted);">
                              Orientações: {{ item.notes }}
                            </p>
                          }
                        </li>
                      }
                    </ol>
                  }
                  @if (doc.justification) {
                    <div style="margin-top: 24px; padding: 12px; background: #fafbfa; border-radius: 6px; border: 1px solid var(--line);">
                      <strong style="font-size: 13px;">Justificativa clínica:</strong>
                      <p style="margin: 4px 0 0; font-size: 13px;">{{ doc.justification }}</p>
                    </div>
                  }
                }
              </div>

              <!-- Rodapé da Folha Impressa -->
              <div class="document-paper-footer" style="border-top: 1px solid var(--line); padding-top: 18px; margin-top: 40px; font-size: 12px; color: var(--muted); display: flex; flex-direction: column; gap: 4px;">
                <p style="margin: 0;">
                  <strong>{{ isSigned() ? 'Assinatura digital simulada concluída' : 'Sem assinatura digital' }}</strong>
                  @if (signedAt()) {
                    · {{ signedAt() | date:'dd/MM/yyyy HH:mm' }}
                  }
                </p>
                <p style="margin: 0;">Autor: {{ doc.authorName }} ({{ doc.doctorRegistration || 'CRM' }})@if (doc.encounterId) { · Atendimento ID: {{ doc.encounterId }} }</p>
                <p style="margin: 0;">Identificador interno do documento: {{ doc.id }}</p>
                @if (doc.status === 'CANCELLED') {
                  <p style="margin: 4px 0 0; color: #ad3d3d; font-weight: 600;">
                    Cancelado: {{ doc.cancelReason || 'Cancelamento registrado' }}
                  </p>
                }
                @if (doc.replacedById) {
                  <p style="margin: 4px 0 0; color: #ad3d3d; font-weight: 600;">
                    Substituído pelo documento ID: {{ doc.replacedById }}
                  </p>
                }
              </div>
            </div>
          </article>
        </div>

        <!-- Seção de Ações do Autor (Oculta na Impressão) -->
        @if (doc.status === 'COMPLETED' && canPerformAuthorActions()) {
          <section class="clinical-section document-operations no-print" style="margin-top: 20px; padding: 20px; background: white; border-radius: 8px; border: 1px solid var(--line);">
            <h3 style="margin: 0 0 12px; font-size: 16px;">Ações do Autor</h3>
            <p style="margin: 0 0 14px; font-size: 13px; color: var(--muted);">
              {{ isSigned() ? 'Assinatura simulada concluída' : 'Assinatura pendente' }} ·
              {{ isSentWhatsapp() ? 'Envio simulado por WhatsApp concluído' : 'Sem envio simulado' }}
            </p>

            <div style="display: flex; gap: 10px; flex-wrap: wrap;">
              @if (!isSigned()) {
                <button
                  type="button"
                  class="button"
                  [disabled]="isSigning()"
                  (click)="simulateSignature()"
                >
                  <app-icon [name]="'lock'" [size]="16" />
                  {{ isSigning() ? 'Processando assinatura...' : 'Simular assinatura digital' }}
                </button>
              }

              <button
                type="button"
                class="button"
                (click)="openSendPanel.set(true)"
              >
                <app-icon [name]="'send'" [size]="16" />
                {{ isSentWhatsapp() ? 'Enviar novamente por WhatsApp' : 'Simular envio por WhatsApp' }}
              </button>

              <button
                type="button"
                class="button"
                (click)="correct.emit(doc)"
              >
                Criar versão corrigida (retificação)
              </button>
            </div>

            <!-- Painel de Envio Simulado por WhatsApp -->
            @if (openSendPanel()) {
              <div style="margin-top: 20px; padding: 16px; background: #f8faf8; border: 1px solid var(--line); border-radius: 8px;">
                <h4 style="margin: 0 0 10px; font-size: 14px;">Conferir Destinatário para Envio Simulado</h4>
                <p style="margin: 0 0 8px; font-size: 13px;">
                  Paciente: <strong>{{ doc.patientName }}</strong><br>
                  Documento: <strong>{{ doc.title }}</strong><br>
                  Telefone: <strong>{{ recipientPhoneDisplay() }}</strong>
                </p>
                @if (recipientConsentNotice(); as notice) {
                  <p class="form-error" style="margin: 8px 0; padding: 8px 10px; font-size: 12px;">
                    {{ notice }}
                  </p>
                }
                <blockquote style="margin: 10px 0; padding: 8px 12px; background: white; border-left: 3px solid var(--primary); font-size: 12px; color: var(--muted);">
                  Olá! Há um documento clínico disponível para consulta emitido pela clínica. Mensagem de demonstração.
                </blockquote>

                <label style="display: flex; align-items: center; gap: 8px; font-size: 13px; margin: 12px 0;">
                  <input type="checkbox" [ngModel]="recipientChecked()" (ngModelChange)="recipientChecked.set($event)" />
                  Conferi o destinatário e o telefone informado.
                </label>

                <div style="display: flex; gap: 10px;">
                  <button
                    type="button"
                    class="button primary compact"
                    [disabled]="!recipientChecked() || isSendingWhatsapp() || !canSendWhatsapp()"
                    (click)="confirmSendWhatsapp()"
                  >
                    {{ isSendingWhatsapp() ? 'Enviando...' : 'Confirmar envio simulado' }}
                  </button>
                  <button
                    type="button"
                    class="button compact"
                    (click)="openSendPanel.set(false)"
                  >
                    Fechar conferência
                  </button>
                </div>
              </div>
            }

            <!-- Formulário de Cancelamento do Documento -->
            <details style="margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--line);">
              <summary style="font-size: 14px; font-weight: 600; cursor: pointer; color: #ad3d3d;">
                Cancelar documento
              </summary>
              <div style="margin-top: 12px;">
                <label class="field" style="margin-bottom: 10px;">
                  Justificativa do cancelamento *
                  <textarea [(ngModel)]="cancelReason" rows="2" placeholder="Informe o motivo da anulação do documento..."></textarea>
                </label>
                <button
                  type="button"
                  class="button danger compact"
                  [disabled]="!cancelReason.trim() || isCancelling()"
                  (click)="confirmCancelDocument(doc)"
                >
                  {{ isCancelling() ? 'Cancelando...' : 'Confirmar cancelamento' }}
                </button>
              </div>
            </details>
          </section>
        }
      </div>
    }
  `
})
export class DocumentPrintPreviewComponent {
  private readonly documentsService = inject(DocumentsService);
  private readonly patientsService = inject(PatientsService, { optional: true });
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);
  private readonly auth = inject(AuthService);

  readonly document = input<DocumentResponseDto | null>(null);
  readonly recipientPatient = signal<PatientResponseDto | null>(null);

  readonly close = output<void>();
  readonly updated = output<DocumentResponseDto>();
  readonly correct = output<DocumentResponseDto>();

  // Ações de Simulação
  readonly isSigned = signal<boolean>(false);
  readonly signedAt = signal<string | null>(null);
  readonly isSigning = signal<boolean>(false);

  readonly openSendPanel = signal<boolean>(false);
  readonly recipientChecked = signal<boolean>(false);
  readonly isSendingWhatsapp = signal<boolean>(false);
  readonly isSentWhatsapp = signal<boolean>(false);

  readonly isCancelling = signal<boolean>(false);
  cancelReason: string = '';

  readonly recipientPhoneDisplay = computed(() => {
    const phone = this.recipientPatient()?.phone?.trim();
    return phone ? `${phone} · Celular` : 'Telefone não cadastrado';
  });

  readonly recipientConsentNotice = computed(() => {
    const patient = this.recipientPatient();
    if (!patient) return null;
    if (!patient.phone?.trim()) {
      return 'Paciente sem telefone cadastrado para envio simulado.';
    }
    if (patient.whatsappConsent === false) {
      return 'Paciente não autorizou comunicações pelo WhatsApp.';
    }
    return null;
  });

  readonly canSendWhatsapp = computed(() => {
    const patient = this.recipientPatient();
    if (!patient) return true;
    return Boolean(patient.phone?.trim()) && patient.whatsappConsent !== false;
  });

  constructor() {
    effect(() => {
      const doc = this.document();
      this.isSigned.set(false);
      this.signedAt.set(null);
      this.openSendPanel.set(false);
      this.recipientChecked.set(false);
      this.isSentWhatsapp.set(false);
      this.cancelReason = '';
      this.recipientPatient.set(null);

      if (doc?.patientId && this.patientsService) {
        this.patientsService.getById(doc.patientId).subscribe({
          next: (patient) => this.recipientPatient.set(patient),
          error: () => {}
        });
      }
    });
  }

  getStatusLabel(status: any): string {
    return DOCUMENT_STATUS_LABELS[status as keyof typeof DOCUMENT_STATUS_LABELS] || status;
  }

  canPerformAuthorActions(): boolean {
    return this.auth.isDoctor();
  }

  printDocument(): void {
    window.print();
  }

  simulateSignature(): void {
    this.isSigning.set(true);
    setTimeout(() => {
      this.isSigning.set(false);
      this.isSigned.set(true);
      this.signedAt.set(new Date().toISOString());
      this.toast.show('Assinatura simulada concluída com sucesso.');
    }, 600);
  }

  confirmSendWhatsapp(): void {
    if (!this.recipientChecked() || !this.canSendWhatsapp()) return;
    this.isSendingWhatsapp.set(true);
    setTimeout(() => {
      this.isSendingWhatsapp.set(false);
      this.isSentWhatsapp.set(true);
      this.openSendPanel.set(false);
      this.toast.show('Envio simulado por WhatsApp concluído.');
    }, 600);
  }

  async confirmCancelDocument(doc: DocumentResponseDto): Promise<void> {
    if (!this.cancelReason.trim()) {
      this.toast.show('Informe a justificativa do cancelamento.');
      return;
    }

    const confirmed = await this.dialog.confirm({
      title: 'Cancelar documento?',
      message: 'Confirmar o cancelamento do documento? O histórico e auditoria serão preservados.',
      confirmText: 'Cancelar documento',
      danger: true
    });
    if (!confirmed) {
      return;
    }

    this.isCancelling.set(true);
    this.documentsService.cancel(doc.id, {
      reason: this.cancelReason.trim(),
      version: doc.version
    }).subscribe({
      next: (cancelled) => {
        this.isCancelling.set(false);
        this.cancelReason = '';
        this.toast.show('Documento cancelado oficialmente.');
        this.updated.emit(cancelled);
      },
      error: (err) => {
        this.isCancelling.set(false);
        if (err?.status !== 422) {
          this.toast.show(err.error?.detail || 'Erro ao cancelar documento.');
        }
      }
    });
  }
}
