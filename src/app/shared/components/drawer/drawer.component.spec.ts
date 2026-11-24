import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { DrawerComponent } from './drawer.component';
import { DialogService } from '../../../core/services/dialog.service';

describe('DrawerComponent', () => {
  let dialogService: DialogService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DrawerComponent],
      providers: [DialogService]
    }).compileComponents();

    dialogService = TestBed.inject(DialogService);
  });

  afterEach(() => {
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.overflowY = '';
  });

  it('should lock body scroll while open and restore on close and destroy', () => {
    const fixture = TestBed.createComponent(DrawerComponent);
    fixture.componentRef.setInput('title', 'Painel de Teste');
    fixture.componentRef.setInput('isOpen', true);
    fixture.detectChanges();

    expect(document.body.style.position).toBe('fixed');
    expect(document.body.style.overflowY).toBe('hidden');

    fixture.componentRef.setInput('isOpen', false);
    fixture.detectChanges();
    expect(document.body.style.position).toBe('');

    fixture.componentRef.setInput('isOpen', true);
    fixture.detectChanges();
    expect(document.body.style.position).toBe('fixed');

    fixture.destroy();
    expect(document.body.style.position).toBe('');
  });

  it('should support nested drawers ref-counting before unlocking body scroll', () => {
    const f1 = TestBed.createComponent(DrawerComponent);
    const f2 = TestBed.createComponent(DrawerComponent);

    f1.componentRef.setInput('isOpen', true);
    f1.detectChanges();
    f2.componentRef.setInput('isOpen', true);
    f2.detectChanges();
    expect(document.body.style.position).toBe('fixed');

    f2.componentRef.setInput('isOpen', false);
    f2.detectChanges();
    expect(document.body.style.position).toBe('fixed');

    f1.componentRef.setInput('isOpen', false);
    f1.detectChanges();
    expect(document.body.style.position).toBe('');
  });

  it('should emit closed on Escape unless confirmation dialog is open', () => {
    const fixture = TestBed.createComponent(DrawerComponent);
    const component = fixture.componentInstance;
    const closedSpy = vi.spyOn(component.closed, 'emit');

    fixture.componentRef.setInput('isOpen', true);
    fixture.detectChanges();

    vi.spyOn(dialogService, 'currentConfirm').mockReturnValue({ title: 'Confirmar', message: '...' } as any);
    component.onEscape(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(closedSpy).not.toHaveBeenCalled();

    vi.spyOn(dialogService, 'currentConfirm').mockReturnValue(null);
    component.onEscape(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(closedSpy).toHaveBeenCalledTimes(1);
  });
});
