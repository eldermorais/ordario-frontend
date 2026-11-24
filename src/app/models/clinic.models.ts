export interface AddressDto {
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  zipCode?: string;
}

export interface ClinicResponseDto {
  id: string;
  name: string;
  legalName?: string;
  tradeName?: string;
  cnpj?: string;
  phone?: string;
  email?: string;
  version?: number;
}

export interface ClinicUpdateDto {
  name: string;
  legalName?: string;
  cnpj?: string;
  phone?: string;
  email?: string;
}

export interface UnitResponseDto {
  id: string;
  clinicId: string;
  name: string;
  code: string;
  timeZone: string;
  active: boolean;
  phone?: string;
  address?: AddressDto;
  version: number;
}

export interface UnitRequestDto {
  name: string;
  code: string;
  timeZone: string;
  phone?: string;
  address?: AddressDto;
}
