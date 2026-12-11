import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { EMPTY, catchError, exhaustMap, tap, timer } from 'rxjs';

export interface LestiaInquiry {
  id: string;
  name: string;
  email: string | null;
  whatsapp: string | null;
  service: 'site' | 'produto' | 'sistema' | 'outro';
  description: string;
  createdAt: string;
  readAt: string | null;
}

@Injectable({ providedIn: 'root' })
export class LestiaInboxService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/platform/lestia/inquiries';
  private readonly unreadCount = signal<number | null>(null);
  readonly unread = this.unreadCount.asReadonly();

  unreadUpdates() {
    return timer(0, 30_000).pipe(
      exhaustMap(() => this.http.get<{ unread: number }>(this.url + '/unread').pipe(
        tap(result => this.unreadCount.set(result.unread)),
        catchError(() => EMPTY)
      ))
    );
  }

  list(page: number) {
    return this.http.get<{ inquiries: LestiaInquiry[]; unread: number; hasNext: boolean }>(
      this.url, { params: { page } }
    ).pipe(tap(result => this.unreadCount.set(result.unread)));
  }

  markRead(id: string) {
    return this.http.patch<void>(this.url + '/' + id + '/read', {});
  }
}
