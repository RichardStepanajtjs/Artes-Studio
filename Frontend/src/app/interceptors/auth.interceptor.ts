import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { LoginService } from '../services/login.service';

// Adds the JWT to API calls and logs out when the backend rejects the token.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const loginService = inject(LoginService);
  const token = loginService.getToken();
  const isApi = req.url.startsWith('/api/');

  const request =
    isApi && token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(request).pipe(
    catchError((error: unknown) => {
      const isLogin = req.url.endsWith('/users/login');
      if (isApi && !isLogin && token && error instanceof HttpErrorResponse && error.status === 401) {
        loginService.logout();
      }
      return throwError(() => error);
    }),
  );
};
