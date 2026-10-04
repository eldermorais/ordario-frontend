import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Cid10Dto } from '../../../models/document.models';

@Injectable({
  providedIn: 'root'
})
export class CidCatalogService {
  private http = inject(HttpClient);

  search(query?: string, limit = 10): Observable<Cid10Dto[]> {
    let params = new HttpParams().set('limit', limit.toString());
    if (query && query.trim().length > 0) {
      params = params.set('q', query.trim());
    }
    return this.http.get<Cid10Dto[]>('/api/cid/search', { params });
  }

  getFrequent(limit = 10): Observable<Cid10Dto[]> {
    const params = new HttpParams().set('limit', limit.toString());
    return this.http.get<Cid10Dto[]>('/api/cid/frequent', { params });
  }
}
