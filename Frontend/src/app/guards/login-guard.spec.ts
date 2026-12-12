import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { loginGuard } from './login-guard';
import { LoginService } from '../services/login.service';

describe('loginGuard', () => {
  const loginService = { isLoggedIn: signal(false), isAdmin: signal(false) };

  // Returns true, or the URL the guard redirects to.
  function run(loggedIn: boolean, admin: boolean): true | string {
    loginService.isLoggedIn.set(loggedIn);
    loginService.isAdmin.set(admin);
    const result = TestBed.runInInjectionContext(() => loginGuard({} as never, {} as never));
    return result === true ? true : TestBed.inject(Router).serializeUrl(result as UrlTree);
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: LoginService, useValue: loginService }]
    });
  });

  it('sends visitors to the login page', () => expect(run(false, false)).toBe('/auth/login'));
  it('lets clients in', () => expect(run(true, false)).toBeTrue());
  it('lets admins in', () => expect(run(true, true)).toBeTrue());
});
