import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { EMPTY, catchError, exhaustMap, tap, timer } from 'rxjs';

export type InquirySite = 'lestia' | 'ordario';

export interface SiteInquiry {
  id: string;
  name: string;
  organization: string | null;
  email: string | null;
  whatsapp: string | null;
  service: 'site' | 'produto' | 'sistema' | 'conhecer' | 'planos' | 'enterprise' | 'outro';
  description: string;
  createdAt: string;
  readAt: string | null;
}

@Injectable({ providedIn: 'root' })
export class SiteInboxService {
  private readonly http = inject(HttpClient);
  private readonly unreadCounts = signal<Partial<Record<InquirySite, number>>>({});

  unread(site: InquirySite) {
    return this.unreadCounts()[site] ?? null;
  }

  unreadUpdates(site: InquirySite) {
    return timer(0, 30_000).pipe(
      exhaustMap(() => this.http.get<{ unread: number }>(this.url(site) + '/unread').pipe(
        tap(result => this.setUnread(site, result.unread)),
        catchError(() => EMPTY)
      ))
    );
  }

  list(site: InquirySite, page: number) {
    return this.http.get<{ inquiries: SiteInquiry[]; unread: number; hasNext: boolean }>(
      this.url(site), { params: { page } }
    ).pipe(tap(result => this.setUnread(site, result.unread)));
  }

  markRead(site: InquirySite, id: string) {
    return this.http.patch<void>(this.url(site) + '/' + id + '/read', {});
  }

  private url(site: InquirySite) {
    return '/api/platform/' + site + '/inquiries';
  }

  private setUnread(site: InquirySite, count: number) {
    this.unreadCounts.update(counts => ({ ...counts, [site]: count }));
  }
}
