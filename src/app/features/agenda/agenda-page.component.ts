import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AgendaService } from './services/agenda.service';
import { WaitlistService } from './services/waitlist.service';
import { ClinicContextService } from '../../core/context/clinic-context.service';
import { AuthService } from '../../core/auth/auth.service';
import { DialogService } from '../../core/services/dialog.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { MiniCalendarComponent } from '../../shared/components/mini-calendar/mini-calendar.component';
import { AppointmentFormDrawerComponent } from './components/appointment-form-drawer.component';
import { AppointmentDetailDrawerComponent } from './components/appointment-detail-drawer.component';
import { ScheduleBlockDrawerComponent } from './components/schedule-block-drawer.component';
import { WaitlistDrawerComponent, WaitlistFreedSlot } from './components/waitlist-drawer.component';
import {
  AppointmentResponseDto,
  AppointmentStatus
} from '../../models/scheduling.models';
import { ProfessionalResponseDto, ScheduleBlockDto } from '../../models/catalog.models';
import { formatLocalDate } from '../../shared/utils/date-utils';

interface VisualEvent {
  id: string;
  isBlock: boolean;
  title: string;
  subtitle: string;
  date: string;
  time: string;
  endTime: string;
  durationMinutes: number;
  status?: AppointmentStatus;
  doctorColor?: string;
  doctorName?: string;
  doctorId?: string;
  rawAppointment?: AppointmentResponseDto;
  rawBlock?: ScheduleBlockDto;
  topPx: number;
  heightPx: number;
  lane: number;
  lanes: number;
}

@Component({
  selector: 'app-agenda-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IconComponent,
    AvatarComponent,
    StatusBadgeComponent,
    MiniCalendarComponent,
    AppointmentFormDrawerComponent,
    AppointmentDetailDrawerComponent,
    ScheduleBlockDrawerComponent,
    WaitlistDrawerComponent
  ],
  template: `
    <!-- Cabeçalho da Página -->
    <div class="page-heading">
      <div>
        <div class="eyebrow">ATENDIMENTO</div>
        <h1>Agenda</h1>
        <p>Organize os horários. Cuide de cada chegada.</p>
      </div>
      <div class="heading-actions">
        @if (!auth.isDoctor()) {
          <button
            type="button"
            class="button"
            id="btn-open-waitlist"
            aria-label="Lista de Espera"
            (click)="openWaitlistDrawer()"
          >
            Lista de Espera
            @if (waitlistCount() > 0) {
              <span class="badge status-1" style="margin-left: 4px;">{{ waitlistCount() }}</span>
            }
          </button>
        }
        <button
          type="button"
          class="button"
          aria-label="Bloquear horário"
          (click)="openBlockDrawer()"
        >
          <app-icon name="lock" [size]="18" />
          Bloquear horário
        </button>
        <button
          type="button"
          class="button primary"
          aria-label="Nova consulta"
          (click)="openNewBooking()"
        >
          <app-icon name="plus" [size]="18" />
          Nova consulta
        </button>
      </div>
    </div>

    <div class="agenda-layout">
      <!-- Barra Lateral de Filtros -->
      <aside class="filters">
        <app-mini-calendar [(selectedDate)]="selectedDate" />

        <section class="doctor-filter">
          <div class="filter-head-row" style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;">
            <div class="section-label" style="margin: 0; display: flex; align-items: center; gap: 6px;">
              <span>Profissionais</span>
              <span style="float: none;">{{ selectedDoctorsCount() }}/{{ doctors().length }}</span>
            </div>
            <button type="button" class="text-btn" style="margin: 0;" (click)="toggleSelectAllDoctors()">
              {{ selectedDoctorsCount() === doctors().length ? 'Limpar' : 'Todos' }}
            </button>
          </div>

          <div class="doctor-search-box">
            <input
              id="agenda-doctor-search"
              type="text"
              [ngModel]="doctorSearch()"
              (ngModelChange)="doctorSearch.set($event)"
              placeholder="Buscar profissional..."
              aria-label="Buscar profissional ou especialidade"
            />
            @if (doctorSearch()) {
              <button
                type="button"
                class="clear-search-btn"
                aria-label="Limpar busca de profissional"
                (click)="doctorSearch.set('')"
              >
                ×
              </button>
            }
          </div>

          @if (availableSpecialties().length > 1) {
            <select
              id="agenda-specialty-filter"
              class="doctor-specialty-select"
              [ngModel]="selectedSpecialty()"
              (ngModelChange)="selectedSpecialty.set($event)"
              aria-label="Filtrar por especialidade"
            >
              <option value="ALL">Todas as especialidades</option>
              @for (spec of availableSpecialties(); track spec) {
                <option [value]="spec">{{ spec }}</option>
              }
            </select>
          }

          <div class="doctor-list-scroll">
            @for (doc of filteredDoctors(); track doc.id) {
              <div class="doctor-option-row">
                <label class="doctor-option">
                  <input
                    type="checkbox"
                    [checked]="isDoctorSelected(doc.id)"
                    (change)="toggleDoctorSelection(doc.id)"
                  />
                  <app-avatar [initials]="doc.initials" [color]="doc.color" size="small" />
                  <span class="doctor-option-text">
                    <strong>{{ doc.name }}</strong>
                    <small>{{ doc.specialtyName }}</small>
                  </span>
                </label>
                <button
                  type="button"
                  class="only-doc-btn"
                  [title]="'Exibir somente ' + doc.name"
                  (click)="selectOnlyDoctor(doc.id, $event)"
                >
                  Só
                </button>
              </div>
            } @empty {
              <p class="doctor-empty-hint">Nenhum profissional encontrado.</p>
            }
          </div>
        </section>

        <section class="status-filter-section">
          <div class="filter-head-row">
            <div class="section-label" style="margin: 0;">Status da consulta</div>
            @if (hasStatusFilter()) {
              <button type="button" class="text-btn" id="btn-clear-status-filters" (click)="clearStatusFilters()">
                Limpar
              </button>
            }
          </div>

          <div class="status-filter-list">
            @for (opt of statusFilterOptions; track opt.status) {
              <button
                type="button"
                class="status-filter-chip"
                [attr.data-status-filter]="opt.status"
                [class.active]="isStatusSelected(opt.status)"
                [class.dimmed]="hasStatusFilter() && !isStatusSelected(opt.status)"
                (click)="toggleStatusFilter(opt.status)"
              >
                <span class="status-chip-left">
                  <i class="status-dot" [style.background]="opt.dotColor"></i>
                  <span>{{ opt.label }}</span>
                </span>
                <strong class="status-chip-count">{{ statusCounts()[opt.status] || 0 }}</strong>
              </button>
            }

            <button
              type="button"
              class="status-filter-chip block-toggle"
              id="btn-toggle-schedule-blocks"
              [class.active]="showScheduleBlocks()"
              [class.dimmed]="!showScheduleBlocks()"
              (click)="showScheduleBlocks.set(!showScheduleBlocks())"
            >
              <span class="status-chip-left">
                <app-icon name="lock" [size]="13" />
                <span>Horário bloqueado</span>
              </span>
              <span class="status-chip-count">{{ showScheduleBlocks() ? 'Visível' : 'Oculto' }}</span>
            </button>
          </div>
        </section>

        <div class="privacy-note">
          <app-icon name="lock" [size]="14" />
          <span>A agenda exibe apenas informações operacionais e de agendamento.</span>
        </div>
      </aside>

      <!-- Cartão Principal da Agenda -->
      <section class="schedule-card" aria-label="Agenda de consultas">
        <div class="schedule-toolbar">
          <div class="date-navigation">
            <button type="button" class="button compact" (click)="goToToday()">
              Hoje
            </button>
            <button
              type="button"
              class="icon-btn"
              aria-label="Período anterior"
              (click)="navigateDate(-1)"
            >
              <app-icon name="chevron" customClass="flip" [size]="18" />
            </button>
            <button
              type="button"
              class="icon-btn"
              aria-label="Próximo período"
              (click)="navigateDate(1)"
            >
              <app-icon name="chevron" [size]="18" />
            </button>
            <h2>
              {{ dateHeaderTitle() }}
              <small>{{ dateHeaderSubtitle() }}</small>
            </h2>
          </div>

          <div class="segmented" role="group" aria-label="Modo de visualização">
            <button
              type="button"
              [class.selected]="viewMode() === 'day'"
              (click)="viewMode.set('day')"
            >
              Dia
            </button>
            <button
              type="button"
              [class.selected]="viewMode() === 'week'"
              (click)="viewMode.set('week')"
            >
              Semana
            </button>
          </div>
        </div>

        <!-- Resumo do Dia -->
        <div class="day-summary">
          <span><strong>{{ daySummaryTotal() }}</strong> consultas</span>
          <span><i class="dot green"></i>{{ daySummaryConfirmed() }} confirmadas</span>
          <span><i class="dot amber"></i>{{ daySummaryWaiting() }} aguardando</span>
          @if (hasStatusFilter()) {
            <button type="button" class="active-status-pill" (click)="clearStatusFilters()" title="Limpar filtro de status">
              Filtro de status ({{ selectedStatuses().size }}) ×
            </button>
          }
          <span class="hours">
            <app-icon name="clock" [size]="14" />
            Grade: {{ startHourLabel() }}–{{ endHourLabel() }}
          </span>
        </div>

        <!-- Linha do Tempo / Grade Horária -->
        @if (isLoading()) {
          <div class="state" role="status">
            <div class="spinner"></div>
            <h3>Carregando agenda...</h3>
            <p>Buscando os horários dos profissionais da unidade.</p>
          </div>
        } @else {
          <div class="timeline-scroll">
            <div
              class="timeline"
              [class.weekly]="viewMode() === 'week'"
              [style.--cols]="columns().length"
            >
              <!-- Cabeçalho das Colunas -->
              <div class="column-headers">
                <div class="timezone" [title]="context.selectedUnit()?.timeZone || 'America/Sao_Paulo'">
                  BRT (-03)
                </div>
                @for (col of columns(); track col.id) {
                  <div class="column-header">
                    @if (col.doctor) {
                      <app-avatar [initials]="col.doctor.initials" [color]="col.doctor.color" size="small" />
                      <div>
                        <strong>{{ col.doctor.name }}</strong>
                        <small>{{ col.doctor.specialtyName }}</small>
                      </div>
                    } @else {
                      <button
                        type="button"
                        class="week-day"
                        [class.is-today]="col.date === todayIso"
                        (click)="selectDateFromColumn(col.date)"
                      >
                        <span>{{ col.label }}</span>
                        <strong>{{ col.dayNumber }}</strong>
                      </button>
                    }
                  </div>
                }
              </div>

              <!-- Corpo com Eixo e Slots -->
              <div class="time-body" [style.height.px]="timeBodyHeight()">
                <!-- Eixo dos Horários -->
                <div class="time-axis">
                  @for (h of axisHours(); track h) {
                    <span [style.top.px]="(h - startHour) * 112">
                      {{ formatHour(h) }}
                    </span>
                  }
                </div>

                <!-- Colunas de Slots e Eventos -->
                @for (col of columns(); track col.id) {
                  <div class="day-column">
                    <!-- Slots de 15 minutos -->
                    @for (slotIndex of slotIndices(); track slotIndex) {
                      <button
                        type="button"
                        class="slot"
                        [style.top.px]="slotIndex * 28"
                        [attr.aria-label]="getSlotLabel(col, slotIndex)"
                        (click)="onSlotClick(col, slotIndex)"
                      ></button>
                    }

                    <!-- Eventos Renderizados na Coluna -->
                    @for (ev of getEventsForColumn(col); track ev.id) {
                      <button
                        type="button"
                        class="event"
                        [class.blocked]="ev.isBlock"
                        [class.cancelled]="ev.status === 'CANCELLED'"
                        [class.short]="ev.durationMinutes <= 30"
                        [class.teal]="!ev.isBlock && (ev.doctorColor === 'teal' || !ev.doctorColor || (ev.doctorColor !== 'blue' && ev.doctorColor !== 'violet'))"
                        [class.blue]="!ev.isBlock && ev.doctorColor === 'blue'"
                        [class.violet]="!ev.isBlock && ev.doctorColor === 'violet'"
                        [style.top.px]="ev.topPx"
                        [style.height.px]="ev.heightPx"
                        [style.left]="'calc(' + ((ev.lane * 100) / ev.lanes) + '% + 5px)'"
                        [style.width]="'calc(' + (100 / ev.lanes) + '% - 10px)'"
                        (click)="onEventClick(ev)"
                        [attr.aria-label]="ev.title + ', ' + ev.time + ', ' + ev.durationMinutes + ' minutos'"
                      >
                        <div class="event-time">
                          @if (ev.isBlock) {
                            <app-icon name="lock" [size]="12" />
                          }
                          {{ ev.time }} – {{ ev.endTime }}
                          <span>{{ ev.durationMinutes }} min</span>
                        </div>
                        <strong>{{ ev.title }}</strong>
                        @if (ev.durationMinutes > 30) {
                          <div class="event-meta">
                            {{ ev.isBlock ? 'Indisponível para consultas' : (viewMode() === 'week' ? ev.doctorName : ev.subtitle) }}
                          </div>
                        }
                        @if (!ev.isBlock && ev.status) {
                          <app-status-badge [status]="ev.status" />
                        }
                      </button>
                    }
                  </div>
                }
              </div>
            </div>
          </div>
        }

        <footer class="schedule-footer">
          <span>Clique em um horário livre para agendar</span>
        </footer>
      </section>
    </div>

    <!-- Drawers Operacionais -->
    <app-appointment-form-drawer
      [isOpen]="isFormDrawerOpen()"
      [appointment]="appointmentToEdit()"
      [initialDate]="drawerInitialDate()"
      [initialTime]="drawerInitialTime()"
      [initialDoctorId]="drawerInitialDoctorId()"
      (closed)="isFormDrawerOpen.set(false)"
      (saved)="onAppointmentSaved($event)"
    />

    <app-appointment-detail-drawer
      [isOpen]="isDetailDrawerOpen()"
      [appointment]="selectedAppointment()"
      (closed)="isDetailDrawerOpen.set(false)"
      (reschedule)="onRescheduleRequested($event)"
      (cancelled)="onAppointmentCancelled($event)"
      (updated)="loadAgendaData()"
    />

    <app-schedule-block-drawer
      [isOpen]="isBlockDrawerOpen()"
      [initialDate]="selectedDate()"
      (closed)="isBlockDrawerOpen.set(false)"
      (saved)="onBlockSaved($event)"
    />

    <app-waitlist-drawer
      [isOpen]="isWaitlistDrawerOpen()"
      [freedSlot]="waitlistFreedSlot()"
      (closed)="onWaitlistClosed()"
      (booked)="onWaitlistBooked()"
    />
  `,
  styles: [`
    :host {
      display: block;
    }

    /* Altura dos slots de 15 minutos (28px de altura) e separação de horas */
    .slot {
      height: 28px;
    }
    .slot:nth-child(4n) {
      border-bottom: 1px solid var(--line);
    }

    /* Integração do app-status-badge com o padrão do protótipo dentro do card .event */
    .event app-status-badge {
      display: inline-block;
    }
    .event:not(.short) app-status-badge {
      margin-top: 6px;
    }
    .event:not(.short) app-status-badge .badge {
      font-size: 10px;
      padding: 2px 4px;
    }
    .event.short app-status-badge {
      position: absolute;
      right: 7px;
      bottom: 6px;
      max-width: 42%;
      overflow: hidden;
    }
    .event.short app-status-badge .badge {
      font-size: 9px;
      padding: 2px 4px;
      max-width: 100%;
      text-overflow: ellipsis;
      overflow: hidden;
    }
    .weekly .event.short app-status-badge {
      display: none;
    }

    /* Filtro de Profissionais escalável e Filtros de Status */
    .filter-head-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }
    .doctor-search-box {
      position: relative;
      margin-bottom: 8px;
    }
    .doctor-search-box input {
      width: 100%;
      padding: 7px 28px 7px 10px;
      font-size: 12px;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: #fff;
      color: var(--ink);
    }
    .doctor-search-box input:focus {
      outline: none;
      border-color: var(--primary);
    }
    .clear-search-btn {
      position: absolute;
      right: 6px;
      top: 50%;
      transform: translateY(-50%);
      border: none;
      background: transparent;
      color: var(--muted);
      font-size: 15px;
      line-height: 1;
      cursor: pointer;
      padding: 2px 4px;
    }
    .doctor-specialty-select {
      width: 100%;
      padding: 6px 8px;
      font-size: 12px;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: #fff;
      color: var(--ink);
      margin-bottom: 8px;
    }
    .doctor-list-scroll {
      max-height: 224px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding-right: 4px;
    }
    .doctor-option-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      border-radius: 8px;
      padding-right: 4px;
    }
    .doctor-option-row:hover {
      background: #f8fafc;
    }
    .doctor-option-row .doctor-option {
      flex: 1;
      min-width: 0;
      margin: 0;
    }
    .doctor-option-text {
      min-width: 0;
      display: flex;
      flex-direction: column;
    }
    .doctor-option-text strong,
    .doctor-option-text small {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .only-doc-btn {
      border: 1px solid var(--line);
      background: #fff;
      color: var(--muted);
      font-size: 11px;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 999px;
      cursor: pointer;
      opacity: 0;
      transition: opacity 0.12s ease, color 0.12s ease, border-color 0.12s ease;
      flex-shrink: 0;
    }
    .doctor-option-row:hover .only-doc-btn,
    .only-doc-btn:focus-visible {
      opacity: 1;
    }
    .only-doc-btn:hover {
      color: var(--primary);
      border-color: var(--primary);
    }
    .doctor-empty-hint {
      margin: 8px 0 2px;
      font-size: 12px;
      color: var(--muted);
      text-align: center;
    }
    .status-filter-section {
      padding-top: 12px;
      border-top: 1px solid var(--line);
    }
    .status-filter-list {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .status-filter-chip {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 9px;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: #fff;
      color: var(--ink);
      font-size: 12px;
      cursor: pointer;
      transition: all 0.12s ease;
    }
    .status-filter-chip:hover {
      border-color: #cbd5e1;
      background: #f8fafc;
    }
    .status-filter-chip.active {
      border-color: var(--primary);
      background: #eef7f4;
      color: var(--primary);
      font-weight: 600;
    }
    .status-filter-chip.dimmed {
      opacity: 0.58;
    }
    .status-chip-left {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
    }
    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 999px;
      flex-shrink: 0;
    }
    .status-chip-count {
      font-size: 11px;
      color: var(--muted);
      font-weight: 600;
    }
    .status-filter-chip.active .status-chip-count {
      color: var(--primary);
    }
    .active-status-pill {
      border: 1px solid #c6e6da;
      background: #eef7f4;
      color: var(--primary);
      font-size: 11px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      cursor: pointer;
    }
  `]
})
export class AgendaPageComponent implements OnInit {
  private readonly agendaService = inject(AgendaService);
  private readonly waitlistService = inject(WaitlistService);
  readonly context = inject(ClinicContextService);
  readonly auth = inject(AuthService);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);

  readonly selectedDate = signal<string>(formatLocalDate());
  readonly viewMode = signal<'day' | 'week'>('day');
  readonly todayIso = formatLocalDate();

  readonly doctors = signal<ProfessionalResponseDto[]>([]);
  readonly selectedDoctorIds = signal<Set<string>>(new Set());
  readonly doctorSearch = signal<string>('');
  readonly selectedSpecialty = signal<string>('ALL');
  readonly selectedStatuses = signal<Set<AppointmentStatus>>(new Set());
  readonly showScheduleBlocks = signal<boolean>(true);

  readonly statusFilterOptions: { status: AppointmentStatus; label: string; dotColor: string }[] = [
    { status: AppointmentStatus.SCHEDULED, label: 'Agendada', dotColor: '#3b82f6' },
    { status: AppointmentStatus.CONFIRMED, label: 'Confirmada', dotColor: '#17665b' },
    { status: AppointmentStatus.WAITING, label: 'Aguardando', dotColor: '#d97706' },
    { status: AppointmentStatus.IN_PROGRESS, label: 'Em atendimento', dotColor: '#7c3aed' },
    { status: AppointmentStatus.FINISHED, label: 'Finalizada', dotColor: '#0f766e' },
    { status: AppointmentStatus.ABSENT, label: 'Não compareceu', dotColor: '#dc2626' },
    { status: AppointmentStatus.CANCELLED, label: 'Cancelada', dotColor: '#64748b' }
  ];

  readonly appointments = signal<AppointmentResponseDto[]>([]);
  readonly scheduleBlocks = signal<ScheduleBlockDto[]>([]);
  readonly isLoading = signal<boolean>(false);

  // Drawers
  readonly isFormDrawerOpen = signal<boolean>(false);
  readonly isDetailDrawerOpen = signal<boolean>(false);
  readonly isBlockDrawerOpen = signal<boolean>(false);
  readonly isWaitlistDrawerOpen = signal<boolean>(false);
  readonly waitlistFreedSlot = signal<WaitlistFreedSlot | null>(null);
  readonly waitlistCount = signal<number>(0);
  readonly selectedAppointment = signal<AppointmentResponseDto | null>(null);
  readonly appointmentToEdit = signal<AppointmentResponseDto | null>(null);
  readonly drawerInitialDate = signal<string>('');
  readonly drawerInitialTime = signal<string>('');
  readonly drawerInitialDoctorId = signal<string>('');

  readonly startHour = 8;
  readonly endHour = 18;

  readonly startHourLabel = computed(() => `${String(this.startHour).padStart(2, '0')}:00`);
  readonly endHourLabel = computed(() => `${String(this.endHour).padStart(2, '0')}:00`);

  readonly selectedDoctorsCount = computed(() => this.selectedDoctorIds().size);
  readonly hasStatusFilter = computed(() => this.selectedStatuses().size > 0);

  readonly availableSpecialties = computed(() => {
    const specs = new Set<string>();
    for (const d of this.doctors()) {
      if (d.specialtyName && d.specialtyName.trim()) {
        specs.add(d.specialtyName.trim());
      }
    }
    return Array.from(specs).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  });

  readonly filteredDoctors = computed(() => {
    const term = this.doctorSearch().trim().toLowerCase();
    const spec = this.selectedSpecialty();
    return this.doctors().filter(d => {
      if (spec !== 'ALL' && (d.specialtyName || '').trim() !== spec) return false;
      if (!term) return true;
      const nameMatch = (d.name || '').toLowerCase().includes(term);
      const specMatch = (d.specialtyName || '').toLowerCase().includes(term);
      return nameMatch || specMatch;
    });
  });

  readonly dateHeaderTitle = computed(() => {
    const d = new Date(this.selectedDate() + 'T12:00:00');
    if (this.viewMode() === 'day') {
      return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
    }
    // Semana
    const weekDays = this.getWeekDays(this.selectedDate());
    const first = new Date(weekDays[0] + 'T12:00:00');
    const last = new Date(weekDays[6] + 'T12:00:00');
    return `${first.getDate()} de ${first.toLocaleDateString('pt-BR', { month: 'short' })} – ${last.getDate()} de ${last.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' })}`;
  });

  readonly dateHeaderSubtitle = computed(() => {
    if (this.viewMode() === 'week') {
      return 'Visão semanal';
    }
    const d = new Date(this.selectedDate() + 'T12:00:00');
    return d.toLocaleDateString('pt-BR', { weekday: 'long', year: 'numeric' });
  });

  private readonly scopeAppointmentsByDoctor = computed(() => {
    const selectedDocs = this.selectedDoctorIds();
    const dateFilter = this.viewMode() === 'day'
      ? (a: AppointmentResponseDto) => a.date === this.selectedDate()
      : (() => {
          const weekSet = new Set(this.getWeekDays(this.selectedDate()));
          return (a: AppointmentResponseDto) => weekSet.has(a.date);
        })();

    return this.appointments().filter(a => dateFilter(a) && selectedDocs.has(a.doctorId));
  });

  readonly statusCounts = computed(() => {
    const counts: Record<string, number> = {};
    for (const a of this.scopeAppointmentsByDoctor()) {
      counts[a.status] = (counts[a.status] || 0) + 1;
    }
    return counts;
  });

  private readonly visibleScopeAppointments = computed(() => {
    const statuses = this.selectedStatuses();
    const list = this.scopeAppointmentsByDoctor();
    if (statuses.size === 0) return list;
    return list.filter(a => statuses.has(a.status));
  });

  readonly daySummaryTotal = computed(() => {
    return this.visibleScopeAppointments().filter(a => a.status !== 'CANCELLED').length;
  });

  readonly daySummaryConfirmed = computed(() => {
    return this.visibleScopeAppointments().filter(a => a.status === 'CONFIRMED').length;
  });

  readonly daySummaryWaiting = computed(() => {
    return this.visibleScopeAppointments().filter(a => a.status === 'WAITING').length;
  });

  readonly columns = computed(() => {
    if (this.viewMode() === 'day') {
      const activeDocs = this.doctors().filter(d => this.isDoctorSelected(d.id));
      return activeDocs.map(doc => ({
        id: doc.id,
        doctor: doc,
        date: this.selectedDate(),
        label: doc.name,
        dayNumber: ''
      }));
    } else {
      const days = this.getWeekDays(this.selectedDate());
      return days.map(date => {
        const d = new Date(date + 'T12:00:00');
        return {
          id: date,
          doctor: null,
          date,
          label: d.toLocaleDateString('pt-BR', { weekday: 'short' }),
          dayNumber: String(d.getDate())
        };
      });
    }
  });

  readonly timeBodyHeight = computed(() => (this.endHour - this.startHour) * 112);

  readonly axisHours = computed(() => {
    const hours: number[] = [];
    for (let h = this.startHour; h <= this.endHour; h++) {
      hours.push(h);
    }
    return hours;
  });

  readonly slotIndices = computed(() => {
    const totalMinutes = (this.endHour - this.startHour) * 60;
    const slotsCount = totalMinutes / 15;
    return Array.from({ length: slotsCount }, (_, i) => i);
  });

  constructor() {
    effect(() => {
      // Re-carrega agendamentos sempre que a data selecionada ou unidade mudar
      const date = this.selectedDate();
      const unit = this.context.selectedUnitId();
      if (unit && date) {
        this.loadAppointments();
      }
    });
  }

  ngOnInit(): void {
    this.loadDoctors();
    this.loadWaitlistCount();
  }

  loadWaitlistCount(): void {
    if (this.auth.isDoctor()) return;
    this.waitlistService.list({ unitId: this.context.selectedUnitId(), status: 'WAITING' }).subscribe({
      next: (list) => this.waitlistCount.set((list || []).length),
      error: () => {}
    });
  }

  openWaitlistDrawer(): void {
    this.waitlistFreedSlot.set(null);
    this.isWaitlistDrawerOpen.set(true);
  }

  onWaitlistClosed(): void {
    this.isWaitlistDrawerOpen.set(false);
    this.waitlistFreedSlot.set(null);
    this.loadWaitlistCount();
  }

  onWaitlistBooked(): void {
    this.loadAgendaData();
    this.loadWaitlistCount();
  }

  private loadSeq = 0;

  loadDoctors(): void {
    this.agendaService.getProfessionals(true).subscribe({
      next: (docs) => {
        this.doctors.set(docs);
        const currentUser = this.auth.currentUser();
        const ownDoc = this.auth.isDoctor()
          ? docs.find(d => d.id === currentUser?.professionalId || (currentUser?.professionalName && d.name.toLowerCase() === currentUser.professionalName.toLowerCase()))
          : undefined;
        const set = ownDoc ? new Set([ownDoc.id]) : new Set(docs.map(d => d.id));
        this.selectedDoctorIds.set(set);
        this.loadAppointments();
      },
      error: () => {}
    });
  }

  loadAppointments(): void {
    const unitId = this.context.selectedUnitId();
    if (!unitId) {
      this.appointments.set([]);
      this.scheduleBlocks.set([]);
      this.isLoading.set(false);
      return;
    }

    const seq = ++this.loadSeq;
    this.isLoading.set(true);
    let startDate: string;
    let endDate: string;

    if (this.viewMode() === 'day') {
      startDate = this.selectedDate();
      endDate = this.selectedDate();
    } else {
      const week = this.getWeekDays(this.selectedDate());
      startDate = week[0];
      endDate = week[6];
    }

    this.agendaService.listAppointments(unitId, undefined, undefined, startDate, endDate).subscribe({
      next: (res) => {
        if (seq !== this.loadSeq) return;
        this.appointments.set(res);
        this.isLoading.set(false);
      },
      error: () => {
        if (seq === this.loadSeq) {
          this.isLoading.set(false);
        }
      }
    });

    this.agendaService.getScheduleBlocks(unitId, undefined, startDate, endDate).subscribe({
      next: (blocks) => {
        if (seq === this.loadSeq) {
          this.scheduleBlocks.set(blocks);
        }
      },
      error: () => {}
    });
  }

  isDoctorSelected(docId: string): boolean {
    return this.selectedDoctorIds().has(docId);
  }

  toggleDoctorSelection(docId: string): void {
    const set = new Set(this.selectedDoctorIds());
    if (set.has(docId)) {
      set.delete(docId);
    } else {
      set.add(docId);
    }
    this.selectedDoctorIds.set(set);
  }

  toggleSelectAllDoctors(): void {
    if (this.selectedDoctorIds().size === this.doctors().length) {
      this.selectedDoctorIds.set(new Set());
    } else {
      this.selectedDoctorIds.set(new Set(this.doctors().map(d => d.id)));
    }
  }

  selectOnlyDoctor(docId: string, event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.selectedDoctorIds.set(new Set([docId]));
  }

  isStatusSelected(status: AppointmentStatus): boolean {
    return this.selectedStatuses().has(status);
  }

  toggleStatusFilter(status: AppointmentStatus): void {
    const next = new Set(this.selectedStatuses());
    if (next.has(status)) {
      next.delete(status);
    } else {
      next.add(status);
    }
    this.selectedStatuses.set(next);
  }

  clearStatusFilters(): void {
    this.selectedStatuses.set(new Set());
  }

  goToToday(): void {
    this.selectedDate.set(this.todayIso);
  }

  navigateDate(delta: number): void {
    const d = new Date(this.selectedDate() + 'T12:00:00');
    const step = this.viewMode() === 'week' ? 7 * delta : delta;
    d.setDate(d.getDate() + step);
    this.selectedDate.set(formatLocalDate(d));
  }

  selectDateFromColumn(date: string): void {
    this.selectedDate.set(date);
    this.viewMode.set('day');
  }

  getSlotLabel(col: any, slotIndex: number): string {
    const totalMin = this.startHour * 60 + slotIndex * 15;
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    return `Agendar em ${col.date} às ${timeStr}`;
  }

  onSlotClick(col: any, slotIndex: number): void {
    const totalMin = this.startHour * 60 + slotIndex * 15;
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

    this.drawerInitialDate.set(col.date);
    this.drawerInitialTime.set(timeStr);
    this.drawerInitialDoctorId.set(col.doctor ? col.doctor.id : (this.doctors()[0]?.id || ''));
    this.appointmentToEdit.set(null);
    this.isFormDrawerOpen.set(true);
  }

  openNewBooking(): void {
    this.drawerInitialDate.set(this.selectedDate());
    this.drawerInitialTime.set('09:00');
    this.drawerInitialDoctorId.set(this.doctors()[0]?.id || '');
    this.appointmentToEdit.set(null);
    this.isFormDrawerOpen.set(true);
  }

  async onEventClick(ev: VisualEvent): Promise<void> {
    if (ev.isBlock) {
      const blockId = ev.rawBlock?.id;
      if (!blockId) return;
      const ok = await this.dialog.confirm({
        title: 'Remover bloqueio de agenda?',
        message: `${ev.title} (${ev.date} · ${ev.time} – ${ev.endTime}). Os horários voltarão a ficar disponíveis para agendamento.`,
        confirmText: 'Remover bloqueio',
        cancelText: 'Voltar',
        danger: true
      });
      if (!ok) return;
      this.agendaService.deleteScheduleBlock(blockId).subscribe({
        next: () => {
          this.toast.success('Bloqueio de agenda removido.');
          this.loadAgendaData();
        },
        error: (err) => {
          this.toast.error(err?.error?.detail || 'Erro ao remover bloqueio de agenda.');
        }
      });
      return;
    }
    if (ev.rawAppointment) {
      this.selectedAppointment.set(ev.rawAppointment);
      this.isDetailDrawerOpen.set(true);
    }
  }

  onRescheduleRequested(appt: AppointmentResponseDto): void {
    this.isDetailDrawerOpen.set(false);
    this.appointmentToEdit.set(appt);
    this.isFormDrawerOpen.set(true);
  }

  onAppointmentSaved(saved: AppointmentResponseDto): void {
    this.loadAgendaData();
  }

  onAppointmentCancelled(cancelled: AppointmentResponseDto): void {
    this.loadAgendaData();
    if (!this.auth.isDoctor() && cancelled?.doctorId && cancelled?.date && cancelled?.time) {
      this.waitlistService.findCandidates(cancelled.unitId, cancelled.doctorId, cancelled.date, cancelled.time).subscribe({
        next: (candidates) => {
          if (candidates && candidates.length > 0) {
            this.waitlistFreedSlot.set({
              date: cancelled.date,
              time: cancelled.time,
              doctorId: cancelled.doctorId,
              doctorName: cancelled.doctorName
            });
            this.isWaitlistDrawerOpen.set(true);
            this.toast.info(`${candidates.length} paciente(s) na lista de espera compatíveis com o horário liberado!`);
          }
        },
        error: () => {}
      });
    }
  }

  openBlockDrawer(): void {
    this.isBlockDrawerOpen.set(true);
  }

  onBlockSaved(block: ScheduleBlockDto): void {
    this.loadAgendaData();
  }

  loadAgendaData(): void {
    this.loadAppointments();
  }

  getEventsForColumn(col: any): VisualEvent[] {
    const statusFilter = this.selectedStatuses();
    const appts = this.appointments().filter(a => {
      if (a.date !== col.date) return false;
      if (col.doctor && a.doctorId !== col.doctor.id) return false;
      if (!this.selectedDoctorIds().has(a.doctorId)) return false;
      if (statusFilter.size > 0 && !statusFilter.has(a.status)) return false;
      return true;
    });

    const blocks = this.showScheduleBlocks()
      ? this.scheduleBlocks().filter(b => {
          if (!b.active) return false;
          if (col.date < b.startDate || col.date > b.endDate) return false;
          if (b.professionalId && col.doctor && b.professionalId !== col.doctor.id) return false;
          if (b.professionalId && !this.selectedDoctorIds().has(b.professionalId)) return false;
          return true;
        })
      : [];

    const rawList: VisualEvent[] = [];

    // Mapeia agendamentos
    for (const a of appts) {
      const timeStr = (a.time || '08:00').slice(0, 5);
      const [hour, minute] = timeStr.split(':').map(Number);
      const startMinutes = hour * 60 + minute;
      const duration = a.durationMinutes || 30;
      const endMinutes = startMinutes + duration;
      const endH = Math.floor(endMinutes / 60);
      const endM = endMinutes % 60;
      const endTimeStr = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;

      const topPx = (startMinutes - this.startHour * 60) * 112 / 60 + 3;
      const heightPx = Math.max(34, duration * 112 / 60 - 6);

      const doc = this.doctors().find(d => d.id === a.doctorId);
      const doctorColor = doc?.color || 'teal';
      const doctorName = doc?.name || a.doctorName || '';

      rawList.push({
        id: a.id,
        isBlock: false,
        title: a.patientName,
        subtitle: a.procedureName,
        date: a.date,
        time: timeStr,
        endTime: endTimeStr,
        durationMinutes: duration,
        status: a.status,
        doctorColor,
        doctorName,
        doctorId: a.doctorId,
        rawAppointment: a,
        topPx,
        heightPx,
        lane: 0,
        lanes: 1
      });
    }

    // Mapeia bloqueios de agenda
    for (const b of blocks) {
      const startTimeStr = (b.startTime || '08:00').slice(0, 5);
      const [startH, startM] = startTimeStr.split(':').map(Number);
      const startMinutes = startH * 60 + startM;

      const endTimeStr = (b.endTime || '18:00').slice(0, 5);
      const [endH, endM] = endTimeStr.split(':').map(Number);
      const endMinutes = endH * 60 + endM;

      const duration = Math.max(15, endMinutes - startMinutes);
      const topPx = (startMinutes - this.startHour * 60) * 112 / 60 + 3;
      const heightPx = Math.max(34, duration * 112 / 60 - 6);

      rawList.push({
        id: b.id || `block-${b.startDate}-${startTimeStr}`,
        isBlock: true,
        title: b.reason || 'Horário bloqueado',
        subtitle: 'Indisponível para consultas',
        date: col.date,
        time: startTimeStr,
        endTime: endTimeStr,
        durationMinutes: duration,
        doctorColor: 'teal',
        rawBlock: b,
        topPx,
        heightPx,
        lane: 0,
        lanes: 1
      });
    }

    // Layout para sobreposição de faixas (lanes) idêntico ao protótipo
    rawList.sort((a, b) => a.topPx - b.topPx || b.durationMinutes - a.durationMinutes);
    const laneEnds: number[] = [];

    for (const ev of rawList) {
      let laneIndex = laneEnds.findIndex(end => end <= ev.topPx);
      if (laneIndex < 0) {
        laneIndex = laneEnds.length;
      }
      laneEnds[laneIndex] = ev.topPx + ev.heightPx;
      ev.lane = laneIndex;
    }

    const totalLanes = Math.max(1, laneEnds.length);
    for (const ev of rawList) {
      ev.lanes = totalLanes;
    }

    return rawList;
  }

  formatHour(h: number): string {
    return `${String(h).padStart(2, '0')}:00`;
  }

  private getWeekDays(dateStr: string): string[] {
    const d = new Date(dateStr + 'T12:00:00');
    const day = d.getDay();
    const monday = new Date(d);
    monday.setDate(d.getDate() - ((day + 6) % 7));

    const result: string[] = [];
    for (let i = 0; i < 7; i++) {
      const curr = new Date(monday);
      curr.setDate(monday.getDate() + i);
      result.push(formatLocalDate(curr));
    }
    return result;
  }
}
