import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { LoginRequestDto, LoginResponseDto, UserResponseDto, UserRole } from '../../models/auth.models';
import { TenantThemeService } from '../theme/tenant-theme.service';

const TOKEN_KEY = 'ordario_token';
const USER_KEY = 'ordario_user';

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

  readonly isAuthenticated = computed(() => !!this.token());
  readonly userRole = computed(() => this.currentUser()?.role ?? null);
  readonly isSuperAdmin = computed(() => this.currentUser()?.role === 'SUPER_ADMIN');
  readonly isAdmin = computed(() => this.currentUser()?.role === 'ADMIN');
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
    this.token.set(null);
    this.currentUser.set(null);
    this.tenantTheme.resetTheme();
    this.router.navigate(['/login']);
  }

  hasRole(role: UserRole): boolean {
    return this.currentUser()?.role === role;
  }

  hasAnyRole(roles: UserRole[]): boolean {
    const role = this.currentUser()?.role;
    return role ? roles.includes(role) : false;
  }
}
