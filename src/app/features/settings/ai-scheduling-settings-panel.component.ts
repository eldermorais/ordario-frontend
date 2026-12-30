import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AiSchedulingService } from '../confirmations/services/ai-scheduling.service';
import { ToastService } from '../../core/services/toast.service';
import {
  AiSchedulingMode,
  AiSchedulingSettingsDto,
  AiSchedulingSimulateResponseDto
} from '../../models/ai-scheduling.models';
import { UiBadgeComponent } from '../../shared/components/ui-badge/ui-badge.component';

@Component({
  selector: 'app-ai-scheduling-settings-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, UiBadgeComponent],
  template: `
    <div class="settings-card">
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:12px; margin-bottom:16px;">
        <div>
          <div class="eyebrow">WHATSAPP OFICIAL • JANELA 24H</div>
          <h2>Secretária IA (Agendamento Automático)</h2>
          <p>Atende pacientes pelo WhatsApp, consulta horários reais da agenda e pausa automaticamente na Coexistência.</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="button secondary" (click)="simulatorOpen.set(!simulatorOpen())">
            {{ simulatorOpen() ? 'Ocultar Simulador' : 'Testar no Simulador' }}
          </button>
          <button type="button" class="button primary" [disabled]="saving()" (click)="save()">
            {{ saving() ? 'Salvando...' : 'Salvar configurações' }}
          </button>
        </div>
      </div>

      @if (loading()) {
        <p style="color: var(--muted);">Carregando configurações da Secretária IA...</p>
      } @else {
        @if (settings()?.ownMetaConnected === false) {
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; padding:14px 16px; border-radius:12px; background:#fef5e2; border:1px solid #f0d7a7; margin-bottom:16px;">
            <div style="color:#6d4504; font-size:13.5px;">
              <strong>Número Próprio da Clínica obrigatório:</strong>
              A Secretária IA funciona exclusivamente com o WhatsApp próprio da clínica conectado via API Oficial da Meta (Coexistência). Conecte seu número na aba WhatsApp para ativar.
            </div>
            <button type="button" class="table-action primary-soft" (click)="openWhatsappTab.emit()">
              Ir para configurações de WhatsApp
            </button>
          </div>
        }
        <div class="ai-settings-grid">
          <div>
            <label class="toggle-box" style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:14px; border-radius:12px; background:#eaf5f2; border:1px solid #c5e2da; margin-bottom:14px; cursor:pointer;">
              <div>
                <strong>Ativar Secretária IA no WhatsApp da Clínica</strong>
                <div style="font-size:12.5px; color:#5a726e;">Responde pedidos de agendamento, remarcação em texto livre, retornos e dúvidas frequentes.</div>
              </div>
              <input type="checkbox" [(ngModel)]="enabled" name="aiEnabled" [disabled]="settings()?.ownMetaConnected === false" />
            </label>

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-bottom:14px;">
              <label class="field">
                <span>Horário de atuação da IA</span>
                <select [(ngModel)]="scheduleMode" name="scheduleMode">
                  <option value="ALWAYS_24_7">24 horas por dia (7 dias)</option>
                  <option value="OUTSIDE_BUSINESS_HOURS">Somente fora do expediente</option>
                  <option value="CUSTOM">Horário personalizado</option>
                </select>
              </label>

              <label class="field">
                <span>Pausa automática na Coexistência (minutos)</span>
                <input type="number" min="5" max="1440" [(ngModel)]="humanPauseMinutes" name="humanPauseMinutes" />
              </label>
            </div>

            <label class="toggle-box" style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 14px; border-radius:10px; border:1px solid var(--border); margin-bottom:10px; cursor:pointer;">
              <div>
                <strong>Permitir pré-cadastro de novos pacientes</strong>
                <div style="font-size:12.5px; color:#5a726e;">Marca o cadastro com a flag "Cadastro via IA • Conferir" para revisão da recepção.</div>
              </div>
              <input type="checkbox" [(ngModel)]="allowNewPatients" name="allowNewPatients" />
            </label>

            <label class="toggle-box" style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 14px; border-radius:10px; border:1px solid var(--border); margin-bottom:10px; cursor:pointer;">
              <div>
                <strong>Integrar com lembretes de retorno</strong>
                <div style="font-size:12.5px; color:#5a726e;">Quando o paciente responde ao lembrete de retorno, a IA oferece horários livres.</div>
              </div>
              <input type="checkbox" [(ngModel)]="autoHandleReturnReminders" name="autoHandleReturnReminders" />
            </label>

            <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 14px; border-radius:10px; border:1px solid var(--border); margin-bottom:14px; background:#f8fbfa;">
              <div>
                <strong>Mensagens de áudio (Fase 1)</strong>
                <div style="font-size:12.5px; color:#5a726e;">Responde automaticamente pedindo ao paciente para enviar em texto (custo R$ 0 de IA).</div>
              </div>
              <app-ui-badge tone="neutral" label="Texto obrigatório" />
            </div>

            <label class="field">
              <span>Regras da Clínica &amp; FAQ para a IA</span>
              <textarea rows="4" [(ngModel)]="clinicInstructions" name="clinicInstructions" placeholder="Ex: Atendemos Unimed e particular. Endereço: Av. Paulista, 1200..."></textarea>
            </label>
          </div>

          <div style="display:flex; flex-direction:column; gap:14px;">
            <div class="card" style="padding:16px; border:1px solid var(--border); border-radius:12px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong>Consumo do mês</strong>
                <app-ui-badge [tone]="settings()?.aiConfigured ? 'success' : 'warn'" [label]="settings()?.aiConfigured ? 'Gemini Ativo' : 'Modo Simulador'" />
              </div>
              <div style="font-size:22px; font-weight:700; margin-top:8px;">
                {{ settings()?.monthlyUsedCount ?? 0 }}
                <span style="font-size:13px; color:#5a726e; font-weight:500;">/ {{ monthlySessionQuota }} atendimentos</span>
              </div>
              <div style="height:8px; background:#e6efec; border-radius:999px; overflow:hidden; margin:10px 0;">
                <div style="height:100%; background:var(--primary, #17665b);" [style.width.%]="quotaPercent()"></div>
              </div>
              <label class="field" style="margin-top:8px;">
                <span>Cota mensal (sessões/mês)</span>
                <input type="number" min="10" max="10000" [(ngModel)]="monthlySessionQuota" name="monthlySessionQuota" />
              </label>
            </div>
          </div>
        </div>
      }

      @if (simulatorOpen()) {
        <div style="margin-top:20px; padding:16px; border:1px solid #c5e2da; border-radius:12px; background:#f8fbfa;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <strong>Simulador WhatsApp + Raio-X (sem custo Meta)</strong>
            <div style="display:flex; gap:8px;">
              <button type="button" class="table-action primary-soft" (click)="runSimulate(false, 'Quero marcar cardiologia amanha de manha')">Novo agendamento</button>
              <button type="button" class="table-action primary-soft" (click)="runSimulate(false, 'Voces atendem Unimed?')">Dúvida FAQ</button>
              <button type="button" class="table-action danger" (click)="runSimulate(true, 'Oi, aqui é a recepção')">Simular eco humano</button>
            </div>
          </div>
          <div style="display:flex; gap:8px; margin-bottom:12px;">
            <input type="text" [(ngModel)]="simMessage" name="simMessage" placeholder="Digite como paciente..." style="flex:1;" (keydown.enter)="runSimulate(false)" />
            <button type="button" class="button primary" [disabled]="simulating()" (click)="runSimulate(false)">
              {{ simulating() ? 'Enviando...' : 'Enviar' }}
            </button>
          </div>
          @if (simResult(); as res) {
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
              <div style="background:#fff; border:1px solid var(--border); border-radius:10px; padding:12px;">
                <small style="color:#5a726e; font-weight:600;">RESPOSTA AO PACIENTE ({{ res.status }})</small>
                <p style="margin:6px 0 0; white-space:pre-line;">{{ res.replyText }}</p>
              </div>
              <div style="background:#102421; color:#dff3ee; border-radius:10px; padding:12px; font-family:monospace; font-size:12px;">
                <div>Turnos: {{ res.turnCount }} | Simulado: {{ res.simulatedModel ? 'Sim' : 'Não' }}</div>
                <div style="margin-top:6px; color:#8ee8d5;">Tools: {{ res.toolsExecuted.length ? res.toolsExecuted.join(' → ') : 'nenhuma' }}</div>
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .ai-settings-grid {
      display: grid;
      grid-template-columns: 2fr 1fr;
      gap: 18px;
      align-items: start;
    }
    @media (max-width: 900px) {
      .ai-settings-grid {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class AiSchedulingSettingsPanelComponent implements OnInit {
  readonly openWhatsappTab = output<void>();
  private readonly service = inject(AiSchedulingService);
  private readonly toast = inject(ToastService);

  loading = signal(true);
  saving = signal(false);
  simulatorOpen = signal(false);
  simulating = signal(false);
  settings = signal<AiSchedulingSettingsDto | null>(null);
  simResult = signal<AiSchedulingSimulateResponseDto | null>(null);

  enabled = false;
  scheduleMode: AiSchedulingMode = 'ALWAYS_24_7';
  humanPauseMinutes = 120;
  allowNewPatients = true;
  autoHandleReturnReminders = true;
  clinicInstructions = '';
  monthlySessionQuota = 300;
  simMessage = '';

  quotaPercent = computed(() => {
    const used = this.settings()?.monthlyUsedCount ?? 0;
    const quota = Math.max(1, this.monthlySessionQuota || 300);
    return Math.min(100, Math.round((used / quota) * 100));
  });

  ngOnInit(): void {
    this.service.getSettings().subscribe({
      next: (s) => {
        this.applySettings(s);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.toast.error('Não foi possível carregar as configurações da Secretária IA.');
      }
    });
  }

  private applySettings(s: AiSchedulingSettingsDto): void {
    this.settings.set(s);
    this.enabled = s.enabled;
    this.scheduleMode = s.scheduleMode;
    this.humanPauseMinutes = s.humanPauseMinutes;
    this.allowNewPatients = s.allowNewPatients;
    this.autoHandleReturnReminders = s.autoHandleReturnReminders;
    this.clinicInstructions = s.clinicInstructions || '';
    this.monthlySessionQuota = s.monthlySessionQuota;
  }

  save(): void {
    this.saving.set(true);
    this.service.updateSettings({
      enabled: this.enabled,
      scheduleMode: this.scheduleMode,
      humanPauseMinutes: this.humanPauseMinutes,
      allowNewPatients: this.allowNewPatients,
      autoHandleReturnReminders: this.autoHandleReturnReminders,
      clinicInstructions: this.clinicInstructions,
      monthlySessionQuota: this.monthlySessionQuota
    }).subscribe({
      next: (updated) => {
        this.applySettings(updated);
        this.saving.set(false);
        this.toast.success('Configurações da Secretária IA salvas!');
      },
      error: () => {
        this.saving.set(false);
        this.toast.error('Erro ao salvar configurações da Secretária IA.');
      }
    });
  }

  runSimulate(simulateHumanReply: boolean, presetMessage?: string): void {
    const message = (presetMessage || this.simMessage || '').trim();
    if (!message) return;
    this.simMessage = message;
    this.simulating.set(true);
    this.service.simulate({
      phone: '5511999990000',
      message,
      simulateHumanReply
    }).subscribe({
      next: (res) => {
        this.simResult.set(res);
        this.simulating.set(false);
      },
      error: () => {
        this.simulating.set(false);
        this.toast.error('Não foi possível executar a simulação.');
      }
    });
  }
}
