export type AiSchedulingMode = 'ALWAYS_24_7' | 'OUTSIDE_BUSINESS_HOURS' | 'CUSTOM';

export type AiConversationStatus =
  | 'ACTIVE'
  | 'PAUSED_BY_HUMAN'
  | 'BOOKED'
  | 'HANDOFF'
  | 'EXPIRED';

export type AiMessageRole = 'PATIENT' | 'ASSISTANT' | 'HUMAN_AGENT' | 'TOOL';

export interface AiSchedulingSettingsDto {
  clinicId: string;
  enabled: boolean;
  scheduleMode: AiSchedulingMode;
  operatingHoursJson?: string | null;
  humanPauseMinutes: number;
  allowNewPatients: boolean;
  autoHandleReturnReminders: boolean;
  clinicInstructions?: string | null;
  monthlySessionQuota: number;
  monthlyUsedCount: number;
  aiConfigured: boolean;
  ownMetaConnected?: boolean;
}

export interface AiSchedulingSettingsUpdateDto {
  enabled: boolean;
  scheduleMode: AiSchedulingMode;
  operatingHoursJson?: string | null;
  humanPauseMinutes: number;
  allowNewPatients: boolean;
  autoHandleReturnReminders: boolean;
  clinicInstructions?: string | null;
  monthlySessionQuota: number;
}

export interface AiConversationSessionDto {
  id: string;
  patientId?: string | null;
  patientName?: string | null;
  patientCreatedByAi?: boolean;
  patientAiReviewed?: boolean;
  phoneE164: string;
  status: AiConversationStatus;
  origin: string;
  pausedUntil?: string | null;
  turnCount: number;
  handoffReason?: string | null;
  summary: string;
  lastInteractionAt: string;
  expiresAt: string;
}

export interface AiConversationMessageDto {
  id: string;
  senderRole: AiMessageRole;
  content: string;
  toolName?: string | null;
  toolPayloadJson?: string | null;
  estimatedTokens?: number | null;
  createdAt: string;
}

export interface AiSchedulingSimulateRequestDto {
  phone?: string;
  message: string;
  simulateHumanReply?: boolean;
}

export interface AiSchedulingSimulateResponseDto {
  sessionId?: string | null;
  status: AiConversationStatus;
  replyText: string;
  turnCount: number;
  simulatedModel: boolean;
  toolsExecuted: string[];
  draftStateJson?: string | null;
}
