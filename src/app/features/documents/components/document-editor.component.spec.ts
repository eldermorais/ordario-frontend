import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { DocumentEditorComponent } from './document-editor.component';
import { DocumentsService } from '../services/documents.service';
import { PatientsService } from '../../patients/services/patients.service';
import { ClinicalService } from '../../clinical/services/clinical.service';
import { PrescriptionFavoritesService } from '../services/prescription-favorites.service';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { DocumentResponseDto } from '../../../models/document.models';

describe('DocumentEditorComponent', () => {
  let documentsService: DocumentsService;
  let patientsService: PatientsService;
  let clinicalService: ClinicalService;
  let favoritesService: PrescriptionFavoritesService;
  let toastService: ToastService;
  let dialogService: DialogService;

  const mockDoc: DocumentResponseDto = {
    id: 'doc-1',
    encounterId: 'enc-1',
    patientId: 'pat-1',
    patientName: 'Maria Silva',
    authorId: 'doc-1',
    authorName: 'Dr. Roberto',
    clinicId: 'clinic-1',
    unitId: 'unit-1',
    type: 'PRESCRIPTION',
    status: 'DRAFT',
    title: 'Receita Médica',
    documentDate: '2026-03-20',
    version: 1,
    items: [
      { itemOrder: 1, name: 'Amoxicilina 500mg', dose: '1 cp', route: 'Oral', frequency: '8/8h', duration: 'Por 7 dias' }
    ]
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DocumentEditorComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        DocumentsService,
        PatientsService,
        ClinicalService,
        PrescriptionFavoritesService,
        ToastService
      ]
    }).compileComponents();

    documentsService = TestBed.inject(DocumentsService);
    patientsService = TestBed.inject(PatientsService);
    clinicalService = TestBed.inject(ClinicalService);
    favoritesService = TestBed.inject(PrescriptionFavoritesService);
    toastService = TestBed.inject(ToastService);
    dialogService = TestBed.inject(DialogService);
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should switch type and update default title', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;

    component.docForm.patchValue({ type: 'CERTIFICATE' });
    component.onTypeChange();

    expect(component.selectedType()).toBe('CERTIFICATE');
    expect(component.docForm.value.title).toContain('Atestado');
  });

  it('should apply certificate template and calculate return date', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;

    component.selectedType.set('CERTIFICATE');
    component.docForm.patchValue({ days: 3, startDate: '2026-10-04' });
    component.applyCertificateTemplate('AFAS');

    expect(component.docForm.value.text).toContain('necessitando de 3 dia(s) de repouso');
    expect(component.returnDateSummary).toContain('Afastamento de 04/10/2026');
    expect(component.returnDateSummary).toContain('Retorno ao trabalho em: 07/10/2026');
  });

  it('should handle CID selection and clearance', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;

    component.onCidSelected({ code: 'M54.5', description: 'Dor lombar baixa' });
    expect(component.docForm.value.cidCode).toBe('M54.5');
    expect(component.docForm.value.cidDescription).toBe('Dor lombar baixa');

    component.onCidCleared();
    expect(component.docForm.value.cidCode).toBeNull();
    expect(component.docForm.value.cidDescription).toBeNull();
  });

  it('should add, move and remove items in itemsFormArray', async () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;

    expect(component.itemsFormArray.length).toBe(0);

    component.addItem({ name: 'Dipirona 500mg' });
    component.addItem({ name: 'Paracetamol 750mg' });
    expect(component.itemsFormArray.length).toBe(2);
    expect(component.itemsFormArray.at(1).value.name).toBe('Paracetamol 750mg');

    component.moveItemUp(1);
    expect(component.itemsFormArray.at(0).value.name).toBe('Paracetamol 750mg');

    component.moveItemDown(0);
    expect(component.itemsFormArray.at(1).value.name).toBe('Paracetamol 750mg');

    vi.spyOn(dialogService, 'confirm').mockResolvedValue(true);
    await component.removeItem(1);
    expect(component.itemsFormArray.length).toBe(1);
  });

  it('should add medication from hero search, apply chips and update live A4 preview groups', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;

    component.onHeroMedicineSelected({
      id: 'med-1',
      name: 'Paracetamol',
      activeIngredient: 'Paracetamol',
      presentation: '750mg comprimido',
      defaultRoute: 'Oral'
    });

    expect(component.itemsFormArray.length).toBe(1);
    component.applyChipValue(0, 'frequency', 'De 6 em 6 horas');
    component.applyChipValue(0, 'duration', 'Por 3 dias');
    component.applyChipValue(0, 'quantity', '2 caixas');

    const groups = component.rxPreviewGroups();
    expect(groups.length).toBe(1);
    expect(groups[0].route).toBe('USO ORAL');
    expect(groups[0].items[0].quantity).toBe('2 caixas');
    expect(groups[0].items[0].posology).toContain('De 6 em 6 horas');
  });

  it('should update only the clicked card when clicking DOM posology chips across multiple items', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.onHeroMedicineSelected({
      id: 'med-1',
      name: 'Paracetamol',
      presentation: '750mg',
      defaultRoute: 'Oral'
    });
    component.onHeroMedicineSelected({
      id: 'med-2',
      name: 'Azitromicina',
      presentation: '500mg',
      defaultRoute: 'Oral'
    });
    fixture.detectChanges();

    const cards = fixture.nativeElement.querySelectorAll('.rx-item-card') as NodeListOf<HTMLElement>;
    expect(cards.length).toBe(2);

    const clickChip = (card: HTMLElement, text: string) => {
      const btn = Array.from(card.querySelectorAll('.rx-chip')).find((el) => el.textContent?.trim() === text) as HTMLButtonElement | undefined;
      expect(btn).toBeTruthy();
      btn!.click();
    };

    clickChip(cards[0], '7 dias');
    clickChip(cards[1], '12/12h');
    clickChip(cards[1], '3 dias');
    clickChip(cards[1], '2 caixas');
    fixture.detectChanges();

    expect(component.itemsFormArray.at(0).value.duration).toBe('Por 7 dias');
    expect(component.itemsFormArray.at(0).value.frequency).toBe('De 8 em 8 horas');
    expect(component.itemsFormArray.at(1).value.frequency).toBe('De 12 em 12 horas');
    expect(component.itemsFormArray.at(1).value.duration).toBe('Por 3 dias');
    expect(component.itemsFormArray.at(1).value.quantity).toBe('2 caixas');
  });

  it('should detect allergy cross-check, block completion until acknowledged, and allow after override', async () => {
    vi.spyOn(clinicalService, 'listAllergies').mockReturnValue(of([
      { status: 'REGISTERED', text: 'Penicilina e Dipirona' }
    ]));
    vi.spyOn(documentsService, 'listByPatient').mockReturnValue(of([]));
    vi.spyOn(favoritesService, 'listTemplates').mockReturnValue(of([]));
    vi.spyOn(favoritesService, 'listFavoriteItems').mockReturnValue(of([]));

    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('patientId', 'pat-1');
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.onHeroMedicineSelected({
      id: 'med-2',
      name: 'Amoxicilina + Clavulanato',
      activeIngredient: 'Amoxicilina',
      presentation: '875mg + 125mg',
      defaultRoute: 'Oral'
    });

    const group = component.itemsFormArray.at(0);
    expect(component.getItemAllergyConflict(group)).toContain('Penicilina');
    expect(component.hasUnacknowledgedAllergyConflicts()).toBe(true);

    const toastSpy = vi.spyOn(toastService, 'show');
    const confirmSpy = vi.spyOn(dialogService, 'confirm').mockResolvedValue(false);
    await component.confirmComplete();

    expect(toastSpy).toHaveBeenCalledWith('Resolva ou confirme o alerta de alergia antes de concluir a receita.');
    expect(confirmSpy).not.toHaveBeenCalled();

    component.acknowledgeAllergy(component.getItemUid(group));
    expect(component.hasUnacknowledgedAllergyConflicts()).toBe(false);
  });

  it('should save and apply favorite item and prescription template, and repeat last prescription', async () => {
    const createFavSpy = vi.spyOn(favoritesService, 'createFavoriteItem').mockReturnValue(of({
      id: 'fav-1',
      label: 'Omeprazol · 20mg',
      name: 'Omeprazol',
      presentation: '20mg',
      dose: '1 cápsula',
      route: 'Oral',
      frequency: '1x ao dia',
      duration: 'Por 30 dias',
      quantity: '1 caixa'
    }));
    const createTplSpy = vi.spyOn(favoritesService, 'createTemplate').mockReturnValue(of({
      id: 'tpl-1',
      name: 'Proteção Gástrica',
      items: [{ name: 'Omeprazol', presentation: '20mg', dose: '1 cápsula', route: 'Oral', frequency: '1x ao dia' }]
    }));

    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;

    component.addItem({ name: 'Omeprazol', presentation: '20mg', dose: '1 cápsula', route: 'Oral', frequency: '1x ao dia', duration: 'Por 30 dias', quantity: '1 caixa' });
    component.saveItemAsFavorite(0);
    expect(createFavSpy).toHaveBeenCalled();
    expect(component.favoriteItems().length).toBe(1);

    component.openSaveTemplateModal();
    component.templateModalName = 'Proteção Gástrica';
    component.submitSaveTemplate();
    expect(createTplSpy).toHaveBeenCalled();
    expect(component.templates().length).toBe(1);

    vi.spyOn(dialogService, 'confirm').mockResolvedValue(true);
    component.removeItemImmediate(0);
    expect(component.itemsFormArray.length).toBe(0);

    component.applyFavoriteItem(component.favoriteItems()[0]);
    expect(component.itemsFormArray.length).toBe(1);

    await component.repeatLastPrescription({
      ...mockDoc,
      id: 'old-rx',
      items: [
        { name: 'Losartana', presentation: '50mg', route: 'Oral', frequency: '1x ao dia' },
        { name: 'Hidroclorotiazida', presentation: '25mg', route: 'Oral', frequency: '1x ao dia' }
      ]
    });
    expect(component.itemsFormArray.length).toBe(2);
    expect(component.itemsFormArray.at(0).value.name).toBe('Losartana');
  });

  it('should save draft for an existing document', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    fixture.componentRef.setInput('documentToEdit', mockDoc);
    const component = fixture.componentInstance;
    component.loadDocument(mockDoc);

    const updateSpy = vi.spyOn(documentsService, 'updateDraft').mockReturnValue(of({
      ...mockDoc,
      version: 2
    }));
    const toastSpy = vi.spyOn(toastService, 'show');

    component.saveDraft();

    expect(updateSpy).toHaveBeenCalled();
    expect(toastSpy).toHaveBeenCalledWith('Rascunho salvo com sucesso.');
  });

  it('should save new draft without encounter when patientId is provided', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    const component = fixture.componentInstance;

    const createSpy = vi.spyOn(documentsService, 'create').mockReturnValue(of({
      ...mockDoc,
      id: 'doc-standalone',
      encounterId: null,
      patientId: 'pat-123'
    }));

    component.docForm.patchValue({
      patientId: 'pat-123',
      title: 'Atestado Avulso',
      type: 'CERTIFICATE'
    });

    component.saveDraft();

    expect(createSpy).toHaveBeenCalledWith(null, expect.objectContaining({
      patientId: 'pat-123',
      title: 'Atestado Avulso',
      type: 'CERTIFICATE'
    }));
  });

  it('should require patient when creating document without encounter', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', '');
    const component = fixture.componentInstance;
    const toastSpy = vi.spyOn(toastService, 'show');
    const createSpy = vi.spyOn(documentsService, 'create');

    component.saveDraft();

    expect(createSpy).not.toHaveBeenCalled();
    expect(toastSpy).toHaveBeenCalledWith('Selecione um paciente para o documento.');
  });

  it('should apply prescription template cleanly on confirm and preserve items on cancel', async () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;

    component.addItem({ name: 'Dipirona 500mg', dose: '1 cp', route: 'Oral' });

    const tpl = {
      id: 'tpl-2',
      name: 'Protocolo Dor',
      generalNotes: 'Tomar com água após refeições.',
      items: [
        { name: 'Paracetamol', presentation: '750mg', dose: '1 cp', route: 'Oral', frequency: '8/8h', duration: '5 dias', quantity: '1 caixa' },
        { name: 'Diclofenaco Gel', presentation: '1%', dose: 'Aplicar', route: 'Tópico', frequency: '12/12h', duration: '7 dias', quantity: '1 bisnaga' }
      ]
    };

    vi.spyOn(dialogService, 'confirm').mockResolvedValueOnce(false);
    await component.applyPrescriptionTemplate(tpl);
    expect(component.itemsFormArray.length).toBe(1);
    expect(component.itemsFormArray.at(0).value.name).toBe('Dipirona 500mg');

    vi.spyOn(dialogService, 'confirm').mockResolvedValueOnce(true);
    await component.applyPrescriptionTemplate(tpl);
    expect(component.itemsFormArray.length).toBe(2);
    expect(component.docForm.value.justification).toBe('Tomar com água após refeições.');

    const groups = component.rxPreviewGroups();
    expect(groups.length).toBe(2);
    expect(groups.map((g) => g.route)).toEqual(['USO ORAL', 'USO TÓPICO']);
  });

  it('should delete prescription template and favorite item after confirmation', async () => {
    const deleteTplSpy = vi.spyOn(favoritesService, 'deleteTemplate').mockReturnValue(of(void 0));
    const deleteFavSpy = vi.spyOn(favoritesService, 'deleteFavoriteItem').mockReturnValue(of(void 0));
    vi.spyOn(dialogService, 'confirm').mockResolvedValue(true);

    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;

    const tpl = { id: 'tpl-1', name: 'HAS', items: [{ name: 'Losartana' }] };
    const fav = { id: 'fav-1', label: 'Dipirona · 500mg', name: 'Dipirona', presentation: '500mg' };
    component.templates.set([tpl]);
    component.favoriteItems.set([fav]);

    await component.deletePrescriptionTemplate(tpl, new Event('click'));
    expect(deleteTplSpy).toHaveBeenCalledWith('tpl-1');
    expect(component.templates().length).toBe(0);

    await component.deleteFavoriteItem(fav, new Event('click'));
    expect(deleteFavSpy).toHaveBeenCalledWith('fav-1');
    expect(component.favoriteItems().length).toBe(0);
  });

  it('should add custom formula and blank prescription item with fine-tune open and deduplicate general notes', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;

    component.onHeroCustomMedicine('  Manipulado Vitamina D 2000UI  ');
    expect(component.itemsFormArray.length).toBe(1);
    const firstGroup = component.itemsFormArray.at(0);
    expect(firstGroup.value.name).toBe('Manipulado Vitamina D 2000UI');
    expect(component.isItemFineTuneOpen(component.getItemUid(firstGroup))).toBe(true);

    component.addBlankPrescriptionItem();
    expect(component.itemsFormArray.length).toBe(2);
    const secondGroup = component.itemsFormArray.at(1);
    expect(secondGroup.value.name).toBe('');
    expect(component.isItemFineTuneOpen(component.getItemUid(secondGroup))).toBe(true);

    component.appendGeneralNote('Manter boa hidratação.');
    component.appendGeneralNote('Manter boa hidratação.');
    component.appendGeneralNote('Retornar se febre.');
    expect(component.docForm.value.justification).toBe('Manter boa hidratação.\nRetornar se febre.');
  });

  it('should load allergies and latest valid prescription when picking patient and reset on clear', () => {
    const listAllergiesSpy = vi.spyOn(clinicalService, 'listAllergies').mockReturnValue(of([
      { status: 'REGISTERED', text: 'Sulfa' }
    ]));
    const listDocsSpy = vi.spyOn(documentsService, 'listByPatient').mockReturnValue(of([
      { ...mockDoc, id: 'rx-discarded', status: 'DISCARDED', documentDate: '2026-10-10' },
      { ...mockDoc, id: 'rx-older', status: 'COMPLETED', documentDate: '2026-09-01' },
      { ...mockDoc, id: 'rx-latest', status: 'COMPLETED', documentDate: '2026-10-05' }
    ]));

    const fixture = TestBed.createComponent(DocumentEditorComponent);
    const component = fixture.componentInstance;

    component.onPatientPicked({ id: 'pat-55', name: 'Ana Paula', dob: '1992-08-10', active: true });

    expect(component.docForm.value.patientId).toBe('pat-55');
    expect(listAllergiesSpy).toHaveBeenCalledWith('pat-55');
    expect(listDocsSpy).toHaveBeenCalledWith('pat-55');
    expect(component.patientAllergies().length).toBe(1);
    expect(component.previousPrescription()?.id).toBe('rx-latest');

    component.onPatientPicked(null);
    expect(component.docForm.value.patientId).toBe('');
    expect(component.patientAllergies().length).toBe(0);
    expect(component.previousPrescription()).toBeNull();
  });

  it('CA-01: should promote SIMPLE to ANTIMICROBIAL automatically when selecting antimicrobial medicine', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;

    expect(component.selectedPrescriptionType()).toBe('SIMPLE');

    component.onHeroMedicineSelected({
      id: 'med-amox',
      name: 'AMOXICILINA',
      activeIngredient: 'Amoxicilina Tri-hidratada',
      presentation: '500 mg Cápsula',
      defaultRoute: 'Oral',
      controlType: 'ANTIMICROBIAL',
      anvisaList: 'RDC471',
      maxTreatmentDays: 10
    });

    expect(component.selectedPrescriptionType()).toBe('ANTIMICROBIAL');
    expect(component.activePrescriptionMeta().copiesCount).toBe(2);
    expect(component.calculatedValidUntil()).toBeTruthy();
    expect(component.itemsFormArray.length).toBe(1);
  });

  it('CA-06: should detect mixed classes, open split modal, and invoke splitPrescription', () => {
    const splitSpy = vi.spyOn(documentsService, 'splitPrescription').mockReturnValue(of([
      { ...mockDoc, id: 'rx-1', prescriptionType: 'SIMPLE', splitGroupId: 'grp-1' },
      { ...mockDoc, id: 'rx-2', prescriptionType: 'SPECIAL_CONTROL_C1', splitGroupId: 'grp-1' }
    ]));

    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;
    const splitEmitSpy = vi.spyOn(component.splitSaved, 'emit');

    component.onHeroMedicineSelected({
      id: 'med-par',
      name: 'PARACETAMOL',
      controlType: 'SIMPLE'
    });
    expect(component.pendingSplitProposal()).toBeNull();

    component.onHeroMedicineSelected({
      id: 'med-sert',
      name: 'CLORIDRATO DE SERTRALINA',
      presentation: '50 mg Comprimido',
      controlType: 'CONTROLLED_C1',
      anvisaList: 'C1'
    });

    const proposal = component.pendingSplitProposal();
    expect(proposal).not.toBeNull();
    expect(proposal!.groups.length).toBe(2);
    expect(proposal!.groups.map((g) => g.prescriptionType)).toEqual(['SIMPLE', 'SPECIAL_CONTROL_C1']);

    component.confirmSplitPrescription();
    expect(splitSpy).toHaveBeenCalled();
    expect(splitEmitSpy).toHaveBeenCalledWith(expect.arrayContaining([
      expect.objectContaining({ id: 'rx-1', splitGroupId: 'grp-1' })
    ]));
  });

  it('CA-05: should offer split modal when exceeding maxItems=1 in NOTIFICATION_A', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;

    component.selectPrescriptionType('NOTIFICATION_A', true);
    component.onHeroMedicineSelected({
      id: 'med-a1',
      name: 'SULFATO DE MORFINA',
      controlType: 'LIST_A',
      anvisaList: 'A1'
    });
    expect(component.itemsFormArray.length).toBe(1);

    component.onHeroMedicineSelected({
      id: 'med-a3',
      name: 'METILFENIDATO',
      controlType: 'LIST_A',
      anvisaList: 'A3'
    });
    expect(component.pendingSplitProposal()).not.toBeNull();
    expect(component.pendingSplitProposal()!.groups.length).toBe(2);
  });

  it('CA-02 & RN-07b: should detect missing sex for ANTIMICROBIAL, fix inline via updateRegulatoryProfile and preserve items', async () => {
    vi.spyOn(clinicalService, 'listAllergies').mockReturnValue(of([]));
    vi.spyOn(documentsService, 'listByPatient').mockReturnValue(of([]));
    vi.spyOn(patientsService, 'getById').mockReturnValue(of({
      id: 'pat-9',
      clinicId: 'clinic-1',
      name: 'Lucas Ferreira',
      dob: '1994-03-10',
      sex: null,
      active: true,
      version: 1,
      createdAt: '2026-01-01T00:00:00Z'
    }));
    const regSpy = vi.spyOn(patientsService, 'updateRegulatoryProfile').mockReturnValue(of({
      id: 'pat-9',
      clinicId: 'clinic-1',
      name: 'Lucas Ferreira',
      dob: '1994-03-10',
      sex: 'MALE',
      active: true,
      version: 2,
      createdAt: '2026-01-01T00:00:00Z'
    }));

    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('patientId', 'pat-9');
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.onHeroMedicineSelected({
      id: 'med-amox',
      name: 'AMOXICILINA',
      controlType: 'ANTIMICROBIAL'
    });

    expect(component.missingRegulatoryRequirements()).toEqual(['sex']);

    await component.confirmComplete();
    expect(component.showInlinePatientFix()).toBe(true);
    expect(component.itemsFormArray.length).toBe(1);

    component.inlineFixSex = 'MALE';
    component.saveInlinePatientFix();
    expect(regSpy).toHaveBeenCalledWith('pat-9', expect.objectContaining({ sex: 'MALE' }));
    expect(component.missingRegulatoryRequirements()).toEqual([]);
    expect(component.showInlinePatientFix()).toBe(false);
    expect(component.itemsFormArray.length).toBe(1);
  });

  it('CA-07: should block SPECIAL_RETINOID_C2 completion without notificationNumber or consentTermAcknowledged', async () => {
    vi.spyOn(clinicalService, 'listAllergies').mockReturnValue(of([]));
    vi.spyOn(documentsService, 'listByPatient').mockReturnValue(of([]));
    vi.spyOn(patientsService, 'getById').mockReturnValue(of({
      id: 'pat-c2',
      clinicId: 'clinic-1',
      name: 'Mariana Oliveira',
      dob: '2000-07-03',
      sex: 'FEMALE',
      address: { street: 'Rua A', city: 'São Paulo', state: 'SP' },
      active: true,
      version: 1,
      createdAt: '2026-01-01T00:00:00Z'
    }));

    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('patientId', 'pat-c2');
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const toastSpy = vi.spyOn(toastService, 'show');
    const confirmSpy = vi.spyOn(dialogService, 'confirm').mockResolvedValue(false);

    component.selectPrescriptionType('SPECIAL_RETINOID_C2', true);
    component.addItem({ name: 'ISOTRETINOÍNA', presentation: '20 mg' });

    await component.confirmComplete();
    expect(toastSpy).toHaveBeenCalledWith('Informe o número da notificação (talonário oficial) antes de concluir.');
    expect(confirmSpy).not.toHaveBeenCalled();

    component.docForm.patchValue({ notificationNumber: 'C2-2026-001', consentTermAcknowledged: false });
    await component.confirmComplete();
    expect(toastSpy).toHaveBeenCalledWith('Confirme o Termo de Conhecimento de Risco e Consentimento (Lista C2) para concluir.');
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it('IMP-03: should configure ATTENDANCE_DECLARATION, validate coherent times and strip CID', async () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;

    component.selectDocumentType('ATTENDANCE_DECLARATION');
    component.docForm.patchValue({ cidCode: 'J06', showCidOnPrint: true, companionName: 'Carlos Lima' });
    component.applyAttendancePreset('14:00', '13:00');

    expect(component.docForm.value.text).toContain('Carlos Lima');
    const toastSpy = vi.spyOn(toastService, 'show');
    await component.confirmComplete();
    expect(toastSpy).toHaveBeenCalledWith('O horário de saída não pode ser anterior ao horário de entrada.');

    component.applyAttendancePreset('14:00', '15:30');
    expect(component.docForm.value.arrivalTime).toBe('14:00');
    expect(component.docForm.value.departureTime).toBe('15:30');
  });

  it('IMP-03: should import encounter summary into REFERRAL and validate targetSpecialty', async () => {
    const getEncSpy = vi.spyOn(clinicalService, 'getEncounterById').mockReturnValue(of({
      id: 'enc-1',
      patientId: 'pat-1',
      patientName: 'Maria Silva',
      doctorId: 'doc-1',
      doctorName: 'Dra. Helena',
      unitId: 'unit-1',
      unitName: 'Centro',
      status: 'DRAFT',
      startedAt: '2026-11-24T10:00:00Z',
      content: {
        chief: 'Dor torácica aos esforços',
        diagnosis: 'Angina estável a esclarecer',
        plan: 'Solicitado ECG e avaliação especializada',
        vitals: { pressure: '130/80', heartRate: '78' }
      }
    } as any));

    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;

    component.selectDocumentType('REFERRAL');
    component.pullEncounterSummaryToReferral();
    expect(getEncSpy).toHaveBeenCalledWith('enc-1');
    expect(component.docForm.value.text).toContain('Dor torácica aos esforços');
    expect(component.docForm.value.text).toContain('PA 130/80');

    const toastSpy = vi.spyOn(toastService, 'show');
    await component.confirmComplete();
    expect(toastSpy).toHaveBeenCalledWith('Informe a especialidade ou serviço de destino.');
  });

  it('IMP-03: should apply MEDICAL_REPORT template and enforce patientAcceptedTerm on CONSENT_TERM', async () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    const component = fixture.componentInstance;
    const toastSpy = vi.spyOn(toastService, 'show');

    component.selectDocumentType('MEDICAL_REPORT');
    component.applyMedicalReportTemplate('INSS');
    expect(component.docForm.value.reportPurpose).toBe('Perícia Médica / INSS');
    expect(component.docForm.value.text).toContain('Quadro clínico atual');

    component.selectDocumentType('CONSENT_TERM');
    component.applyConsentTemplate('TELE');
    expect(component.docForm.value.title).toContain('Teleconsulta');
    expect(component.docForm.value.patientAcceptedTerm).toBe(false);

    await component.confirmComplete();
    expect(toastSpy).toHaveBeenCalledWith('Confirme o esclarecimento e aceite do paciente/responsável.');
  });

  it('IMP-10: should apply exam package without duplicating items and render live A4 preview', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.selectDocumentType('EXAMS');
    const pkg = component.examPackages[0]; // Check-up Metabólico
    component.applyExamPackage(pkg);
    fixture.detectChanges();

    expect(component.validExamItems().length).toBe(pkg.items.length);
    expect(component.docForm.value.justification).toContain('metabólico');

    const previewPanel = fixture.nativeElement.querySelector('#doc-live-preview-panel') as HTMLElement;
    expect(previewPanel).toBeTruthy();
    expect(previewPanel.textContent).toContain('Hemograma Completo');
    expect(previewPanel.textContent).toContain('Glicemia em Jejum');

    // Não deve duplicar item já existente
    const countBefore = component.validExamItems().length;
    component.appendQuickExam('Hemograma Completo');
    expect(component.validExamItems().length).toBe(countBefore);
  });

  it('IMP-10: should apply certificate days preset and reflect CID confidentiality in live A4 preview', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.selectDocumentType('CERTIFICATE');
    component.applyCertificateDaysPreset(3);
    component.onCidSelected({ code: 'J06.9', description: 'Infecção aguda das vias aéreas superiores' });
    fixture.detectChanges();

    expect(component.docForm.value.days).toBe(3);
    expect(component.docForm.value.text).toContain('3 dia(s)');

    const previewPanel = fixture.nativeElement.querySelector('#doc-live-preview-panel') as HTMLElement;
    expect(previewPanel.textContent).toContain('oculto na impressão');

    component.docForm.patchValue({ showCidOnPrint: true });
    fixture.detectChanges();
    expect(previewPanel.textContent).toContain('J06.9');
  });

  it('IMP-10: should update live A4 preview in real time for REFERRAL and ATTENDANCE_DECLARATION', () => {
    const fixture = TestBed.createComponent(DocumentEditorComponent);
    fixture.componentRef.setInput('encounterId', 'enc-1');
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.selectDocumentType('REFERRAL');
    component.docForm.patchValue({
      targetSpecialty: 'Cardiologia',
      referralUrgency: 'PRIORITARIO',
      text: 'Paciente com palpitações.'
    });
    fixture.detectChanges();

    const previewPanel = fixture.nativeElement.querySelector('#doc-live-preview-panel') as HTMLElement;
    expect(previewPanel.textContent).toContain('Cardiologia');
    expect(previewPanel.textContent).toContain('Prioritário / Breve');

    component.selectDocumentType('ATTENDANCE_DECLARATION');
    component.applyAttendancePreset('08:30', '10:15');
    fixture.detectChanges();
    expect(previewPanel.textContent).toContain('08:30 às 10:15');
  });
});
