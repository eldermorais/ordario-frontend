import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AiSchedulingSettingsPanelComponent } from './ai-scheduling-settings-panel.component';
import { AiSchedulingService } from '../confirmations/services/ai-scheduling.service';
import { ToastService } from '../../core/services/toast.service';

describe('AiSchedulingSettingsPanelComponent', () => {
  let fixture: ComponentFixture<AiSchedulingSettingsPanelComponent>;
  let component: AiSchedulingSettingsPanelComponent;

  const mockService = {
    getSettings: vi.fn(() => of({
      clinicId: 'c1',
      enabled: true,
      scheduleMode: 'ALWAYS_24_7',
      humanPauseMinutes: 120,
      allowNewPatients: true,
      autoHandleReturnReminders: true,
      clinicInstructions: 'Atendemos Unimed.',
      monthlySessionQuota: 300,
      monthlyUsedCount: 10,
      aiConfigured: false,
      ownMetaConnected: true
    })),
    updateSettings: vi.fn((dto) => of({
      clinicId: 'c1',
      ...dto,
      monthlyUsedCount: 10,
      aiConfigured: false,
      ownMetaConnected: true
    })),
    simulate: vi.fn(() => of({
      sessionId: 's1',
      status: 'ACTIVE',
      replyText: 'Atendemos Unimed sim!',
      turnCount: 1,
      simulatedModel: true,
      toolsExecuted: ['FAQ_CONTEXT'],
      draftStateJson: '{}'
    }))
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AiSchedulingSettingsPanelComponent],
      providers: [
        { provide: AiSchedulingService, useValue: mockService },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AiSchedulingSettingsPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should load settings and save updates', () => {
    expect(component.enabled).toBe(true);
    component.humanPauseMinutes = 60;
    component.save();
    expect(mockService.updateSettings).toHaveBeenCalledWith(expect.objectContaining({
      humanPauseMinutes: 60
    }));
  });

  it('should execute simulator and render tools executed', () => {
    component.simulatorOpen.set(true);
    component.runSimulate(false, 'Vocês atendem Unimed?');
    expect(component.simResult()?.replyText).toContain('Unimed');
    expect(component.simResult()?.toolsExecuted).toContain('FAQ_CONTEXT');
  });

  it('should warn and emit openWhatsappTab when own Meta number is not connected', () => {
    mockService.getSettings.mockReturnValueOnce(of({
      clinicId: 'c1',
      enabled: false,
      scheduleMode: 'ALWAYS_24_7',
      humanPauseMinutes: 120,
      allowNewPatients: true,
      autoHandleReturnReminders: true,
      clinicInstructions: '',
      monthlySessionQuota: 300,
      monthlyUsedCount: 0,
      aiConfigured: false,
      ownMetaConnected: false
    }));
    const localFixture = TestBed.createComponent(AiSchedulingSettingsPanelComponent);
    const emitSpy = vi.spyOn(localFixture.componentInstance.openWhatsappTab, 'emit');
    localFixture.detectChanges();

    const text = localFixture.nativeElement.textContent as string;
    expect(text).toContain('Número Próprio da Clínica obrigatório');
    const btn = localFixture.nativeElement.querySelector('button.table-action.primary-soft') as HTMLButtonElement;
    btn.click();
    expect(emitSpy).toHaveBeenCalled();
  });
});
