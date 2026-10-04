import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { UserRole } from '../../models/auth.models';
import { of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';

export const roleGuard = (allowedRoles: UserRole[]): CanActivateFn => {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (!auth.isAuthenticated()) {
      return router.createUrlTree(['/login']);
    }

    if (auth.currentUser()) {
      if (auth.hasAnyRole(allowedRoles)) {
        return true;
      }
      return router.createUrlTree(['/403']);
    }

    return auth.loadCurrentUser().pipe(
      map(() => {
        if (auth.hasAnyRole(allowedRoles)) {
          return true;
        }
        return router.createUrlTree(['/403']);
      }),
      catchError(() => of(router.createUrlTree(['/login'])))
    );
  };
};

