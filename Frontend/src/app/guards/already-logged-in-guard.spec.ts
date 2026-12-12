import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { alreadyLoggedInGuard } from './already-logged-in-guard';
import { LoginService } from '../services/login.service';

describe('alreadyLoggedInGuard', () => {
  const loginService = { isLoggedIn: signal(false), isAdmin: signal(false) };

  // Returns true, or the URL the guard redirects to.
  function run(loggedIn: boolean, admin: boolean): true | string {
    loginService.isLoggedIn.set(loggedIn);
    loginService.isAdmin.set(admin);
    const result = TestBed.runInInjectionContext(() => alreadyLoggedInGuard({} as never, {} as never));
    return result === true ? true : TestBed.inject(Router).serializeUrl(result as UrlTree);
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: LoginService, useValue: loginService }]
    });
  });

  it('shows the login page to visitors', () => expect(run(false, false)).toBeTrue());
  it('sends clients to their portal', () => expect(run(true, false)).toBe('/portal'));
  it('sends admins to the admin page', () => expect(run(true, true)).toBe('/admin'));
});
