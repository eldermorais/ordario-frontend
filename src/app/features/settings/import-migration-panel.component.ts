import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

export type ImportEntityType = 'patients' | 'procedures' | 'legacy-attachments';
export type ImportDuplicateStrategy = 'SKIP' | 'UPDATE_EXISTING';

export interface ZipImportMatchedItemDto {
  entryPath: string;
  patientId: string;
  patientName: string;
  patientCpf: string;
  fileName: string;
  sizeBytes: number;
}

export interface ZipImportErrorDto {
  entryPath: string;
  identifier: string;
  reason: string;
}

export interface ZipImportPreviewResponseDto {
  totalFiles: number;
  matchedFiles: number;
  unmatchedFiles: number;
  invalidFiles: number;
  sampleMatches: ZipImportMatchedItemDto[];
  errors: ZipImportErrorDto[];
}

export interface ZipImportCommitResponseDto {
  importedCount: number;
  skippedCount: number;
  errorCount: number;
  errors: ZipImportErrorDto[];
}

export interface ImportRowErrorDto {
  rowNumber: number;
  identifier: string;
  reason: string;
}

export interface ImportSampleRowDto {
  rowNumber: number;
  action: 'NEW' | 'DUPLICATE' | string;
  fields: Record<string, string>;
}

export interface ImportPreviewResponseDto {
  entityType: string;
  fileName: string;
  totalRows: number;
  newCount: number;
  duplicateCount: number;
  errorCount: number;
  sampleRows: ImportSampleRowDto[];
  errors: ImportRowErrorDto[];
  errorCsvBase64: string | null;
}

export interface ImportCommitResponseDto {
  entityType: string;
  importedCount: number;
  updatedCount: number;
  skippedCount: number;
  errorCount: number;
  errors: ImportRowErrorDto[];
}

@Component({
  selector: 'app-import-migration-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="import-stack">
      <!-- Passo 1: Seleção e Upload -->
      <section class="settings-card">
        <div class="card-header-row">
          <div>
            <h2>Importação e Migração em Lote (CSV / Excel)</h2>
            <p class="section-desc">
              Migre pacientes e procedimentos do sistema anterior com pré-validação (Dry-Run) antes de gravar no banco.
            </p>
          </div>
          <div class="import-template-actions">
            @if (entityType() !== 'legacy-attachments') {
              <button
                type="button"
                class="button secondary compact"
                id="btn-download-template-xlsx"
                [disabled]="downloadingTemplate()"
                (click)="downloadTemplate('xlsx')"
              >
                Baixar modelo (.xlsx)
              </button>
              <button
                type="button"
                class="button secondary compact"
                id="btn-download-template-csv"
                [disabled]="downloadingTemplate()"
                (click)="downloadTemplate('csv')"
              >
                Baixar modelo (.csv)
              </button>
            }
          </div>
        </div>

        <div class="import-controls-grid">
          <label class="field" style="margin-bottom: 0;">
            O que deseja importar?
            <select
              id="import-entity-select"
              [ngModel]="entityType()"
              (ngModelChange)="onEntityChange($event)"
            >
              <option value="patients">Pacientes (nome, CPF, nascimento, WhatsApp, endereço)</option>
              <option value="procedures">Procedimentos e Preços (código, nome, duração, valor)</option>
              <option value="legacy-attachments">Prontuários / Anexos Antigos (.zip)</option>
            </select>
          </label>

          <label class="field" style="margin-bottom: 0;">
            {{ entityType() === 'legacy-attachments' ? 'Arquivo compactado (.zip)' : 'Planilha (.xlsx ou .csv)' }}
            <input
              id="import-file-input"
              type="file"
              [attr.accept]="entityType() === 'legacy-attachments' ? '.zip' : '.xlsx,.xls,.csv'"
              (change)="onFileSelected($event)"
            />
          </label>
        </div>

        @if (entityType() === 'legacy-attachments') {
          <p class="section-desc" style="margin-top: 12px;">
            Convenção: organize o <code>.zip</code> com pastas pelo <strong>CPF do paciente</strong> (ex.: <code>52998224725/prontuario.pdf</code>) ou nome completo. Aceita PDF, PNG, JPG e WebP.
          </p>
        }

        @if (selectedFile(); as file) {
          <div class="import-file-pill">
            <span>Arquivo selecionado: <strong>{{ file.name }}</strong> ({{ formatSize(file.size) }})</span>
            <button
              type="button"
              class="button primary"
              id="btn-run-dry-run"
              [disabled]="previewing() || committing()"
              (click)="runPreview()"
            >
              {{ previewing() ? 'Validando planilha...' : 'Simular Importação (Dry-Run)' }}
            </button>
          </div>
        }
      </section>

      <!-- Passo 2: Pré-validação (Dry-Run) -->
      @if (previewResult(); as prev) {
        <section class="settings-card">
          <div class="card-header-row">
            <div>
              <h2>Conferência da Simulação (Dry-Run)</h2>
              <p class="section-desc">
                Nenhum dado foi gravado ainda. Confira os números abaixo antes de confirmar.
              </p>
            </div>
            <label class="field" style="margin-bottom: 0; min-width: 240px;">
              Se encontrar registros duplicados:
              <select
                id="import-duplicate-strategy"
                [ngModel]="duplicateStrategy()"
                (ngModelChange)="duplicateStrategy.set($event)"
              >
                <option value="SKIP">Ignorar duplicados (manter atual)</option>
                <option value="UPDATE_EXISTING">Atualizar registros existentes</option>
              </select>
            </label>
          </div>

          <div class="import-kpi-grid">
            <div class="import-kpi">
              <small>TOTAL DE LINHAS</small>
              <strong>{{ prev.totalRows }}</strong>
            </div>
            <div class="import-kpi ok">
              <small>NOVOS PRONTOS</small>
              <strong>{{ prev.newCount }}</strong>
            </div>
            <div class="import-kpi warn">
              <small>DUPLICADOS</small>
              <strong>{{ prev.duplicateCount }}</strong>
            </div>
            <div class="import-kpi err">
              <small>COM ERRO</small>
              <strong>{{ prev.errorCount }}</strong>
            </div>
          </div>

          @if (prev.sampleRows.length > 0) {
            <div class="import-table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Linha</th>
                    <th>Ação</th>
                    @for (col of sampleColumns(prev); track col) {
                      <th>{{ col }}</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (row of prev.sampleRows; track row.rowNumber) {
                    <tr>
                      <td>#{{ row.rowNumber }}</td>
                      <td>
                        <span class="badge" [class.status-1]="row.action === 'NEW'" [class.status-2]="row.action !== 'NEW'">
                          {{ row.action === 'NEW' ? 'Novo' : 'Duplicado' }}
                        </span>
                      </td>
                      @for (col of sampleColumns(prev); track col) {
                        <td>{{ row.fields[col] || '—' }}</td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }

          @if (prev.errors.length > 0) {
            <div class="import-errors-box">
              <div class="import-errors-head">
                <strong>Linhas ignoradas por erro de validação ({{ prev.errors.length }})</strong>
                @if (prev.errorCsvBase64) {
                  <button
                    type="button"
                    class="button secondary compact"
                    id="btn-download-error-csv"
                    (click)="downloadErrorCsv(prev.errorCsvBase64!)"
                  >
                    Baixar relatório de erros (.csv)
                  </button>
                }
              </div>
              <ul>
                @for (err of prev.errors.slice(0, 8); track err.rowNumber) {
                  <li>Linha {{ err.rowNumber }} ({{ err.identifier }}): {{ err.reason }}</li>
                }
              </ul>
            </div>
          }

          <div class="import-commit-bar">
            <button
              type="button"
              class="button primary"
              id="btn-confirm-import"
              [disabled]="committing() || (prev.newCount === 0 && (prev.duplicateCount === 0 || duplicateStrategy() === 'SKIP'))"
              (click)="confirmImport()"
            >
              <app-icon name="check" [size]="16" />
              {{ committing() ? 'Importando...' : 'Confirmar Importação' }}
            </button>
          </div>
        </section>
      }

      <!-- Passo 3: Resultado Final -->
      @if (commitResult(); as done) {
        <section class="settings-card import-done-card" role="status">
          <div class="card-header-row">
            <div>
              <h2>Importação concluída!</h2>
              <p class="section-desc">
                Importados: <strong>{{ done.importedCount }}</strong> ·
                Atualizados: <strong>{{ done.updatedCount }}</strong> ·
                Ignorados (duplicados): <strong>{{ done.skippedCount }}</strong> ·
                Erros: <strong>{{ done.errorCount }}</strong>
              </p>
            </div>
            <button type="button" class="button primary" id="btn-view-imported-records" (click)="openImportedRecords()">
              {{ done.entityType === 'patients' ? 'Ir para Pacientes' : 'Ver Procedimentos' }}
            </button>
          </div>
        </section>
      }

      <!-- Passo 2 (.zip): Pré-validação de Prontuários/Anexos -->
      @if (zipPreviewResult(); as zprev) {
        <section class="settings-card">
          <div class="card-header-row">
            <div>
              <h2>Conferência do Lote de Prontuários (.zip)</h2>
              <p class="section-desc">
                Nenhum anexo foi gravado ainda. Confira a vinculação com os pacientes da clínica antes de confirmar.
              </p>
            </div>
          </div>

          <div class="import-kpi-grid">
            <div class="import-kpi">
              <small>TOTAL DE ARQUIVOS</small>
              <strong>{{ zprev.totalFiles }}</strong>
            </div>
            <div class="import-kpi ok">
              <small>VINCULADOS</small>
              <strong>{{ zprev.matchedFiles }}</strong>
            </div>
            <div class="import-kpi warn">
              <small>NÃO ENCONTRADOS</small>
              <strong>{{ zprev.unmatchedFiles }}</strong>
            </div>
            <div class="import-kpi err">
              <small>INVÁLIDOS</small>
              <strong>{{ zprev.invalidFiles }}</strong>
            </div>
          </div>

          @if (zprev.sampleMatches.length > 0) {
            <div class="import-table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Caminho no .zip</th>
                    <th>Paciente Vinculado</th>
                    <th>CPF</th>
                    <th>Tamanho</th>
                  </tr>
                </thead>
                <tbody>
                  @for (item of zprev.sampleMatches; track item.entryPath) {
                    <tr>
                      <td><code>{{ item.entryPath }}</code></td>
                      <td>{{ item.patientName }}</td>
                      <td>{{ item.patientCpf || '—' }}</td>
                      <td>{{ formatSize(item.sizeBytes) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }

          @if (zprev.errors.length > 0) {
            <div class="import-errors-box">
              <div class="import-errors-head">
                <strong>Arquivos ignorados ({{ zprev.errors.length }})</strong>
              </div>
              <ul>
                @for (err of zprev.errors.slice(0, 8); track err.entryPath) {
                  <li>{{ err.entryPath }} ({{ err.identifier }}): {{ err.reason }}</li>
                }
              </ul>
            </div>
          }

          <div class="import-commit-bar">
            <button
              type="button"
              class="button primary"
              id="btn-confirm-import"
              [disabled]="committing() || zprev.matchedFiles === 0"
              (click)="confirmImport()"
            >
              <app-icon name="check" [size]="16" />
              {{ committing() ? 'Importando anexos...' : 'Confirmar Importação (.zip)' }}
            </button>
          </div>
        </section>
      }

      @if (zipCommitResult(); as zdone) {
        <section class="settings-card import-done-card" role="status">
          <div class="card-header-row">
            <div>
              <h2>Importação de anexos concluída!</h2>
              <p class="section-desc">
                Importados: <strong>{{ zdone.importedCount }}</strong> ·
                Ignorados (já existentes): <strong>{{ zdone.skippedCount }}</strong> ·
                Erros: <strong>{{ zdone.errorCount }}</strong>
              </p>
            </div>
            <button type="button" class="button primary" id="btn-view-imported-records" (click)="openPatients()">
              Ir para Pacientes
            </button>
          </div>
        </section>
      }
    </div>
  `,
  styles: [`
    .import-stack {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .import-template-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .import-controls-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 16px;
      margin-top: 14px;
    }
    .import-file-pill {
      margin-top: 16px;
      padding: 12px 14px;
      background: #f4fbf8;
      border: 1px solid #cde7dc;
      border-radius: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      font-size: 13px;
    }
    .import-kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 12px;
      margin: 14px 0 18px;
    }
    .import-kpi {
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 12px 14px;
      background: #fafcfb;
    }
    .import-kpi small {
      display: block;
      font-size: 11px;
      font-weight: 700;
      color: var(--muted);
      margin-bottom: 4px;
    }
    .import-kpi strong {
      font-size: 22px;
      color: var(--ink);
    }
    .import-kpi.ok strong { color: var(--primary); }
    .import-kpi.warn strong { color: #b45309; }
    .import-kpi.err strong { color: #b91c1c; }
    .import-table-wrap {
      overflow-x: auto;
      margin-bottom: 16px;
    }
    .import-errors-box {
      background: #fef2f2;
      border: 1px solid #fecaca;
      border-radius: 10px;
      padding: 12px 14px;
      color: #991b1b;
      font-size: 13px;
      margin-bottom: 16px;
    }
    .import-errors-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 8px;
    }
    .import-errors-box ul {
      margin: 0;
      padding-left: 18px;
      line-height: 1.5;
    }
    .import-commit-bar {
      display: flex;
      justify-content: flex-end;
    }
    .import-done-card {
      background: #f0f9f5;
      border-color: #a7f3d0;
    }
  `]
})
export class ImportMigrationPanelComponent {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly entityType = signal<ImportEntityType>('patients');
  readonly duplicateStrategy = signal<ImportDuplicateStrategy>('SKIP');
  readonly selectedFile = signal<File | null>(null);
  readonly downloadingTemplate = signal(false);
  readonly previewing = signal(false);
  readonly committing = signal(false);
  readonly previewResult = signal<ImportPreviewResponseDto | null>(null);
  readonly commitResult = signal<ImportCommitResponseDto | null>(null);
  readonly zipPreviewResult = signal<ZipImportPreviewResponseDto | null>(null);
  readonly zipCommitResult = signal<ZipImportCommitResponseDto | null>(null);

  onEntityChange(value: ImportEntityType): void {
    this.entityType.set(value);
    this.selectedFile.set(null);
    this.previewResult.set(null);
    this.commitResult.set(null);
    this.zipPreviewResult.set(null);
    this.zipCommitResult.set(null);
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] || null;
    this.selectedFile.set(file);
    this.previewResult.set(null);
    this.commitResult.set(null);
    this.zipPreviewResult.set(null);
    this.zipCommitResult.set(null);
  }

  downloadTemplate(format: 'xlsx' | 'csv'): void {
    const entity = this.entityType();
    this.downloadingTemplate.set(true);
    this.http.get(`/api/import/templates/${entity}`, {
      params: { format },
      responseType: 'blob'
    }).subscribe({
      next: (blob) => {
        this.downloadingTemplate.set(false);
        this.triggerBlobDownload(blob, `modelo-importacao-${entity}.${format}`);
      },
      error: () => {
        this.downloadingTemplate.set(false);
        this.toast.error('Erro ao baixar planilha modelo.');
      }
    });
  }

  runPreview(): void {
    const file = this.selectedFile();
    if (!file) return;
    const form = new FormData();
    form.append('file', file);

    this.previewing.set(true);
    this.commitResult.set(null);
    this.zipCommitResult.set(null);

    if (this.entityType() === 'legacy-attachments') {
      this.http.post<ZipImportPreviewResponseDto>('/api/import/legacy-attachments/preview', form).subscribe({
        next: (res) => {
          this.previewing.set(false);
          this.zipPreviewResult.set(res);
        },
        error: (err) => {
          this.previewing.set(false);
          this.toast.error(err?.error?.detail || 'Não foi possível validar o arquivo .zip.');
        }
      });
      return;
    }

    this.http.post<ImportPreviewResponseDto>(`/api/import/${this.entityType()}/preview`, form).subscribe({
      next: (res) => {
        this.previewing.set(false);
        this.previewResult.set(res);
      },
      error: (err) => {
        this.previewing.set(false);
        this.toast.error(err?.error?.detail || 'Não foi possível validar a planilha.');
      }
    });
  }

  confirmImport(): void {
    const file = this.selectedFile();
    if (!file) return;
    const form = new FormData();
    form.append('file', file);

    this.committing.set(true);

    if (this.entityType() === 'legacy-attachments') {
      this.http.post<ZipImportCommitResponseDto>('/api/import/legacy-attachments/commit', form).subscribe({
        next: (res) => {
          this.committing.set(false);
          this.zipCommitResult.set(res);
          this.toast.success(`Anexos importados: ${res.importedCount} novos.`);
        },
        error: (err) => {
          this.committing.set(false);
          this.toast.error(err?.error?.detail || 'Falha ao confirmar importação do .zip.');
        }
      });
      return;
    }

    this.http.post<ImportCommitResponseDto>(`/api/import/${this.entityType()}/commit`, form, {
      params: { duplicateStrategy: this.duplicateStrategy() }
    }).subscribe({
      next: (res) => {
        this.committing.set(false);
        this.commitResult.set(res);
        this.toast.success(`Importação concluída: ${res.importedCount} novos, ${res.updatedCount} atualizados.`);
      },
      error: (err) => {
        this.committing.set(false);
        this.toast.error(err?.error?.detail || 'Falha ao confirmar importação.');
      }
    });
  }

  openPatients(): void {
    this.router.navigate(['/pacientes']);
  }

  downloadErrorCsv(base64: string): void {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    this.triggerBlobDownload(new Blob([bytes], { type: 'text/csv;charset=utf-8;' }), 'erros-importacao.csv');
  }

  openImportedRecords(): void {
    if (this.commitResult()?.entityType === 'patients') {
      this.router.navigate(['/pacientes']);
    } else {
      this.router.navigate(['/configuracoes'], { queryParams: { tab: 'procedures' } });
    }
  }

  sampleColumns(prev: ImportPreviewResponseDto): string[] {
    if (!prev.sampleRows.length) return [];
    return Object.keys(prev.sampleRows[0].fields);
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  private triggerBlobDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
