import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  PrescriptionFavoriteItemCreateDto,
  PrescriptionFavoriteItemDto,
  PrescriptionTemplateCreateDto,
  PrescriptionTemplateDto
} from '../../../models/document.models';

@Injectable({
  providedIn: 'root'
})
export class PrescriptionFavoritesService {
  private readonly http = inject(HttpClient);

  listTemplates(): Observable<PrescriptionTemplateDto[]> {
    return this.http.get<PrescriptionTemplateDto[]>('/api/prescription-templates');
  }

  createTemplate(dto: PrescriptionTemplateCreateDto): Observable<PrescriptionTemplateDto> {
    return this.http.post<PrescriptionTemplateDto>('/api/prescription-templates', dto);
  }

  deleteTemplate(id: string): Observable<void> {
    return this.http.delete<void>(`/api/prescription-templates/${id}`);
  }

  listFavoriteItems(): Observable<PrescriptionFavoriteItemDto[]> {
    return this.http.get<PrescriptionFavoriteItemDto[]>('/api/prescription-favorite-items');
  }

  createFavoriteItem(dto: PrescriptionFavoriteItemCreateDto): Observable<PrescriptionFavoriteItemDto> {
    return this.http.post<PrescriptionFavoriteItemDto>('/api/prescription-favorite-items', dto);
  }

  deleteFavoriteItem(id: string): Observable<void> {
    return this.http.delete<void>(`/api/prescription-favorite-items/${id}`);
  }
}
