import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export function cpfValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;
    if (!value) {
      return null; // Deixa validação de obrigatório para Validators.required
    }

    const clean = String(value).replace(/\D/g, '');
    if (clean.length !== 11) {
      return { invalidCpf: true };
    }

    // Verifica sequências repetidas (ex: 11111111111)
    if (/^(\d)\1{10}$/.test(clean)) {
      return { invalidCpf: true };
    }

    // Primeiro dígito verificador
    let sum = 0;
    for (let i = 0; i < 9; i++) {
      sum += parseInt(clean.charAt(i), 10) * (10 - i);
    }
    let remainder = (sum * 10) % 11;
    if (remainder === 10 || remainder === 11) remainder = 0;
    if (remainder !== parseInt(clean.charAt(9), 10)) {
      return { invalidCpf: true };
    }

    // Segundo dígito verificador
    sum = 0;
    for (let i = 0; i < 10; i++) {
      sum += parseInt(clean.charAt(i), 10) * (11 - i);
    }
    remainder = (sum * 10) % 11;
    if (remainder === 10 || remainder === 11) remainder = 0;
    if (remainder !== parseInt(clean.charAt(10), 10)) {
      return { invalidCpf: true };
    }

    return null;
  };
}
