import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { LoginService } from '../services/login.service';

export const adminGuard: CanActivateFn = () => {
  const loginService = inject(LoginService);
  const router = inject(Router);

  if (loginService.isLoggedIn() && loginService.isAdmin()) {
    return true;
  }

  return router.createUrlTree([loginService.isLoggedIn() ? '/portal' : '/auth/login']);
};
