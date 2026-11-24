import { Component, computed, model, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IconComponent } from '../icon/icon.component';
import { formatLocalDate } from '../../utils/date-utils';

export interface CalendarDay {
  date: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
}

@Component({
  selector: 'app-mini-calendar',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <div class="mini-cal">
      <div class="mini-cal-header">
        <span class="mini-cal-title">{{ monthYearLabel() }}</span>
        <div class="mini-cal-nav">
          <button type="button" class="icon-btn-sm" (click)="changeMonth(-1)" aria-label="Mês anterior">
            <app-icon name="chevron-left" [size]="14" />
          </button>
          <button type="button" class="icon-btn-sm" (click)="changeMonth(1)" aria-label="Próximo mês">
            <app-icon name="chevron-right" [size]="14" />
          </button>
        </div>
      </div>

      <div class="mini-cal-weekdays">
        @for (day of weekdays; track $index) {
          <span>{{ day }}</span>
        }
      </div>

      <div class="mini-cal-days">
        @for (day of calendarDays(); track day.date) {
          <button
            type="button"
            class="mini-cal-day"
            [class.other-month]="!day.isCurrentMonth"
            [class.today]="day.isToday"
            [class.selected]="day.date === selectedDate()"
            (click)="selectDate(day.date)"
          >
            {{ day.dayNumber }}
          </button>
        }
      </div>
    </div>
  `,
  styles: [`
    .mini-cal {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .mini-cal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .mini-cal-title {
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--text-color);
    }
    .mini-cal-nav {
      display: flex;
      gap: 0.25rem;
    }
    .icon-btn-sm {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      padding: 0;
      border: 1px solid var(--border-color);
      background: #ffffff;
      border-radius: 4px;
      cursor: pointer;
      color: var(--muted);
    }
    .icon-btn-sm:hover {
      background: var(--bg-hover);
      color: var(--text-color);
    }
    .mini-cal-weekdays {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      text-align: center;
      font-size: 0.7rem;
      font-weight: 600;
      color: var(--muted);
      margin-bottom: 0.25rem;
    }
    .mini-cal-days {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 2px;
    }
    .mini-cal-day {
      aspect-ratio: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      border: none;
      background: transparent;
      font-size: 0.75rem;
      border-radius: 4px;
      cursor: pointer;
      color: var(--text-color);
      padding: 0;
    }
    .mini-cal-day:hover {
      background: var(--bg-hover);
    }
    .mini-cal-day.other-month {
      color: #9ba8a3;
    }
    .mini-cal-day.today {
      font-weight: 700;
      color: var(--primary);
    }
    .mini-cal-day.selected {
      background: var(--primary);
      color: #ffffff;
      font-weight: 700;
    }
  `]
})
export class MiniCalendarComponent {
  readonly selectedDate = model<string>('');
  readonly dateChange = output<string>();

  readonly weekdays = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
  readonly currentViewDate = signal<Date>(new Date());

  readonly monthYearLabel = computed(() => {
    const d = this.currentViewDate();
    const raw = d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  });

  readonly calendarDays = computed(() => {
    const viewDate = this.currentViewDate();
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();

    const firstDayOfMonth = new Date(year, month, 1);
    // 0 = domingo, 1 = segunda, ..., 6 = sábado -> queremos segunda como índice 0
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;

    const days: CalendarDay[] = [];
    const todayIso = formatLocalDate();

    for (let i = 0; i < 42; i++) {
      const dayDate = new Date(year, month, 1 - startOffset + i);
      const iso = formatLocalDate(dayDate);

      days.push({
        date: iso,
        dayNumber: dayDate.getDate(),
        isCurrentMonth: dayDate.getMonth() === month,
        isToday: iso === todayIso
      });
    }

    return days;
  });

  changeMonth(delta: number): void {
    const current = new Date(this.currentViewDate());
    current.setMonth(current.getMonth() + delta);
    this.currentViewDate.set(current);
  }

  selectDate(date: string): void {
    this.selectedDate.set(date);
    this.dateChange.emit(date);
  }
}
