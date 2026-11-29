import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DocumentsService } from '../services/documents.service';
import { PatientsService } from '../../patients/services/patients.service';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { AuthService } from '../../../core/auth/auth.service';
import { TenantThemeService } from '../../../core/theme/tenant-theme.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { QrCodeComponent } from '../../../shared/components/qr-code/qr-code.component';
import { PATIENT_SEX_LABELS, PatientResponseDto, PatientSex } from '../../../models/patient.models';
import {
  DOCUMENT_STATUS_LABELS,
  DeliveryStatus,
  DocumentDeliveryMode,
  DocumentDeliveryResponseDto,
  DocumentItemDto,
  DocumentResponseDto,
  PRESCRIPTION_TYPE_META,
  PrescriptionType
} from '../../../models/document.models';

interface OfficialRouteGroup {
  route: string;
  items: Array<{
    order: number;
    item: DocumentItemDto;
    posology: string;
  }>;
}

@Component({
  selector: 'app-document-print-preview',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, QrCodeComponent],
  template: `
    @if (document(); as doc) {
      <div class="document-preview-wrapper" style="max-width: 860px; margin: 0 auto;">
        <!-- Barra de Ferramentas Superior (Oculta na Impressão) -->
        <div class="document-preview-toolbar no-print" style="display: flex; justify-content: space-between; align-items: center; background: white; padding: 16px 20px; border-bottom: 1px solid var(--line); border-radius: 8px 8px 0 0; gap: 12px; flex-wrap: wrap;">
          <div>
            <span class="eyebrow">ÁREA CLÍNICA</span>
            <h3 style="margin: 2px 0 0; font-size: 16px;">{{ doc.title }}</h3>
            <small style="color: var(--muted);">
              Status: {{ getStatusLabel(doc.status) }}
              @if (doc.type === 'PRESCRIPTION') {
                · {{ rxMeta().label }} · {{ prescriptionCopies().length }} {{ prescriptionCopies().length === 2 ? 'vias' : 'via' }}
              }
              · ID: {{ doc.id }}
            </small>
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

        <!-- Folhas A4 (1 via simples/atestados/exames ou 2 vias oficiais + termo C2) -->
        <div id="document-print-root" class="rx-print-stage">
          @if (doc.type === 'PRESCRIPTION') {
            @for (copyNum of prescriptionCopies(); track copyNum) {
              <article
                class="document-paper rx-official-paper"
                [attr.data-rx-tone]="rxMeta().tone"
                [attr.data-copy-number]="copyNum"
              >
                <div class="document-print-layout">
                  @if (isNotificationType()) {
                    <div
                      class="rx-notif-banner"
                      [class.tone-a]="effectiveRxType() === 'NOTIFICATION_A'"
                      [class.tone-b]="effectiveRxType() === 'NOTIFICATION_B1' || effectiveRxType() === 'NOTIFICATION_B2'"
                      [class.tone-c2]="effectiveRxType() === 'SPECIAL_RETINOID_C2'"
                    >
                      <div>
                        <strong>{{ rxMeta().officialHeader }}</strong>
                        @if (doc.notificationNumber) {
                          <span> · Notificação nº {{ doc.notificationNumber }}@if (doc.notificationSeries) { ({{ doc.notificationSeries }}) }</span>
                        }
                      </div>
                      <small>
                        Espelho clínico oficial pré-SNCR — conferir numeração do talonário físico correspondente (Portaria 344/98).
                      </small>
                    </div>
                  }

                  <!-- Cabeçalho Oficial -->
                  <div class="document-paper-header rx-official-header">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; flex-wrap: wrap;">
                      <div style="text-align: left; display: flex; align-items: flex-start; gap: 12px;">
                        @if (tenantTheme.logoUrl(); as logo) {
                          <img [src]="logo" [alt]="doc.clinicName || 'Logo'" style="max-height: 44px; max-width: 140px; object-fit: contain;" />
                        }
                        <div>
                          <p class="rx-official-clinic">
                            {{ doc.clinicName || tenantTheme.brandName() || 'AppClin Clínica Médica' }} · {{ doc.unitName || 'Unidade Central' }}
                          </p>
                          <h1 class="rx-official-title">
                            {{ effectiveRxType() === 'SIMPLE' ? doc.title : rxMeta().officialHeader }}
                          </h1>
                          @if (doc.validUntil) {
                            <p class="rx-official-validity">
                              Validade: até <strong>{{ doc.validUntil | date:'dd/MM/yyyy' }}</strong>
                              @if (effectiveRxType() === 'ANTIMICROBIAL') {
                                <span>(10 dias — RDC Anvisa nº 471/2021)</span>
                              } @else {
                                <span>(30 dias — Portaria SVS/MS nº 344/1998)</span>
                              }
                            </p>
                          }
                        </div>
                      </div>

                      <div class="rx-official-badges">
                        @if (prescriptionCopies().length === 2) {
                          <span class="rx-copy-badge">
                            {{ copyNum === 1 ? '1ª VIA — RETENÇÃO DA FARMÁCIA' : '2ª VIA — ORIENTAÇÃO AO PACIENTE' }}
                          </span>
                        }
                        <span class="badge" [class.status-1]="doc.status === 'COMPLETED'" [class.status-4]="doc.status === 'CANCELLED'">
                          {{ getStatusLabel(doc.status).toUpperCase() }}
                        </span>
                      </div>
                    </div>
                  </div>

                  <!-- Identificação do Emitente e Paciente -->
                  <div class="rx-official-identity-grid">
                    <div class="rx-identity-box">
                      <h4>Identificação do Emitente</h4>
                      <p><strong>{{ doc.authorName }}</strong> · {{ doc.doctorRegistration || 'CRM' }}</p>
                      <p>{{ doc.clinicName || 'AppClin Clínica Médica' }} · {{ doc.unitName || 'Unidade Central' }}</p>
                      @if (doc.issuerAddress) {
                        <p>Endereço: {{ doc.issuerAddress }}</p>
                      }
                      @if (doc.issuerPhone) {
                        <p>Telefone: {{ doc.issuerPhone }}</p>
                      }
                    </div>

                    <div class="rx-identity-box">
                      <h4>Identificação do Paciente</h4>
                      <p><strong>{{ doc.patientName }}</strong></p>
                      <p>
                        Nasc.: {{ (doc.patientDob | date:'dd/MM/yyyy') || 'Não informado' }}
                        @if (doc.patientAgeLabel) {
                          · Idade: {{ doc.patientAgeLabel }}
                        }
                        @if (effectiveRxType() === 'ANTIMICROBIAL' || effectiveRxType() === 'SPECIAL_RETINOID_C2') {
                          · Sexo: {{ formatPatientSex(doc.patientSex) }}
                        }
                      </p>
                      @if (doc.patientFullAddress) {
                        <p>Endereço: {{ doc.patientFullAddress }}</p>
                      } @else if (rxMeta().requiresPatientAddress) {
                        <p style="color: #9a3030;">Endereço: Não informado</p>
                      }
                      <p>Emissão: {{ doc.documentDate | date:'dd/MM/yyyy' }}</p>
                    </div>
                  </div>

                  <!-- Itens Prescritos Agrupados por Via -->
                  <div class="document-paper-content rx-official-content">
                    @if (rxRouteGroups().length > 0) {
                      @for (group of rxRouteGroups(); track group.route) {
                        <div class="rx-a4-route-group" style="margin-bottom: 18px;">
                          <div class="rx-a4-route-title">{{ group.route }}</div>
                          @for (entry of group.items; track entry.order) {
                            <div class="rx-a4-med-row" style="margin-bottom: 14px;">
                              <div class="rx-a4-med-top">
                                <span>
                                  {{ entry.order }}. {{ entry.item.name }}@if (entry.item.presentation) { — {{ entry.item.presentation }} }
                                </span>
                                <span class="rx-a4-leader"></span>
                                @if (entry.item.quantity) {
                                  <span>{{ entry.item.quantity }}</span>
                                }
                              </div>
                              <div class="rx-a4-posology">{{ entry.posology }}</div>
                            </div>
                          }
                        </div>
                      }
                    } @else {
                      <p class="time-muted">Nenhum medicamento registrado.</p>
                    }

                    @if (doc.justification) {
                      <div style="margin-top: 20px; padding: 12px; background: #fafbfa; border-radius: 6px; border: 1px solid var(--line);">
                        <strong style="font-size: 13px;">Orientações gerais:</strong>
                        <p style="margin: 4px 0 0; font-size: 13px; white-space: pre-wrap;">{{ doc.justification }}</p>
                      </div>
                    }
                  </div>

                  <!-- Assinatura do Médico -->
                  <div class="rx-official-signature">
                    <div class="rx-a4-sign-line"></div>
                    <p style="margin: 0;"><strong>{{ doc.authorName }}</strong> · {{ doc.doctorRegistration || 'CRM' }}</p>
                    <small>Emitido em {{ doc.documentDate | date:'dd/MM/yyyy' }}</small>
                  </div>

                  <!-- Quadros Legais de Comprador e Fornecedor (Portaria 344/98 Lista C1 e Notificações) -->
                  @if (effectiveRxType() === 'SPECIAL_CONTROL_C1' || isNotificationType()) {
                    <div class="rx-c1-boxes">
                      <div class="rx-c1-box">
                        <h5>Identificação do Comprador</h5>
                        <p>Nome: ________________________________________</p>
                        <p>Identidade: ___________________ Órgão Em.: ______</p>
                        <p>Endereço: ____________________________________</p>
                        <p>Cidade/UF: ___________________ Tel: ____________</p>
                      </div>
                      <div class="rx-c1-box">
                        <h5>Identificação do Fornecedor</h5>
                        <div class="rx-c1-stamp-area">Carimbo e Assinatura do Farmacêutico</div>
                        <p>Data da dispensação: ____ / ____ / ________</p>
                      </div>
                    </div>
                  }

                  <!-- Rodapé Técnico -->
                  <div class="document-paper-footer" style="display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap;">
                    <div style="display: flex; flex-direction: column; gap: 4px; flex: 1 1 280px;">
                      <p style="margin: 0;">
                        <strong>{{ isSigned() ? 'Assinado digitalmente (PAdES / ICP-Brasil)' : 'Conferência documental / assinatura física ou eletrônica' }}</strong>
                        @if (signedAt()) {
                          · {{ signedAt() | date:'dd/MM/yyyy HH:mm' }}
                        }
                      </p>
                      @if (effectiveSignerCn()) {
                        <p style="margin: 0; font-size: 11px;">Certificado: {{ effectiveSignerCn() }}</p>
                      }
                      <p style="margin: 0;">
                        Identificador: {{ doc.id }}
                        @if (doc.splitGroupId) {
                          · Grupo de desmembramento: {{ doc.splitGroupId }}
                        }
                      </p>
                      @if (doc.validationCode) {
                        <p style="margin: 0; font-size: 11px;">
                          Validação pública: <strong>{{ doc.validationCode }}</strong> · {{ validationPath() }}
                        </p>
                      }
                      @if (doc.contentHashSha256) {
                        <p style="margin: 0; font-size: 10px; font-family: monospace;">
                          SHA-256: {{ doc.contentHashSha256.slice(0, 24) }}...
                        </p>
                      }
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
                    @if (doc.status === 'COMPLETED' && doc.validationCode) {
                      <div style="display: flex; flex-direction: column; align-items: center; gap: 3px;">
                        <app-qr-code [value]="validationUrl()" [size]="74" />
                        <span style="font-size: 10px; font-family: monospace;">{{ doc.validationCode }}</span>
                      </div>
                    }
                  </div>
                </div>
              </article>
            }

            <!-- Página Adicional Obrigatória: Termo de Consentimento Lista C2 -->
            @if (effectiveRxType() === 'SPECIAL_RETINOID_C2') {
              <article class="document-paper rx-consent-paper">
                <div class="document-print-layout">
                  <div class="document-paper-header rx-official-header">
                    <p class="rx-official-clinic">{{ doc.clinicName || 'AppClin Clínica Médica' }} · Lista C2 (Portaria 344/98)</p>
                    <h1 class="rx-official-title">TERMO DE CONHECIMENTO DE RISCO E CONSENTIMENTO PÓS-INFORMAÇÃO</h1>
                  </div>
                  <div class="document-paper-content" style="min-height: 260px; font-size: 13.5px; line-height: 1.7;">
                    <p>
                      Eu, <strong>{{ doc.patientName }}</strong>, declaro que recebi do(a) médico(a)
                      <strong>{{ doc.authorName }}</strong> ({{ doc.doctorRegistration || 'CRM' }}) todas as orientações sobre
                      riscos, efeitos adversos, teratogenicidade e cuidados obrigatórios referentes ao uso de retinoide sistêmico
                      (<strong>{{ doc.items[0]?.name || 'Retinoide Lista C2' }}</strong>), comprometendo-me a seguir rigorosamente a prescrição
                      e a não compartilhar este medicamento com terceiros.
                    </p>
                    @if (doc.notificationNumber) {
                      <p><strong>Vinculado à Notificação Especial C2 nº:</strong> {{ doc.notificationNumber }}</p>
                    }
                    <div class="rx-c1-boxes" style="margin-top: 48px;">
                      <div class="rx-c1-box" style="text-align: center; padding-top: 32px;">
                        <p>________________________________________</p>
                        <p><strong>{{ doc.patientName }}</strong> (Paciente / Responsável)</p>
                      </div>
                      <div class="rx-c1-box" style="text-align: center; padding-top: 32px;">
                        <p>________________________________________</p>
                        <p><strong>{{ doc.authorName }}</strong> ({{ doc.doctorRegistration || 'CRM' }})</p>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            }
          } @else {
            <!-- Atestados e Pedidos de Exames -->
            <article class="document-paper" style="background: white; width: 100%; max-width: 794px; min-height: 1123px; padding: 48px; box-shadow: 0 4px 16px rgba(0,0,0,0.08); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; position: relative;">
              <div class="document-print-layout">
                <div class="document-paper-header" style="border-bottom: 2px solid var(--ink); padding-bottom: 16px; margin-bottom: 24px;">
                  <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                    <div style="display: flex; align-items: flex-start; gap: 14px;">
                      @if (tenantTheme.logoUrl(); as logo) {
                        <img [src]="logo" [alt]="doc.clinicName || 'Logo'" style="max-height: 44px; max-width: 140px; object-fit: contain;" />
                      }
                      <div>
                        <p style="margin: 0; font-size: 13px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.5px;">
                          {{ doc.clinicName || tenantTheme.brandName() || 'AppClin Clínica Médica' }} · {{ doc.unitName || 'Unidade Central' }}
                        </p>
                        <h1 style="margin: 8px 0 0; font-size: 24px; color: var(--ink);">{{ doc.title }}</h1>
                      </div>
                    </div>
                    <span class="badge" [class.status-1]="doc.status === 'COMPLETED'" [class.status-4]="doc.status === 'CANCELLED'" style="font-size: 12px; font-weight: 700;">
                      {{ getStatusLabel(doc.status).toUpperCase() }}
                    </span>
                  </div>
                </div>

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
                  } @else if (doc.type === 'ATTENDANCE_DECLARATION') {
                    <div style="margin: 20px 0;">
                      <div style="margin-bottom: 18px; padding: 12px 14px; background: #f3f8f6; border: 1px solid #cde0d8; border-radius: 6px; font-size: 13.5px;">
                        <strong>Registro de Comparecimento:</strong>
                        Data {{ doc.documentDate | date:'dd/MM/yyyy' }}
                        @if (doc.arrivalTime && doc.departureTime) {
                          · Período das <strong>{{ doc.arrivalTime }}</strong> às <strong>{{ doc.departureTime }}</strong>
                        }
                        @if (doc.companionName) {
                          <div style="margin-top: 4px;">
                            <strong>Acompanhante:</strong> {{ doc.companionName }}@if (doc.companionDocument) { (Doc.: {{ doc.companionDocument }}) }
                          </div>
                        }
                      </div>
                      <p style="white-space: pre-wrap; margin: 16px 0; font-size: 15px; line-height: 1.8;">
                        {{ doc.text || 'Texto não preenchido.' }}
                      </p>
                    </div>
                  } @else if (doc.type === 'REFERRAL') {
                    <div style="margin: 16px 0;">
                      <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; padding: 12px 14px; background: #edf3fe; border: 1px solid #bdd3fa; border-radius: 6px; margin-bottom: 18px;">
                        <div>
                          <span style="font-size: 11px; text-transform: uppercase; color: #1c4e8a; font-weight: 700; display: block;">Encaminhamento para Especialidade / Serviço</span>
                          <strong style="font-size: 16px; color: var(--ink);">{{ doc.targetSpecialty || 'Especialidade não informada' }}</strong>
                        </div>
                        <span class="rx-list-pill" [attr.data-tone]="doc.referralUrgency === 'URGENCIA' ? 'c2' : (doc.referralUrgency === 'PRIORITARIO' ? 'c1' : 'b')">
                          Prioridade: {{ getReferralUrgencyLabel(doc.referralUrgency) }}
                        </span>
                      </div>

                      <h4 style="margin: 0 0 8px; font-size: 13px; text-transform: uppercase; color: var(--muted);">Resumo Clínico e Motivo da Referência</h4>
                      <p style="white-space: pre-wrap; margin: 0 0 18px; font-size: 14px; line-height: 1.7;">
                        {{ doc.text || 'Resumo clínico não informado.' }}
                      </p>

                      @if (doc.justification) {
                        <div style="margin-bottom: 24px; padding: 12px; background: #fafbfa; border-radius: 6px; border: 1px solid var(--line);">
                          <strong style="font-size: 13px;">Exames realizados / Medicações em uso:</strong>
                          <p style="margin: 4px 0 0; font-size: 13px; white-space: pre-wrap;">{{ doc.justification }}</p>
                        </div>
                      }

                      <div class="rx-counter-referral-box">
                        <h5>CONTRARREFERÊNCIA (Preenchimento pelo Especialista Consultado)</h5>
                        <p>Conduta / Parecer: ____________________________________________________________________________</p>
                        <p>_______________________________________________________________________________________________</p>
                        <p>Profissional / CRM: ________________________________________ Data: ____ / ____ / ________</p>
                      </div>
                    </div>
                  } @else if (doc.type === 'MEDICAL_REPORT') {
                    <div style="margin: 16px 0;">
                      @if (doc.reportPurpose) {
                        <div style="margin-bottom: 16px; padding: 10px 14px; background: #f8faf9; border: 1px solid var(--line); border-radius: 6px; font-size: 13.5px;">
                          <strong>Finalidade:</strong> {{ doc.reportPurpose }}
                        </div>
                      }

                      <p style="white-space: pre-wrap; margin: 14px 0; font-size: 14.5px; line-height: 1.75;">
                        {{ doc.text || 'Conteúdo clínico não informado.' }}
                      </p>

                      @if (doc.cidCode && doc.showCidOnPrint) {
                        <div style="margin: 18px 0; padding: 10px 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px;">
                          <p style="margin: 0; font-size: 14px; color: #1e293b;">
                            <strong>CID-10:</strong> {{ doc.cidCode }} - {{ doc.cidDescription || 'Diagnóstico codificado' }}
                          </p>
                        </div>
                      }

                      @if (doc.justification) {
                        <div style="margin-top: 18px; padding: 12px; background: #fafbfa; border-radius: 6px; border: 1px solid var(--line);">
                          <strong style="font-size: 13px;">Conclusão / Recomendações:</strong>
                          <p style="margin: 4px 0 0; font-size: 13.5px; white-space: pre-wrap;">{{ doc.justification }}</p>
                        </div>
                      }
                    </div>
                  } @else if (doc.type === 'CONSENT_TERM') {
                    <div style="margin: 16px 0;">
                      <p style="white-space: pre-wrap; margin: 14px 0; font-size: 14.5px; line-height: 1.75;">
                        {{ doc.text || 'Texto do termo não preenchido.' }}
                      </p>

                      @if (doc.justification) {
                        <div style="margin: 16px 0; padding: 12px; background: #fafbfa; border-radius: 6px; border: 1px solid var(--line);">
                          <strong style="font-size: 13px;">Observações específicas discutidas:</strong>
                          <p style="margin: 4px 0 0; font-size: 13px; white-space: pre-wrap;">{{ doc.justification }}</p>
                        </div>
                      }

                      <div style="margin: 16px 0; padding: 10px 12px; background: #eef8f4; border: 1px solid #b5dad0; border-radius: 6px; font-size: 12.5px; color: #0f5b4e;">
                        <strong>Registro de Aceite:</strong>
                        {{ doc.patientAcceptedTerm ? 'Paciente / responsável confirmou ciência e aceite livre e esclarecido.' : 'Aguardando confirmação de aceite.' }}
                      </div>

                      <div class="rx-c1-boxes" style="margin-top: 40px;">
                        <div class="rx-c1-box" style="text-align: center; padding-top: 32px;">
                          <p>________________________________________</p>
                          <p><strong>{{ doc.patientName }}</strong> (Paciente / Responsável)</p>
                        </div>
                        <div class="rx-c1-box" style="text-align: center; padding-top: 32px;">
                          <p>________________________________________</p>
                          <p><strong>{{ doc.authorName }}</strong> ({{ doc.doctorRegistration || 'CRM' }})</p>
                        </div>
                      </div>
                    </div>
                  } @else {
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

                <div class="document-paper-footer" style="border-top: 1px solid var(--line); padding-top: 18px; margin-top: 40px; font-size: 12px; color: var(--muted); display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap;">
                  <div style="display: flex; flex-direction: column; gap: 4px; flex: 1 1 280px;">
                    <p style="margin: 0;">
                      <strong>{{ isSigned() ? 'Assinado digitalmente (PAdES / ICP-Brasil)' : 'Sem assinatura digital' }}</strong>
                      @if (signedAt()) {
                        · {{ signedAt() | date:'dd/MM/yyyy HH:mm' }}
                      }
                    </p>
                    @if (effectiveSignerCn()) {
                      <p style="margin: 0; font-size: 11px;">Certificado: {{ effectiveSignerCn() }}</p>
                    }
                    <p style="margin: 0;">Autor: {{ doc.authorName }} ({{ doc.doctorRegistration || 'CRM' }})@if (doc.encounterId) { · Atendimento ID: {{ doc.encounterId }} }</p>
                    <p style="margin: 0;">Identificador interno do documento: {{ doc.id }}</p>
                    @if (doc.validationCode) {
                      <p style="margin: 0; font-size: 11px;">
                        Validação pública: <strong>{{ doc.validationCode }}</strong> · {{ validationPath() }}
                      </p>
                    }
                    @if (doc.contentHashSha256) {
                      <p style="margin: 0; font-size: 10px; font-family: monospace;">
                        SHA-256: {{ doc.contentHashSha256.slice(0, 24) }}...
                      </p>
                    }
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
                  @if (doc.status === 'COMPLETED' && doc.validationCode) {
                    <div style="display: flex; flex-direction: column; align-items: center; gap: 3px;">
                      <app-qr-code [value]="validationUrl()" [size]="74" />
                      <span style="font-size: 10px; font-family: monospace;">{{ doc.validationCode }}</span>
                    </div>
                  }
                </div>
              </div>
            </article>
          }
        </div>

        <!-- Seção de Ações do Documento (Oculta na Impressão) -->
        @if (doc.status === 'COMPLETED') {
          <section class="clinical-section document-operations no-print" style="margin-top: 20px; padding: 20px; background: white; border-radius: 8px; border: 1px solid var(--line);">
            <h3 style="margin: 0 0 12px; font-size: 16px;">Ações e Envio do Documento</h3>
            <p style="margin: 0 0 14px; font-size: 13px; color: var(--muted);">
              {{ isSigned() ? 'Assinatura eletrônica registrada' : 'Assinatura pendente' }} ·
              {{ isSentWhatsapp() ? 'Envio registrado via WhatsApp' : 'Envio pendente' }}
            </p>

            <div style="display: flex; gap: 10px; flex-wrap: wrap;">
              @if (canPerformAuthorActions() && !isSigned()) {
                <button
                  type="button"
                  class="button primary"
                  [disabled]="isSigning()"
                  (click)="simulateSignature()"
                >
                  <app-icon [name]="'lock'" [size]="16" />
                  {{ isSigning() ? 'Assinando documento...' : 'Assinar Digitalmente (PAdES)' }}
                </button>
              } @else if (isSigned() && hasSignedPdf()) {
                <button
                  type="button"
                  class="button secondary"
                  (click)="downloadSignedPdf(doc)"
                >
                  <app-icon [name]="'download'" [size]="16" />
                  Baixar PDF Assinado
                </button>
              }

              <button
                type="button"
                class="button"
                (click)="openSendPanel.set(true); openEmailPanel.set(false)"
              >
                <app-icon [name]="'send'" [size]="16" />
                {{ isSentWhatsapp() ? 'Enviar novamente por WhatsApp' : 'Enviar por WhatsApp' }}
              </button>

              <button
                type="button"
                class="button"
                (click)="openSendEmail()"
              >
                <app-icon [name]="'send'" [size]="16" />
                Enviar por E-mail
              </button>

              @if (canPerformAuthorActions()) {
                <button
                  type="button"
                  class="button"
                  (click)="correct.emit(doc)"
                >
                  Criar versão corrigida (retificação)
                </button>
              }
            </div>

            @if (openSendPanel()) {
              <div style="margin-top: 20px; padding: 16px; background: #f8faf8; border: 1px solid var(--line); border-radius: 8px;">
                <h4 style="margin: 0 0 10px; font-size: 14px;">Conferir Destinatário para Envio</h4>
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
                  Olá! Há um documento clínico disponível para consulta emitido pela clínica. Em caso de dúvidas, entre em contato com a recepção.
                </blockquote>

                <div style="margin: 10px 0;">
                  <label class="field" style="font-size: 13px;">
                    Modo de entrega
                    <select [(ngModel)]="deliveryMode" name="deliveryMode">
                      <option value="SECURE_LINK">Link Seguro LGPD (/validar/{{ doc.validationCode || '...' }})</option>
                      <option value="PDF_DIRECT">PDF Assinado Direto (anexo WhatsApp)</option>
                    </select>
                  </label>
                </div>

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
                    {{ isSendingWhatsapp() ? 'Enviando...' : 'Confirmar envio' }}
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

            @if (openEmailPanel()) {
              <div style="margin-top: 20px; padding: 16px; background: #f8faf8; border: 1px solid var(--line); border-radius: 8px;">
                <h4 style="margin: 0 0 10px; font-size: 14px;">Enviar Documento por E-mail</h4>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 12px;">
                  <label class="field" style="font-size: 13px; margin-bottom: 0;">
                    E-mail de destino *
                    <input
                      type="email"
                      [(ngModel)]="emailRecipient"
                      name="emailRecipient"
                      placeholder="paciente@exemplo.com"
                    />
                  </label>
                  <label class="field" style="font-size: 13px; margin-bottom: 0;">
                    Modo de entrega
                    <select [(ngModel)]="emailDeliveryMode" name="emailDeliveryMode">
                      <option value="PDF_DIRECT">PDF em anexo (recomendado)</option>
                      <option value="SECURE_LINK">Link Seguro LGPD (/validar/{{ doc.validationCode || '...' }})</option>
                    </select>
                  </label>
                </div>
                <div style="display: flex; gap: 10px;">
                  <button
                    type="button"
                    class="button primary compact"
                    [disabled]="isSendingEmail() || !emailRecipient.trim().includes('@')"
                    (click)="confirmSendEmail()"
                  >
                    {{ isSendingEmail() ? 'Enviando...' : 'Confirmar envio por E-mail' }}
                  </button>
                  <button
                    type="button"
                    class="button compact"
                    (click)="openEmailPanel.set(false)"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            }

            @if (deliveries().length > 0) {
              <div style="margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--line);">
                <strong style="font-size: 13px;">Histórico de envios (WhatsApp e E-mail)</strong>
                <div style="display: flex; flex-direction: column; gap: 6px; margin-top: 8px;">
                  @for (delivery of deliveries(); track delivery.id) {
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12px; padding: 8px 10px; background: #f8fafc; border: 1px solid var(--line); border-radius: 6px;">
                      <div>
                        <strong>{{ delivery.channel === 'EMAIL' ? 'E-mail' : 'WhatsApp' }}</strong>
                        · {{ delivery.deliveryMode === 'PDF_DIRECT' ? 'PDF Direto' : 'Link Seguro LGPD' }}
                        · {{ delivery.recipientEmail || delivery.recipientPhone }} · {{ delivery.sentAt | date:'dd/MM/yyyy HH:mm' }}
                        <span style="color: var(--muted);">({{ delivery.providerCode }})</span>
                      </div>
                      <span class="badge" [class.status-1]="delivery.deliveryStatus === 'DELIVERED' || delivery.deliveryStatus === 'READ'" [class.status-4]="delivery.deliveryStatus === 'FAILED'">
                        {{ formatDeliveryStatus(delivery.deliveryStatus) }}
                      </span>
                    </div>
                  }
                </div>
              </div>
            }

            @if (canPerformAuthorActions()) {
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
            }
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
  readonly tenantTheme = inject(TenantThemeService);

  readonly document = input<DocumentResponseDto | null>(null);
  readonly recipientPatient = signal<PatientResponseDto | null>(null);

  readonly close = output<void>();
  readonly updated = output<DocumentResponseDto>();
  readonly correct = output<DocumentResponseDto>();

  readonly isSigned = signal<boolean>(false);
  readonly signedAt = signal<string | null>(null);
  readonly isSigning = signal<boolean>(false);
  readonly localHasSignedPdf = signal<boolean>(false);
  readonly localSignerCn = signal<string | null>(null);

  readonly hasSignedPdf = computed(() => this.localHasSignedPdf() || Boolean(this.document()?.hasSignedPdf));
  readonly effectiveSignerCn = computed(() => this.localSignerCn() || this.document()?.signerCertificateCn || null);

  readonly validationPath = computed(() => {
    const code = this.document()?.validationCode;
    return code ? `/validar/${code}` : '';
  });

  readonly validationUrl = computed(() => {
    const path = this.validationPath();
    if (!path) return '';
    const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : 'https://ordario.com.br';
    return `${origin}${path}`;
  });

  readonly openSendPanel = signal<boolean>(false);
  readonly openEmailPanel = signal<boolean>(false);
  readonly recipientChecked = signal<boolean>(false);
  readonly isSendingWhatsapp = signal<boolean>(false);
  readonly isSendingEmail = signal<boolean>(false);
  readonly isSentWhatsapp = signal<boolean>(false);
  readonly deliveries = signal<DocumentDeliveryResponseDto[]>([]);
  deliveryMode: DocumentDeliveryMode = 'SECURE_LINK';
  emailDeliveryMode: DocumentDeliveryMode = 'PDF_DIRECT';
  emailRecipient = '';

  readonly isCancelling = signal<boolean>(false);
  cancelReason: string = '';

  readonly effectiveRxType = computed<PrescriptionType>(() => {
    const doc = this.document();
    return doc?.prescriptionType || 'SIMPLE';
  });

  readonly rxMeta = computed(() => {
    return PRESCRIPTION_TYPE_META[this.effectiveRxType()] || PRESCRIPTION_TYPE_META.SIMPLE;
  });

  readonly isNotificationType = computed(() => {
    const t = this.effectiveRxType();
    return t === 'NOTIFICATION_B1' || t === 'NOTIFICATION_B2' || t === 'NOTIFICATION_A' || t === 'SPECIAL_RETINOID_C2';
  });

  readonly prescriptionCopies = computed<number[]>(() => {
    const doc = this.document();
    if (!doc || doc.type !== 'PRESCRIPTION') return [1];
    const count = doc.copiesCount ?? this.rxMeta().copiesCount;
    return count === 2 ? [1, 2] : [1];
  });

  readonly rxRouteGroups = computed<OfficialRouteGroup[]>(() => {
    const doc = this.document();
    if (!doc || doc.type !== 'PRESCRIPTION' || !doc.items?.length) return [];
    const groups = new Map<string, OfficialRouteGroup['items']>();
    let order = 1;
    for (const item of doc.items) {
      const routeHeading = this.formatRouteHeading(item.route);
      if (!groups.has(routeHeading)) {
        groups.set(routeHeading, []);
      }
      groups.get(routeHeading)!.push({
        order: order++,
        item,
        posology: this.formatPosology(item)
      });
    }
    return Array.from(groups.entries()).map(([route, items]) => ({ route, items }));
  });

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
      this.isSigned.set(doc?.signatureStatus === 'SIGNED');
      this.signedAt.set(doc?.signedAt || null);
      this.localHasSignedPdf.set(Boolean(doc?.hasSignedPdf));
      this.localSignerCn.set(doc?.signerCertificateCn || null);
      this.openSendPanel.set(false);
      this.recipientChecked.set(false);
      this.isSentWhatsapp.set(false);
      this.deliveries.set([]);
      this.cancelReason = '';
      this.recipientPatient.set(null);

      if (doc?.patientId && this.patientsService) {
        this.patientsService.getById(doc.patientId).subscribe({
          next: (patient) => this.recipientPatient.set(patient),
          error: () => {}
        });
      }
      if (doc?.id && doc.status === 'COMPLETED') {
        this.documentsService.listDeliveries(doc.id).subscribe({
          next: (list) => {
            this.deliveries.set(list);
            if (list.some((d) => d.deliveryStatus !== 'FAILED')) {
              this.isSentWhatsapp.set(true);
            }
          },
          error: () => {}
        });
      }
    });
  }

  getStatusLabel(status: any): string {
    return DOCUMENT_STATUS_LABELS[status as keyof typeof DOCUMENT_STATUS_LABELS] || status;
  }

  formatPatientSex(sex?: PatientSex | null): string {
    return sex ? PATIENT_SEX_LABELS[sex] || 'Não informado' : 'Não informado';
  }

  getReferralUrgencyLabel(urgency?: string | null): string {
    switch (urgency) {
      case 'URGENCIA':
        return 'Urgência';
      case 'PRIORITARIO':
        return 'Prioritário';
      default:
        return 'Eletivo';
    }
  }

  canPerformAuthorActions(): boolean {
    return this.auth.isDoctor();
  }

  printDocument(): void {
    window.print();
  }

  simulateSignature(): void {
    const doc = this.document();
    if (!doc) return;
    this.isSigning.set(true);
    this.documentsService.signDocument(doc.id).subscribe({
      next: (signed) => {
        this.isSigning.set(false);
        this.isSigned.set(signed.signatureStatus === 'SIGNED');
        this.signedAt.set(signed.signedAt || new Date().toISOString());
        this.localHasSignedPdf.set(Boolean(signed.hasSignedPdf));
        this.localSignerCn.set(signed.signerCertificateCn || null);
        this.toast.show('Documento assinado digitalmente com sucesso.');
        this.updated.emit(signed);
      },
      error: (err) => {
        this.isSigning.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao assinar documento digitalmente.');
      }
    });
  }

  downloadSignedPdf(doc: DocumentResponseDto): void {
    this.documentsService.downloadSignedPdf(doc.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `documento-assinado-${doc.validationCode || doc.id}.pdf`;
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: (err) => {
        this.toast.show(err?.error?.detail || 'Erro ao baixar PDF assinado.');
      }
    });
  }

  openSendEmail(): void {
    this.openSendPanel.set(false);
    this.openEmailPanel.set(true);
    if (!this.emailRecipient) {
      this.emailRecipient = this.recipientPatient()?.email?.trim() || '';
    }
  }

  confirmSendEmail(): void {
    const doc = this.document();
    const email = this.emailRecipient.trim();
    if (!doc || !email.includes('@')) return;
    this.isSendingEmail.set(true);
    this.documentsService.sendDocumentEmail(doc.id, {
      deliveryMode: this.emailDeliveryMode,
      recipientEmail: email
    }).subscribe({
      next: (delivery) => {
        this.isSendingEmail.set(false);
        this.openEmailPanel.set(false);
        this.deliveries.update((list) => [delivery, ...list]);
        this.toast.show('Documento enviado por e-mail com sucesso.');
      },
      error: (err) => {
        this.isSendingEmail.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao enviar documento por e-mail.');
      }
    });
  }

  confirmSendWhatsapp(): void {
    const doc = this.document();
    if (!doc || !this.recipientChecked() || !this.canSendWhatsapp()) return;
    this.isSendingWhatsapp.set(true);
    this.documentsService.sendDocumentWhatsapp(doc.id, { deliveryMode: this.deliveryMode }).subscribe({
      next: (delivery) => {
        this.isSendingWhatsapp.set(false);
        this.isSentWhatsapp.set(true);
        this.openSendPanel.set(false);
        this.deliveries.update((list) => [delivery, ...list]);
        if (delivery.whatsappUrl && (delivery.providerCode === 'WA_ME' || delivery.providerCode === 'SANDBOX')) {
          if (typeof window !== 'undefined') {
            window.open(delivery.whatsappUrl, '_blank', 'noopener,noreferrer');
          }
          this.toast.show('WhatsApp aberto com o documento pronto para envio!');
        } else {
          this.toast.show('Documento enviado via WhatsApp com sucesso.');
        }
      },
      error: (err) => {
        this.isSendingWhatsapp.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao enviar documento por WhatsApp.');
      }
    });
  }

  formatDeliveryStatus(status: DeliveryStatus): string {
    switch (status) {
      case 'DELIVERED':
        return 'ENTREGUE';
      case 'READ':
        return 'LIDA';
      case 'SENT':
        return 'ENVIADA';
      case 'FAILED':
        return 'FALHOU';
      default:
        return 'NA FILA';
    }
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

  private formatRouteHeading(route?: string): string {
    const raw = (route || 'Oral').trim();
    const norm = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (norm.startsWith('uso ') || norm.startsWith('via ')) {
      return raw.toUpperCase();
    }
    return `USO ${raw.toUpperCase()}`;
  }

  private formatPosology(item: DocumentItemDto): string {
    const routeRaw = (item.route || 'Oral').trim();
    const norm = routeRaw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    let verb = 'Tomar';
    if (norm.includes('nasal') || norm.includes('topic') || norm.includes('dermat')) verb = 'Aplicar';
    else if (norm.includes('oftalm') || norm.includes('ocular')) verb = 'Instilar';
    else if (norm.includes('inalat')) verb = 'Inalar';

    const parts = [
      item.dose?.trim() ? `${verb} ${item.dose.trim()}` : '',
      routeRaw ? `(Via ${routeRaw})` : '',
      item.frequency?.trim() || '',
      item.duration?.trim() || ''
    ].filter(Boolean);
    const base = parts.join(', ');
    const notes = item.notes?.trim() ? ` ${item.notes.trim()}` : '';
    return base ? `${base}.${notes}` : notes.trim() || 'Conforme orientação médica.';
  }
}
