import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AiConversationsMonitorComponent } from './ai-conversations-monitor.component';
import { AiSchedulingService } from '../services/ai-scheduling.service';
import { PatientsService } from '../../patients/services/patients.service';
import { ToastService } from '../../../core/services/toast.service';

describe('AiConversationsMonitorComponent', () => {
  let fixture: ComponentFixture<AiConversationsMonitorComponent>;
  let component: AiConversationsMonitorComponent;

  const mockAiService = {
    listSessions: vi.fn(() => of([
      {
        id: 's1',
        patientId: 'p1',
        patientName: 'Carlos Lima',
        patientCreatedByAi: true,
        patientAiReviewed: false,
        phoneE164: '5511999990000',
        status: 'ACTIVE',
        origin: 'INBOUND_WHATSAPP',
        turnCount: 2,
        summary: 'Turnos: 2',
        lastInteractionAt: '2026-12-30T12:00:00Z',
        expiresAt: '2026-12-31T12:00:00Z'
      }
    ])),
    getSessionMessages: vi.fn(() => of([])),
    pauseSession: vi.fn(() => of({
      id: 's1',
      patientId: 'p1',
      patientName: 'Carlos Lima',
      patientCreatedByAi: true,
      patientAiReviewed: false,
      phoneE164: '5511999990000',
      status: 'PAUSED_BY_HUMAN',
      origin: 'INBOUND_WHATSAPP',
      turnCount: 2,
      summary: 'Turnos: 2',
      lastInteractionAt: '2026-12-30T12:00:00Z',
      expiresAt: '2026-12-31T12:00:00Z'
    })),
    resumeSession: vi.fn()
  };

  const mockPatientsService = {
    markAiReviewed: vi.fn(() => of({}))
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AiConversationsMonitorComponent],
      providers: [
        { provide: AiSchedulingService, useValue: mockAiService },
        { provide: PatientsService, useValue: mockPatientsService },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AiConversationsMonitorComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should render AI-created patient flag and confirm registration', () => {
    const session = component.selectedSession()!;
    expect(session.patientCreatedByAi).toBe(true);
    expect(session.patientAiReviewed).toBe(false);

    component.confirmAiPatient(session);
    expect(mockPatientsService.markAiReviewed).toHaveBeenCalledWith('p1');
    expect(component.selectedSession()?.patientAiReviewed).toBe(true);
  });

  it('should pause AI session when reception takes over', () => {
    component.pause('s1');
    expect(mockAiService.pauseSession).toHaveBeenCalledWith('s1');
    expect(component.selectedSession()?.status).toBe('PAUSED_BY_HUMAN');
  });
});
