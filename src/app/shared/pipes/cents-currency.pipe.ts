import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'centsCurrency',
  standalone: true
})
export class CentsCurrencyPipe implements PipeTransform {
  transform(cents: number | null | undefined): string {
    if (cents == null || isNaN(cents)) {
      return 'R$ 0,00';
    }
    const reals = cents / 100;
    return reals.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    });
  }
}
