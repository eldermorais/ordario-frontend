import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Subject, Subscription, of } from 'rxjs';
import { catchError, debounceTime, map, switchMap } from 'rxjs/operators';
import { AuthService } from '../../../core/auth/auth.service';
import { CommandPaletteService } from '../../../core/services/command-palette.service';
import { PatientsService } from '../../../features/patients/services/patients.service';
import { UserRole } from '../../../models/auth.models';
import { PatientSummaryDto } from '../../../models/patient.models';
import { CpfPipe } from '../../pipes/cpf.pipe';
import { IconComponent } from '../icon/icon.component';

interface CommandRouteItem {
  kind: 'route';
  label: string;
  subtitle: string;
  route: string;
  icon: string;
  roles: UserRole[];
  keywords: string;
}

interface CommandPatientItem {
  kind: 'patient';
  patient: PatientSummaryDto;
}

type CommandEntry = CommandRouteItem | CommandPatientItem;

const ROUTE_SHORTCUTS: CommandRouteItem[] = [
  {
    kind: 'route',
    label: 'Painel Gerencial',
    subtitle: 'Indicadores operacionais e financeiros',
    route: '/dashboard',
    icon: 'chart',
    roles: ['ADMIN'],
    keywords: 'dashboard painel indicadores metricas'
  },
  {
    kind: 'route',
    label: 'Atendimentos do Dia',
    subtitle: 'Fila médica e consultas em andamento',
    route: '/atendimento',
    icon: 'user-doctor',
    roles: ['DOCTOR'],
    keywords: 'atendimento medico fila consulta prontuario'
  },
  {
    kind: 'route',
    label: 'Agenda do Dia',
    subtitle: 'Consultas, encaixes e bloqueios',
    route: '/agenda',
    icon: 'calendar',
    roles: ['ADMIN', 'RECEPTIONIST', 'DOCTOR'],
    keywords: 'agenda horarios consultas calendario'
  },
  {
    kind: 'route',
    label: 'Pacientes',
    subtitle: 'Cadastro, busca e fichas de pacientes',
    route: '/pacientes',
    icon: 'users',
    roles: ['ADMIN', 'RECEPTIONIST', 'DOCTOR'],
    keywords: 'pacientes cadastro cpf ficha'
  },
  {
    kind: 'route',
    label: 'Recepção / Triagem',
    subtitle: 'Check-in, chegada e fila da clínica',
    route: '/recepcao',
    icon: 'reception',
    roles: ['ADMIN', 'RECEPTIONIST'],
    keywords: 'recepcao triagem checkin fila'
  },
  {
    kind: 'route',
    label: 'Retornos Pendentes',
    subtitle: 'Acompanhamento de retornos clínicos',
    route: '/retornos',
    icon: 'refresh',
    roles: ['ADMIN', 'RECEPTIONIST'],
    keywords: 'retornos acompanhamento'
  },
  {
    kind: 'route',
    label: 'Confirmações',
    subtitle: 'Confirmação de presença e lembretes',
    route: '/confirmacoes',
    icon: 'clock',
    roles: ['ADMIN', 'RECEPTIONIST', 'DOCTOR'],
    keywords: 'confirmacoes lembretes whatsapp'
  },
  {
    kind: 'route',
    label: 'Documentos Clínicos',
    subtitle: 'Receitas, atestados e pedidos de exame',
    route: '/documentos',
    icon: 'document',
    roles: ['ADMIN', 'RECEPTIONIST', 'DOCTOR'],
    keywords: 'documentos receita atestado exame impressao'
  },
  {
    kind: 'route',
    label: 'Financeiro',
    subtitle: 'Cobranças, recebimentos e comprovantes',
    route: '/financeiro',
    icon: 'wallet',
    roles: ['ADMIN', 'RECEPTIONIST'],
    keywords: 'financeiro caixa pagamento cobranca recibo'
  },
  {
    kind: 'route',
    label: 'Configurações',
    subtitle: 'Unidades, profissionais e procedimentos',
    route: '/configuracoes',
    icon: 'settings',
    roles: ['ADMIN'],
    keywords: 'configuracoes clinica profissionais procedimentos especialidades'
  }
];

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

@Component({
  selector: 'app-quick-command-palette',
  standalone: true,
  imports: [CommonModule, IconComponent, CpfPipe],
  template: `
    @if (palette.isOpen() && auth.isAuthenticated()) {
      <div
        id="quick-command-backdrop"
        class="cmd-backdrop"
        (click)="close()"
      >
        <div
          id="quick-command-dialog"
          class="cmd-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-palette-title"
          (click)="$event.stopPropagation()"
        >
          <span id="quick-palette-title" class="sr-only">Busca rápida de pacientes e telas</span>

          <div class="cmd-search-bar">
            <span class="cmd-search-icon" aria-hidden="true">
              <app-icon name="search" [size]="18" />
            </span>
            <input
              #searchInput
              id="quick-command-input"
              type="text"
              class="cmd-input"
              [value]="query()"
              (input)="onQueryInput($event)"
              placeholder="Buscar paciente (nome ou CPF) ou ir para tela..."
              autocomplete="off"
              aria-label="Buscar paciente ou tela do sistema"
            />
            @if (isSearchingPatients()) {
              <span class="cmd-spinner" aria-hidden="true"></span>
            }
            <button
              type="button"
              class="cmd-esc-btn"
              aria-label="Fechar busca rápida"
              (click)="close()"
            >
              Esc
            </button>
          </div>

          <div class="cmd-body" role="listbox" aria-label="Resultados da busca rápida">
            @if (filteredRoutes().length > 0) {
              <div class="cmd-group-label">Atalhos Rápidos</div>
              @for (item of filteredRoutes(); track item.route; let idx = $index) {
                <button
                  type="button"
                  role="option"
                  class="cmd-option"
                  [class.is-active]="selectedIndex() === idx"
                  [attr.aria-selected]="selectedIndex() === idx"
                  [attr.data-cmd-route]="item.route"
                  (mouseenter)="selectedIndex.set(idx)"
                  (click)="executeItem(item)"
                >
                  <span class="cmd-option-icon">
                    <app-icon [name]="item.icon" [size]="16" />
                  </span>
                  <span class="cmd-option-main">
                    <strong>{{ item.label }}</strong>
                    <small>{{ item.subtitle }}</small>
                  </span>
                  <span class="cmd-option-tag">Ir</span>
                </button>
              }
            }

            <div class="cmd-group-label">
              <span>Pacientes</span>
              @if (query().trim().length >= 2 && !isSearchingPatients()) {
                <small>{{ patientResults().length }} encontrado(s)</small>
              }
            </div>

            @if (query().trim().length < 2) {
              <div class="cmd-hint-empty">
                Digite ao menos 2 caracteres para buscar pacientes ativos por nome ou CPF.
              </div>
            } @else if (patientResults().length > 0) {
              @for (patient of patientResults(); track patient.id; let pIdx = $index) {
                @let flatIdx = filteredRoutes().length + pIdx;
                <button
                  type="button"
                  role="option"
                  class="cmd-option"
                  [class.is-active]="selectedIndex() === flatIdx"
                  [attr.aria-selected]="selectedIndex() === flatIdx"
                  [attr.data-cmd-patient-id]="patient.id"
                  (mouseenter)="selectedIndex.set(flatIdx)"
                  (click)="navigateToPatient(patient)"
                >
                  <span class="cmd-option-icon patient">
                    <app-icon name="users" [size]="16" />
                  </span>
                  <span class="cmd-option-main">
                    <strong>{{ patient.socialName || patient.name }}</strong>
                    <small>
                      @if (patient.cpf) {
                        CPF: {{ patient.cpf | cpf }}
                      }
                      @if (patient.phone) {
                        {{ patient.cpf ? ' · ' : '' }}{{ patient.phone }}
                      }
                      @if (!patient.cpf && !patient.phone) {
                        Nascimento: {{ patient.dob | date:'dd/MM/yyyy' }}
                      }
                    </small>
                  </span>
                  <span class="cmd-option-tag patient">Abrir ficha</span>
                </button>
              }
            } @else if (!isSearchingPatients()) {
              <div class="cmd-hint-empty">
                Nenhum paciente encontrado para "{{ query().trim() }}".
              </div>
            }

            @if (filteredRoutes().length === 0 && patientResults().length === 0 && !isSearchingPatients() && query().trim().length < 2) {
              <div class="cmd-hint-empty">
                Nenhum atalho correspondente ao termo digitado.
              </div>
            }
          </div>

          <footer class="cmd-footer">
            <span>↑↓ navegar · Enter abrir · Esc fechar</span>
            <span>Ctrl+K</span>
          </footer>
        </div>
      </div>
    }
  `,
  styles: [`
    .cmd-backdrop {
      position: fixed;
      inset: 0;
      z-index: 600;
      background: rgba(19, 34, 29, 0.42);
      backdrop-filter: blur(2px);
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding: 72px 16px 24px;
    }

    .cmd-modal {
      width: min(620px, 100%);
      max-height: min(78vh, 560px);
      background: var(--surface, #ffffff);
      border: 1px solid var(--line, #dce5df);
      border-radius: var(--radius, 12px);
      box-shadow: 0 22px 54px rgba(15, 38, 30, 0.24);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .cmd-search-bar {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 16px;
      border-bottom: 1px solid var(--line, #dce5df);
      background: #fbfdfc;
    }

    .cmd-search-icon {
      display: inline-flex;
      color: var(--primary, #1f6c54);
      flex-shrink: 0;
    }

    .cmd-input {
      flex: 1;
      min-width: 0;
      border: 0;
      background: transparent;
      font-size: 15px;
      color: var(--ink, #142a22);
      outline: none;
      padding: 4px 0;
    }

    .cmd-input::placeholder {
      color: var(--muted, #5c7169);
    }

    .cmd-spinner {
      width: 15px;
      height: 15px;
      border: 2px solid #d3e2db;
      border-top-color: var(--primary, #1f6c54);
      border-radius: 50%;
      animation: cmdSpin 0.65s linear infinite;
      flex-shrink: 0;
    }

    @keyframes cmdSpin {
      to { transform: rotate(360deg); }
    }

    .cmd-esc-btn {
      border: 1px solid var(--line, #dce5df);
      background: #ffffff;
      color: var(--muted, #5c7169);
      border-radius: 6px;
      font-size: 11px;
      font-weight: 700;
      padding: 4px 8px;
      cursor: pointer;
    }

    .cmd-esc-btn:hover {
      border-color: var(--primary, #1f6c54);
      color: var(--ink, #142a22);
    }

    .cmd-body {
      overflow-y: auto;
      padding: 10px 10px 14px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .cmd-group-label {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 10px 4px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.7px;
      text-transform: uppercase;
      color: var(--muted, #5c7169);
    }

    .cmd-group-label small {
      font-size: 11px;
      font-weight: 600;
      text-transform: none;
      letter-spacing: 0;
    }

    .cmd-option {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 12px;
      text-align: left;
      padding: 9px 10px;
      border-radius: 8px;
      border: 1px solid transparent;
      background: transparent;
      cursor: pointer;
      color: var(--ink, #142a22);
      transition: background 0.12s ease, border-color 0.12s ease;
    }

    .cmd-option:hover,
    .cmd-option.is-active {
      background: #edf5f1;
      border-color: #c7ddd3;
    }

    .cmd-option-icon {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      background: #f1f6f3;
      color: var(--primary, #1f6c54);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .cmd-option-icon.patient {
      background: var(--teal, #e4f3ed);
      color: var(--primary-dark, #164f3d);
    }

    .cmd-option-main {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .cmd-option-main strong {
      font-size: 14px;
      font-weight: 600;
      color: var(--ink, #142a22);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .cmd-option-main small {
      font-size: 12px;
      color: var(--muted, #5c7169);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .cmd-option-tag {
      font-size: 11px;
      font-weight: 600;
      padding: 3px 8px;
      border-radius: 5px;
      background: #f3f7f5;
      color: var(--muted, #5c7169);
      flex-shrink: 0;
    }

    .cmd-option-tag.patient {
      background: var(--teal, #e4f3ed);
      color: var(--primary-dark, #164f3d);
    }

    .cmd-hint-empty {
      padding: 12px 10px;
      font-size: 12.5px;
      color: var(--muted, #5c7169);
    }

    .cmd-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 9px 14px;
      border-top: 1px solid var(--line, #dce5df);
      background: #fbfdfc;
      font-size: 11.5px;
      color: var(--muted, #5c7169);
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    @media (max-width: 700px) {
      .cmd-backdrop {
        padding: 16px 12px;
      }

      .cmd-modal {
        max-height: 85vh;
      }
    }
  `]
})
export class QuickCommandPaletteComponent implements OnDestroy {
  readonly palette = inject(CommandPaletteService);
  readonly auth = inject(AuthService);
  private readonly patientsService = inject(PatientsService);
  private readonly router = inject(Router);

  @ViewChild('searchInput') searchInput?: ElementRef<HTMLInputElement>;

  readonly query = signal<string>('');
  readonly patientResults = signal<PatientSummaryDto[]>([]);
  readonly isSearchingPatients = signal<boolean>(false);
  readonly selectedIndex = signal<number>(0);

  private readonly searchTerms$ = new Subject<string>();
  private readonly searchSub: Subscription;
  private focusTimer: ReturnType<typeof setTimeout> | null = null;

  readonly roleRoutes = computed<CommandRouteItem[]>(() => {
    const role = this.auth.currentUser()?.role;
    if (!role) return [];
    return ROUTE_SHORTCUTS.filter(item => item.roles.includes(role));
  });

  readonly filteredRoutes = computed<CommandRouteItem[]>(() => {
    const q = normalizeText(this.query());
    const routes = this.roleRoutes();
    if (!q) return routes;
    return routes.filter(item =>
      normalizeText(`${item.label} ${item.subtitle} ${item.keywords}`).includes(q)
    );
  });

  readonly flatEntries = computed<CommandEntry[]>(() => [
    ...this.filteredRoutes(),
    ...this.patientResults().map((patient): CommandPatientItem => ({ kind: 'patient', patient }))
  ]);

  constructor() {
    this.searchSub = this.searchTerms$
      .pipe(
        debounceTime(200),
        switchMap((rawTerm) => {
          const term = rawTerm.trim();
          if (term.length < 2) {
            this.isSearchingPatients.set(false);
            return of<PatientSummaryDto[]>([]);
          }
          this.isSearchingPatients.set(true);
          return this.patientsService.search(term, true, 0, 6).pipe(
            map(res => res?.content || []),
            catchError(() => of<PatientSummaryDto[]>([]))
          );
        })
      )
      .subscribe((patients) => {
        this.isSearchingPatients.set(false);
        this.patientResults.set(patients);
        this.clampSelectedIndex();
      });

    effect(() => {
      const open = this.palette.isOpen();
      if (open && this.auth.isAuthenticated()) {
        this.query.set('');
        this.patientResults.set([]);
        this.isSearchingPatients.set(false);
        this.selectedIndex.set(0);
        if (this.focusTimer) clearTimeout(this.focusTimer);
        this.focusTimer = setTimeout(() => {
          this.searchInput?.nativeElement?.focus();
        }, 0);
      }
    });
  }

  ngOnDestroy(): void {
    this.searchSub.unsubscribe();
    if (this.focusTimer) clearTimeout(this.focusTimer);
  }

  @HostListener('window:keydown', ['$event'])
  onWindowKeydown(event: KeyboardEvent): void {
    if (!this.auth.isAuthenticated()) return;

    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.palette.toggle();
      return;
    }

    if (!this.palette.isOpen()) return;

    const total = this.flatEntries().length;
    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        this.close();
        break;
      case 'ArrowDown':
        if (total > 0) {
          event.preventDefault();
          this.selectedIndex.set((this.selectedIndex() + 1) % total);
        }
        break;
      case 'ArrowUp':
        if (total > 0) {
          event.preventDefault();
          this.selectedIndex.set((this.selectedIndex() - 1 + total) % total);
        }
        break;
      case 'Enter': {
        const entries = this.flatEntries();
        const idx = this.selectedIndex();
        if (idx >= 0 && idx < entries.length) {
          event.preventDefault();
          this.executeItem(entries[idx]);
        }
        break;
      }
    }
  }

  onQueryInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.query.set(value);
    this.selectedIndex.set(0);
    if (value.trim().length < 2) {
      this.patientResults.set([]);
      this.isSearchingPatients.set(false);
    }
    this.searchTerms$.next(value);
    this.clampSelectedIndex();
  }

  executeItem(entry: CommandEntry): void {
    if (entry.kind === 'route') {
      this.close();
      this.router.navigateByUrl(entry.route);
      return;
    }
    this.navigateToPatient(entry.patient);
  }

  navigateToPatient(patient: PatientSummaryDto): void {
    this.close();
    this.router.navigate(['/pacientes', patient.id]);
  }

  close(): void {
    this.palette.close();
  }

  private clampSelectedIndex(): void {
    const total = this.flatEntries().length;
    if (total === 0) {
      this.selectedIndex.set(-1);
    } else if (this.selectedIndex() < 0 || this.selectedIndex() >= total) {
      this.selectedIndex.set(0);
    }
  }
}
