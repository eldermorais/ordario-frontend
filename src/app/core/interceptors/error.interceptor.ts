import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { EMPTY, catchError, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { ToastService } from '../services/toast.service';
import { ProblemDetail } from '../../models/common.models';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const authService = inject(AuthService);
  const toastService = inject(ToastService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // Parsing do ProblemDetail (RFC 7807)
      const problem: ProblemDetail | null = error.error && typeof error.error === 'object' ? error.error : null;

      if (error.status === 401) {
        // Não autenticado
        if (!req.url.includes('/api/auth/login')) {
          if (!authService.isAuthenticated() || router.url.includes('/login')) {
            return EMPTY;
          }
          toastService.error('Sessão expirada ou não autenticada. Faça login novamente.');
          authService.logout();
          return EMPTY;
        }
      } else if (error.status === 403) {
        // Acesso Proibido (RBAC)
        // Se a rota for de login (usuário desativado), o componente de login trata
        if (!req.url.includes('/api/auth/login')) {
          const detailMsg = problem?.detail || 'Você não tem permissão para acessar este recurso.';
          router.navigate(['/403'], {
            state: {
              title: problem?.title || 'Acesso Negado',
              detail: detailMsg,
              code: problem?.code || 'FORBIDDEN_ACCESS'
            }
          });
        }
      } else if (error.status === 404) {
        if (problem?.detail) {
          toastService.error(problem.detail);
        }
      } else if (error.status === 422) {
        // Violação de regra de negócio
        if (problem?.detail) {
          toastService.error(`Regra de negócio: ${problem.detail}`);
        }
      } else if (error.status === 429) {
        toastService.error(problem?.detail || 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.');
      } else if (error.status === 500) {
        toastService.error(problem?.detail || 'Erro interno no servidor. Tente novamente mais tarde.');
      }

      return throwError(() => error);
    })
  );
};
