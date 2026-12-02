import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ForgotPasswordComponent } from './forgot-password.component';
import { AuthService } from '../../../core/auth/auth.service';
import { TenantThemeService } from '../../../core/theme/tenant-theme.service';

describe('ForgotPasswordComponent', () => {
  let authMock: { forgotPassword: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    authMock = {
      forgotPassword: vi.fn().mockReturnValue(
        of({ message: 'Se o e-mail informado estiver cadastrado e ativo, enviaremos as instruções de redefinição.' })
      )
    };

    await TestBed.configureTestingModule({
      imports: [ForgotPasswordComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authMock },
        { provide: TenantThemeService, useValue: { brandName: () => 'Ordário' } }
      ]
    }).compileComponents();
  });

  it('should not submit invalid email and should submit valid email showing neutral confirmation', () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    comp.form.controls.email.setValue('invalido');
    comp.onSubmit();
    expect(authMock.forgotPassword).not.toHaveBeenCalled();

    comp.form.controls.email.setValue('manoel@ordario.com.br');
    comp.onSubmit();
    fixture.detectChanges();

    expect(authMock.forgotPassword).toHaveBeenCalledWith('manoel@ordario.com.br');
    expect(comp.submittedMessage()).toContain('Se o e-mail informado');
    expect(fixture.nativeElement.textContent).toContain('Solicitação enviada');
  });
});
