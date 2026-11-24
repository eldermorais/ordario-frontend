export type ChargeStatus = 'PENDING' | 'PAID' | 'PARTIAL' | 'PARTIALLY_PAID' | 'REFUNDED' | 'CANCELLED';
export type PaymentMethod = 'PIX' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'CASH' | 'BANK_TRANSFER';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  PIX: 'PIX',
  CREDIT_CARD: 'Cartão de Crédito',
  DEBIT_CARD: 'Cartão de Débito',
  CASH: 'Dinheiro',
  BANK_TRANSFER: 'Transferência Bancária'
};

export const CHARGE_STATUS_LABELS: Record<ChargeStatus, string> = {
  PENDING: 'Pendente',
  PAID: 'Pago',
  PARTIALLY_PAID: 'Parcialmente pago',
  PARTIAL: 'Parcialmente pago',
  REFUNDED: 'Estornado',
  CANCELLED: 'Cancelado'
};

export interface PaymentResponseDto {
  id: string;
  amountCents: number;
  method: PaymentMethod;
  receivedAt?: string;
  occurredAt?: string;
  receivedBy?: string;
  author?: string;
  notes?: string;
  note?: string;
}

export interface DiscountResponseDto {
  id: string;
  amountCents: number;
  reason: string;
  appliedBy?: string;
  author?: string;
  appliedAt?: string;
  occurredAt?: string;
}

export interface RefundResponseDto {
  id: string;
  amountCents: number;
  reason: string;
  refundedAt?: string;
  occurredAt?: string;
  refundedBy?: string;
  author?: string;
}

export interface ChargeResponseDto {
  id: string;
  clinicId?: string;
  unitId?: string;
  unitName?: string;
  patientId: string;
  patientName: string;
  appointmentId?: string;
  doctorId?: string;
  doctorName?: string;
  procedureId?: string;
  procedureName?: string;
  description?: string;
  grossAmountCents?: number;
  grossCents?: number;
  discountAmountCents?: number;
  discountCents?: number;
  netAmountCents?: number;
  netCents?: number;
  paidAmountCents?: number;
  paidCents?: number;
  refundedAmountCents?: number;
  remainingAmountCents?: number;
  remainingCents?: number;
  status: ChargeStatus;
  paymentMethodPlanned?: PaymentMethod;
  note?: string;
  cancelReason?: string;
  payments?: PaymentResponseDto[];
  discounts?: DiscountResponseDto[];
  refunds?: RefundResponseDto[];
  createdAt?: string;
  updatedAt?: string;
  version: number;
}

export interface ChargeCreateDto {
  appointmentId?: string;
  patientId: string;
  doctorId?: string;
  unitId?: string;
  procedureId?: string;
  grossCents: number;
  discountCents?: number;
  paymentMethodPlanned?: PaymentMethod;
  note?: string;
}

export interface DiscountApplyDto {
  amountCents: number;
  mode?: 'FIXED' | 'PERCENTAGE';
  reason: string;
  version?: number;
}

export interface PaymentCreateDto {
  amountCents: number;
  method: PaymentMethod;
  notes?: string;
  version?: number;
}

export interface RefundCreateDto {
  amountCents: number;
  reason: string;
  version?: number;
}

export interface FinanceMetricsDto {
  pendingAmountCents?: number;
  partialAmountCents?: number;
  paidAmountCents?: number;
  cancelledCount?: number;
  totalGrossCents?: number;
  totalDiscountCents?: number;
  totalNetCents?: number;
  totalPaidCents?: number;
  totalPendingCents?: number;
  periodStart?: string;
  periodEnd?: string;
}
