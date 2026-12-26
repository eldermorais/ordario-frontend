import { Component, OnInit, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  HealthInsurerDto,
  InsurerProcedureDto,
  TissBatchDto,
  TissBillingService,
  TissDisallowanceDto,
  TissGuideDto,
  TissGuideType
} from '../services/tiss-billing.service';
import { PatientsService } from '../../patients/services/patients.service';
import { AgendaService } from '../../agenda/services/agenda.service';
import { ToastService } from '../../../core/services/toast.service';
import { CentsCurrencyPipe } from '../../../shared/pipes/cents-currency.pipe';
import { DrawerComponent } from '../../../shared/components/drawer/drawer.component';
import { formatLocalDate } from '../../../shared/utils/date-utils';
import { PatientSummaryDto } from '../../../models/patient.models';
import { ProfessionalResponseDto } from '../../../models/catalog.models';
import {
  ImportDuplicateStrategy,
  ImportPreviewResponseDto
} from '../../settings/import-migration-panel.component';

@Component({
  selector: 'app-tiss-billing-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, CentsCurrencyPipe, DrawerComponent],
  template: `
    <div class="tiss-subtabs">
      <button type="button" class="button compact" [class.primary]="subTab() === 'insurers'" (click)="subTab.set('insurers')">
        Convênios & TUSS ({{ insurers().length }})
      </button>
      <button type="button" class="button compact" [class.primary]="subTab() === 'guides'" (click)="subTab.set('guides')">
        Guias & Lotes XML ({{ guides().length }})
      </button>
      <button type="button" class="button compact" [class.primary]="subTab() === 'disallowances'" (click)="subTab.set('disallowances')">
        Glosas e Recursos ({{ disallowances().length }})
      </button>
    </div>

    @if (subTab() === 'insurers') {
      <section class="patients-card">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px;">
          <h2 style="margin: 0;">Operadoras Cadastradas</h2>
          <button type="button" class="button primary compact" (click)="openCreateInsurerDrawer()">
            Novo Convênio
          </button>
        </div>
        @if (insurers().length === 0) {
          <p class="empty-note">Nenhum convênio cadastrado ainda.</p>
        } @else {
          <div class="table-scroll">
            <table class="patient-table">
              <thead>
                <tr>
                  <th>Nome Fantasia</th>
                  <th>Registro ANS</th>
                  <th>CNPJ</th>
                  <th>TISS</th>
                  <th>Prazo</th>
                  <th>Tabela TUSS</th>
                </tr>
              </thead>
              <tbody>
                @for (ins of insurers(); track ins.id) {
                  <tr>
                    <td><strong>{{ ins.tradeName }}</strong><br><small>{{ ins.corporateName }}</small></td>
                    <td><code>{{ ins.ansCode }}</code></td>
                    <td>{{ ins.cnpj }}</td>
                    <td>{{ ins.tissVersion }}</td>
                    <td>{{ ins.paymentTermDays }} dias</td>
                    <td>
                      <div class="row-actions">
                        <button type="button" class="table-action" (click)="startEditInsurer(ins)">
                          Editar
                        </button>
                        <button type="button" class="table-action" style="color: var(--primary); font-weight: 600;" (click)="selectInsurerForTuss(ins)">
                          Ver TUSS
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

      </section>

      <app-drawer
        [isOpen]="selectedInsurer() !== null"
        [title]="'Tabela TUSS — ' + (selectedInsurer()?.tradeName || '')"
        kicker="CONVÊNIOS & TISS"
        width="700px"
        (closed)="selectedInsurer.set(null)"
      >
        @if (selectedInsurer(); as sel) {
          <div class="panel-body">
            <div style="display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; margin-bottom: 12px;">
              <button type="button" class="button secondary compact" id="btn-tuss-template-xlsx" (click)="downloadTussTemplate('xlsx')">
                Modelo TUSS (.xlsx)
              </button>
              <button type="button" class="button secondary compact" id="btn-tuss-template-csv" (click)="downloadTussTemplate('csv')">
                Modelo TUSS (.csv)
              </button>
            </div>

            <div style="display: flex; gap: 12px; align-items: flex-end; flex-wrap: wrap; padding: 12px; background: #f8fbfa; border: 1px solid var(--line); border-radius: 10px; margin-bottom: 14px;">
              <label class="field" style="margin: 0; flex: 1; min-width: 220px;">
                Importar Tabela TUSS (.xlsx ou .csv)
                <input
                  id="tuss-file-input"
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  (change)="onTussFileSelected($event)"
                />
              </label>
              @if (tussFile(); as tf) {
                <button
                  type="button"
                  class="button primary compact"
                  id="btn-tuss-dry-run"
                  [disabled]="tussPreviewing() || tussCommitting()"
                  (click)="runTussPreview(sel.id)"
                >
                  {{ tussPreviewing() ? 'Validando...' : 'Simular Importação (Dry-Run)' }}
                </button>
              }
            </div>

            @if (tussPreviewResult(); as tprev) {
              <div style="padding: 12px; border: 1px solid #cde7dc; background: #f4fbf8; border-radius: 10px; margin-bottom: 14px;">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 10px;">
                  <div style="display: flex; gap: 14px; flex-wrap: wrap; font-size: 13px;">
                    <span>Total: <strong>{{ tprev.totalRows }}</strong></span>
                    <span style="color: var(--primary);">Novos: <strong>{{ tprev.newCount }}</strong></span>
                    <span style="color: #b45309;">Duplicados: <strong>{{ tprev.duplicateCount }}</strong></span>
                    <span style="color: #b91c1c;">Erros: <strong>{{ tprev.errorCount }}</strong></span>
                  </div>
                  <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
                    <select
                      id="tuss-duplicate-strategy"
                      [ngModel]="tussDuplicateStrategy()"
                      (ngModelChange)="tussDuplicateStrategy.set($event)"
                    >
                      <option value="SKIP">Ignorar duplicados</option>
                      <option value="UPDATE_EXISTING">Atualizar valores</option>
                    </select>
                    <button
                      type="button"
                      class="button primary compact"
                      id="btn-tuss-confirm"
                      [disabled]="tussCommitting() || (tprev.newCount === 0 && (tprev.duplicateCount === 0 || tussDuplicateStrategy() === 'SKIP'))"
                      (click)="confirmTussImport(sel)"
                    >
                      {{ tussCommitting() ? 'Importando...' : 'Confirmar Importação TUSS' }}
                    </button>
                  </div>
                </div>
                @if (tprev.errors.length > 0) {
                  <div style="font-size: 12px; color: #991b1b;">
                    <strong>Erros ({{ tprev.errors.length }}):</strong>
                    @for (err of tprev.errors.slice(0, 4); track err.rowNumber) {
                      <div>Linha {{ err.rowNumber }} ({{ err.identifier }}): {{ err.reason }}</div>
                    }
                  </div>
                }
              </div>
            }

            @if (insurerProcedures().length === 0) {
              <p class="empty-note">Nenhum procedimento TUSS negociado cadastrado para este convênio.</p>
            } @else {
              <div class="table-scroll">
                <table class="patient-table">
                  <thead>
                    <tr>
                      <th>Código TUSS</th>
                      <th>Procedimento</th>
                      <th>Valor Acordado</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (proc of insurerProcedures(); track proc.id) {
                      <tr>
                        <td><code>{{ proc.tussCode }}</code></td>
                        <td>{{ proc.tussDescription || proc.procedureName }}</td>
                        <td><strong>{{ proc.agreedPriceCents | centsCurrency }}</strong></td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </div>
        }
      </app-drawer>

      <app-drawer
        [isOpen]="isInsurerDrawerOpen()"
        [title]="editingInsurerId() ? 'Editar Convênio / Operadora ANS' : 'Cadastrar Convênio / Operadora ANS'"
        kicker="CONVÊNIOS & TISS"
        width="520px"
        (closed)="closeInsurerDrawer()"
      >
        <div class="panel-body">
          <form (ngSubmit)="createInsurer()" style="display: flex; flex-direction: column; gap: 12px;">
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <label class="field">
                Registro ANS *
                <input type="text" [(ngModel)]="newInsurer.ansCode" name="ansCode" placeholder="Ex.: 359017" required />
              </label>
              <label class="field">
                CNPJ *
                <input type="text" [(ngModel)]="newInsurer.cnpj" name="insurerCnpj" placeholder="00.000.000/0001-00" required />
              </label>
            </div>
            <label class="field">
              Razão Social *
              <input type="text" [(ngModel)]="newInsurer.corporateName" name="corporateName" required />
            </label>
            <div style="display: grid; grid-template-columns: 1.5fr 1fr; gap: 12px;">
              <label class="field">
                Nome Fantasia *
                <input type="text" [(ngModel)]="newInsurer.tradeName" name="tradeName" required />
              </label>
              <label class="field">
                Prazo (dias)
                <input type="number" [(ngModel)]="newInsurer.paymentTermDays" name="paymentTermDays" min="1" />
              </label>
            </div>
            <div class="panel-footer" style="margin-top: 8px; padding: 0; border: 0; display: flex; gap: 10px; justify-content: flex-end;">
              <button type="button" class="button" (click)="closeInsurerDrawer()">Cancelar</button>
              <button type="submit" class="button primary" [disabled]="savingInsurer()">
                {{ savingInsurer() ? 'Salvando...' : (editingInsurerId() ? 'Salvar Alterações' : 'Cadastrar Convênio') }}
              </button>
            </div>
          </form>
        </div>
      </app-drawer>
    }

    @if (subTab() === 'guides') {
      <section class="patients-card" style="margin-bottom: 18px;">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px;">
          <h2 style="margin: 0;">Guias TISS</h2>
          <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
            <select [(ngModel)]="batchInsurerId" name="batchInsurerId" style="min-height: 36px; min-width: 230px; padding: 0 10px; border: 1px solid var(--line); border-radius: 6px;">
              <option value="">Convênio para Lote XML...</option>
              @for (ins of insurers(); track ins.id) {
                <option [value]="ins.id">{{ ins.tradeName }}</option>
              }
            </select>
            <button type="button" class="button compact" [disabled]="generatingBatch() || !batchInsurerId" (click)="generateBatch()">
              {{ generatingBatch() ? 'Gerando XML...' : 'Gerar Lote XML TISS' }}
            </button>
            <button type="button" class="button primary compact" (click)="openCreateGuideDrawer()">
              Nova Guia TISS
            </button>
          </div>
        </div>

        @if (guides().length === 0) {
          <p class="empty-note">Nenhuma guia TISS cadastrada.</p>
        } @else {
          <div class="table-scroll">
            <table class="patient-table">
              <thead>
                <tr>
                  <th>Guia</th>
                  <th>Convênio</th>
                  <th>Paciente</th>
                  <th>TUSS</th>
                  <th>Faturado</th>
                  <th>Aprovado / Glosa</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                @for (g of guides(); track g.id) {
                  <tr>
                    <td><strong>{{ g.guideNumber }}</strong><br><small>{{ g.serviceDate | date:'dd/MM/yyyy' }}</small></td>
                    <td>{{ g.insurerName }}</td>
                    <td>{{ g.patientName }}</td>
                    <td><code>{{ g.tussCode }}</code></td>
                    <td>{{ g.billedCents | centsCurrency }}</td>
                    <td>{{ g.approvedCents | centsCurrency }} / {{ g.disallowedCents | centsCurrency }}</td>
                    <td><span class="badge">{{ g.status }}</span></td>
                    <td>
                      <div class="row-actions">
                        @if (g.status === 'DRAFT') {
                          <button type="button" class="table-action" (click)="startEditGuide(g)">
                            Editar
                          </button>
                          <button type="button" class="table-action" style="color: var(--primary); font-weight: 600;" (click)="markReady(g)">
                            Pronta p/ Lote
                          </button>
                          <button type="button" class="table-action" style="color: #ad3d3d;" (click)="deleteGuide(g)">
                            Excluir
                          </button>
                        }
                        @if (g.status === 'SENT_IN_BATCH' || g.status === 'READY_FOR_BATCH') {
                          <button type="button" class="table-action" (click)="openSettlement(g)">
                            Baixa / Glosa
                          </button>
                        }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

      </section>

      <app-drawer
        [isOpen]="isGuideDrawerOpen()"
        [title]="editingGuideId() ? 'Editar Guia TISS' : 'Nova Guia TISS'"
        kicker="CONVÊNIOS & TISS"
        width="540px"
        (closed)="closeGuideDrawer()"
      >
        <div class="panel-body">
          <form (ngSubmit)="createGuide()" style="display: flex; flex-direction: column; gap: 12px;">
            <label class="field">
              Convênio *
              <select [(ngModel)]="newGuide.healthInsurerId" name="guideInsurerId" required>
                <option value="">Selecione...</option>
                @for (ins of insurers(); track ins.id) {
                  <option [value]="ins.id">{{ ins.tradeName }} (ANS {{ ins.ansCode }})</option>
                }
              </select>
            </label>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <label class="field">
                Paciente *
                <select [(ngModel)]="newGuide.patientId" name="guidePatientId" required>
                  <option value="">Selecione...</option>
                  @for (pat of patients(); track pat.id) {
                    <option [value]="pat.id">{{ pat.name }}</option>
                  }
                </select>
              </label>
              <label class="field">
                Profissional *
                <select [(ngModel)]="newGuide.doctorId" name="guideDoctorId" required>
                  <option value="">Selecione...</option>
                  @for (doc of doctors(); track doc.id) {
                    <option [value]="doc.id">{{ doc.fullName }}</option>
                  }
                </select>
              </label>
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <label class="field">
                Tipo de Guia
                <select [(ngModel)]="newGuide.guideType" name="guideType">
                  <option value="CONSULTATION">Consulta</option>
                  <option value="SP_SADT">SP/SADT</option>
                </select>
              </label>
              <label class="field">
                Carteirinha *
                <input type="text" [(ngModel)]="newGuide.beneficiaryCardNumber" name="cardNum" required />
              </label>
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px;">
              <label class="field">
                Código TUSS *
                <input type="text" [(ngModel)]="newGuide.tussCode" name="tussCode" placeholder="10101012" required />
              </label>
              <label class="field">
                Data Atendimento *
                <input type="date" [(ngModel)]="newGuide.serviceDate" name="serviceDate" required />
              </label>
              <label class="field">
                Valor Faturado (R$) *
                <input type="number" [(ngModel)]="newGuideBilledReais" name="billedReais" min="1" step="0.01" required />
              </label>
            </div>
            <div class="panel-footer" style="margin-top: 8px; padding: 0; border: 0; display: flex; gap: 10px; justify-content: flex-end;">
              <button type="button" class="button" (click)="closeGuideDrawer()">Cancelar</button>
              <button type="submit" class="button primary" [disabled]="savingGuide()">
                {{ savingGuide() ? 'Salvando...' : (editingGuideId() ? 'Salvar Alterações' : 'Criar Guia TISS') }}
              </button>
            </div>
          </form>
        </div>
      </app-drawer>

      <app-drawer
        [isOpen]="settlingGuide() !== null"
        [title]="'Registrar Baixa / Glosa — Guia ' + (settlingGuide()?.guideNumber || '')"
        kicker="CONVÊNIOS & TISS"
        width="500px"
        (closed)="settlingGuide.set(null)"
      >
        @if (settlingGuide(); as sg) {
          <div class="panel-body" style="display: flex; flex-direction: column; gap: 12px;">
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <label class="field">
                Aprovado (R$)
                <input type="number" [(ngModel)]="settleApprovedReais" name="settleApproved" min="0" step="0.01" />
              </label>
              <label class="field">
                Glosado (R$)
                <input type="number" [(ngModel)]="settleDisallowedReais" name="settleDisallowed" min="0" step="0.01" />
              </label>
            </div>
            <label class="field">
              Código ANS Glosa
              <input type="text" [(ngModel)]="settleReasonCode" name="settleReasonCode" placeholder="1801" />
            </label>
            <label class="field">
              Motivo
              <input type="text" [(ngModel)]="settleReasonDesc" name="settleReasonDesc" placeholder="Descrição da glosa" />
            </label>
            <div class="panel-footer" style="margin-top: 8px; padding: 0; border: 0; display: flex; gap: 10px; justify-content: flex-end;">
              <button type="button" class="button" (click)="settlingGuide.set(null)">Cancelar</button>
              <button type="button" class="button primary" (click)="submitSettlement()">Confirmar Baixa</button>
            </div>
          </div>
        }
      </app-drawer>

      <section class="patients-card">
        <h2>Lotes XML TISS (ANS 4.01.00)</h2>
        @if (batches().length === 0) {
          <p class="empty-note">Nenhum lote XML gerado.</p>
        } @else {
          <div class="table-scroll">
            <table class="patient-table">
              <thead>
                <tr>
                  <th>Lote</th>
                  <th>Convênio</th>
                  <th>Competência</th>
                  <th>Guias</th>
                  <th>Total Faturado</th>
                  <th>Hash MD5 Epílogo</th>
                  <th>XML</th>
                </tr>
              </thead>
              <tbody>
                @for (b of batches(); track b.id) {
                  <tr>
                    <td><strong>{{ b.batchNumber }}</strong></td>
                    <td>{{ b.insurerName }}</td>
                    <td>{{ b.competenceMonth }}</td>
                    <td>{{ b.totalGuides }}</td>
                    <td>{{ b.totalBilledCents | centsCurrency }}</td>
                    <td><code style="font-size: 11px;">{{ b.epilogueHash || '—' }}</code></td>
                    <td>
                      <div class="row-actions">
                        @if (b.hasXml) {
                          <button type="button" class="table-action" (click)="downloadXml(b)">
                            Baixar XML
                          </button>
                        }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    }

    @if (subTab() === 'disallowances') {
      <section class="patients-card">
        <h2>Glosas e Recursos</h2>
        @if (disallowances().length === 0) {
          <p class="empty-note">Nenhuma glosa registrada.</p>
        } @else {
          <div class="table-scroll">
            <table class="patient-table">
              <thead>
                <tr>
                  <th>Guia</th>
                  <th>Convênio / Paciente</th>
                  <th>Cód. ANS</th>
                  <th>Valor Glosado</th>
                  <th>Status</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                @for (d of disallowances(); track d.id) {
                  <tr>
                    <td><strong>{{ d.guideNumber }}</strong></td>
                    <td>{{ d.insurerName }}<br><small>{{ d.patientName }}</small></td>
                    <td><code>{{ d.ansReasonCode }}</code> · {{ d.reasonDescription }}</td>
                    <td><strong>{{ d.disallowedCents | centsCurrency }}</strong></td>
                    <td><span class="badge">{{ d.status }}</span></td>
                    <td>
                      @if (d.status === 'OPEN') {
                        <div class="row-actions">
                          <button type="button" class="table-action" style="color: var(--primary); font-weight: 600;" (click)="appeal(d)">
                            Registrar Recurso
                          </button>
                        </div>
                      } @else {
                        <small>{{ d.appealNote || '—' }}</small>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    }
  `,
  styles: [`
    .tiss-subtabs {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .tiss-form-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
      align-items: end;
    }
    .tiss-form-grid .field {
      margin-bottom: 0;
    }
    .tiss-form-grid > button {
      height: 44px;
      min-height: 44px;
      white-space: nowrap;
    }
    .patients-card {
      padding: 20px;
    }
    .empty-note {
      color: var(--muted);
      font-size: 13px;
      margin: 8px 0 0;
    }
  `]
})
export class TissBillingPanelComponent implements OnInit {
  private readonly tissService = inject(TissBillingService);
  private readonly patientsService = inject(PatientsService, { optional: true });
  private readonly agendaService = inject(AgendaService, { optional: true });
  private readonly toast = inject(ToastService);

  readonly unitId = input<string | null>(null);

  readonly subTab = signal<'insurers' | 'guides' | 'disallowances'>('insurers');
  readonly insurers = signal<HealthInsurerDto[]>([]);
  readonly selectedInsurer = signal<HealthInsurerDto | null>(null);
  readonly insurerProcedures = signal<InsurerProcedureDto[]>([]);
  readonly guides = signal<TissGuideDto[]>([]);
  readonly batches = signal<TissBatchDto[]>([]);
  readonly disallowances = signal<TissDisallowanceDto[]>([]);
  readonly patients = signal<PatientSummaryDto[]>([]);
  readonly doctors = signal<ProfessionalResponseDto[]>([]);

  readonly savingInsurer = signal(false);
  readonly savingGuide = signal(false);
  readonly editingInsurerId = signal<string | null>(null);
  readonly editingGuideId = signal<string | null>(null);
  readonly isInsurerDrawerOpen = signal(false);
  readonly isGuideDrawerOpen = signal(false);
  readonly generatingBatch = signal(false);
  readonly settlingGuide = signal<TissGuideDto | null>(null);

  newInsurer = {
    ansCode: '',
    cnpj: '',
    corporateName: '',
    tradeName: '',
    tissVersion: '4.01.00',
    paymentTermDays: 30
  };

  newGuide = {
    healthInsurerId: '',
    patientId: '',
    doctorId: '',
    guideType: 'CONSULTATION' as TissGuideType,
    beneficiaryCardNumber: '',
    tussCode: '10101012',
    serviceDate: formatLocalDate()
  };
  newGuideBilledReais = 150;
  batchInsurerId = '';

  settleApprovedReais = 0;
  settleDisallowedReais = 0;
  settleReasonCode = '1801';
  settleReasonDesc = 'Ausência de autorização prévia';

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.tissService.listInsurers().subscribe({
      next: (list) => {
        this.insurers.set(list);
        if (!this.batchInsurerId && list.length > 0) {
          this.batchInsurerId = list[0].id;
        }
      },
      error: () => {}
    });
    this.tissService.listGuides().subscribe({ next: (list) => this.guides.set(list), error: () => {} });
    this.tissService.listBatches().subscribe({ next: (list) => this.batches.set(list), error: () => {} });
    this.tissService.listDisallowances().subscribe({ next: (list) => this.disallowances.set(list), error: () => {} });

    if (this.patientsService) {
      this.patientsService.list(0, 100).subscribe({
        next: (res) => this.patients.set(res.content || []),
        error: () => {}
      });
    }
    if (this.agendaService) {
      this.agendaService.getProfessionals(true).subscribe({
        next: (docs) => this.doctors.set(docs || []),
        error: () => {}
      });
    }
  }

  openCreateInsurerDrawer(): void {
    this.editingInsurerId.set(null);
    this.newInsurer = { ansCode: '', cnpj: '', corporateName: '', tradeName: '', tissVersion: '4.01.00', paymentTermDays: 30 };
    this.isInsurerDrawerOpen.set(true);
  }

  startEditInsurer(insurer: HealthInsurerDto): void {
    this.editingInsurerId.set(insurer.id);
    this.newInsurer = {
      ansCode: insurer.ansCode,
      cnpj: insurer.cnpj,
      corporateName: insurer.corporateName,
      tradeName: insurer.tradeName,
      tissVersion: insurer.tissVersion || '4.01.00',
      paymentTermDays: insurer.paymentTermDays || 30
    };
    this.isInsurerDrawerOpen.set(true);
  }

  closeInsurerDrawer(): void {
    this.isInsurerDrawerOpen.set(false);
    this.editingInsurerId.set(null);
  }

  createInsurer(): void {
    this.savingInsurer.set(true);
    const editId = this.editingInsurerId();
    if (editId) {
      this.tissService.updateInsurer(editId, this.newInsurer).subscribe({
        next: (updated) => {
          this.savingInsurer.set(false);
          this.insurers.update((list) => list.map((i) => (i.id === updated.id ? updated : i)));
          this.closeInsurerDrawer();
          this.toast.show('Convênio atualizado com sucesso.');
        },
        error: (err) => {
          this.savingInsurer.set(false);
          this.toast.show(err?.error?.detail || 'Erro ao atualizar convênio.');
        }
      });
      return;
    }

    this.tissService.createInsurer(this.newInsurer).subscribe({
      next: (created) => {
        this.savingInsurer.set(false);
        this.insurers.update((list) => [...list, created]);
        this.batchInsurerId = created.id;
        this.newInsurer = { ansCode: '', cnpj: '', corporateName: '', tradeName: '', tissVersion: '4.01.00', paymentTermDays: 30 };
        this.closeInsurerDrawer();
        this.toast.show('Convênio cadastrado com sucesso.');
      },
      error: (err) => {
        this.savingInsurer.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao cadastrar convênio.');
      }
    });
  }

  selectInsurerForTuss(insurer: HealthInsurerDto): void {
    this.selectedInsurer.set(insurer);
    this.tussFile.set(null);
    this.tussPreviewResult.set(null);
    this.tissService.listInsurerProcedures(insurer.id).subscribe({
      next: (list) => this.insurerProcedures.set(list),
      error: () => this.insurerProcedures.set([])
    });
  }

  readonly tussFile = signal<File | null>(null);
  readonly tussDuplicateStrategy = signal<ImportDuplicateStrategy>('SKIP');
  readonly tussPreviewing = signal(false);
  readonly tussCommitting = signal(false);
  readonly tussPreviewResult = signal<ImportPreviewResponseDto | null>(null);

  downloadTussTemplate(format: 'xlsx' | 'csv'): void {
    this.tissService.downloadTussTemplate(format).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `modelo-tabela-tuss.${format}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: () => this.toast.show('Erro ao baixar modelo TUSS.')
    });
  }

  onTussFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.tussFile.set(input.files?.[0] || null);
    this.tussPreviewResult.set(null);
  }

  runTussPreview(insurerId: string): void {
    const file = this.tussFile();
    if (!file) return;
    this.tussPreviewing.set(true);
    this.tissService.previewTussImport(insurerId, file).subscribe({
      next: (res) => {
        this.tussPreviewing.set(false);
        this.tussPreviewResult.set(res);
      },
      error: (err) => {
        this.tussPreviewing.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao simular importação TUSS.');
      }
    });
  }

  confirmTussImport(insurer: HealthInsurerDto): void {
    const file = this.tussFile();
    if (!file) return;
    this.tussCommitting.set(true);
    this.tissService.commitTussImport(insurer.id, file, this.tussDuplicateStrategy()).subscribe({
      next: (res) => {
        this.tussCommitting.set(false);
        this.tussPreviewResult.set(null);
        this.tussFile.set(null);
        this.selectInsurerForTuss(insurer);
        this.toast.show(`Tabela TUSS importada: ${res.importedCount} novos, ${res.updatedCount} atualizados.`);
      },
      error: (err) => {
        this.tussCommitting.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao importar tabela TUSS.');
      }
    });
  }

  openCreateGuideDrawer(): void {
    this.editingGuideId.set(null);
    this.newGuide = {
      healthInsurerId: this.insurers()[0]?.id || '',
      patientId: '',
      doctorId: '',
      guideType: 'CONSULTATION',
      beneficiaryCardNumber: '',
      tussCode: '',
      serviceDate: formatLocalDate()
    };
    this.newGuideBilledReais = 150;
    this.isGuideDrawerOpen.set(true);
  }

  startEditGuide(guide: TissGuideDto): void {
    this.editingGuideId.set(guide.id);
    this.newGuide = {
      healthInsurerId: guide.healthInsurerId,
      patientId: guide.patientId,
      doctorId: guide.doctorId,
      guideType: guide.guideType,
      beneficiaryCardNumber: guide.beneficiaryCardNumber,
      tussCode: guide.tussCode,
      serviceDate: guide.serviceDate
    };
    this.newGuideBilledReais = guide.billedCents / 100;
    this.isGuideDrawerOpen.set(true);
  }

  closeGuideDrawer(): void {
    this.isGuideDrawerOpen.set(false);
    this.editingGuideId.set(null);
  }

  createGuide(): void {
    const unit = this.unitId() || '';
    if (!unit) {
      this.toast.show('Selecione uma unidade no topo antes de salvar a guia.');
      return;
    }
    const payload = {
      unitId: unit,
      healthInsurerId: this.newGuide.healthInsurerId,
      patientId: this.newGuide.patientId,
      doctorId: this.newGuide.doctorId,
      guideType: this.newGuide.guideType,
      beneficiaryCardNumber: this.newGuide.beneficiaryCardNumber,
      tussCode: this.newGuide.tussCode,
      serviceDate: this.newGuide.serviceDate,
      billedCents: Math.round((this.newGuideBilledReais || 0) * 100)
    };

    this.savingGuide.set(true);
    const editId = this.editingGuideId();
    if (editId) {
      this.tissService.updateGuide(editId, payload).subscribe({
        next: (updated) => {
          this.savingGuide.set(false);
          this.guides.update((list) => list.map((g) => (g.id === updated.id ? updated : g)));
          this.closeGuideDrawer();
          this.toast.show('Guia TISS atualizada com sucesso.');
        },
        error: (err) => {
          this.savingGuide.set(false);
          this.toast.show(err?.error?.detail || 'Erro ao atualizar guia TISS.');
        }
      });
      return;
    }

    this.tissService.createGuide(payload).subscribe({
      next: (created) => {
        this.savingGuide.set(false);
        this.guides.update((list) => [created, ...list]);
        this.closeGuideDrawer();
        this.toast.show('Guia TISS criada com sucesso.');
      },
      error: (err) => {
        this.savingGuide.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao criar guia TISS.');
      }
    });
  }

  deleteGuide(guide: TissGuideDto): void {
    this.tissService.deleteGuide(guide.id).subscribe({
      next: () => {
        this.guides.update((list) => list.filter((g) => g.id !== guide.id));
        this.toast.show('Guia TISS excluída.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao excluir guia TISS.')
    });
  }

  markReady(guide: TissGuideDto): void {
    this.tissService.markGuideReady(guide.id).subscribe({
      next: (updated) => {
        this.guides.update((list) => list.map((g) => (g.id === updated.id ? updated : g)));
        this.toast.show('Guia marcada como pronta para lote.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao atualizar guia.')
    });
  }

  generateBatch(): void {
    if (!this.batchInsurerId) return;
    this.generatingBatch.set(true);
    this.tissService.generateBatch(this.batchInsurerId).subscribe({
      next: (batch) => {
        this.generatingBatch.set(false);
        this.batches.update((list) => [batch, ...list]);
        this.loadAll();
        this.toast.show(`Lote XML ${batch.batchNumber} gerado com sucesso.`);
      },
      error: (err) => {
        this.generatingBatch.set(false);
        this.toast.show(err?.error?.detail || 'Erro ao gerar lote XML TISS.');
      }
    });
  }

  downloadXml(batch: TissBatchDto): void {
    this.tissService.downloadBatchXml(batch.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `lote-tiss-${batch.batchNumber}.xml`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: () => this.toast.show('Erro ao baixar XML do lote.')
    });
  }

  openSettlement(guide: TissGuideDto): void {
    this.settlingGuide.set(guide);
    this.settleApprovedReais = guide.billedCents / 100;
    this.settleDisallowedReais = 0;
  }

  submitSettlement(): void {
    const sg = this.settlingGuide();
    if (!sg) return;
    this.tissService.settleGuide(sg.id, {
      approvedCents: Math.round((this.settleApprovedReais || 0) * 100),
      disallowedCents: Math.round((this.settleDisallowedReais || 0) * 100),
      ansReasonCode: this.settleReasonCode,
      reasonDescription: this.settleReasonDesc
    }).subscribe({
      next: (updated) => {
        this.settlingGuide.set(null);
        this.guides.update((list) => list.map((g) => (g.id === updated.id ? updated : g)));
        this.tissService.listDisallowances().subscribe({ next: (d) => this.disallowances.set(d), error: () => {} });
        this.toast.show('Baixa da guia registrada.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao registrar baixa da guia.')
    });
  }

  appeal(dis: TissDisallowanceDto): void {
    this.tissService.appealDisallowance(dis.id, {
      status: 'APPEALED',
      appealNote: 'Recurso administrativo enviado com guia autorizada anexa.'
    }).subscribe({
      next: (updated) => {
        this.disallowances.update((list) => list.map((d) => (d.id === updated.id ? updated : d)));
        this.toast.show('Recurso de glosa registrado.');
      },
      error: (err) => this.toast.show(err?.error?.detail || 'Erro ao registrar recurso.')
    });
  }
}
