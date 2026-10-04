import { Component, OnInit, inject, input, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ClinicalService } from '../services/clinical.service';
import { PatientsService } from '../../patients/services/patients.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { ChartSummaryDto } from '../../../models/medical.models';
import { PatientResponseDto } from '../../../models/patient.models';

@Component({
  selector: 'app-patient-chart',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <div class="chart-page">
      <button type="button" class="back-link" (click)="goBack()">
        <app-icon name="chevron" customClass="flip" [size]="16" />
        Voltar para a lista de atendimentos
      </button>

      @if (isLoading()) {
        <div class="patient-state" role="status">
          <div class="spinner"></div>
          <h2>Carregando prontuário longitudinal do paciente...</h2>
        </div>
      } @else {
        <!-- Cabeçalho do Prontuário -->
        <header class="clinical-header">
          <div class="clinical-patient-heading">
            <div>
              <h2>Prontuário Longitudinal: {{ patient()?.name }}</h2>
              <p>
                Nascimento: {{ patient()?.dob | date:'dd/MM/yyyy' }} ·
                CPF: {{ patient()?.cpf || 'Não informado' }} ·
                Tel: {{ patient()?.phone || 'Não informado' }}
              </p>
            </div>
            <span class="badge status-1">Histórico Auditado</span>
          </div>
        </header>

        <!-- Seções Resumidas: Alergias e Medicações -->
        <div class="chart-summary-grid">
          <section class="clinical-section">
            <h3>Alergias Registradas</h3>
            @if (chartAllergies().length; as count) {
              @for (all of chartAllergies(); track all.id) {
                <p>
                  <strong>{{ all.status === 'REGISTERED' ? all.text : (all.status === 'DENIED' ? 'Nega alergias conhecidas' : 'Não informado') }}</strong>
                  <small>{{ all.authorName }} · {{ all.registeredAt | date:'dd/MM/yyyy' }}</small>
                </p>
              }
            } @else {
              <p class="time-muted">Nenhum histórico alérgico registrado.</p>
            }
          </section>

          <section class="clinical-section">
            <h3>Medicamentos de Uso Contínuo</h3>
            @if (chartMedications().length; as count) {
              @for (med of chartMedications(); track med.id) {
                <p>
                  <strong>{{ med.status === 'REGISTERED' ? med.text : (med.status === 'DENIED' ? 'Nega uso de medicamentos' : 'Não informado') }}</strong>
                  <small>{{ med.authorName }} · {{ med.registeredAt | date:'dd/MM/yyyy' }}</small>
                </p>
              }
            } @else {
              <p class="time-muted">Nenhum medicamento contínuo registrado.</p>
            }
          </section>
        </div>

        <!-- Linha do Tempo Longitudinal dos Atendimentos -->
        <section class="clinical-section" style="margin-top: 24px;">
          <h2>Linha do Tempo dos Atendimentos</h2>

          @if (chartEncounters().length; as count) {
            @for (enc of chartEncounters(); track enc.id) {
              <article class="chart-timeline-record">
                <details>
                  <summary>
                    <div>
                      <strong>{{ enc.startedAt | date:'dd/MM/yyyy às HH:mm' }}</strong>
                      <span>Médico: {{ enc.doctorName }}</span>
                      <small>Status: {{ enc.status === 'FINAL' ? 'Finalizado' : 'Em andamento' }}</small>
                    </div>
                    <span>{{ enc.content?.chief || enc.chiefComplaint || 'Sem queixa resumida' }}</span>
                  </summary>

                  <div class="chart-record-detail">
                    <dl class="clinical-readonly">
                      <div>
                        <dt>Queixa Principal</dt>
                        <dd>{{ enc.content?.chief || enc.chiefComplaint || '—' }}</dd>
                      </div>
                      <div>
                        <dt>HDA</dt>
                        <dd>{{ enc.content?.hpi || enc.hpi || '—' }}</dd>
                      </div>
                      <div>
                        <dt>Exame Físico</dt>
                        <dd>{{ enc.content?.exam || enc.physicalExam || '—' }}</dd>
                      </div>
                      <div>
                        <dt>Diagnóstico</dt>
                        <dd>{{ enc.content?.diagnosis || enc.diagnosis || '—' }}</dd>
                      </div>
                      <div>
                        <dt>Conduta Terapêutica</dt>
                        <dd>{{ enc.content?.plan || enc.plan || '—' }}</dd>
                      </div>
                    </dl>

                    @if (enc.addenda && enc.addenda.length > 0) {
                      <div style="margin-top: 14px; border-top: 1px solid var(--line); padding-top: 10px;">
                        <strong>Adendos:</strong>
                        @for (ad of enc.addenda; track ad.id) {
                          <p style="margin: 6px 0; font-size: 13px;">
                            <strong>{{ ad.reason }}:</strong> {{ ad.text }}
                            <small class="time-muted">({{ ad.authorName }} em {{ ad.createdAt | date:'dd/MM/yyyy HH:mm' }})</small>
                          </p>
                        }
                      </div>
                    }
                  </div>
                </details>
              </article>
            }
          } @else {
            <p class="time-muted">Nenhum atendimento clínico anterior arquivado.</p>
          }
        </section>

        <!-- Documentos Emitidos -->
        <section class="clinical-section" style="margin-top: 24px;">
          <h2>Documentos Emitidos para o Paciente</h2>
          @if (chartDocuments().length; as count) {
            <div class="document-cards">
              @for (doc of chartDocuments(); track doc.id) {
                <div class="document-card">
                  <div>
                    <h3>{{ doc.title }}</h3>
                    <p>{{ doc.type === 'PRESCRIPTION' ? 'Receita Médica' : (doc.type === 'CERTIFICATE' ? 'Atestado Médico' : 'Pedido de Exame') }}</p>
                    <small>Emitido por {{ doc.doctorName }} ({{ doc.doctorRegistration }}) em {{ doc.issuedAt | date:'dd/MM/yyyy HH:mm' }}</small>
                  </div>
                  <div class="document-card-status">
                    <span class="badge" [class.status-1]="doc.status === 'COMPLETED'" [class.status-5]="doc.status === 'CANCELLED'">
                      {{ doc.status === 'COMPLETED' ? 'Emitido' : (doc.status === 'CANCELLED' ? 'Cancelado' : 'Rascunho') }}
                    </span>
                  </div>
                </div>
              }
            </div>
          } @else {
            <p class="time-muted">Nenhum documento clínico registrado no prontuário.</p>
          }
        </section>
      }
    </div>
  `
})
export class PatientChartComponent implements OnInit {
  readonly patientId = input.required<string>();

  private readonly clinicalService = inject(ClinicalService);
  private readonly patientsService = inject(PatientsService);
  private readonly router = inject(Router);

  readonly chart = signal<ChartSummaryDto | null>(null);
  readonly patient = signal<PatientResponseDto | null>(null);
  readonly isLoading = signal<boolean>(true);

  readonly chartEncounters = computed(() => this.chart()?.encounters || this.chart()?.historicalEncounters || []);
  readonly chartAllergies = computed(() => {
    const direct = this.chart()?.allergies;
    if (direct && direct.length > 0) return direct;
    const latest = this.chart()?.latestAllergy;
    return latest ? [latest] : [];
  });
  readonly chartMedications = computed(() => {
    const direct = this.chart()?.medications;
    if (direct && direct.length > 0) return direct;
    const latest = this.chart()?.latestMedication;
    return latest ? [latest] : [];
  });
  readonly chartDocuments = computed(() => this.chart()?.documents || []);

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.isLoading.set(true);
    const pid = this.patientId();

    this.patientsService.getById(pid).subscribe({
      next: (p) => this.patient.set(p)
    });

    this.clinicalService.getPatientChart(pid).subscribe({
      next: (c) => {
        this.chart.set(c);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false)
    });
  }

  goBack(): void {
    this.router.navigate(['/atendimento']);
  }
}
