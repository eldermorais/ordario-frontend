import { describe, it, expect } from 'vitest';
import { CpfPipe } from './cpf.pipe';

describe('CpfPipe', () => {
  const pipe = new CpfPipe();

  it('should format 11-digit clean CPF string into standard mask', () => {
    expect(pipe.transform('12345678901')).toBe('123.456.789-01');
  });

  it('should format CPF with punctuation already in it', () => {
    expect(pipe.transform('123.456.789-01')).toBe('123.456.789-01');
  });

  it('should return empty string for null or empty input', () => {
    expect(pipe.transform('')).toBe('');
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
  });

  it('should return raw input if length is not 11 digits', () => {
    expect(pipe.transform('123')).toBe('123');
  });
});
