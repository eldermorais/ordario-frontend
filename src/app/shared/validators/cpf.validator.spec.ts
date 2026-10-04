import { describe, it, expect } from 'vitest';
import { FormControl } from '@angular/forms';
import { cpfValidator } from './cpf.validator';

describe('cpfValidator', () => {
  const validator = cpfValidator();

  it('should return null for empty values (deferring to required validator)', () => {
    expect(validator(new FormControl(''))).toBeNull();
    expect(validator(new FormControl(null))).toBeNull();
  });

  it('should return error for invalid length', () => {
    expect(validator(new FormControl('123'))).toEqual({ invalidCpf: true });
  });

  it('should return error for repeated digits', () => {
    expect(validator(new FormControl('11111111111'))).toEqual({ invalidCpf: true });
    expect(validator(new FormControl('00000000000'))).toEqual({ invalidCpf: true });
  });

  it('should validate a correct Receita Federal CPF checksum', () => {
    // Exemplo de CPF com DV válido matematicamente: 52998224725
    expect(validator(new FormControl('52998224725'))).toBeNull();
  });

  it('should invalidate an incorrect checksum', () => {
    expect(validator(new FormControl('52998224724'))).toEqual({ invalidCpf: true });
  });
});
