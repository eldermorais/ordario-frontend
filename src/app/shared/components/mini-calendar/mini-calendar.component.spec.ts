import { describe, it, expect, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { MiniCalendarComponent } from './mini-calendar.component';

describe('MiniCalendarComponent', () => {
  it('should render 42 calendar cells and navigate between months', () => {
    const fixture = TestBed.createComponent(MiniCalendarComponent);
    const component = fixture.componentInstance;
    component.currentViewDate.set(new Date(2026, 10, 15)); // November 2026
    fixture.detectChanges();

    expect(component.calendarDays().length).toBe(42);
    expect(component.monthYearLabel().toLowerCase()).toContain('novembro');

    component.changeMonth(1);
    expect(component.monthYearLabel().toLowerCase()).toContain('dezembro');

    component.changeMonth(-2);
    expect(component.monthYearLabel().toLowerCase()).toContain('outubro');
  });

  it('should update selectedDate model and emit dateChange on selectDate', () => {
    const fixture = TestBed.createComponent(MiniCalendarComponent);
    const component = fixture.componentInstance;
    const dateChangeSpy = vi.spyOn(component.dateChange, 'emit');

    component.selectDate('2026-11-24');

    expect(component.selectedDate()).toBe('2026-11-24');
    expect(dateChangeSpy).toHaveBeenCalledWith('2026-11-24');
  });
});
