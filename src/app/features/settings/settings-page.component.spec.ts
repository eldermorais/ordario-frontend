import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { SettingsPageComponent } from './settings-page.component';
import { SettingsService } from './services/settings.service';
import { ClinicContextService } from '../../core/context/clinic-context.service';
import { ToastService } from '../../core/services/toast.service';
import { DialogService } from '../../core/services/dialog.service';
import { ClinicResponseDto, UnitResponseDto } from '../../models/clinic.models';
import { ProfessionalResponseDto, ProcedureDto, SpecialtyDto } from '../../models/catalog.models';
import { UserResponseDto } from '../../models/auth.models';

describe('SettingsPageComponent', () => {
  let mockSettingsService: Partial<SettingsService>;
  let mockToast: Partial<ToastService>;
  let mockDialog: Partial<DialogService>;
  let mockClinicContext: Partial<ClinicContextService>;

  const mockClinic: ClinicResponseDto = {
    id: 'c-1',
    name: 'Clínica Vida Ativa',
    tradeName: 'Vida Ativa Medicina e Saúde LTDA',
    cnpj: '12.345.678/0001-90',
    phone: '(83) 3333-0000',
    email: 'contato@vidativa.com.br',
    version: 1
  };

  const mockUnits: UnitResponseDto[] = [
    {
      id: 'u-1',
      clinicId: 'c-1',
      name: 'Unidade Centro',
      code: 'CENTRO',
      timeZone: 'America/Sao_Paulo',
      active: true,
      phone: '(83) 3333-1111',
      address: { city: 'João Pessoa', state: 'PB' },
      version: 1
    },
    {
      id: 'u-2',
      clinicId: 'c-1',
      name: 'Unidade Sul',
      code: 'SUL',
      timeZone: 'America/Sao_Paulo',
      active: false,
      version: 1
    }
  ];

  const mockProfessionals: ProfessionalResponseDto[] = [
    {
      id: 'doc-1',
      clinicId: 'c-1',
      name: 'Dra. Ana Silva',
      professionalCouncil: 'CRM',
      registrationNumber: '12345-PB',
      color: 'blue',
      initials: 'AS',
      specialtyId: 'spec-1',
      specialtyName: 'Cardiologia',
      active: true,
      version: 1
    }
  ];

  const mockProcedures: ProcedureDto[] = [
    {
      id: 'p-1',
      name: 'Consulta Cardiológica',
      code: 'CONS-CARD',
      defaultDurationMinutes: 30,
      priceCents: 25000,
      active: true
    }
  ];

  const mockSpecialties: SpecialtyDto[] = [
    {
      id: 'spec-1',
      name: 'Cardiologia',
      code: 'CARDIO',
      description: 'Saúde cardiovascular'
    }
  ];

  const mockUsers: UserResponseDto[] = [
    {
      id: 'usr-1',
      name: 'Carlos Administrador',
      email: 'admin@vidativa.com.br',
      role: 'ADMIN',
      active: true,
      assignedUnitIds: []
    },
    {
      id: 'usr-2',
      name: 'Maria Recepcionista',
      email: 'maria@vidativa.com.br',
      role: 'RECEPTIONIST',
      active: true,
      assignedUnitIds: ['u-1']
    }
  ];

  beforeEach(async () => {
    mockSettingsService = {
      getClinic: vi.fn().mockReturnValue(of(mockClinic)),
      updateClinic: vi.fn().mockReturnValue(of(mockClinic)),
      listUnits: vi.fn().mockReturnValue(of(mockUnits)),
      createUnit: vi.fn().mockReturnValue(of(mockUnits[0])),
      updateUnit: vi.fn().mockReturnValue(of(mockUnits[0])),
      toggleUnitActive: vi.fn().mockReturnValue(of({ ...mockUnits[0], active: false })),
      listProfessionals: vi.fn().mockReturnValue(of(mockProfessionals)),
      toggleProfessionalActive: vi.fn().mockReturnValue(of({ ...mockProfessionals[0], active: false })),
      listProcedures: vi.fn().mockReturnValue(of(mockProcedures)),
      listSpecialties: vi.fn().mockReturnValue(of(mockSpecialties)),
      listUsers: vi.fn().mockReturnValue(of(mockUsers)),
      createUser: vi.fn().mockReturnValue(of(mockUsers[1])),
      updateUser: vi.fn().mockReturnValue(of(mockUsers[1])),
      setStatus: vi.fn().mockReturnValue(of({ ...mockUsers[1], active: false })),
      resetPassword: vi.fn().mockReturnValue(of(undefined))
    };

    mockToast = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn()
    };

    mockDialog = {
      confirm: vi.fn().mockResolvedValue(true),
      prompt: vi.fn().mockResolvedValue('novaSenha123')
    };

    mockClinicContext = {
      currentClinic: vi.fn().mockReturnValue({ id: 'c-1', name: 'Clínica Vida Ativa' })
    };

    await TestBed.configureTestingModule({
      imports: [SettingsPageComponent],
      providers: [
        provideRouter([]),
        { provide: SettingsService, useValue: mockSettingsService },
        { provide: ToastService, useValue: mockToast },
        { provide: DialogService, useValue: mockDialog },
        { provide: ClinicContextService, useValue: mockClinicContext },
        {
          provide: ActivatedRoute,
          useValue: {
            queryParams: of({})
          }
        }
      ]
    }).compileComponents();
  });

  it('should create the SettingsPageComponent and load initial data', () => {
    const fixture = TestBed.createComponent(SettingsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component).toBeTruthy();
    expect(component.activeTab()).toBe('clinic');
    expect(component.clinicData()?.name).toBe('Clínica Vida Ativa');
    expect(component.units().length).toBe(2);
    expect(component.professionals().length).toBe(1);
    expect(component.procedures().length).toBe(1);
    expect(component.users().length).toBe(2);
  });

  it('should switch tabs properly', () => {
    const fixture = TestBed.createComponent(SettingsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.setTab('units');
    expect(component.activeTab()).toBe('units');

    component.setTab('professionals');
    expect(component.activeTab()).toBe('professionals');

    component.setTab('procedures');
    expect(component.activeTab()).toBe('procedures');

    component.setTab('users');
    expect(component.activeTab()).toBe('users');
  });

  it('should filter units by search query and status', () => {
    const fixture = TestBed.createComponent(SettingsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.filteredUnits().length).toBe(2);

    component.searchUnitQuery.set('Centro');
    expect(component.filteredUnits().length).toBe(1);
    expect(component.filteredUnits()[0].code).toBe('CENTRO');

    component.searchUnitQuery.set('');
    component.unitStatusFilter.set('INACTIVE');
    expect(component.filteredUnits().length).toBe(1);
    expect(component.filteredUnits()[0].code).toBe('SUL');
  });

  it('should filter professionals by query', () => {
    const fixture = TestBed.createComponent(SettingsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.filteredProfessionals().length).toBe(1);

    component.searchDoctorQuery.set('Cardio');
    expect(component.filteredProfessionals().length).toBe(1);

    component.searchDoctorQuery.set('Inexistente');
    expect(component.filteredProfessionals().length).toBe(0);
  });

  it('should filter users by search query', () => {
    const fixture = TestBed.createComponent(SettingsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.filteredUsers().length).toBe(2);

    component.searchUserQuery.set('Maria');
    expect(component.filteredUsers().length).toBe(1);
    expect(component.filteredUsers()[0].name).toBe('Maria Recepcionista');
  });

  it('should open and close clinic edit drawer and save clinic', () => {
    const fixture = TestBed.createComponent(SettingsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.openEditClinicDrawer();
    expect(component.isClinicDrawerOpen()).toBe(true);
    expect(component.clinicForm.name).toBe('Clínica Vida Ativa');

    component.clinicForm.name = 'Clínica Renovada';
    component.saveClinic();

    expect(mockSettingsService.updateClinic).toHaveBeenCalled();
    expect(mockToast.success).toHaveBeenCalledWith('Dados da clínica atualizados com sucesso!');
    expect(component.isClinicDrawerOpen()).toBe(false);
  });

  it('should open create unit drawer and save new unit', () => {
    const fixture = TestBed.createComponent(SettingsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.openCreateUnitDrawer();
    expect(component.isUnitDrawerOpen()).toBe(true);
    expect(component.editingUnitId()).toBeNull();

    component.unitForm.name = 'Unidade Leste';
    component.unitForm.code = 'LESTE';
    component.saveUnit();

    expect(mockSettingsService.createUnit).toHaveBeenCalled();
    expect(mockToast.success).toHaveBeenCalledWith('Unidade criada com sucesso!');
    expect(component.isUnitDrawerOpen()).toBe(false);
  });

  it('should toggle unit active status with dialog confirmation', async () => {
    const fixture = TestBed.createComponent(SettingsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const unit = mockUnits[0];
    component.toggleUnitStatus(unit);

    expect(mockDialog.confirm).toHaveBeenCalled();
    // Resolvendo a Promise
    await Promise.resolve();
    expect(mockSettingsService.toggleUnitActive).toHaveBeenCalledWith('u-1');
  });

  it('should toggle doctor active status with dialog confirmation', async () => {
    const fixture = TestBed.createComponent(SettingsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const doctor = mockProfessionals[0];
    component.toggleDoctorStatus(doctor);

    expect(mockDialog.confirm).toHaveBeenCalled();
    await Promise.resolve();
    expect(mockSettingsService.toggleProfessionalActive).toHaveBeenCalledWith('doc-1');
  });

  it('should toggle user status with dialog confirmation', async () => {
    const fixture = TestBed.createComponent(SettingsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const user = mockUsers[1];
    component.toggleUserStatus(user);

    expect(mockDialog.confirm).toHaveBeenCalled();
    await Promise.resolve();
    expect(mockSettingsService.setStatus).toHaveBeenCalledWith('usr-2', false);
  });

  it('should open modal and reset user password', () => {
    const fixture = TestBed.createComponent(SettingsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const user = mockUsers[1];
    component.openResetPasswordModal(user);

    expect(component.userToResetPassword()).toEqual(user);
    component.newPasswordInput = 'novaSenha123';
    component.confirmPasswordReset();

    expect(mockSettingsService.resetPassword).toHaveBeenCalledWith('usr-2', 'novaSenha123');
    expect(mockToast.success).toHaveBeenCalledWith(
      expect.stringContaining('redefinida com sucesso')
    );
    expect(component.userToResetPassword()).toBeNull();
  });
});
