import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { TissBillingPanelComponent } from './tiss-billing-panel.component';
import { TissBillingService } from '../services/tiss-billing.service';
import { ToastService } from '../../../core/services/toast.service';

describe('TissBillingPanelComponent', () => {
  let service: TissBillingService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TissBillingPanelComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), ToastService]
    }).compileComponents();

    service = TestBed.inject(TissBillingService);
  });

  it('should load insurers, create guide, generate XML batch and appeal disallowance', () => {
    vi.spyOn(service, 'listInsurers').mockReturnValue(of([
      {
        id: 'ins-1',
        ansCode: '359017',
        cnpj: '12.345.678/0001-99',
        corporateName: 'Unimed Teste SA',
        tradeName: 'Unimed Teste',
        tissVersion: '4.01.00',
        paymentTermDays: 30,
        active: true,
        createdAt: '2026-11-25T19:00:00Z'
      }
    ]));
    vi.spyOn(service, 'listGuides').mockReturnValue(of([]));
    vi.spyOn(service, 'listBatches').mockReturnValue(of([]));
    vi.spyOn(service, 'listDisallowances').mockReturnValue(of([
      {
        id: 'dis-1',
        guideId: 'guide-1',
        guideNumber: 'GT-1001',
        insurerName: 'Unimed Teste',
        patientName: 'Maria Silva',
        ansReasonCode: '1801',
        reasonDescription: 'Ausência de autorização',
        disallowedCents: 5000,
        recoveredCents: 0,
        status: 'OPEN',
        createdAt: '2026-11-25T19:00:00Z'
      }
    ]));

    const createGuideSpy = vi.spyOn(service, 'createGuide').mockReturnValue(of({
      id: 'guide-1',
      unitId: 'unit-1',
      unitName: 'Centro',
      healthInsurerId: 'ins-1',
      insurerName: 'Unimed Teste',
      patientId: 'pat-1',
      patientName: 'Maria Silva',
      doctorId: 'doc-1',
      doctorName: 'Dra. Helena',
      guideType: 'CONSULTATION',
      guideNumber: 'GT-1001',
      beneficiaryCardNumber: '001122',
      tussCode: '10101012',
      serviceDate: '2026-11-25',
      billedCents: 15000,
      approvedCents: 0,
      disallowedCents: 0,
      status: 'DRAFT',
      createdAt: '2026-11-25T19:00:00Z'
    }));

    const batchSpy = vi.spyOn(service, 'generateBatch').mockReturnValue(of({
      id: 'batch-1',
      healthInsurerId: 'ins-1',
      insurerName: 'Unimed Teste',
      batchNumber: '123456',
      competenceMonth: '2026-11',
      status: 'GENERATED',
      totalGuides: 1,
      totalBilledCents: 15000,
      totalPaidCents: 0,
      totalDisallowedCents: 0,
      epilogueHash: 'a'.repeat(32),
      hasXml: true,
      generatedAt: '2026-11-25T19:00:00Z'
    }));

    const appealSpy = vi.spyOn(service, 'appealDisallowance').mockReturnValue(of({
      id: 'dis-1',
      guideId: 'guide-1',
      guideNumber: 'GT-1001',
      insurerName: 'Unimed Teste',
      patientName: 'Maria Silva',
      ansReasonCode: '1801',
      reasonDescription: 'Ausência de autorização',
      disallowedCents: 5000,
      recoveredCents: 0,
      status: 'APPEALED',
      appealNote: 'Recurso administrativo enviado com guia autorizada anexa.',
      createdAt: '2026-11-25T19:00:00Z'
    }));

    const fixture = TestBed.createComponent(TissBillingPanelComponent);
    fixture.componentRef.setInput('unitId', 'unit-1');
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.insurers().length).toBe(1);

    comp.newGuide.healthInsurerId = 'ins-1';
    comp.newGuide.patientId = 'pat-1';
    comp.newGuide.doctorId = 'doc-1';
    comp.newGuide.beneficiaryCardNumber = '001122';
    comp.createGuide();
    expect(createGuideSpy).toHaveBeenCalled();
    expect(comp.guides().length).toBe(1);

    comp.batchInsurerId = 'ins-1';
    comp.generateBatch();
    expect(batchSpy).toHaveBeenCalledWith('ins-1');

    comp.appeal(comp.disallowances()[0]);
    expect(appealSpy).toHaveBeenCalled();
    expect(comp.disallowances()[0].status).toBe('APPEALED');
  });

  it('should preview and commit TUSS spreadsheet for selected insurer', () => {
    const insurer = {
      id: 'ins-1',
      ansCode: '359017',
      cnpj: '12.345.678/0001-99',
      corporateName: 'Unimed Teste SA',
      tradeName: 'Unimed Teste',
      tissVersion: '4.01.00',
      paymentTermDays: 30,
      active: true,
      createdAt: '2026-11-25T19:00:00Z'
    };
    vi.spyOn(service, 'listInsurers').mockReturnValue(of([insurer]));
    vi.spyOn(service, 'listGuides').mockReturnValue(of([]));
    vi.spyOn(service, 'listBatches').mockReturnValue(of([]));
    vi.spyOn(service, 'listDisallowances').mockReturnValue(of([]));
    const listProcSpy = vi.spyOn(service, 'listInsurerProcedures').mockReturnValue(of([]));
    const previewSpy = vi.spyOn(service, 'previewTussImport').mockReturnValue(of({
      entityType: 'tuss',
      fileName: 'tuss.csv',
      totalRows: 1,
      newCount: 1,
      duplicateCount: 0,
      errorCount: 0,
      sampleRows: [{ rowNumber: 2, action: 'NEW', fields: { codigo_tuss: '10101012', descricao: 'Consulta', valor: 'R$ 185,00' } }],
      errors: [],
      errorCsvBase64: null
    }));
    const commitSpy = vi.spyOn(service, 'commitTussImport').mockReturnValue(of({
      entityType: 'tuss',
      importedCount: 1,
      updatedCount: 0,
      skippedCount: 0,
      errorCount: 0,
      errors: []
    }));

    const fixture = TestBed.createComponent(TissBillingPanelComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    comp.selectInsurerForTuss(insurer);
    const file = new File(['codigo_tuss;descricao;valor_negociado\n10101012;Consulta;185,00'], 'tuss.csv', { type: 'text/csv' });
    comp.tussFile.set(file);
    comp.runTussPreview('ins-1');
    expect(previewSpy).toHaveBeenCalledWith('ins-1', file);
    expect(comp.tussPreviewResult()?.newCount).toBe(1);

    comp.confirmTussImport(insurer);
    expect(commitSpy).toHaveBeenCalledWith('ins-1', file, 'SKIP');
    expect(listProcSpy).toHaveBeenCalledTimes(2);
  });
});
