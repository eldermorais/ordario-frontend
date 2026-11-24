import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ToastService } from './toast.service';

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [ToastService]
    });
    service = TestBed.inject(ToastService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should emit semantic toast types and auto-clear after duration', () => {
    service.success('Salvo com sucesso', 3000);
    expect(service.isVisible()).toBe(true);
    expect(service.type()).toBe('success');
    expect(service.message()).toBe('Salvo com sucesso');

    service.error('Erro de validação', 2000);
    expect(service.type()).toBe('error');
    expect(service.message()).toBe('Erro de validação');

    service.warning('Atenção', 2000);
    expect(service.type()).toBe('warning');

    service.info('Informação', 2000);
    expect(service.type()).toBe('info');

    vi.advanceTimersByTime(2000);
    expect(service.isVisible()).toBe(false);

    vi.advanceTimersByTime(250);
    expect(service.message()).toBeNull();
  });

  it('should hide immediately and clear message via clear()', () => {
    service.show('Aviso manual');
    expect(service.isVisible()).toBe(true);

    service.clear();
    expect(service.isVisible()).toBe(false);

    vi.advanceTimersByTime(250);
    expect(service.message()).toBeNull();
  });
});
