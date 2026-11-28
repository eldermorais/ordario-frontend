import { Component, effect, inject, input, output, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { DrawerComponent } from '../../../shared/components/drawer/drawer.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { PatientsService } from '../services/patients.service';
import { CepLookupService } from '../../../core/services/cep-lookup.service';
import { PatientRequestDto, PatientResponseDto, PatientSex, PatientSummaryDto } from '../../../models/patient.models';
import { cpfValidator } from '../../../shared/validators/cpf.validator';
import { ToastService } from '../../../core/services/toast.service';
import { DialogService } from '../../../core/services/dialog.service';
import { formatLocalDate } from '../../../shared/utils/date-utils';

@Component({
  selector: 'app-patient-form-drawer',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DrawerComponent, IconComponent],
  template: `
    <app-drawer
      [isOpen]="isOpen()"
      [title]="patient() ? 'Editar Paciente' : 'Novo Paciente'"
      kicker="CADASTRO ADMINISTRATIVO"
      width="680px"
      (closed)="attemptClose()"
    >
      <form [formGroup]="patientForm" (ngSubmit)="onSubmit()" class="panel-form" novalidate>
        <div class="panel-body">
          <p class="form-intro" style="color: var(--muted); font-size: 13px; margin-bottom: 20px;">
            Campos com <span class="required" style="color: #ad3d3d;">*</span> são obrigatórios.
          </p>

          @if (errorMessage()) {
            <div class="form-error" role="alert" style="margin-bottom: 16px;">
              {{ errorMessage() }}
            </div>
          }

          <!-- Alerta de Duplicidade -->
          @if (duplicates().length > 0 && !ignoreDuplicate()) {
            <div class="duplicate-warning" role="alert" style="margin-bottom: 20px; padding: 16px; background: #fff8e6; border: 1px solid #fae29f; border-radius: var(--radius);">
              <strong style="color: #8a5a00;">Possível cadastro duplicado</strong>
              <p style="margin: 6px 0 10px; font-size: 13px;">
                Já existe paciente com o mesmo nome e data de nascimento. Revise antes de continuar:
              </p>
              <ul style="margin: 0 0 12px; padding-left: 20px; font-size: 13px;">
                @for (dup of duplicates(); track dup.id) {
                  <li>
                    <strong>{{ dup.name }}</strong> · Nasc: {{ dup.dob | date:'dd/MM/yyyy' }} · {{ dup.active ? 'Ativo' : 'Inativo' }}
                  </li>
                }
              </ul>
              <label class="check-field" style="display: flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer;">
                <input
                  type="checkbox"
                  [checked]="ignoreDuplicate()"
                  (change)="ignoreDuplicate.set(!ignoreDuplicate())"
                />
                <span>Revisei e desejo manter um cadastro separado.</span>
              </label>
            </div>
          }

          <!-- 1. Identificação -->
          <fieldset class="patient-fieldset" style="border: 1px solid var(--line); border-radius: var(--radius); padding: 16px; margin-bottom: 20px;">
            <legend style="padding: 0 8px; font-weight: 600; font-size: 14px; color: var(--ink);">Identificação</legend>

            <label class="field" for="patient-name">
              Nome completo *
              <input
                id="patient-name"
                type="text"
                formControlName="name"
                placeholder="Nome do paciente"
                autocomplete="off"
                maxlength="120"
                [attr.aria-invalid]="isInvalid('name')"
              />
              @if (isInvalid('name')) {
                <span class="field-error">Nome completo é obrigatório.</span>
              }
            </label>

            <label class="field" for="patient-social-name">
              Nome social (opcional)
              <input
                id="patient-social-name"
                type="text"
                formControlName="socialName"
                placeholder="Como a pessoa prefere ser chamada"
                maxlength="120"
              />
            </label>

            <div class="form-row">
              <label class="field" for="patient-dob">
                Data de nascimento *
                <input
                  id="patient-dob"
                  type="date"
                  formControlName="dob"
                  [max]="todayIso"
                  [attr.aria-invalid]="isInvalid('dob')"
                />
                @if (isInvalid('dob')) {
                  <span class="field-error">
                    {{ patientForm.get('dob')?.hasError('futureDate') ? 'Data de nascimento não pode ser futura.' : 'Data de nascimento é obrigatória.' }}
                  </span>
                }
              </label>

              <label class="field" for="patient-cpf">
                CPF (opcional)
                <input
                  id="patient-cpf"
                  type="text"
                  formControlName="cpf"
                  placeholder="000.000.000-00"
                  maxlength="14"
                  (blur)="onCpfBlur()"
                  [attr.aria-invalid]="isInvalid('cpf')"
                />
                @if (isInvalid('cpf')) {
                  <span class="field-error">CPF inválido.</span>
                }
              </label>
            </div>

            <label class="field" for="patient-sex">
              Sexo cadastral (exigido para antimicrobianos)
              <select id="patient-sex" formControlName="sex">
                <option value="">Não selecionado</option>
                <option value="FEMALE">Feminino</option>
                <option value="MALE">Masculino</option>
                <option value="OTHER">Outro</option>
                <option value="NOT_INFORMED">Não informado</option>
              </select>
            </label>
          </fieldset>

          <!-- 2. Contato -->
          <fieldset class="patient-fieldset" style="border: 1px solid var(--line); border-radius: var(--radius); padding: 16px; margin-bottom: 20px;">
            <legend style="padding: 0 8px; font-weight: 600; font-size: 14px; color: var(--ink);">Contato</legend>

            <div class="form-row">
              <label class="field" for="patient-phone">
                Telefone principal
                <input
                  id="patient-phone"
                  type="tel"
                  formControlName="phone"
                  placeholder="(00) 00000-0000"
                  maxlength="16"
                  (blur)="onPhoneBlur('phone')"
                />
              </label>

              <label class="field" for="patient-alt-phone">
                Telefone alternativo
                <input
                  id="patient-alt-phone"
                  type="tel"
                  formControlName="alternatePhone"
                  placeholder="(00) 00000-0000"
                  maxlength="16"
                  (blur)="onPhoneBlur('alternatePhone')"
                />
              </label>
            </div>

            <label class="field" for="patient-email">
              E-mail (opcional)
              <input
                id="patient-email"
                type="email"
                formControlName="email"
                placeholder="nome@exemplo.com"
                maxlength="150"
                [attr.aria-invalid]="isInvalid('email')"
              />
              @if (isInvalid('email')) {
                <span class="field-error">Informe um e-mail válido.</span>
              }
            </label>

            <div class="form-row">
              <label class="field" for="patient-contact-pref">
                Preferência de contato
                <select id="patient-contact-pref" formControlName="contactPreference">
                  <option value="PHONE">Telefone</option>
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="EMAIL">E-mail</option>
                  <option value="NONE">Sem preferência</option>
                </select>
              </label>

              <label class="field" for="patient-phone-owner">
                Telefone principal pertence a
                <select id="patient-phone-owner" formControlName="phoneOwner">
                  <option value="PATIENT">Paciente</option>
                  <option value="GUARDIAN">Responsável</option>
                </select>
              </label>
            </div>

            <label class="check-field" style="display: flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer; margin-top: 8px;">
              <input type="checkbox" formControlName="whatsappConsent" />
              <span>Autoriza receber comunicações pelo WhatsApp</span>
            </label>
          </fieldset>

          <!-- 3. Responsável Legal -->
          <fieldset class="patient-fieldset" style="border: 1px solid var(--line); border-radius: var(--radius); padding: 16px; margin-bottom: 20px;">
            <legend style="padding: 0 8px; font-weight: 600; font-size: 14px; color: var(--ink);">Responsável</legend>

            <label class="check-field" style="display: flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer; margin-bottom: 12px;">
              <input type="checkbox" formControlName="hasGuardian" (change)="onHasGuardianChange()" />
              <strong>Adicionar responsável</strong>
            </label>

            @if (patientForm.get('hasGuardian')?.value) {
              <div formGroupName="guardian">
                <label class="field" for="guardian-name">
                  Nome do responsável *
                  <input
                    id="guardian-name"
                    type="text"
                    formControlName="name"
                    placeholder="Nome completo do responsável"
                    maxlength="120"
                  />
                </label>

                <div class="form-row">
                  <label class="field" for="guardian-rel">
                    Vínculo *
                    <input
                      id="guardian-rel"
                      type="text"
                      formControlName="relationship"
                      placeholder="Ex: mãe, pai, tutor"
                      maxlength="60"
                    />
                  </label>

                  <label class="field" for="guardian-phone">
                    Telefone do responsável *
                    <input
                      id="guardian-phone"
                      type="tel"
                      formControlName="phone"
                      placeholder="(00) 00000-0000"
                      maxlength="16"
                    />
                  </label>
                </div>
              </div>
            }
          </fieldset>

          <!-- 4. Endereço (opcional) -->
          <fieldset class="patient-fieldset" style="border: 1px solid var(--line); border-radius: var(--radius); padding: 16px; margin-bottom: 20px;">
            <legend style="padding: 0 8px; font-weight: 600; font-size: 14px; color: var(--ink);">Endereço <small style="font-weight: normal; color: var(--muted);">(opcional)</small></legend>

            <div formGroupName="address">
              <div class="form-row">
                <label class="field" for="addr-cep">
                  CEP
                  <div style="display: flex; gap: 8px; align-items: stretch; margin-top: 9px;">
                    <input
                      id="addr-cep"
                      type="text"
                      formControlName="postalCode"
                      placeholder="00000-000"
                      maxlength="9"
                      style="margin-top: 0; flex: 1; min-width: 0;"
                      (blur)="onCepBlur()"
                    />
                    <button
                      type="button"
                      id="btn-lookup-cep"
                      class="button compact"
                      [disabled]="isLookingUpCep()"
                      (click)="lookupCep()"
                      style="white-space: nowrap;"
                    >
                      {{ isLookingUpCep() ? 'Buscando...' : 'Buscar CEP' }}
                    </button>
                  </div>
                </label>

                <label class="field" for="addr-neighborhood">
                  Bairro
                  <input id="addr-neighborhood" type="text" formControlName="neighborhood" maxlength="100" />
                </label>
              </div>

              <label class="field" for="addr-street">
                Logradouro
                <input id="addr-street" type="text" formControlName="street" placeholder="Rua, Avenida..." maxlength="150" />
              </label>

              <div class="form-row">
                <label class="field" for="addr-number" style="max-width: 120px;">
                  Número
                  <input id="addr-number" type="text" formControlName="number" maxlength="20" />
                </label>

                <label class="field" for="addr-comp">
                  Complemento
                  <input id="addr-comp" type="text" formControlName="complement" placeholder="Apto, Bloco..." maxlength="100" />
                </label>
              </div>

              <div class="form-row">
                <label class="field" for="addr-city">
                  Cidade
                  <input id="addr-city" type="text" formControlName="city" maxlength="100" />
                </label>

                <label class="field" for="addr-state" style="max-width: 100px;">
                  UF
                  <input id="addr-state" type="text" formControlName="state" placeholder="SP" maxlength="2" />
                </label>
              </div>
            </div>
          </fieldset>

          <!-- 5. Convênio (opcional) -->
          <fieldset class="patient-fieldset" style="border: 1px solid var(--line); border-radius: var(--radius); padding: 16px; margin-bottom: 20px;">
            <legend style="padding: 0 8px; font-weight: 600; font-size: 14px; color: var(--ink);">Convênio <small style="font-weight: normal; color: var(--muted);">(opcional)</small></legend>

            <div formGroupName="insurance">
              <div class="form-row">
                <label class="field" for="ins-name">
                  Convênio
                  <input id="ins-name" type="text" formControlName="insuranceName" placeholder="Ex: Unimed, Bradesco" maxlength="100" />
                </label>

                <label class="field" for="ins-plan">
                  Plano
                  <input id="ins-plan" type="text" formControlName="planName" maxlength="100" />
                </label>
              </div>

              <div class="form-row">
                <label class="field" for="ins-card">
                  Carteirinha
                  <input id="ins-card" type="text" formControlName="memberNumber" maxlength="60" />
                </label>

                <label class="field" for="ins-expiry">
                  Validade
                  <input id="ins-expiry" type="date" formControlName="insuranceExpiry" />
                </label>
              </div>
            </div>
          </fieldset>

          <!-- 6. Informações Complementares -->
          <fieldset class="patient-fieldset" style="border: 1px solid var(--line); border-radius: var(--radius); padding: 16px; margin-bottom: 20px;">
            <legend style="padding: 0 8px; font-weight: 600; font-size: 14px; color: var(--ink);">Informações complementares</legend>

            <label class="field" for="patient-notes">
              Observações administrativas
              <textarea
                id="patient-notes"
                formControlName="notes"
                rows="3"
                maxlength="1000"
                placeholder="Ex: prefere contato no período da tarde."
              ></textarea>
            </label>
            <small class="field-hint" style="color: var(--muted); font-size: 12px;">
              Não inclua diagnósticos, alergias ou informações de prontuário.
            </small>
          </fieldset>
        </div>

        <div class="panel-footer" style="flex-wrap: wrap; justify-content: stretch;">
          <button type="button" class="button" style="flex: 1 1 120px;" (click)="attemptClose()">
            Cancelar
          </button>
          @if (!patient()) {
            <button
              type="button"
              id="btn-save-and-schedule"
              class="button"
              style="flex: 1 1 160px;"
              [disabled]="patientForm.invalid || isSubmitting()"
              (click)="onSubmit(true)"
            >
              <app-icon name="calendar" [size]="16" />
              Salvar e Agendar
            </button>
          }
          <button
            type="submit"
            class="button primary"
            style="flex: 1 1 180px;"
            [disabled]="patientForm.invalid || isSubmitting()"
          >
            @if (isSubmitting()) {
              Salvando...
            } @else {
              <app-icon name="check" [size]="16" />
              {{ patient() ? 'Salvar alterações' : 'Cadastrar paciente' }}
            }
          </button>
        </div>
      </form>
    </app-drawer>
  `
})
export class PatientFormDrawerComponent {
  private readonly patientsService = inject(PatientsService);
  private readonly cepLookup = inject(CepLookupService, { optional: true });
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);

  readonly isOpen = input<boolean>(false);
  readonly patient = input<PatientResponseDto | null>(null);

  readonly saved = output<PatientResponseDto>();
  readonly savedAndSchedule = output<PatientResponseDto>();
  readonly closed = output<void>();

  readonly isSubmitting = signal<boolean>(false);
  readonly isLookingUpCep = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly duplicates = signal<PatientSummaryDto[]>([]);
  readonly ignoreDuplicate = signal<boolean>(false);
  private pendingScheduleAfterSave = false;

  readonly todayIso = formatLocalDate();

  private static pastOrPresentValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = control.value;
      if (!value || typeof value !== 'string') return null;
      return value > formatLocalDate() ? { futureDate: true } : null;
    };
  }

  readonly patientForm = new FormGroup({
    name: new FormControl('', [Validators.required, Validators.maxLength(120)]),
    socialName: new FormControl('', [Validators.maxLength(120)]),
    cpf: new FormControl('', [cpfValidator()]),
    dob: new FormControl('', [Validators.required, PatientFormDrawerComponent.pastOrPresentValidator()]),
    sex: new FormControl<PatientSex | ''>(''),
    phone: new FormControl(''),
    alternatePhone: new FormControl(''),
    phoneOwner: new FormControl<'PATIENT' | 'GUARDIAN'>('PATIENT'),
    email: new FormControl('', [Validators.email, Validators.maxLength(150)]),
    contactPreference: new FormControl('PHONE'),
    whatsappConsent: new FormControl(false),
    hasGuardian: new FormControl(false),
    guardian: new FormGroup({
      name: new FormControl(''),
      relationship: new FormControl(''),
      phone: new FormControl('')
    }),
    address: new FormGroup({
      postalCode: new FormControl(''),
      neighborhood: new FormControl(''),
      street: new FormControl(''),
      number: new FormControl(''),
      complement: new FormControl(''),
      city: new FormControl(''),
      state: new FormControl('')
    }),
    insurance: new FormGroup({
      insuranceName: new FormControl(''),
      planName: new FormControl(''),
      memberNumber: new FormControl(''),
      insuranceExpiry: new FormControl('')
    }),
    notes: new FormControl('', [Validators.maxLength(1000)])
  });

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        const p = this.patient();
        if (p) {
          this.patientForm.patchValue({
            name: p.name,
            socialName: p.socialName || '',
            cpf: p.cpf || '',
            dob: p.dob,
            sex: p.sex || '',
            phone: p.phone || '',
            alternatePhone: p.alternatePhone || '',
            phoneOwner: p.phoneOwner || 'PATIENT',
            email: p.email || '',
            contactPreference: p.contactPreference || 'PHONE',
            whatsappConsent: !!p.whatsappConsent,
            hasGuardian: !!p.hasGuardian,
            guardian: {
              name: p.guardian?.name || p.legalGuardianName || '',
              relationship: p.guardian?.relationship || '',
              phone: p.guardian?.phone || ''
            },
            address: {
              postalCode: p.address?.postalCode || p.address?.zipCode || '',
              neighborhood: p.address?.neighborhood || '',
              street: p.address?.street || '',
              number: p.address?.number || '',
              complement: p.address?.complement || '',
              city: p.address?.city || '',
              state: p.address?.state || ''
            },
            insurance: {
              insuranceName: p.insurance?.insuranceName || p.healthInsurance || '',
              planName: p.insurance?.planName || '',
              memberNumber: p.insurance?.memberNumber || p.insuranceCardNumber || '',
              insuranceExpiry: p.insurance?.insuranceExpiry || ''
            },
            notes: p.notes || p.administrativeNotes || ''
          });
        } else {
          this.patientForm.reset({
            sex: '',
            phoneOwner: 'PATIENT',
            contactPreference: 'PHONE',
            whatsappConsent: false,
            hasGuardian: false
          });
        }
        this.onHasGuardianChange();
        this.duplicates.set([]);
        this.ignoreDuplicate.set(false);
        this.errorMessage.set(null);
        this.pendingScheduleAfterSave = false;
      }
    });
  }

  isInvalid(controlName: string): boolean {
    const ctrl = this.patientForm.get(controlName);
    return !!(ctrl && ctrl.invalid && (ctrl.dirty || ctrl.touched));
  }

  onHasGuardianChange(): void {
    const has = this.patientForm.get('hasGuardian')?.value;
    const gGroup = this.patientForm.get('guardian') as FormGroup;
    if (has) {
      gGroup.get('name')?.setValidators([Validators.required]);
      gGroup.get('relationship')?.setValidators([Validators.required]);
      gGroup.get('phone')?.setValidators([Validators.required]);
    } else {
      gGroup.get('name')?.clearValidators();
      gGroup.get('relationship')?.clearValidators();
      gGroup.get('phone')?.clearValidators();
    }
    gGroup.get('name')?.updateValueAndValidity();
    gGroup.get('relationship')?.updateValueAndValidity();
    gGroup.get('phone')?.updateValueAndValidity();
  }

  onCpfBlur(): void {
    const raw = this.patientForm.get('cpf')?.value || '';
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 11) {
      const formatted = digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
      this.patientForm.patchValue({ cpf: formatted });
    }
  }

  onCepBlur(): void {
    const raw = this.patientForm.get('address.postalCode')?.value || '';
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 8) {
      const formatted = digits.replace(/(\d{5})(\d{3})/, '$1-$2');
      this.patientForm.patchValue({ address: { postalCode: formatted } });
      if (!this.patientForm.get('address.street')?.value?.trim()) {
        this.lookupCep(true);
      }
    }
  }

  lookupCep(silentIfMissing = false): void {
    const raw = this.patientForm.get('address.postalCode')?.value || '';
    const digits = raw.replace(/\D/g, '');
    if (digits.length !== 8) {
      if (!silentIfMissing) {
        this.toast.warning('Informe um CEP válido com 8 dígitos.');
      }
      return;
    }
    if (!this.cepLookup) return;

    const formatted = digits.replace(/(\d{5})(\d{3})/, '$1-$2');
    this.isLookingUpCep.set(true);
    this.cepLookup.lookup(digits).subscribe({
      next: (addr) => {
        this.isLookingUpCep.set(false);
        if (!addr) {
          if (!silentIfMissing) {
            this.toast.warning('CEP não encontrado. Preencha o endereço manualmente.');
          }
          return;
        }
        const addrGroup = this.patientForm.get('address') as FormGroup;
        addrGroup.patchValue({
          postalCode: formatted,
          street: addr.street || addrGroup.get('street')?.value || '',
          neighborhood: addr.neighborhood || addrGroup.get('neighborhood')?.value || '',
          city: addr.city || addrGroup.get('city')?.value || '',
          state: addr.state || addrGroup.get('state')?.value || ''
        });
        addrGroup.markAsDirty();
        this.toast.success('Endereço preenchido via CEP.');
      },
      error: () => {
        this.isLookingUpCep.set(false);
      }
    });
  }

  onPhoneBlur(fieldName: 'phone' | 'alternatePhone'): void {
    const raw = this.patientForm.get(fieldName)?.value || '';
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 11) {
      const formatted = digits.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
      this.patientForm.patchValue({ [fieldName]: formatted });
    } else if (digits.length === 10) {
      const formatted = digits.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
      this.patientForm.patchValue({ [fieldName]: formatted });
    }
  }

  async attemptClose(): Promise<void> {
    if (this.patientForm.dirty) {
      const ok = await this.dialog.confirm({
        title: 'Descartar alterações?',
        message: 'As informações não salvas serão perdidas.',
        confirmText: 'Descartar',
        cancelText: 'Continuar editando',
        danger: true
      });
      if (!ok) return;
    }
    this.close();
  }

  onSubmit(scheduleAfter = false): void {
    this.pendingScheduleAfterSave = scheduleAfter;
    if (this.patientForm.invalid) {
      this.patientForm.markAllAsTouched();
      return;
    }

    const f = this.patientForm.value;

    // Se estiver criando e não tiver verificado duplicidade ainda
    if (!this.patient() && !this.ignoreDuplicate() && this.duplicates().length === 0) {
      this.patientsService.checkDuplicates({
        name: f.name!,
        dob: f.dob!
      }).subscribe({
        next: (dups) => {
          if (dups.length > 0) {
            this.duplicates.set(dups);
            return;
          }
          this.performSave();
        },
        error: () => this.performSave()
      });
      return;
    }

    this.performSave();
  }

  private performSave(): void {
    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const f = this.patientForm.value;

    const dto: PatientRequestDto = {
      name: f.name!.trim(),
      socialName: f.socialName ? f.socialName.trim() : undefined,
      cpf: f.cpf ? f.cpf.replace(/\D/g, '') : undefined,
      dob: f.dob!,
      sex: f.sex ? (f.sex as PatientSex) : null,
      phone: f.phone ? f.phone.trim() : undefined,
      alternatePhone: f.alternatePhone ? f.alternatePhone.trim() : undefined,
      phoneOwner: f.phoneOwner as any,
      email: f.email ? f.email.trim() : undefined,
      contactPreference: f.contactPreference as any,
      whatsappConsent: !!f.whatsappConsent,
      hasGuardian: !!f.hasGuardian,
      guardian: f.hasGuardian ? {
        name: f.guardian?.name?.trim() || '',
        relationship: f.guardian?.relationship?.trim() || '',
        phone: f.guardian?.phone?.trim() || ''
      } : undefined,
      address: f.address ? {
        postalCode: f.address.postalCode?.trim() || undefined,
        street: f.address.street?.trim() || undefined,
        number: f.address.number?.trim() || undefined,
        complement: f.address.complement?.trim() || undefined,
        neighborhood: f.address.neighborhood?.trim() || undefined,
        city: f.address.city?.trim() || undefined,
        state: f.address.state?.trim() || undefined
      } : undefined,
      insurance: f.insurance ? {
        insuranceName: f.insurance.insuranceName?.trim() || undefined,
        planName: f.insurance.planName?.trim() || undefined,
        memberNumber: f.insurance.memberNumber?.trim() || undefined,
        insuranceExpiry: f.insurance.insuranceExpiry || undefined
      } : undefined,
      notes: f.notes ? f.notes.trim() : undefined
    };

    const existing = this.patient();
    if (existing) {
      this.patientsService.update(existing.id, dto).subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          this.toast.success('Cadastro atualizado com sucesso.');
          this.saved.emit(res);
          this.close();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          const msg = err.error?.detail || err.error?.message || 'Erro ao atualizar paciente.';
          this.errorMessage.set(msg);
          this.toast.error(msg);
        }
      });
    } else {
      this.patientsService.create(dto).subscribe({
        next: (res) => {
          const shouldSchedule = this.pendingScheduleAfterSave;
          this.pendingScheduleAfterSave = false;
          this.isSubmitting.set(false);
          this.toast.success('Paciente cadastrado com sucesso.');
          if (shouldSchedule) {
            this.savedAndSchedule.emit(res);
          } else {
            this.saved.emit(res);
          }
          this.close();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          const msg = err.error?.detail || err.error?.message || 'Erro ao cadastrar paciente.';
          this.errorMessage.set(msg);
          this.toast.error(msg);
        }
      });
    }
  }

  close(): void {
    this.closed.emit();
  }
}
