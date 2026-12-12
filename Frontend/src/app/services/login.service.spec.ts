import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { LoginService } from './login.service';

// An unsigned JWT; the frontend only reads the claims.
function fakeJwt(payload: Record<string, unknown>): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encode({ alg: 'HS256' })}.${encode(payload)}.signature`;
}

const inOneHour = () => Math.floor(Date.now() / 1000) + 3600;

describe('LoginService', () => {
  let router: Router;

  function create(): LoginService {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    });
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    return TestBed.inject(LoginService);
  }

  beforeEach(() => sessionStorage.clear());
  afterEach(() => sessionStorage.clear());

  it('starts logged out without a token', () => {
    const service = create();
    expect(service.isLoggedIn()).toBeFalse();
    expect(service.isAdmin()).toBeFalse();
  });

  it('restores a valid session from sessionStorage', () => {
    sessionStorage.setItem('token', fakeJwt({ sub: 'u1', email: 'a@x.be', role: 'admin', exp: inOneHour() }));
    const service = create();
    expect(service.isLoggedIn()).toBeTrue();
    expect(service.isAdmin()).toBeTrue();
    expect(service.getEmail()).toBe('a@x.be');
    expect(service.getUserId()).toBe('u1');
  });

  it('drops an expired token on start', () => {
    sessionStorage.setItem('token', fakeJwt({ sub: 'u1', role: 'user', exp: 1 }));
    const service = create();
    expect(service.isLoggedIn()).toBeFalse();
    expect(sessionStorage.getItem('token')).toBeNull();
  });

  it('drops a malformed token on start', () => {
    sessionStorage.setItem('token', 'not.a-jwt');
    const service = create();
    expect(service.isLoggedIn()).toBeFalse();
    expect(sessionStorage.getItem('token')).toBeNull();
  });

  it('stores the token after login and sends a client to the portal', () => {
    const service = create();
    const backend = TestBed.inject(HttpTestingController);
    service.login('a@x.be', 'secret-password').subscribe();
    backend.expectOne('/api/users/login').flush({
      success: true,
      message: 'Logged in',
      token: 'the-token',
      data: { id: 'u1', email: 'a@x.be', role: 'user' }
    });
    expect(sessionStorage.getItem('token')).toBe('the-token');
    expect(service.isLoggedIn()).toBeTrue();
    expect(service.isAdmin()).toBeFalse();
    expect(router.navigate).toHaveBeenCalledWith(['/portal']);
  });

  it('sends an admin to the admin page after login', () => {
    const service = create();
    const backend = TestBed.inject(HttpTestingController);
    service.login('admin@x.be', 'secret-password').subscribe();
    backend.expectOne('/api/users/login').flush({
      success: true,
      message: 'Logged in',
      token: 't',
      data: { id: 'a1', email: 'admin@x.be', role: 'admin' }
    });
    expect(router.navigate).toHaveBeenCalledWith(['/admin']);
  });

  it('clears everything on logout', () => {
    sessionStorage.setItem('token', fakeJwt({ sub: 'u1', role: 'admin', exp: inOneHour() }));
    const service = create();
    service.logout();
    expect(sessionStorage.getItem('token')).toBeNull();
    expect(service.isLoggedIn()).toBeFalse();
    expect(service.isAdmin()).toBeFalse();
    expect(router.navigate).toHaveBeenCalledWith(['/auth/login']);
  });

  it('sends the reset token and new password to the API', () => {
    const service = create();
    const backend = TestBed.inject(HttpTestingController);
    service.recoverPassword('new-password', 'abc').subscribe();
    const req = backend.expectOne('/api/users/set-new-password');
    expect(req.request.body).toEqual({ password: 'new-password', token: 'abc' });
    req.flush({});
  });
});
