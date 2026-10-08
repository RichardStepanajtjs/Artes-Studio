import { HttpClient } from '@angular/common/http';
import { inject, Injectable, Injector, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { LoginResponse } from '../models/login-response.model';
import { User } from '../models/user.model';

// Reads the JWT claims for the UI only; the backend verifies the signature.
function decodeJwtPayload(token: string): Record<string, any> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const json = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));
    const payload = JSON.parse(json);
    if (payload.exp && Date.now() / 1000 > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

@Injectable({
  providedIn: 'root',
})
export class LoginService {
  private http = inject(HttpClient);
  private injector = inject(Injector);
  private apiUrl = '/api/users';

  isLoggedIn = signal(false);
  isAdmin = signal(false);

  constructor() {
    const token = sessionStorage.getItem('token');
    if (token) {
      const payload = decodeJwtPayload(token);
      if (payload) {
        this.isLoggedIn.set(true);
        this.isAdmin.set(payload['role'] === 'admin');
      } else {
        sessionStorage.removeItem('token');
      }
    }
  }

  // Resolved lazily: the interceptor injects this service while the Router is being created.
  private get router(): Router {
    return this.injector.get(Router);
  }

  login(email: string, password: string) {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, { email, password }).pipe(
      tap(response => {
        sessionStorage.setItem('token', response.token);
        this.isLoggedIn.set(true);
        this.isAdmin.set(response.data.role === 'admin');
        this.router.navigate([this.isAdmin() ? '/admin' : '/portal']);
      })
    );
  }

  logout() {
    sessionStorage.removeItem('token');
    this.isLoggedIn.set(false);
    this.isAdmin.set(false);
    this.router.navigate(['/auth/login']);
  }

  getRol(): string | null {
    return this.getPayload()?.['role'] ?? null;
  }

  getToken(): string | null {
    return sessionStorage.getItem('token');
  }

  getEmail(): string | null {
    return this.getPayload()?.['email'] ?? null;
  }

  getUserId(): string | null {
    return this.getPayload()?.['sub'] ?? null;
  }

  getLogginStatus() {
    return this.isLoggedIn;
  }

  signup(email: string, password: string) {
    return this.http.post<User>(`${this.apiUrl}/signup`, { email, password });
  }

  requestPasswordReset(email: string) {
    return this.http.post(`${this.apiUrl}/reset-password`, { email });
  }

  recoverPassword(password: string, token: string) {
    return this.http.post(`${this.apiUrl}/set-new-password`, { password, token });
  }

  private getPayload(): Record<string, any> | null {
    const token = sessionStorage.getItem('token');
    return token ? decodeJwtPayload(token) : null;
  }
}
