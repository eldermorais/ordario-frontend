import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';

export interface CepAddressDto {
  cep: string;
  street: string;
  complement?: string;
  neighborhood: string;
  city: string;
  state: string;
}

interface ViaCepResponse {
  cep?: string;
  logradouro?: string;
  complemento?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean | string;
}

@Injectable({
  providedIn: 'root'
})
export class CepLookupService {
  private readonly http = inject(HttpClient);

  lookup(rawCep: string): Observable<CepAddressDto | null> {
    const digits = (rawCep || '').replace(/\D/g, '');
    if (digits.length !== 8) {
      return of(null);
    }

    return this.http.get<ViaCepResponse>(`https://viacep.com.br/ws/${digits}/json/`).pipe(
      map((res) => {
        if (!res || res.erro === true || res.erro === 'true') {
          return null;
        }
        return {
          cep: res.cep || digits.replace(/(\d{5})(\d{3})/, '$1-$2'),
          street: res.logradouro || '',
          complement: res.complemento || '',
          neighborhood: res.bairro || '',
          city: res.localidade || '',
          state: res.uf || ''
        };
      }),
      catchError(() => of(null))
    );
  }
}
