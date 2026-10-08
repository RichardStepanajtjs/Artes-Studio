import { Injectable, signal, effect } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly AUTH_KEY = 'av-auth';
  
  isAuthenticated = signal<boolean>(this.getInitialAuthState());

  constructor() {
    effect(() => {
      const isAuth = this.isAuthenticated();
      try {
        localStorage.setItem(this.AUTH_KEY, JSON.stringify(isAuth));
      } catch (e) {
        console.warn('Could not save auth state to localStorage', e);
      }
    });
  }

  login() {
    this.isAuthenticated.set(true);
  }

  logout() {
    this.isAuthenticated.set(false);
  }

  private getInitialAuthState(): boolean {
    try {
      const saved = localStorage.getItem(this.AUTH_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {}
    return false;
  }
}
