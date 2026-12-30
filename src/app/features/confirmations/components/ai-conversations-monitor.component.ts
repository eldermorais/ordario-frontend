import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AiSchedulingService } from '../services/ai-scheduling.service';
import { PatientsService } from '../../patients/services/patients.service';
import { ToastService } from '../../../core/services/toast.service';
import {
  AiConversationMessageDto,
  AiConversationSessionDto,
  AiConversationStatus
} from '../../../models/ai-scheduling.models';
import { UiKpiCardComponent } from '../../../shared/components/ui-kpi-card/ui-kpi-card.component';
import { UiBadgeComponent, UiBadgeTone } from '../../../shared/components/ui-badge/ui-badge.component';

@Component({
  selector: 'app-ai-conversations-monitor',
  standalone: true,
  imports: [CommonModule, UiKpiCardComponent, UiBadgeComponent],
  template: `
    <div class="kpi-grid" style="display:grid; grid-template-columns:repeat(4, 1fr); gap:14px; margin-bottom:16px;">
      <app-kpi-card
        label="Conversas recentes"
        [value]="sessions().length"
        subtitle="Todas as sessões"
        [active]="statusFilter() === null"
        (cardClick)="setFilter(null)"
      />
      <app-kpi-card
        label="Agendadas pela IA"
        [value]="bookedCount()"
        subtitle="Concluídas automaticamente"
        tone="primary"
        [active]="statusFilter() === 'BOOKED'"
        (cardClick)="setFilter('BOOKED')"
      />
      <app-kpi-card
        label="Aguardando recepção"
        [value]="handoffCount()"
        subtitle="Transbordo humano"
        tone="warn"
        [active]="statusFilter() === 'HANDOFF'"
        (cardClick)="setFilter('HANDOFF')"
      />
      <app-kpi-card
        label="Pausadas (Coexistência)"
        [value]="pausedCount()"
        subtitle="Recepção assumiu no WhatsApp"
        [active]="statusFilter() === 'PAUSED_BY_HUMAN'"
        (cardClick)="setFilter('PAUSED_BY_HUMAN')"
      />
    </div>

    <div class="ai-monitor-split">
      <div class="card" style="padding:14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <h3 style="margin:0; font-size:15px;">Atendimentos da Secretária IA</h3>
          <button type="button" class="table-action" (click)="loadSessions()">Atualizar</button>
        </div>

        @if (loading()) {
          <p style="color:#5a726e;">Carregando conversas...</p>
        } @else if (filteredSessions().length === 0) {
          <p style="color:#5a726e;">Nenhuma conversa registrada neste filtro ainda.</p>
        } @else {
          <div style="display:flex; flex-direction:column; gap:8px; max-height:520px; overflow-y:auto;">
            @for (s of filteredSessions(); track s.id) {
              <div
                class="ai-session-item"
                [class.active]="selectedSession()?.id === s.id"
                (click)="selectSession(s)"
              >
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                  <strong>{{ s.patientName || s.phoneE164 }}</strong>
                  <app-ui-badge [tone]="statusTone(s.status)" [label]="statusLabel(s.status)" />
                </div>
                @if (s.patientCreatedByAi && s.patientAiReviewed === false) {
                  <div style="margin-top:4px;">
                    <app-ui-badge tone="warn" label="Cadastro via IA • Conferir" />
                  </div>
                }
                <div style="font-size:12.5px; color:#5a726e; margin-top:4px;">{{ s.summary }}</div>
                <div style="font-size:11px; color:#5a726e; margin-top:2px;">{{ s.phoneE164 }}</div>
              </div>
            }
          </div>
        }
      </div>

      <div class="card" style="padding:18px;">
        @if (selectedSession(); as current) {
          <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; margin-bottom:12px;">
            <div>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <h3 style="margin:0;">{{ current.patientName || current.phoneE164 }}</h3>
                <app-ui-badge [tone]="statusTone(current.status)" [label]="statusLabel(current.status)" />
                @if (current.patientCreatedByAi && current.patientAiReviewed === false) {
                  <app-ui-badge tone="warn" label="Cadastro via IA • Conferir" />
                }
              </div>
              <small style="color:#5a726e;">{{ current.phoneE164 }} • {{ current.summary }}</small>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              @if (current.patientId && current.patientCreatedByAi && current.patientAiReviewed === false) {
                <button type="button" class="table-action primary-soft" (click)="confirmAiPatient(current)">
                  Confirmar cadastro
                </button>
              }
              @if (current.status === 'PAUSED_BY_HUMAN' || current.status === 'HANDOFF') {
                <button type="button" class="table-action primary-soft" (click)="resume(current.id)">
                  Reativar IA
                </button>
              } @else {
                <button type="button" class="table-action danger" (click)="pause(current.id)">
                  Assumir conversa (Pausar IA)
                </button>
              }
            </div>
          </div>

          <div class="ai-transcript-box">
            @for (m of messages(); track m.id) {
              @if (m.senderRole === 'TOOL') {
                <div class="ai-tool-chip">{{ m.toolName || m.content }}</div>
              } @else {
                <div
                  class="ai-msg"
                  [class.patient]="m.senderRole === 'PATIENT'"
                  [class.assistant]="m.senderRole === 'ASSISTANT'"
                  [class.human]="m.senderRole === 'HUMAN_AGENT'"
                >
                  <div>{{ m.content }}</div>
                </div>
              }
            }
          </div>
        } @else {
          <p style="color:#5a726e;">Selecione uma conversa à esquerda para visualizar o histórico e as ações.</p>
        }
      </div>
    </div>
  `,
  styles: [`
    .ai-monitor-split {
      display: grid;
      grid-template-columns: 360px 1fr;
      gap: 16px;
      align-items: start;
    }
    .ai-session-item {
      border: 1px solid var(--border, #dfece8);
      border-radius: 10px;
      padding: 12px;
      cursor: pointer;
      background: #fff;
    }
    .ai-session-item.active {
      background: #eaf5f2;
      border-color: #17665b;
    }
    .ai-transcript-box {
      display: flex;
      flex-direction: column;
      gap: 10px;
      background: #f3f7f6;
      border: 1px solid var(--border, #dfece8);
      border-radius: 12px;
      padding: 14px;
      min-height: 320px;
      max-height: 440px;
      overflow-y: auto;
    }
    .ai-msg {
      max-width: 78%;
      padding: 9px 13px;
      border-radius: 12px;
      font-size: 13.5px;
      white-space: pre-line;
    }
    .ai-msg.patient { align-self: flex-start; background: #fff; border: 1px solid #dfece8; }
    .ai-msg.assistant { align-self: flex-end; background: #eaf5f2; border: 1px solid #c5e2da; }
    .ai-msg.human { align-self: flex-end; background: #fff6e5; border: 1px solid #f0d7a7; }
    .ai-tool-chip {
      align-self: center;
      background: #fff;
      border: 1px dashed #b8d3cb;
      color: #0e4b42;
      font-size: 11.5px;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 999px;
      font-family: monospace;
    }
    @media (max-width: 960px) {
      .ai-monitor-split { grid-template-columns: 1fr; }
    }
  `]
})
export class AiConversationsMonitorComponent implements OnInit {
  private readonly service = inject(AiSchedulingService);
  private readonly patientsService = inject(PatientsService);
  private readonly toast = inject(ToastService);

  loading = signal(true);
  sessions = signal<AiConversationSessionDto[]>([]);
  statusFilter = signal<AiConversationStatus | null>(null);
  selectedSession = signal<AiConversationSessionDto | null>(null);
  messages = signal<AiConversationMessageDto[]>([]);

  bookedCount = computed(() => this.sessions().filter(s => s.status === 'BOOKED').length);
  handoffCount = computed(() => this.sessions().filter(s => s.status === 'HANDOFF').length);
  pausedCount = computed(() => this.sessions().filter(s => s.status === 'PAUSED_BY_HUMAN').length);
  filteredSessions = computed(() => {
    const f = this.statusFilter();
    return f ? this.sessions().filter(s => s.status === f) : this.sessions();
  });

  ngOnInit(): void {
    this.loadSessions();
  }

  loadSessions(): void {
    this.loading.set(true);
    this.service.listSessions().subscribe({
      next: (list) => {
        this.sessions.set(list);
        this.loading.set(false);
        if (list.length > 0 && !this.selectedSession()) {
          this.selectSession(list[0]);
        }
      },
      error: () => {
        this.loading.set(false);
        this.toast.error('Não foi possível carregar as conversas da Secretária IA.');
      }
    });
  }

  setFilter(status: AiConversationStatus | null): void {
    this.statusFilter.set(status);
  }

  selectSession(session: AiConversationSessionDto): void {
    this.selectedSession.set(session);
    this.service.getSessionMessages(session.id).subscribe({
      next: (msgs) => this.messages.set(msgs),
      error: () => this.messages.set([])
    });
  }

  pause(id: string): void {
    this.service.pauseSession(id).subscribe({
      next: (updated) => {
        this.replaceSession(updated);
        this.toast.success('IA pausada. Você assumiu esta conversa.');
      }
    });
  }

  resume(id: string): void {
    this.service.resumeSession(id).subscribe({
      next: (updated) => {
        this.replaceSession(updated);
        this.toast.success('Secretária IA reativada para este paciente.');
      }
    });
  }

  confirmAiPatient(session: AiConversationSessionDto): void {
    if (!session.patientId) return;
    this.patientsService.markAiReviewed(session.patientId).subscribe({
      next: () => {
        this.sessions.update(list => list.map(s =>
          s.id === session.id ? { ...s, patientAiReviewed: true } : s
        ));
        if (this.selectedSession()?.id === session.id) {
          this.selectedSession.set({ ...session, patientAiReviewed: true });
        }
        this.toast.success('Cadastro via IA marcado como conferido!');
      }
    });
  }

  private replaceSession(updated: AiConversationSessionDto): void {
    this.sessions.update(list => list.map(s => s.id === updated.id ? updated : s));
    if (this.selectedSession()?.id === updated.id) {
      this.selectedSession.set(updated);
    }
  }

  statusLabel(status: AiConversationStatus): string {
    switch (status) {
      case 'ACTIVE': return 'IA Ativa';
      case 'PAUSED_BY_HUMAN': return 'Pausada (Recepção)';
      case 'BOOKED': return 'Agendada pela IA';
      case 'HANDOFF': return 'Aguardando recepção';
      case 'EXPIRED': return 'Expirada';
    }
  }

  statusTone(status: AiConversationStatus): UiBadgeTone {
    switch (status) {
      case 'BOOKED': return 'success';
      case 'HANDOFF': return 'warn';
      case 'PAUSED_BY_HUMAN': return 'info';
      case 'ACTIVE': return 'success';
      default: return 'neutral';
    }
  }
}
