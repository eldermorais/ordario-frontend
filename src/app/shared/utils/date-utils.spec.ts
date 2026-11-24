import { describe, it, expect } from 'vitest';
import { formatLocalDate, formatTimeShort, todayLocalDate } from './date-utils';

describe('Date Utils', () => {
  it('should format a specific local date properly to YYYY-MM-DD', () => {
    const d = new Date(2026, 8, 20, 21, 30, 0); // 20 de Setembro de 2026, 21:30 local
    expect(formatLocalDate(d)).toBe('2026-09-20');
  });

  it('should format late evening hours without advancing to next day', () => {
    const lateNight = new Date(2026, 8, 20, 23, 59, 59); // 23:59:59
    expect(formatLocalDate(lateNight)).toBe('2026-09-20');
  });

  it('should format early morning hours on same day', () => {
    const earlyMorning = new Date(2026, 8, 20, 0, 1, 0); // 00:01:00
    expect(formatLocalDate(earlyMorning)).toBe('2026-09-20');
  });

  it('should return today date with todayLocalDate', () => {
    const now = new Date();
    const expected = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    expect(todayLocalDate()).toBe(expected);
  });

  it('should format HH:mm:ss times into HH:mm without seconds', () => {
    expect(formatTimeShort('10:30:00')).toBe('10:30');
    expect(formatTimeShort('08:00')).toBe('08:00');
    expect(formatTimeShort('')).toBe('—');
    expect(formatTimeShort(null)).toBe('—');
    expect(formatTimeShort(undefined)).toBe('—');
  });
});
