import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { InquirySite, SiteInboxService, SiteInquiry } from './services/site-inbox.service';

@Component({
  selector: 'app-site-inbox-page',
  imports: [DatePipe, IconComponent],
  template: `
    <div class="page-heading">
      <div>
        <div class="eyebrow">GESTÃO SAAS</div>
        <h1>{{ site === 'ordario' ? 'Contatos comerciais do Ordário' : 'Contatos da Léstia' }}</h1>
        <p>{{ site === 'ordario' ? 'Pedidos comerciais enviados pelo site do Ordário.' : 'Pedidos de projeto enviados pelo site da Léstia.' }}</p>
      </div>
      <button class="button" type="button" [disabled]="loading() || marking() !== null"
        [attr.aria-busy]="loading()" (click)="load(0)">
        <app-icon name="refresh" [size]="16" />
        Atualizar
      </button>
    </div>

    <section class="patients-card" aria-labelledby="inbox-title">
      <header class="inbox-header">
        <h2 id="inbox-title">Solicitações recebidas</h2>
        <span role="status" class="badge" [class.status-1]="unread()">
          @if (unread() === 1) {
            1 contato novo
          } @else if (unread() !== null) {
            {{ unread() }} contatos novos
          }
        </span>
      </header>
      @if (error()) {
        <p class="inbox-error" role="alert">{{ error() }}</p>
      }
      @if (loading() && inquiries().length === 0) {
        <div class="patient-state" role="status">
          <div class="spinner"></div>
          <h2>Carregando contatos</h2>
        </div>
      } @else if (!error() && inquiries().length === 0) {
        <div class="patient-state">
          <app-icon name="mail" [size]="36" />
          <h2>Nenhum contato recebido</h2>
          <p>Os pedidos enviados pelo formulário do site aparecerão aqui.</p>
        </div>
      } @else if (inquiries().length > 0) {
        <div class="table-scroll">
          <table class="patient-table contacts-table">
            <thead>
              <tr>
                <th scope="col">Contato</th>
                <th scope="col">{{ site === 'ordario' ? 'Assunto' : 'Projeto' }}</th>
                <th scope="col">Recebido em</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              @for (inquiry of inquiries(); track inquiry.id) {
                <tr>
                  <td>
                    <div class="contact-name">
                      <strong>{{ inquiry.name }}</strong>
                      @if (!inquiry.readAt) {
                        <span class="badge status-1">Novo</span>
                      }
                    </div>
                    @if (inquiry.organization) {
                      <small>{{ inquiry.organization }}</small>
                    }
                    @if (inquiry.email) {
                      <small>{{ inquiry.email }}</small>
                    }
                    @if (inquiry.whatsapp) {
                      <small>{{ formatWhatsapp(inquiry.whatsapp) }}</small>
                    }
                  </td>
                  <td>
                    <strong>{{ labelFor(inquiry.service) }}</strong>
                    <p class="description">{{ inquiry.description }}</p>
                  </td>
                  <td>
                    <time [attr.datetime]="inquiry.createdAt">
                      {{ inquiry.createdAt | date:'dd/MM/yyyy HH:mm' }}
                    </time>
                  </td>
                  <td>
                    <div class="contact-actions">
                      @if (inquiry.whatsapp; as whatsapp) {
                        <a class="button compact primary" [href]="'https://wa.me/' + whatsapp"
                          target="_blank" rel="noopener noreferrer"
                          [attr.aria-label]="'Abrir WhatsApp de ' + inquiry.name + ' em nova aba'">
                          <app-icon name="send" [size]="15" />
                          WhatsApp
                        </a>
                      }
                      @if (inquiry.email; as email) {
                        <a class="button compact" [href]="replyUrl(email)"
                          [attr.aria-label]="'Enviar e-mail para ' + inquiry.name">
                          <app-icon name="mail" [size]="15" />
                          E-mail
                        </a>
                      }
                      @if (!inquiry.readAt) {
                        <button class="button compact" type="button" [disabled]="loading() || marking() !== null"
                          (click)="markRead(inquiry.id)">
                          <app-icon name="check" [size]="15" />
                          Marcar como lido
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (page() > 0 || hasNext()) {
        <nav class="pagination" aria-label="Páginas de contatos">
          <button class="button compact" type="button" [disabled]="page() === 0 || loading() || marking() !== null"
            (click)="load(page() - 1)">Anterior</button>
          <span>Página {{ page() + 1 }}</span>
          <button class="button compact" type="button" [disabled]="!hasNext() || loading() || marking() !== null"
            (click)="load(page() + 1)">Próxima</button>
        </nav>
      }
    </section>
  `,
  styles: `
    .inbox-header, .contact-name, .contact-actions, .pagination {
      display: flex; align-items: center; flex-wrap: wrap; gap: 8px;
    }
    .inbox-header {
      justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid var(--line);
    }
    .inbox-header h2 { margin: 0; font-size: 16px; font-weight: 650; }
    .inbox-header .badge:empty { display: none; }
    .inbox-error { color: #9c3434; margin: 14px 20px; }
    .contacts-table td { vertical-align: top; }
    .contacts-table td:first-child { min-width: 170px; overflow-wrap: anywhere; }
    .contacts-table td:nth-child(2) { min-width: 210px; white-space: normal; }
    .contacts-table td:last-child { min-width: 185px; }
    .contacts-table time, .description { color: var(--muted); }
    .description { white-space: pre-wrap; overflow-wrap: anywhere; margin: 6px 0 0; }
    .contact-actions a { text-decoration: none; color: var(--ink); }
    .contact-actions a.primary { color: #fff; }
    .pagination { justify-content: flex-end; padding: 12px 20px; border-top: 1px solid var(--line); }
    @media (max-width: 760px) {
      .page-heading { align-items: flex-start; flex-wrap: wrap; }
      .contacts-table { min-width: 0; }
      .contacts-table thead {
        position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%);
      }
      .contacts-table tbody tr { display: grid; border-bottom: 1px solid var(--line); padding: 12px 16px; }
      .contacts-table tbody tr:last-child { border: 0; }
      .contacts-table tbody td, .table-scroll .contacts-table tbody td:first-child {
        position: static; min-width: 0; padding: 5px 0; border: 0; box-shadow: none;
      }
    }
  `
})
export class SiteInboxPageComponent implements OnInit {
  private readonly inbox = inject(SiteInboxService);
  private readonly destroyRef = inject(DestroyRef);
  readonly site = inject(ActivatedRoute).snapshot.data['site'] as InquirySite;
  readonly inquiries = signal<SiteInquiry[]>([]);
  readonly unread = () => this.inbox.unread(this.site);
  readonly hasNext = signal(false);
  readonly page = signal(0);
  readonly loading = signal(false);
  readonly marking = signal<string | null>(null);
  readonly error = signal('');
  private readonly labels = {
    site: 'Site ou landing page',
    produto: 'MVP ou produto digital',
    sistema: 'Sistema ou automação',
    conhecer: 'Conhecer o Ordário',
    planos: 'Planos e valores',
    enterprise: 'Plano Enterprise',
    outro: 'Outro projeto'
  };

  ngOnInit() {
    this.load(0);
  }

  labelFor(service: SiteInquiry['service']) {
    return service === 'outro' && this.site === 'ordario' ? 'Outro assunto comercial' : this.labels[service];
  }

  replyUrl(email: string) {
    const separator = email.lastIndexOf('@');
    return 'mailto:' + encodeURIComponent(email.slice(0, separator)) + '@' +
      encodeURIComponent(email.slice(separator + 1));
  }

  formatWhatsapp(number: string) {
    return number.replace(/^(55)(\d{2})(\d{4,5})(\d{4})$/, '+$1 ($2) $3-$4');
  }

  load(page: number) {
    this.error.set('');
    this.loading.set(true);
    this.inbox.list(this.site, page).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: result => {
        this.inquiries.set(result.inquiries);
        this.hasNext.set(result.hasNext);
        this.page.set(page);
      },
      error: () => this.error.set('Não foi possível carregar os contatos. Tente atualizar.')
    });
  }

  markRead(id: string) {
    this.marking.set(id);
    this.error.set('');
    this.inbox.markRead(this.site, id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.marking.set(null))
    ).subscribe({
      next: () => this.load(this.page()),
      error: () => this.error.set('Não foi possível marcar o contato como lido.')
    });
  }
}
