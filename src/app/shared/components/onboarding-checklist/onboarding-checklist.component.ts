import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IconComponent } from '../icon/icon.component';

export interface OnboardingChecklistStepDto {
  key: string;
  title: string;
  description: string;
  completed: boolean;
  actionLabel: string;
  route: string;
  tab: string | null;
}

export interface OnboardingChecklistDto {
  dismissed: boolean;
  completedCount: number;
  totalCount: number;
  progressPercent: number;
  allCompleted: boolean;
  steps: OnboardingChecklistStepDto[];
}

@Component({
  selector: 'app-onboarding-checklist',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    @if (checklist(); as data) {
      @if (!data.dismissed) {
        <section class="onb-guide-card" aria-label="Checklist de implantação da clínica">
          <div class="onb-guide-head">
            <div class="onb-guide-title-wrap">
              <div class="onb-guide-eyebrow">
                <span>PRIMEIROS PASSOS DA CLÍNICA</span>
                <span class="onb-guide-pill" [class.done]="data.allCompleted">
                  {{ data.completedCount }} de {{ data.totalCount }} concluídos ({{ data.progressPercent }}%)
                </span>
              </div>
              <h2>{{ data.allCompleted ? 'Clínica pronta para operar!' : 'Complete a implantação inicial em poucos minutos' }}</h2>
            </div>
            <button
              type="button"
              class="button compact"
              id="btn-dismiss-onboarding-checklist"
              [disabled]="busy()"
              (click)="dismiss()"
            >
              Ocultar guia
            </button>
          </div>

          <div class="onb-progress-track" role="progressbar" [attr.aria-valuenow]="data.progressPercent" aria-valuemin="0" aria-valuemax="100">
            <div class="onb-progress-fill" [style.width.%]="data.progressPercent"></div>
          </div>

          <div class="onb-steps-grid">
            @for (step of data.steps; track step.key) {
              <article class="onb-step-item" [class.completed]="step.completed">
                <div class="onb-step-top">
                  <span class="onb-step-check" [class.completed]="step.completed">
                    <app-icon [name]="step.completed ? 'check' : 'clock'" [size]="14" />
                  </span>
                  <div class="onb-step-text">
                    <strong>{{ step.title }}</strong>
                    <p>{{ step.description }}</p>
                  </div>
                </div>
                <div class="onb-step-actions">
                  <button
                    type="button"
                    class="button compact"
                    [class.primary]="!step.completed"
                    [attr.data-onb-step]="step.key"
                    (click)="goToStep(step)"
                  >
                    {{ step.actionLabel }}
                  </button>
                </div>
              </article>
            }
          </div>
        </section>
      } @else {
        <div class="onb-reopen-bar">
          <span>Guia de primeiros passos oculto ({{ data.completedCount }}/{{ data.totalCount }}).</span>
          <button
            type="button"
            class="text-btn"
            id="btn-reopen-onboarding-checklist"
            [disabled]="busy()"
            (click)="reopen()"
          >
            Exibir guia novamente
          </button>
        </div>
      }
    }
  `,
  styles: [`
    .onb-guide-card {
      background: #ffffff;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      padding: 18px 20px;
      margin-bottom: 20px;
      box-shadow: 0 2px 10px rgba(18, 60, 30, 0.04);
    }
    .onb-guide-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }
    .onb-guide-eyebrow {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: var(--primary);
      margin-bottom: 4px;
    }
    .onb-guide-pill {
      display: inline-flex;
      align-items: center;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0;
      background: #f0f7f4;
      color: var(--primary);
      border: 1px solid #c2e2d5;
    }
    .onb-guide-pill.done {
      background: #ecfdf5;
      color: #065f46;
      border-color: #a7f3d0;
    }
    .onb-guide-title-wrap h2 {
      margin: 0;
      font-size: 17px;
      color: var(--ink);
      font-weight: 700;
    }
    .onb-progress-track {
      width: 100%;
      height: 7px;
      background: #edf2f0;
      border-radius: 999px;
      overflow: hidden;
      margin-bottom: 16px;
    }
    .onb-progress-fill {
      height: 100%;
      background: var(--primary);
      border-radius: 999px;
      transition: width 0.25s ease;
    }
    .onb-steps-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
    }
    .onb-step-item {
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 12px;
      background: #fafcfb;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 10px;
    }
    .onb-step-item.completed {
      background: #f4fbf8;
      border-color: #cde7dc;
    }
    .onb-step-top {
      display: flex;
      align-items: flex-start;
      gap: 10px;
    }
    .onb-step-check {
      width: 24px;
      height: 24px;
      border-radius: 999px;
      background: #eef2f1;
      color: var(--muted);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      margin-top: 2px;
    }
    .onb-step-check.completed {
      background: var(--primary);
      color: #ffffff;
    }
    .onb-step-text strong {
      display: block;
      font-size: 13px;
      color: var(--ink);
      margin-bottom: 3px;
    }
    .onb-step-text p {
      margin: 0;
      font-size: 12px;
      line-height: 1.4;
      color: var(--muted);
    }
    .onb-step-actions {
      display: flex;
      justify-content: flex-end;
    }
    .onb-reopen-bar {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      width: fit-content;
      padding: 6px 14px;
      margin-bottom: 12px;
      background: #f8faf9;
      border: 1px dashed var(--line);
      border-radius: 999px;
      font-size: 12px;
      line-height: 1.2;
      color: var(--muted);
    }
    .onb-reopen-bar .text-btn {
      margin: 0;
      padding: 0;
      line-height: 1.2;
      font-size: 12px;
      font-weight: 600;
      color: var(--primary);
      cursor: pointer;
    }
  `]
})
export class OnboardingChecklistComponent implements OnInit {
  private readonly http = inject(HttpClient, { optional: true });
  private readonly router = inject(Router, { optional: true });

  readonly checklist = signal<OnboardingChecklistDto | null>(null);
  readonly busy = signal(false);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    if (!this.http) return;
    this.http.get<OnboardingChecklistDto>('/api/settings/onboarding-checklist').subscribe({
      next: (res) => this.checklist.set(res),
      error: () => {}
    });
  }

  goToStep(step: OnboardingChecklistStepDto): void {
    if (!this.router) return;
    if (step.tab) {
      this.router.navigate([step.route], { queryParams: { tab: step.tab } });
    } else {
      this.router.navigate([step.route]);
    }
  }

  dismiss(): void {
    if (!this.http || this.busy()) return;
    this.busy.set(true);
    this.http.post<OnboardingChecklistDto>('/api/settings/onboarding-checklist/dismiss', {}).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.checklist.set(res);
      },
      error: () => this.busy.set(false)
    });
  }

  reopen(): void {
    if (!this.http || this.busy()) return;
    this.busy.set(true);
    this.http.post<OnboardingChecklistDto>('/api/settings/onboarding-checklist/reopen', {}).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.checklist.set(res);
      },
      error: () => this.busy.set(false)
    });
  }
}
