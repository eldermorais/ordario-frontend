import { Component, HostListener, OnDestroy, computed, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ATTACHMENT_CATEGORY_LABELS, AttachmentDto } from '../../../models/medical.models';
import { AttachmentService } from '../../../core/services/attachment.service';
import { ToastService } from '../../../core/services/toast.service';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-attachment-viewer-modal',
  standalone: true,
  imports: [CommonModule, IconComponent],
  styles: [`
    .att-viewer-container {
      width: min(960px, 100%);
      max-height: 90vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .att-viewer-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      padding: 16px 20px;
      border-bottom: 1px solid var(--line);
      background: #fff;
    }
    .att-viewer-title {
      min-width: 0;
    }
    .att-viewer-title h3 {
      margin: 4px 0 2px;
      font-size: 16px;
      word-break: break-word;
    }
    .att-viewer-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 12px;
      color: var(--muted);
    }
    .att-viewer-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      padding: 10px 20px;
      background: #f8faf9;
      border-bottom: 1px solid var(--line);
    }
    .att-viewer-zoom-group {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .att-viewer-body {
      flex: 1;
      overflow: auto;
      padding: 20px;
      background: #eef2f0;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 360px;
    }
    .att-viewer-image {
      max-width: 100%;
      max-height: 68vh;
      object-fit: contain;
      border-radius: 8px;
      box-shadow: 0 8px 24px rgba(15, 36, 28, 0.14);
      background: #fff;
      transform-origin: center center;
      transition: transform 0.15s ease;
    }
    .att-viewer-pdf {
      width: 100%;
      height: 68vh;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: #fff;
    }
    .att-viewer-fallback {
      text-align: center;
      max-width: 440px;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 24px;
    }
    @media (max-width: 700px) {
      .att-viewer-header {
        padding: 14px;
      }
      .att-viewer-toolbar {
        padding: 10px 14px;
      }
      .att-viewer-body {
        padding: 12px;
        min-height: 260px;
      }
      .att-viewer-pdf {
        height: 58vh;
      }
    }
  `],
  template: `
    @if (attachment(); as att) {
      <div class="modal-backdrop" (click)="close()">
        <div
          class="modal-container att-viewer-container"
          role="dialog"
          aria-modal="true"
          aria-labelledby="att-viewer-modal-title"
          (click)="$event.stopPropagation()"
        >
          <header class="att-viewer-header">
            <div class="att-viewer-title">
              <span class="eyebrow">{{ categoryLabel() }}</span>
              <h3 id="att-viewer-modal-title">{{ att.name }}</h3>
              <div class="att-viewer-meta">
                @if (att.mimeType || att.mime) {
                  <span>{{ att.mimeType || att.mime }}</span>
                }
                @if (formattedSize()) {
                  <span>· {{ formattedSize() }}</span>
                }
                @if (att.authorName) {
                  <span>· Por {{ att.authorName }}</span>
                }
                @if (att.uploadedAt || att.createdAt) {
                  <span>· {{ (att.uploadedAt || att.createdAt) | date:'dd/MM/yyyy HH:mm' }}</span>
                }
              </div>
              @if (att.description) {
                <p style="margin: 6px 0 0; font-size: 13px; color: var(--ink);">{{ att.description }}</p>
              }
            </div>

            <button
              type="button"
              class="button compact"
              aria-label="Fechar visualizador"
              (click)="close()"
            >
              <app-icon name="close" [size]="16" />
            </button>
          </header>

          <div class="att-viewer-toolbar">
            @if (isImage() && objectUrl()) {
              <div class="att-viewer-zoom-group">
                <button type="button" class="button compact" (click)="adjustZoom(-25)" [disabled]="zoomPercent() <= 50">-</button>
                <span style="font-size: 12px; font-weight: 600; min-width: 44px; text-align: center;">{{ zoomPercent() }}%</span>
                <button type="button" class="button compact" (click)="adjustZoom(25)" [disabled]="zoomPercent() >= 250">+</button>
                <button type="button" class="button compact" (click)="zoomPercent.set(100)">Ajustar</button>
              </div>
            } @else {
              <span style="font-size: 12px; color: var(--muted);">
                {{ isPdf() ? 'Visualização segura de PDF' : 'Pré-visualização de anexo clínico' }}
              </span>
            }

            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              @if (att.id && att.hasBinaryContent !== false) {
                <button
                  type="button"
                  class="button compact primary"
                  id="btn-download-attachment-modal"
                  [disabled]="isDownloading()"
                  (click)="downloadFile()"
                >
                  {{ isDownloading() ? 'Baixando...' : 'Baixar arquivo' }}
                </button>
              }
              <button type="button" class="button compact" (click)="close()">Fechar</button>
            </div>
          </div>

          <div class="att-viewer-body">
            @if (isLoading()) {
              <div class="patient-state" role="status" style="background: #fff; border-radius: 10px; padding: 28px;">
                <div class="spinner"></div>
                <p>Carregando arquivo com segurança...</p>
              </div>
            } @else if (errorMessage()) {
              <div class="att-viewer-fallback" role="alert">
                <app-icon name="info" [size]="32" />
                <h4 style="margin: 10px 0 6px;">Não foi possível exibir o anexo</h4>
                <p style="margin: 0 0 14px; font-size: 13px; color: var(--muted);">{{ errorMessage() }}</p>
                @if (att.id && att.hasBinaryContent !== false) {
                  <button type="button" class="button primary" (click)="downloadFile()">
                    Baixar arquivo mesmo assim
                  </button>
                }
              </div>
            } @else if (isImage() && objectUrl()) {
              <img
                class="att-viewer-image"
                [src]="objectUrl()!"
                [alt]="att.name"
                [style.transform]="'scale(' + zoomPercent() / 100 + ')'"
              />
            } @else if (isPdf() && safePdfUrl()) {
              <iframe
                class="att-viewer-pdf"
                [src]="safePdfUrl()!"
                [title]="att.name"
              ></iframe>
            } @else {
              <div class="att-viewer-fallback">
                <app-icon name="document" [size]="32" />
                <h4 style="margin: 10px 0 6px;">Pré-visualização indisponível</h4>
                <p style="margin: 0 0 14px; font-size: 13px; color: var(--muted);">
                  Use o botão abaixo para baixar o arquivo original.
                </p>
                @if (att.id && att.hasBinaryContent !== false) {
                  <button type="button" class="button primary" (click)="downloadFile()">
                    Baixar arquivo
                  </button>
                }
              </div>
            }
          </div>
        </div>
      </div>
    }
  `
})
export class AttachmentViewerModalComponent implements OnDestroy {
  readonly attachment = input<AttachmentDto | null>(null);
  readonly closed = output<void>();

  private readonly attachmentService = inject(AttachmentService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly toast = inject(ToastService);

  readonly isLoading = signal<boolean>(false);
  readonly isDownloading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly objectUrl = signal<string | null>(null);
  readonly safePdfUrl = signal<SafeResourceUrl | null>(null);
  readonly zoomPercent = signal<number>(100);
  private activeBlobUrl: string | null = null;

  readonly isImage = computed(() => {
    const mime = (this.attachment()?.mimeType || this.attachment()?.mime || '').toLowerCase();
    return mime.startsWith('image/');
  });

  readonly isPdf = computed(() => {
    const mime = (this.attachment()?.mimeType || this.attachment()?.mime || '').toLowerCase();
    return mime === 'application/pdf';
  });

  readonly categoryLabel = computed(() => {
    const cat = this.attachment()?.category;
    return cat ? (ATTACHMENT_CATEGORY_LABELS[cat] || 'Anexo Clínico') : 'Anexo Clínico';
  });

  readonly formattedSize = computed(() => {
    return this.attachmentService.formatFileSize(this.attachment()?.sizeBytes);
  });

  constructor() {
    effect(() => {
      const att = this.attachment();
      this.revokeCurrentUrl();
      this.errorMessage.set(null);
      this.zoomPercent.set(100);

      if (!att) {
        this.isLoading.set(false);
        return;
      }

      if (!att.id || att.hasBinaryContent === false) {
        this.isLoading.set(false);
        this.errorMessage.set('Este registro possui apenas metadados históricos sem arquivo binário armazenado.');
        return;
      }

      this.isLoading.set(true);
      this.attachmentService.fetchContentBlob(att.id, false).subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          this.activeBlobUrl = url;
          this.objectUrl.set(url);
          if (this.isPdf()) {
            this.safePdfUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(url));
          }
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
          this.errorMessage.set('Conteúdo indisponível ou acesso restrito para o perfil atual.');
        }
      });
    });
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.attachment()) {
      this.close();
    }
  }

  adjustZoom(delta: number): void {
    this.zoomPercent.update(v => Math.min(250, Math.max(50, v + delta)));
  }

  downloadFile(): void {
    const att = this.attachment();
    if (!att?.id || this.isDownloading()) return;

    this.isDownloading.set(true);
    this.attachmentService.fetchContentBlob(att.id, true).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = att.name || 'anexo-clinico';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.isDownloading.set(false);
      },
      error: () => {
        this.isDownloading.set(false);
        this.toast.error('Erro ao baixar o anexo.');
      }
    });
  }

  close(): void {
    this.revokeCurrentUrl();
    this.closed.emit();
  }

  ngOnDestroy(): void {
    this.revokeCurrentUrl();
  }

  private revokeCurrentUrl(): void {
    if (this.activeBlobUrl) {
      URL.revokeObjectURL(this.activeBlobUrl);
      this.activeBlobUrl = null;
    }
    this.objectUrl.set(null);
    this.safePdfUrl.set(null);
  }
}
