import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { MedicineCatalogDto } from '../../../models/document.models';

@Injectable({
  providedIn: 'root'
})
export class MedicineCatalogService {
  private http = inject(HttpClient);

  search(query?: string, limit = 10): Observable<MedicineCatalogDto[]> {
    let params = new HttpParams().set('limit', limit.toString());
    if (query && query.trim().length > 0) {
      params = params.set('q', query.trim());
    }
    return this.http.get<MedicineCatalogDto[]>('/api/medications/catalog', { params });
  }
}
