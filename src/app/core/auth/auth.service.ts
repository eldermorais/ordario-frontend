import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { LoginRequestDto, LoginResponseDto, UserResponseDto, UserRole } from '../../models/auth.models';
import { TenantThemeService } from '../theme/tenant-theme.service';

const TOKEN_KEY = 'ordario_token';
const USER_KEY = 'ordario_user';
const ASSISTED_SUPER_TOKEN_KEY = 'ordario_assisted_super_token';
const ASSISTED_SUPER_USER_KEY = 'ordario_assisted_super_user';
const ASSISTED_CLINIC_KEY = 'ordario_assisted_clinic';

function getSavedUser(): UserResponseDto | null {
  try {
    const saved = localStorage.getItem(USER_KEY) || localStorage.getItem('appclin_user');
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly tenantTheme = inject(TenantThemeService);

  readonly token = signal<string | null>(localStorage.getItem(TOKEN_KEY) || localStorage.getItem('appclin_token'));
  readonly currentUser = signal<UserResponseDto | null>(getSavedUser());
  readonly assistedClinicName = signal<string | null>(sessionStorage.getItem(ASSISTED_CLINIC_KEY));

  readonly isAuthenticated = computed(() => !!this.token());
  readonly isAssistedMode = computed(() => !!this.assistedClinicName());
  readonly userRole = computed(() => this.currentUser()?.role ?? null);
  readonly isSuperAdmin = computed(() => this.currentUser()?.role === 'SUPER_ADMIN');
  readonly isAdmin = computed(() => this.currentUser()?.role === 'ADMIN');
  readonly isFinanceManager = computed(() => this.currentUser()?.role === 'FINANCE_MANAGER');
  readonly isTissBiller = computed(() => this.currentUser()?.role === 'TISS_BILLER');
  readonly canAccessManagerialFinance = computed(() => {
    const r = this.currentUser()?.role;
    return r === 'ADMIN' || r === 'FINANCE_MANAGER';
  });
  readonly isDoctor = computed(() => this.currentUser()?.role === 'DOCTOR');
  readonly isReceptionist = computed(() => this.currentUser()?.role === 'RECEPTIONIST');

  login(credentials: LoginRequestDto): Observable<LoginResponseDto> {
    return this.http.post<LoginResponseDto>('/api/auth/login', credentials).pipe(
      tap((res) => this.completeSession(res))
    );
  }

  completeSession(res: LoginResponseDto): void {
    localStorage.setItem(TOKEN_KEY, res.token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    this.token.set(res.token);
    this.currentUser.set(res.user);
  }

  loadCurrentUser(): Observable<UserResponseDto> {
    return this.http.get<UserResponseDto>('/api/auth/me').pipe(
      tap((user) => {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
        this.currentUser.set(user);
      })
    );
  }

  updateProfile(name: string): Observable<UserResponseDto> {
    return this.http.put<UserResponseDto>('/api/auth/profile', { name }).pipe(
      tap((user) => {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
        this.currentUser.set(user);
      })
    );
  }

  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.http.post<void>('/api/auth/change-password', {
      currentPassword,
      newPassword
    });
  }

  forgotPassword(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>('/api/auth/forgot-password', { email });
  }

  validateResetToken(token: string): Observable<{ valid: boolean }> {
    return this.http.get<{ valid: boolean }>('/api/auth/reset-password/validate', {
      params: { token }
    });
  }

  resetPassword(token: string, newPassword: string): Observable<void> {
    return this.http.post<void>('/api/auth/reset-password', { token, newPassword });
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem('appclin_token');
    localStorage.removeItem('appclin_user');
    sessionStorage.removeItem(ASSISTED_SUPER_TOKEN_KEY);
    sessionStorage.removeItem(ASSISTED_SUPER_USER_KEY);
    sessionStorage.removeItem(ASSISTED_CLINIC_KEY);
    this.token.set(null);
    this.currentUser.set(null);
    this.assistedClinicName.set(null);
    this.tenantTheme.resetTheme();
    this.router.navigate(['/login']);
  }

  enterAssistedMode(res: { token: string; user: UserResponseDto; clinicName: string }): void {
    const currentToken = this.token();
    const currentUser = this.currentUser();
    if (currentToken && currentUser && !sessionStorage.getItem(ASSISTED_SUPER_TOKEN_KEY)) {
      sessionStorage.setItem(ASSISTED_SUPER_TOKEN_KEY, currentToken);
      sessionStorage.setItem(ASSISTED_SUPER_USER_KEY, JSON.stringify(currentUser));
    }
    sessionStorage.setItem(ASSISTED_CLINIC_KEY, res.clinicName);
    this.assistedClinicName.set(res.clinicName);
    this.completeSession({ token: res.token, tokenType: 'Bearer', expiresIn: 3600000, user: res.user });
    this.router.navigate(['/configuracoes'], { queryParams: { tab: 'import' } });
  }

  exitAssistedMode(): void {
    const superToken = sessionStorage.getItem(ASSISTED_SUPER_TOKEN_KEY);
    const superUserRaw = sessionStorage.getItem(ASSISTED_SUPER_USER_KEY);
    sessionStorage.removeItem(ASSISTED_SUPER_TOKEN_KEY);
    sessionStorage.removeItem(ASSISTED_SUPER_USER_KEY);
    sessionStorage.removeItem(ASSISTED_CLINIC_KEY);
    this.assistedClinicName.set(null);
    this.tenantTheme.resetTheme();

    if (superToken && superUserRaw) {
      const superUser = JSON.parse(superUserRaw) as UserResponseDto;
      this.completeSession({ token: superToken, tokenType: 'Bearer', expiresIn: 86400000, user: superUser });
      this.router.navigate(['/plataforma']);
    } else {
      this.logout();
    }
  }

  hasRole(role: UserRole): boolean {
    return this.currentUser()?.role === role;
  }

  hasAnyRole(roles: UserRole[]): boolean {
    const role = this.currentUser()?.role;
    return role ? roles.includes(role) : false;
  }
}
