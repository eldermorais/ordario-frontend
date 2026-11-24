import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { StatusBadgeComponent } from './status-badge.component';
import { AppointmentStatus } from '../../../models/scheduling.models';

describe('StatusBadgeComponent', () => {
  it('should map enum statuses to semantic badge classes and Portuguese labels', () => {
    const fixture = TestBed.createComponent(StatusBadgeComponent);
    const component = fixture.componentInstance;

    const cases: Array<[AppointmentStatus, string, string]> = [
      [AppointmentStatus.SCHEDULED, 'status-0', 'Agendado'],
      [AppointmentStatus.CONFIRMED, 'status-1', 'Confirmado'],
      [AppointmentStatus.WAITING, 'status-2', 'Aguardando atendimento'],
      [AppointmentStatus.IN_PROGRESS, 'status-5', 'Em atendimento'],
      [AppointmentStatus.FINISHED, 'status-finished', 'Finalizado'],
      [AppointmentStatus.CANCELLED, 'status-4', 'Cancelado'],
      [AppointmentStatus.ABSENT, 'status-6', 'Não compareceu'],
      [AppointmentStatus.LEFT, 'status-7', 'Desistiu após chegada']
    ];

    for (const [status, expectedClass, expectedLabel] of cases) {
      fixture.componentRef.setInput('status', status);
      fixture.detectChanges();
      expect(component.badgeClass()).toBe(expectedClass);
      expect(component.label()).toBe(expectedLabel);
      const badgeEl = fixture.nativeElement.querySelector('.badge') as HTMLElement;
      expect(badgeEl.classList.contains(expectedClass)).toBe(true);
      expect(badgeEl.textContent?.trim()).toBe(expectedLabel);
    }
  });

  it('should normalize legacy Portuguese labels and fallback unknown values to SCHEDULED', () => {
    const fixture = TestBed.createComponent(StatusBadgeComponent);
    const component = fixture.componentInstance;

    fixture.componentRef.setInput('status', 'Finalizado');
    expect(component.normalizedStatus()).toBe(AppointmentStatus.FINISHED);
    expect(component.badgeClass()).toBe('status-finished');

    fixture.componentRef.setInput('status', 'Desconhecido');
    expect(component.normalizedStatus()).toBe(AppointmentStatus.SCHEDULED);
  });
});
