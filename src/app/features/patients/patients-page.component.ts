import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { PatientsService } from './services/patients.service';
import { PatientResponseDto, PatientSummaryDto } from '../../models/patient.models';
import { AppointmentResponseDto } from '../../models/scheduling.models';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { UiPageHeaderComponent } from '../../shared/components/ui-page-header/ui-page-header.component';
import { PatientFormDrawerComponent } from './components/patient-form-drawer.component';
import { PatientProfileComponent } from './components/patient-profile.component';
import { AppointmentFormDrawerComponent } from '../agenda/components/appointment-form-drawer.component';
import { AppointmentDetailDrawerComponent } from '../agenda/components/appointment-detail-drawer.component';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { DialogService } from '../../core/services/dialog.service';

@Component({
  selector: 'app-patients-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IconComponent,
    AvatarComponent,
    UiPageHeaderComponent,
    PatientFormDrawerComponent,
    PatientProfileComponent,
    AppointmentFormDrawerComponent,
    AppointmentDetailDrawerComponent
  ],
  template: `
    @if (selectedPatientId()) {
      @if (selectedPatient()) {
        <app-patient-profile
          [patient]="selectedPatient()"
          (back)="onBackToList()"
          (edit)="openEditDrawer($event)"
          (book)="openBookingForPatient($event)"
          (viewAppointment)="openAppointmentDetail($event)"
          (updated)="onPatientUpdated($event)"
        />
      } @else {
        <div class="patient-state" role="status">
          <div class="spinner"></div>
          <h2>Carregando dados do paciente...</h2>
        </div>
      }
    } @else {
      <!-- Cabeçalho da Página -->
      <app-page-header
        eyebrow="CADASTROS"
        title="Pacientes"
        subtitle="Cadastros organizados para um atendimento mais próximo e seguro."
      >
        @if (!auth.isDoctor()) {
          <button actions type="button" class="button primary" aria-label="Novo paciente" (click)="openCreateDrawer()">
            <app-icon name="plus" [size]="18" />
            Novo paciente
          </button>
        }
      </app-page-header>

      <!-- Card Principal de Pacientes -->
      <section class="patients-card">
        <div class="patient-list-toolbar">
          <label class="field patient-search-field">
            Buscar paciente
            <div class="search-input">
              <app-icon name="search" [size]="18" />
              <input
                type="search"
                [(ngModel)]="searchQuery"
                (ngModelChange)="onSearchChange()"
                placeholder="Buscar por nome, CPF ou telefone"
                autocomplete="off"
              />
            </div>
          </label>

          <label class="field" style="max-width: 180px;">
            Situação
            <select [(ngModel)]="statusFilter" (ngModelChange)="loadPatients()">
              <option value="active">Ativos</option>
              <option value="inactive">Inativos</option>
              <option value="all">Todos</option>
            </select>
          </label>

          <div class="patient-total">
            <strong>{{ totalElements() }}</strong>
            <span>{{ totalElements() === 1 ? 'paciente cadastrado' : 'pacientes cadastrados' }}</span>
          </div>
        </div>

        @if (isLoading()) {
          <div class="patient-state" role="status">
            <div class="spinner"></div>
            <h2>Carregando pacientes...</h2>
          </div>
        } @else if (patients().length === 0) {
          <div class="patient-state">
            <app-icon name="users" [size]="40" />
            <h2>
              {{ searchQuery.trim() ? 'Nenhum paciente encontrado' : 'Nenhum paciente nesta situação' }}
            </h2>
            <p>
              {{ searchQuery.trim() ? 'Não encontramos resultados para “' + searchQuery + '”. Confira a busca ou altere a situação.' : 'Altere o filtro de situação para visualizar os demais cadastros.' }}
            </p>
            <button
              type="button"
              class="button primary"
              (click)="clearSearchAndShowAll()"
            >
              Limpar busca e ver todos
            </button>
          </div>
        } @else {
          <div class="table-scroll">
            <table class="patient-table">
              <caption class="sr-only">Lista de Pacientes Cadastrados</caption>
              <thead>
                <tr>
                  <th scope="col">Paciente</th>
                  <th scope="col">Nascimento / idade</th>
                  <th scope="col">Telefone principal</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                @for (patient of patients(); track patient.id) {
                  <tr>
                    <td>
                      <div class="table-patient">
                        <app-avatar [initials]="getInitials(patient.socialName || patient.name)" color="teal" size="small" />
                        <div>
                          <button
                            type="button"
                            class="patient-name"
                            (click)="viewProfile(patient.id)"
                          >
                            {{ patient.socialName || patient.name }}
                          </button>
                          <small>
                            {{ patient.socialName ? 'Nome civil: ' + patient.name : (patient.active ? 'Paciente ativo' : 'Cadastro inativo') }}
                          </small>
                          @if (patient.createdByAi && patient.aiRegistrationReviewed === false) {
                            <div style="margin-top: 4px;">
                              <span class="status-pill warning">Cadastro via IA • Conferir</span>
                            </div>
                          }
                        </div>
                      </div>
                    </td>
                    <td>
                      {{ patient.dob | date:'dd/MM/yyyy' }}
                      <small>{{ calculateAge(patient.dob) }} anos</small>
                    </td>
                    <td>
                      {{ patient.phone || 'Não informado' }}
                      @if (patient.phone) {
                        <small>{{ patient.phoneOwner === 'GUARDIAN' ? 'Telefone do responsável' : 'Telefone do paciente' }}</small>
                      }
                    </td>
                    <td>
                      <span
                        class="patient-status"
                        [class.is-active]="patient.active"
                        [class.is-inactive]="!patient.active"
                      >
                        <app-icon [name]="patient.active ? 'check' : 'lock'" [size]="14" />
                        {{ patient.active ? 'Ativo' : 'Inativo' }}
                      </span>
                    </td>
                    <td>
                      <div class="row-actions">
                        <button
                          type="button"
                          class="table-action"
                          (click)="viewProfile(patient.id)"
                        >
                          Perfil
                        </button>
                        @if (auth.isDoctor()) {
                          <button
                            type="button"
                            class="table-action primary-soft"
                            (click)="openDoctorChart(patient.id)"
                          >
                            Ver prontuário
                          </button>
                        } @else {
                          <button
                            type="button"
                            class="table-action"
                            (click)="openEditById(patient.id)"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            class="table-action primary-soft"
                            (click)="onRowBooking(patient)"
                          >
                            {{ patient.active ? 'Agendar' : 'Reativar' }}
                          </button>
                          @if (patient.createdByAi && patient.aiRegistrationReviewed === false) {
                            <button
                              type="button"
                              class="table-action primary-soft"
                              (click)="confirmAiRegistration(patient.id)"
                            >
                              Confirmar cadastro
                            </button>
                          }
                        }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Paginação -->
          <div class="patient-pagination">
            <span>
              {{ currentPage() * pageSize + 1 }}–{{ getPaginationEnd() }} de <strong>{{ totalElements() }}</strong> pacientes
            </span>
            <nav aria-label="Paginação de pacientes">
              <button
                type="button"
                class="icon-btn"
                [disabled]="currentPage() === 0"
                (click)="goToPage(currentPage() - 1)"
                aria-label="Página anterior"
              >
                <app-icon name="chevron" customClass="flip" [size]="16" />
              </button>
              @for (p of pageNumbers(); track p) {
                <button
                  type="button"
                  class="page-number"
                  [class.current]="currentPage() === p"
                  (click)="goToPage(p)"
                >
                  {{ p + 1 }}
                </button>
              }
              <button
                type="button"
                class="icon-btn"
                [disabled]="currentPage() >= totalPages() - 1"
                (click)="goToPage(currentPage() + 1)"
                aria-label="Próxima página"
              >
                <app-icon name="chevron" [size]="16" />
              </button>
            </nav>
          </div>
        }
      </section>
    }

    <!-- Drawer de Cadastro / Edição do Paciente -->
    <app-patient-form-drawer
      [isOpen]="isDrawerOpen()"
      [patient]="patientToEdit()"
      (saved)="onPatientSaved($event)"
      (savedAndSchedule)="onPatientSavedAndSchedule($event)"
      (closed)="closeDrawer()"
    />

    <!-- Drawer de Agendamento Rápido -->
    <app-appointment-form-drawer
      [isOpen]="isBookingOpen()"
      [initialPatient]="bookingPatient()"
      (saved)="onBookingSaved($event)"
      (closed)="isBookingOpen.set(false)"
    />

    <!-- Drawer de Detalhes da Consulta (vindo do histórico do perfil) -->
    <app-appointment-detail-drawer
      [isOpen]="isAppointmentDetailOpen()"
      [appointment]="selectedAppointment()"
      (updated)="onAppointmentUpdated()"
      (closed)="isAppointmentDetailOpen.set(false)"
    />
  `
})
export class PatientsPageComponent implements OnInit {
  private readonly patientsService = inject(PatientsService);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly patients = signal<PatientSummaryDto[]>([]);
  readonly totalElements = signal<number>(0);
  readonly totalPages = signal<number>(0);
  readonly currentPage = signal<number>(0);
  readonly pageSize = 8;
  readonly isLoading = signal<boolean>(false);

  // Busca e Filtros
  searchQuery = '';
  statusFilter = 'active';
  private searchTimeout: any;

  // Visualização de Perfil Detalhado
  readonly selectedPatientId = signal<string | null>(null);
  readonly selectedPatient = signal<PatientResponseDto | null>(null);

  // Drawers
  readonly isDrawerOpen = signal<boolean>(false);
  readonly patientToEdit = signal<PatientResponseDto | null>(null);
  readonly bookingPatient = signal<{ id: string; name: string } | null>(null);

  readonly isBookingOpen = signal<boolean>(false);
  readonly isAppointmentDetailOpen = signal<boolean>(false);
  readonly selectedAppointment = signal<AppointmentResponseDto | null>(null);

  ngOnInit(): void {
    // Ler parâmetro de rota /pacientes/:id
    this.route.paramMap?.subscribe((paramMap) => {
      const routeId = paramMap.get('id');
      if (routeId) {
        if (this.selectedPatientId() !== routeId) {
          this.viewProfile(routeId);
        }
      } else if (!this.route.snapshot?.queryParams?.['id'] && this.selectedPatientId()) {
        this.selectedPatientId.set(null);
        this.selectedPatient.set(null);
      }
    });

    // Compatibilidade com ?id=... legado
    this.route.queryParams?.subscribe((params) => {
      if (params['id']) {
        this.viewProfile(params['id']);
      }
    });

    this.loadPatients();
  }

  loadPatients(): void {
    this.isLoading.set(true);

    const activeOnly = this.statusFilter === 'active' ? true : this.statusFilter === 'inactive' ? false : undefined;

    if (this.searchQuery.trim()) {
      this.patientsService
        .search(this.searchQuery.trim(), activeOnly, this.currentPage(), this.pageSize)
        .subscribe({
          next: (page) => {
            this.patients.set(page.content);
            this.totalElements.set(page.totalElements);
            this.totalPages.set(page.totalPages);
            this.isLoading.set(false);
          },
          error: () => {
            this.patients.set([]);
            this.isLoading.set(false);
          }
        });
    } else {
      this.patientsService
        .list(this.currentPage(), this.pageSize, activeOnly)
        .subscribe({
          next: (page) => {
            this.patients.set(page.content);
            this.totalElements.set(page.totalElements);
            this.totalPages.set(page.totalPages);
            this.isLoading.set(false);
          },
          error: () => {
            this.patients.set([]);
            this.isLoading.set(false);
          }
        });
    }
  }

  onSearchChange(): void {
    clearTimeout(this.searchTimeout);
    this.currentPage.set(0);
    this.searchTimeout = setTimeout(() => {
      this.loadPatients();
    }, 300);
  }

  clearSearchAndShowAll(): void {
    this.searchQuery = '';
    this.statusFilter = 'all';
    this.currentPage.set(0);
    this.loadPatients();
  }

  goToPage(page: number): void {
    this.currentPage.set(page);
    this.loadPatients();
  }

  getPaginationEnd(): number {
    return Math.min((this.currentPage() + 1) * this.pageSize, this.totalElements());
  }

  pageNumbers(): number[] {
    const total = this.totalPages();
    return Array.from({ length: total }, (_, i) => i);
  }

  calculateAge(dob: string): number {
    if (!dob) return 0;
    const birth = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age;
  }

  getInitials(name: string): string {
    const parts = name.trim().split(' ');
    if (parts.length > 1) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  viewProfile(id: string): void {
    this.selectedPatientId.set(id);
    this.selectedPatient.set(null);

    const currentRouteId = this.route.snapshot?.paramMap?.get('id');
    if (currentRouteId !== id) {
      this.router.navigate(['/pacientes', id]);
    }

    this.patientsService.getById(id).subscribe({
      next: (dto) => this.selectedPatient.set(dto),
      error: () => {
        this.toast.error('Não foi possível carregar o perfil do paciente.');
        this.selectedPatientId.set(null);
      }
    });
  }

  onBackToList(): void {
    this.selectedPatientId.set(null);
    this.selectedPatient.set(null);
    this.router.navigate(['/pacientes']);
    this.loadPatients();
  }

  openCreateDrawer(): void {
    this.patientToEdit.set(null);
    this.isDrawerOpen.set(true);
  }

  openEditById(id: string): void {
    this.patientsService.getById(id).subscribe({
      next: (dto) => this.openEditDrawer(dto),
      error: () => this.toast.error('Erro ao carregar paciente para edição.')
    });
  }

  openEditDrawer(patient: PatientResponseDto): void {
    this.patientToEdit.set(patient);
    this.isDrawerOpen.set(true);
  }

  closeDrawer(): void {
    this.isDrawerOpen.set(false);
    this.patientToEdit.set(null);
  }

  async onRowBooking(patient: PatientSummaryDto): Promise<void> {
    this.bookingPatient.set({ id: patient.id, name: patient.name });
    if (!patient.active) {
      const ok = await this.dialog.confirm({
        title: 'Reativar paciente?',
        message: `O paciente ${patient.name} está inativo. Deseja reativar para agendar?`,
        confirmText: 'Reativar',
        cancelText: 'Cancelar'
      });
      if (ok) {
        this.patientsService.toggleActive(patient.id).subscribe({
          next: () => {
            this.toast.success('Paciente reativado!');
            this.loadPatients();
            this.isBookingOpen.set(true);
          }
        });
      }
      return;
    }
    this.isBookingOpen.set(true);
  }

  openBookingForPatient(patient: PatientResponseDto): void {
    this.bookingPatient.set({ id: patient.id, name: patient.name });
    this.isBookingOpen.set(true);
  }

  confirmAiRegistration(patientId: string): void {
    this.patientsService.markAiReviewed(patientId).subscribe({
      next: () => {
        this.toast.success('Cadastro via IA marcado como conferido!');
        this.loadPatients();
      }
    });
  }

  openAppointmentDetail(app: AppointmentResponseDto): void {
    this.selectedAppointment.set(app);
    this.isAppointmentDetailOpen.set(true);
  }

  onAppointmentUpdated(): void {
    if (this.selectedPatientId()) {
      this.viewProfile(this.selectedPatientId()!);
    }
  }

  openDoctorChart(patientId: string): void {
    this.router.navigate(['/prontuario', patientId]);
  }

  onPatientSaved(saved: PatientResponseDto): void {
    this.closeDrawer();
    this.loadPatients();
    if (this.selectedPatientId() === saved.id) {
      this.selectedPatient.set(saved);
    }
  }

  onPatientSavedAndSchedule(saved: PatientResponseDto): void {
    this.onPatientSaved(saved);
    this.openBookingForPatient(saved);
  }

  onPatientUpdated(updated: PatientResponseDto): void {
    this.selectedPatient.set(updated);
    this.loadPatients();
  }

  onBookingSaved(appt: AppointmentResponseDto): void {
    this.isBookingOpen.set(false);
    this.toast.success('Consulta agendada com sucesso.');
    if (this.selectedPatientId()) {
      this.viewProfile(this.selectedPatientId()!);
    }
  }
}
