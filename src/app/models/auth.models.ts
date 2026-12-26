export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'FINANCE_MANAGER' | 'TISS_BILLER' | 'RECEPTIONIST' | 'DOCTOR';

export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface UserResponseDto {
  id: string;
  clinicId?: string | null;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  professionalId?: string | null;
  professionalName?: string | null;
  assignedUnitIds: string[];
  version: number;
}

export interface LoginResponseDto {
  token: string;
  tokenType: string;
  expiresIn: number;
  user: UserResponseDto;
}

export interface UserCreateDto {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  professionalId?: string | null;
  assignedUnitIds: string[];
}

export interface UserUpdateDto {
  name: string;
  email: string;
  role: UserRole;
  professionalId?: string | null;
  assignedUnitIds: string[];
}
