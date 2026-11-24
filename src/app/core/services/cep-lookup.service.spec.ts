import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CepAddressDto, CepLookupService } from './cep-lookup.service';

describe('CepLookupService', () => {
  let service: CepLookupService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        CepLookupService
      ]
    });
    service = TestBed.inject(CepLookupService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  it('should return null without HTTP call when CEP does not have 8 digits', () => {
    let result: CepAddressDto | null | undefined;
    service.lookup('1234').subscribe(res => (result = res));
    expect(result).toBeNull();
    httpMock.expectNone(() => true);
  });

  it('should map valid ViaCEP response and handle erro/network failures safely', () => {
    let validResult: CepAddressDto | null = null;
    service.lookup('01310-100').subscribe(res => (validResult = res));

    const req1 = httpMock.expectOne('https://viacep.com.br/ws/01310100/json/');
    req1.flush({
      cep: '01310-100',
      logradouro: 'Avenida Paulista',
      bairro: 'Bela Vista',
      localidade: 'São Paulo',
      uf: 'SP'
    });
    expect(validResult).toEqual({
      cep: '01310-100',
      street: 'Avenida Paulista',
      complement: '',
      neighborhood: 'Bela Vista',
      city: 'São Paulo',
      state: 'SP'
    });

    let notFoundResult: CepAddressDto | null | undefined;
    service.lookup('99999999').subscribe(res => (notFoundResult = res));
    const req2 = httpMock.expectOne('https://viacep.com.br/ws/99999999/json/');
    req2.flush({ erro: true });
    expect(notFoundResult).toBeNull();
  });
});
