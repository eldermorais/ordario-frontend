import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ResetPasswordComponent } from './reset-password.component';
import { AuthService } from '../../../core/auth/auth.service';
import { ToastService } from '../../../core/services/toast.service';

describe('ResetPasswordComponent', () => {
  let authMock: {
    validateResetToken: ReturnType<typeof vi.fn>;
    resetPassword: ReturnType<typeof vi.fn>;
  };

  function configureWithToken(token: string, valid: boolean) {
    authMock = {
      validateResetToken: vi.fn().mockReturnValue(of({ valid })),
      resetPassword: vi.fn().mockReturnValue(of(void 0))
    };

    return TestBed.configureTestingModule({
      imports: [ResetPasswordComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authMock },
        { provide: ToastService, useValue: { show: vi.fn() } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => token } } }
        }
      ]
    }).compileComponents();
  }

  it('should display expired/invalid state when token is invalid', async () => {
    await configureWithToken('bad-token', false);
    const fixture = TestBed.createComponent(ResetPasswordComponent);
    fixture.detectChanges();

    expect(authMock.validateResetToken).toHaveBeenCalledWith('bad-token');
    expect(fixture.componentInstance.tokenValid()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Solicitar novo link');
  });

  it('should reject mismatched passwords and reset password when valid', async () => {
    await configureWithToken('good-token', true);
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(ResetPasswordComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    expect(comp.tokenValid()).toBe(true);

    comp.form.setValue({ newPassword: 'NovaSenha@2026', confirmPassword: 'Diferente@2026' });
    comp.onSubmit();
    expect(comp.errorMessage()).toBe('As senhas digitadas não conferem.');
    expect(authMock.resetPassword).not.toHaveBeenCalled();

    comp.form.setValue({ newPassword: 'NovaSenha@2026', confirmPassword: 'NovaSenha@2026' });
    comp.onSubmit();

    expect(authMock.resetPassword).toHaveBeenCalledWith('good-token', 'NovaSenha@2026');
    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });
});
