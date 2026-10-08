import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { LoginService } from '../services/login.service';

export const alreadyLoggedInGuard: CanActivateFn = () => {
  const loginService = inject(LoginService);
  const router = inject(Router);

  if (loginService.isLoggedIn()) {
    return router.createUrlTree([loginService.isAdmin() ? '/admin' : '/portal']);
  }

  return true;
};
