import { Component, OnDestroy, OnInit, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription, forkJoin, interval } from 'rxjs';
import { ReceptionService } from './services/reception.service';
import { ClinicContextService } from '../../core/context/clinic-context.service';
import { AgendaService } from '../agenda/services/agenda.service';
import { ToastService } from '../../core/services/toast.service';
import { DialogService } from '../../core/services/dialog.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { CheckinDrawerComponent } from './components/checkin-drawer.component';
import { ReceptionReasonDrawerComponent } from './components/reception-reason-drawer.component';
import { AppointmentDetailDrawerComponent } from '../agenda/components/appointment-detail-drawer.component';
import { QueueItemDto, ReceptionMetricsDto } from '../../models/reception.models';
import { ProfessionalResponseDto } from '../../models/catalog.models';
import { AppointmentResponseDto, AppointmentStatus } from '../../models/scheduling.models';
import { formatLocalDate, formatTimeShort } from '../../shared/utils/date-utils';

@Component({
  selector: 'app-reception-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IconComponent,
    StatusBadgeComponent,
    CheckinDrawerComponent,
    ReceptionReasonDrawerComponent,
    AppointmentDetailDrawerComponent
  ],
  styles: [`
    .reception-counter.active {
      border-color: var(--primary);
      background: #eaf4ef;
      box-shadow: 0 0 0 2px rgba(23, 102, 91, 0.25);
    }
    .patient-name-btn {
      border: 0;
      background: transparent;
      padding: 0;
      font-size: 14px;
      font-weight: 600;
      text-align: left;
      line-height: 1.5;
      color: var(--ink);
      cursor: pointer;
    }
    .patient-name-btn:hover {
      text-decoration: underline;
      color: var(--primary);
    }
    .reception-search .search-input {
      position: relative;
      margin-top: 9px;
      display: flex;
      align-items: center;
    }
    .reception-search .search-input app-icon {
      position: absolute;
      left: 12px;
      top: 50%;
      transform: translateY(-50%);
      color: var(--muted, #677874);
      pointer-events: none;
      display: flex;
      align-items: center;
      z-index: 1;
    }
    .reception-search .search-input input {
      margin-top: 0 !important;
      width: 100%;
      padding-left: 38px;
      min-height: 44px;
    }
  `],
  template: `
    <!-- Cabeçalho da Página -->
    <div class="page-heading">
      <div>
        <div class="eyebrow">RECEPÇÃO E ATENDIMENTO</div>
        <h1>Fila da Recepção</h1>
        <p>Acompanhe cada chegada, da sala de espera ao consultório médico.</p>
      </div>
    </div>

    <!-- Controles e Filtros -->
    <section class="reception-controls" aria-label="Filtros da recepção">
      <label class="field">
        Data
        <div class="reception-date">
          <input
            id="reception-date"
            type="date"
            [value]="selectedDate()"
            (change)="onDateChange($event)"
            required
          />
          <button type="button" class="button compact" (click)="goToToday()">
            Hoje
          </button>
        </div>
      </label>

      <label class="field reception-search">
        Buscar paciente
        <div class="search-input">
          <app-icon name="search" [size]="18" />
          <input
            type="search"
            id="reception-query"
            [(ngModel)]="searchQuery"
            placeholder="Nome do paciente"
            autocomplete="off"
          />
        </div>
      </label>

      <label class="field">
        Médico
        <select [(ngModel)]="selectedDoctorId">
          <option value="all">Todos os médicos</option>
          @for (doc of doctors(); track doc.id) {
            <option [value]="doc.id">{{ doc.name }}</option>
          }
        </select>
      </label>

      <label class="field">
        Status
        <select [(ngModel)]="selectedStatus">
          <option value="all">Todos os status</option>
          <option value="expected">Previstos para chegar</option>
          <option value="WAITING">Aguardando atendimento</option>
          <option value="IN_PROGRESS">Em atendimento</option>
          <option value="FINISHED">Finalizados</option>
          <option value="ABSENT">Faltas</option>
          <option value="LEFT">Desistências</option>
        </select>
      </label>
    </section>

    <!-- Cards de Métricas e Contadores -->
    <div class="reception-counters">
      <button
        type="button"
        class="reception-counter"
        [class.active]="selectedStatus === 'expected'"
        (click)="onCounterClick('expected')"
        aria-label="Filtrar previstos para chegar"
      >
        <span>Previstos para chegar <app-icon name="calendar" [size]="17" /></span>
        <strong>{{ metrics()?.expected ?? metrics()?.expectedCount ?? 0 }}</strong>
      </button>

      <button
        type="button"
        class="reception-counter waiting"
        [class.active]="selectedStatus === 'WAITING'"
        (click)="onCounterClick('WAITING')"
        aria-label="Filtrar aguardando atendimento"
      >
        <span>Aguardando <app-icon name="clock" [size]="17" /></span>
        <strong>{{ metrics()?.waiting ?? metrics()?.waitingCount ?? 0 }}</strong>
      </button>

      <button
        type="button"
        class="reception-counter"
        [class.active]="selectedStatus === 'IN_PROGRESS'"
        (click)="onCounterClick('IN_PROGRESS')"
        aria-label="Filtrar em atendimento"
      >
        <span>Em atendimento <app-icon name="reception" [size]="17" /></span>
        <strong>{{ metrics()?.inProgress ?? metrics()?.inProgressCount ?? 0 }}</strong>
      </button>

      <button
        type="button"
        class="reception-counter"
        [class.active]="selectedStatus === 'FINISHED'"
        (click)="onCounterClick('FINISHED')"
        aria-label="Filtrar finalizados"
      >
        <span>Finalizados <app-icon name="check" [size]="17" /></span>
        <strong>{{ metrics()?.finished ?? metrics()?.finishedCount ?? 0 }}</strong>
      </button>

      <button
        type="button"
        class="reception-counter absent"
        [class.active]="selectedStatus === 'ABSENT'"
        (click)="onCounterClick('ABSENT')"
        aria-label="Filtrar faltas"
      >
        <span>Faltas <app-icon name="info" [size]="17" /></span>
        <strong>{{ metrics()?.absent ?? metrics()?.absentCount ?? 0 }}</strong>
      </button>
    </div>
    <p class="counter-caption">
      Contadores da data e unidade selecionadas, com os filtros de médico e paciente. O filtro de status altera somente a lista.
    </p>

    <!-- Tabela da Fila -->
    <section class="patients-card reception-card">
      <div class="reception-table-heading">
        <div>
          <h2>Movimento da recepção</h2>
          <p>
            Horários da <strong>{{ context.selectedUnit()?.name || 'Unidade selecionada' }}</strong>
            · <span>{{ currentClock() }}</span>
          </p>
        </div>

        <label class="queue-order">
          Ordenar por
          <select [(ngModel)]="sortOrder">
            <option value="scheduled">Horário agendado</option>
            <option value="arrival">Ordem de chegada</option>
          </select>
        </label>
      </div>

      <div class="reception-context">
        <span>
          Critério ativo: {{ sortOrder === 'arrival' ? 'ordem de chegada · sem chegada, ao final' : 'horário agendado · desempate pela chegada' }}
        </span>
        <span>
          {{ isToday() ? 'Check-in disponível para hoje' : 'Data de consulta · check-in somente no dia atual' }}
        </span>
      </div>

      @if (isLoading()) {
        <div class="patient-state" role="status">
          <div class="spinner"></div>
          <h2>Carregando fila da recepção...</h2>
          <p>Preparando os agendamentos da unidade.</p>
        </div>
      } @else if (filteredQueue().length === 0) {
        @if (queue().length === 0) {
          <div class="patient-state" role="status">
            <app-icon name="calendar" [size]="40" />
            <h2>Nenhuma consulta nesta data</h2>
            <p>Selecione outra data ou crie um agendamento na Agenda.</p>
            <button type="button" class="button" (click)="goToAgenda()">
              Abrir agenda desta data
            </button>
          </div>
        } @else {
          <div class="patient-state" role="status">
            <app-icon name="reception" [size]="40" />
            <h2>Nenhum resultado para os filtros</h2>
            <p>Altere a busca, o médico ou o status para visualizar outros agendamentos.</p>
            <button type="button" class="button" (click)="clearFilters()">
              Limpar filtros
            </button>
          </div>
        }
      } @else {
        <div class="table-scroll">
          <table class="patient-table reception-table">
            <caption class="sr-only">Fila operacional da recepção</caption>
            <thead>
              <tr>
                <th scope="col">Paciente</th>
                <th scope="col">Médico / Procedimento</th>
                <th scope="col">Agendado</th>
                <th scope="col">Chegada</th>
                <th scope="col">Espera após chegada</th>
                <th scope="col">Status</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              @for (item of filteredQueue(); track item.appointmentId) {
                <tr [attr.data-reception-row]="item.appointmentId">
                  <td>
                    <button
                      type="button"
                      class="patient-name-btn"
                      (click)="openPatientProfile(item.patientId)"
                      [attr.aria-label]="'Abrir perfil de ' + item.patientName"
                    >
                      {{ item.patientName }}
                    </button>
                    <small>
                      {{ item.patientDob | date:'dd/MM/yyyy' }} · PAC-{{ item.patientId.slice(0, 8).toUpperCase() }}
                    </small>
                  </td>
                  <td>
                    <strong>{{ item.doctorName }}</strong>
                    <small>{{ item.procedureName }}</small>
                  </td>
                  <td>
                    <strong>{{ formatTimeShort(item.scheduledTime) }}</strong>
                    @if (canCheckin(item)) {
                      @if (isLate(item.scheduledTime)) {
                        <div class="arrival-late">
                          <app-icon name="info" [size]="13" />
                          <span>{{ getLateText(item.scheduledTime) }} de atraso para chegar</span>
                        </div>
                      } @else {
                        <span class="time-muted">Ainda no horário</span>
                      }
                    }
                  </td>
                  <td>
                    @if (item.arrivalAt) {
                      <strong>{{ item.arrivalAt | date:'HH:mm' }}</strong>
                    } @else if (isArrivedOrAfter(item.status)) {
                      <span class="missing-time">Não registrado</span>
                    } @else {
                      <span class="time-muted">—</span>
                    }
                  </td>
                  <td>
                    @if (item.arrivalAt) {
                      <strong>{{ getWaitTimeText(item) }}</strong>
                      <small class="time-muted">
                        {{ item.startedAt ? 'Espera encerrada' : 'Aguardando após check-in' }}
                      </small>
                    } @else {
                      <span class="time-muted">—</span>
                    }
                  </td>
                  <td>
                    <app-status-badge [status]="item.status" />
                    @if (item.startedAt) {
                      <small class="service-duration">
                        {{ item.finishedAt ? 'Duração final ' + getServiceTimeText(item) : 'Em atendimento há ' + getServiceTimeText(item) }}
                      </small>
                    }
                  </td>
                  <td>
                    <div class="reception-row-actions">
                      @if (canCheckin(item) && isToday()) {
                        <button
                          type="button"
                          class="button compact primary"
                          (click)="openCheckin(item)"
                        >
                          Registrar chegada
                        </button>
                      }
                      <button
                        type="button"
                        class="table-action"
                        (click)="openDetail(item)"
                      >
                        Detalhes
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <div class="reception-results-count" role="status">
          {{ filteredQueue().length }} {{ filteredQueue().length === 1 ? 'consulta exibida' : 'consultas exibidas' }}
        </div>
      }

      <footer class="patient-demo-footer">
        <span>
          <app-icon name="clock" [size]="14" />
          Tempos atualizados a cada 15 s · {{ formatTimeZoneLabel(context.selectedUnit()?.timeZone) }}
        </span>
      </footer>
    </section>

    <!-- Drawers da Recepção -->
    <app-checkin-drawer
      [isOpen]="isCheckinOpen()"
      [item]="activeItem()"
      (confirmed)="onActionSuccess()"
      (closed)="isCheckinOpen.set(false)"
    />

    <app-reception-reason-drawer
      [isOpen]="isReasonOpen()"
      [item]="activeItem()"
      [action]="reasonAction()"
      (completed)="onActionSuccess()"
      (closed)="isReasonOpen.set(false)"
    />

    <app-appointment-detail-drawer
      [isOpen]="isDetailOpen()"
      [appointment]="selectedAppointment()"
      (closed)="isDetailOpen.set(false)"
      (updated)="onActionSuccess()"
    />
  `
})
export class ReceptionPageComponent implements OnInit, OnDestroy {
  private readonly receptionService = inject(ReceptionService);
  private readonly agendaService = inject(AgendaService);
  readonly context = inject(ClinicContextService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);
  private readonly router = inject(Router);

  readonly selectedDate = signal<string>(formatLocalDate());
  readonly queue = signal<QueueItemDto[]>([]);
  readonly metrics = signal<ReceptionMetricsDto | null>(null);
  readonly doctors = signal<ProfessionalResponseDto[]>([]);
  readonly isLoading = signal<boolean>(false);

  // Drawers
  readonly isCheckinOpen = signal<boolean>(false);
  readonly isReasonOpen = signal<boolean>(false);
  readonly isDetailOpen = signal<boolean>(false);
  readonly activeItem = signal<QueueItemDto | null>(null);
  readonly selectedAppointment = signal<AppointmentResponseDto | null>(null);
  readonly reasonAction = signal<'undo' | 'departure'>('undo');
  readonly formatTimeShort = formatTimeShort;

  searchQuery = '';
  selectedDoctorId = 'all';
  selectedStatus = 'all';
  sortOrder: 'scheduled' | 'arrival' = 'scheduled';

  private refreshSub: Subscription | null = null;
  private loadSeq = 0;
  currentTime = Date.now();
  readonly currentClock = signal<string>('');

  readonly isToday = computed(() => {
    return this.selectedDate() === formatLocalDate();
  });

  readonly filteredQueue = computed(() => {
    let list = this.queue();
    const query = this.searchQuery.trim().toLowerCase();
    const docId = this.selectedDoctorId;
    const status = this.selectedStatus;

    if (query) {
      list = list.filter(item => item.patientName.toLowerCase().includes(query));
    }

    if (docId !== 'all') {
      list = list.filter(item => item.doctorId === docId);
    }

    if (status === 'expected') {
      list = list.filter(item => item.status === AppointmentStatus.SCHEDULED || item.status === AppointmentStatus.CONFIRMED);
    } else if (status !== 'all') {
      list = list.filter(item => item.status === status);
    }

    // Ordenação
    list = [...list].sort((a, b) => {
      if (this.sortOrder === 'arrival') {
        if (a.arrivalAt && b.arrivalAt) return a.arrivalAt.localeCompare(b.arrivalAt);
        if (a.arrivalAt) return -1;
        if (b.arrivalAt) return 1;
      }
      return a.scheduledTime.localeCompare(b.scheduledTime);
    });

    return list;
  });

  constructor() {
    effect(() => {
      const unitId = this.context.selectedUnitId();
      const date = this.selectedDate();
      if (unitId) {
        this.loadQueueData();
      }
    });
  }

  ngOnInit(): void {
    this.updateClock();

    this.agendaService.getProfessionals(true).subscribe({
      next: (docs) => this.doctors.set(docs),
      error: () => {}
    });

    // Timer a cada 15 segundos para atualizar os tempos de espera em tempo real
    this.refreshSub = interval(15000).subscribe(() => {
      this.currentTime = Date.now();
      this.updateClock();
      const unitId = this.context.selectedUnitId();
      if (unitId) {
        this.loadQueueData(false);
      }
    });
  }

  ngOnDestroy(): void {
    this.refreshSub?.unsubscribe();
  }

  private updateClock(): void {
    const tz = this.context.selectedUnit()?.timeZone || 'America/Sao_Paulo';
    try {
      const formatted = new Date().toLocaleTimeString('pt-BR', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
      this.currentClock.set(`${formatted} (${this.formatTimeZoneLabel(tz)})`);
    } catch {
      this.currentClock.set(new Date().toLocaleTimeString('pt-BR'));
    }
  }

  formatTimeZoneLabel(tz?: string | null): string {
    if (!tz || tz === 'America/Sao_Paulo') return 'BRT (-03)';
    return tz;
  }

  loadQueueData(showSpinner = true): void {
    const unitId = this.context.selectedUnitId();
    if (!unitId) {
      this.queue.set([]);
      this.metrics.set(null);
      this.isLoading.set(false);
      return;
    }

    const seq = ++this.loadSeq;
    if (showSpinner) this.isLoading.set(true);

    const date = this.selectedDate();
    forkJoin({
      queue: this.receptionService.getQueue(unitId, date),
      metrics: this.receptionService.getMetrics(unitId, date)
    }).subscribe({
      next: ({ queue, metrics }) => {
        if (seq !== this.loadSeq) return;
        this.queue.set(queue);
        this.metrics.set(metrics);
        if (showSpinner) this.isLoading.set(false);
      },
      error: () => {
        if (seq === this.loadSeq && showSpinner) {
          this.isLoading.set(false);
        }
      }
    });
  }

  onDateChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedDate.set(input.value);
  }

  goToToday(): void {
    this.selectedDate.set(formatLocalDate());
  }

  onCounterClick(statusKey: string): void {
    if (this.selectedStatus === statusKey) {
      this.selectedStatus = 'all';
    } else {
      this.selectedStatus = statusKey;
    }
  }

  canCheckin(item: QueueItemDto): boolean {
    return item.status === AppointmentStatus.SCHEDULED || item.status === AppointmentStatus.CONFIRMED;
  }

  isArrivedOrAfter(status: AppointmentStatus): boolean {
    return status === AppointmentStatus.WAITING ||
      status === AppointmentStatus.IN_PROGRESS ||
      status === AppointmentStatus.FINISHED ||
      status === AppointmentStatus.LEFT;
  }

  isLate(scheduledTime: string): boolean {
    if (!this.isToday()) return false;
    const [h, m] = scheduledTime.split(':').map(Number);
    const now = new Date();
    const schedDate = new Date();
    schedDate.setHours(h, m, 0, 0);
    return now.getTime() > schedDate.getTime();
  }

  getLateText(scheduledTime: string): string {
    const [h, m] = scheduledTime.split(':').map(Number);
    const now = new Date();
    const schedDate = new Date();
    schedDate.setHours(h, m, 0, 0);
    const diffMin = Math.max(0, Math.floor((now.getTime() - schedDate.getTime()) / 60000));
    return `${diffMin} min`;
  }

  getWaitTimeText(item: QueueItemDto): string {
    if (!item.arrivalAt) return '—';
    const arrivalTime = new Date(item.arrivalAt).getTime();
    const endTime = item.startedAt ? new Date(item.startedAt).getTime() : this.currentTime;
    const diffMin = Math.max(0, Math.floor((endTime - arrivalTime) / 60000));
    return `${diffMin} min`;
  }

  getServiceTimeText(item: QueueItemDto): string {
    if (!item.startedAt) return '';
    const startTime = new Date(item.startedAt).getTime();
    const endTime = item.finishedAt ? new Date(item.finishedAt).getTime() : this.currentTime;
    const diffMin = Math.max(0, Math.floor((endTime - startTime) / 60000));
    return `${diffMin} min`;
  }

  openPatientProfile(patientId: string): void {
    this.router.navigate(['/pacientes'], { queryParams: { id: patientId } });
  }

  goToAgenda(): void {
    this.router.navigate(['/agenda'], { queryParams: { date: this.selectedDate() } });
  }

  clearFilters(): void {
    this.searchQuery = '';
    this.selectedDoctorId = 'all';
    this.selectedStatus = 'all';
  }

  openCheckin(item: QueueItemDto): void {
    this.activeItem.set(item);
    this.isCheckinOpen.set(true);
  }

  openDetail(item: QueueItemDto): void {
    this.agendaService.getById(item.appointmentId).subscribe({
      next: (app) => {
        this.selectedAppointment.set(app);
        this.isDetailOpen.set(true);
      },
      error: () => this.toast.error('Erro ao abrir detalhes da consulta.')
    });
  }

  openReasonDrawer(item: QueueItemDto, action: 'undo' | 'departure'): void {
    this.activeItem.set(item);
    this.reasonAction.set(action);
    this.isReasonOpen.set(true);
  }

  onActionSuccess(): void {
    this.loadQueueData(false);
  }
}
