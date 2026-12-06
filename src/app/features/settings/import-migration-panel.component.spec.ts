import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ImportMigrationPanelComponent } from './import-migration-panel.component';
import { ToastService } from '../../core/services/toast.service';

describe('ImportMigrationPanelComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ImportMigrationPanelComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn(), show: vi.fn() } }
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  it('should run dry-run preview, show errors and commit import', () => {
    const fixture = TestBed.createComponent(ImportMigrationPanelComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    const csvFile = new File(['nome_completo;data_nascimento\nMaria;15/05/1990'], 'pacientes.csv', { type: 'text/csv' });
    comp.selectedFile.set(csvFile);
    comp.runPreview();

    const previewReq = httpMock.expectOne('/api/import/patients/preview');
    expect(previewReq.request.method).toBe('POST');
    previewReq.flush({
      entityType: 'patients',
      fileName: 'pacientes.csv',
      totalRows: 2,
      newCount: 1,
      duplicateCount: 0,
      errorCount: 1,
      sampleRows: [
        { rowNumber: 2, action: 'NEW', fields: { nome: 'Maria', cpf: '—', nascimento: '15/05/1990', telefone: '—' } }
      ],
      errors: [{ rowNumber: 3, identifier: 'CPF Ruim', reason: 'CPF inválido' }],
      errorCsvBase64: btoa('linha;identificador;motivo\n3;CPF Ruim;CPF invalido')
    });
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Conferência da Simulação (Dry-Run)');
    expect(text).toContain('Baixar relatório de erros (.csv)');

    comp.confirmImport();
    const commitReq = httpMock.expectOne('/api/import/patients/commit?duplicateStrategy=SKIP');
    expect(commitReq.request.method).toBe('POST');
    commitReq.flush({
      entityType: 'patients',
      importedCount: 1,
      updatedCount: 0,
      skippedCount: 0,
      errorCount: 1,
      errors: []
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Importação concluída!');
  });
});
