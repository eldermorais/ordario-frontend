import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PrescriptionFavoritesService } from './prescription-favorites.service';

describe('PrescriptionFavoritesService', () => {
  let service: PrescriptionFavoritesService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        PrescriptionFavoritesService
      ]
    });
    service = TestBed.inject(PrescriptionFavoritesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  it('should call prescription-templates endpoints', () => {
    service.listTemplates().subscribe();
    const listReq = httpMock.expectOne('/api/prescription-templates');
    expect(listReq.request.method).toBe('GET');
    listReq.flush([]);

    service.createTemplate({
      name: 'Protocolo Teste',
      items: [{ name: 'Paracetamol', dose: '1 cp' }]
    }).subscribe();
    const createReq = httpMock.expectOne('/api/prescription-templates');
    expect(createReq.request.method).toBe('POST');
    createReq.flush({ id: 'tpl-1', name: 'Protocolo Teste', items: [{ name: 'Paracetamol' }] });

    service.deleteTemplate('tpl-1').subscribe();
    const delReq = httpMock.expectOne('/api/prescription-templates/tpl-1');
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush(null);
  });

  it('should call prescription-favorite-items endpoints', () => {
    service.listFavoriteItems().subscribe();
    const listReq = httpMock.expectOne('/api/prescription-favorite-items');
    expect(listReq.request.method).toBe('GET');
    listReq.flush([]);

    service.createFavoriteItem({
      name: 'Dipirona 500mg',
      frequency: 'De 6 em 6 horas'
    }).subscribe();
    const createReq = httpMock.expectOne('/api/prescription-favorite-items');
    expect(createReq.request.method).toBe('POST');
    createReq.flush({ id: 'fav-1', name: 'Dipirona 500mg' });

    service.deleteFavoriteItem('fav-1').subscribe();
    const delReq = httpMock.expectOne('/api/prescription-favorite-items/fav-1');
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush(null);
  });
});
