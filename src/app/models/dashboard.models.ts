export interface DashboardMetricsDto {
  total: number;
  finished: number;
  clinicalFinal: number;
  operationalOnly: number;
  absent: number;
  cancelled: number;
  absenceRate?: number | null;
  cancellationRate?: number | null;
  pastOpenCount: number;
  waitMeanSeconds?: number | null;
  waitValidCount: number;
  waitMissingCount: number;
  waitExcludedCount: number;
  waitCurrentCount: number;
  paymentsCents: number;
  refundsCents: number;
  netMovementCents: number;
  netChargedCents: number;
  currentPaidCents: number;
  pendingCents: number;
  partialChargesCount: number;
  cancelledChargesCount: number;
  unchargedAppointmentsCount: number;
  returnPendingCount: number;
  returnOverdueCount: number;
  averageTicketCents?: number;
  privateRevenueSharePercent?: number | null;
  insuranceRevenueSharePercent?: number | null;
  newPatientsCount?: number;
  returningPatientsCount?: number;
  occupancyRatePercent?: number | null;
}

export interface DashboardComparisonDto {
  totalVariation?: string;
  finishedVariation?: string;
  absentVariation?: string;
  cancelledVariation?: string;
  absenceRateDifference?: string;
  cancellationRateDifference?: string;
  movementNetVariation?: string;
}

export interface DashboardDailyDto {
  date: string;
  total: number;
  statuses: Record<string, number>;
  paymentsCents: number;
  refundsCents: number;
  netMovementCents: number;
}

export interface DashboardUnitSummaryDto {
  unitId: string;
  unitName: string;
  total: number;
  finished: number;
  absent: number;
  cancelled: number;
  movementNetCents: number;
}

export interface DashboardProfessionalSummaryDto {
  doctorId: string;
  name: string;
  totalFinished: number;
}

export interface DashboardAlertsDto {
  unchargedAppointmentsCount: number;
  unchargedEstimatedCents: number;
  payablesDueNext7DaysCount: number;
  payablesDueNext7DaysCents: number;
  overduePayablesCount: number;
  overduePayablesCents: number;
  openDisallowancesCount: number;
  openDisallowancesCents: number;
  overdueReturnsCount: number;
}

export interface MonthlyGoalDto {
  id?: string | null;
  unitId?: string | null;
  yearMonth: string;
  revenueGoalCents: number;
  finishedAppointmentsGoal?: number | null;
  maxNoshowPercent?: number | null;
}

export interface MonthlyGoalProgressDto {
  yearMonth: string;
  revenueGoalCents: number;
  currentMonthRevenueCents: number;
  projectedMonthRevenueCents: number;
  revenueProgressPercent?: number | null;
  finishedAppointmentsGoal?: number | null;
  currentMonthFinished: number;
  maxNoshowPercent?: number | null;
  currentMonthAbsenceRate?: number | null;
  daysElapsed: number;
  daysInMonth: number;
  configured: boolean;
}

export interface DashboardResponseDto {
  clinicId: string;
  unitId?: string;
  doctorId?: string;
  procedureId?: string;
  preset: string;
  from: string;
  to: string;
  previousFrom?: string;
  previousTo?: string;
  current: DashboardMetricsDto;
  previous?: DashboardMetricsDto;
  comparison?: DashboardComparisonDto;
  daily: DashboardDailyDto[];
  unitsSummary: DashboardUnitSummaryDto[];
  professionals: DashboardProfessionalSummaryDto[];
  alerts?: DashboardAlertsDto;
  monthlyGoal?: MonthlyGoalProgressDto;
}
