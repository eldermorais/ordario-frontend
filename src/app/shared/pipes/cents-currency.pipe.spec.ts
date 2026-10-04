import { describe, it, expect } from 'vitest';
import { CentsCurrencyPipe } from './cents-currency.pipe';

describe('CentsCurrencyPipe', () => {
  const pipe = new CentsCurrencyPipe();

  it('should transform integer cents to BRL currency string', () => {
    const formatted = pipe.transform(25000);
    // Deve formatar para R$ 250,00 (considerando NBSP padrão do locale pt-BR)
    expect(formatted.replace(/\s/g, ' ')).toContain('R$ 250,00');
  });

  it('should handle zero cents', () => {
    const formatted = pipe.transform(0);
    expect(formatted.replace(/\s/g, ' ')).toContain('R$ 0,00');
  });

  it('should handle null or undefined cents safely', () => {
    expect(pipe.transform(null)).toBe('R$ 0,00');
    expect(pipe.transform(undefined)).toBe('R$ 0,00');
  });
});
