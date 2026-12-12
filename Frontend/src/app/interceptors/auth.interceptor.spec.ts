import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { authInterceptor } from './auth.interceptor';
import { LoginService } from '../services/login.service';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let token: string | null;
  const loginService = {
    getToken: () => token,
    logout: jasmine.createSpy('logout')
  };

  beforeEach(() => {
    token = 'jwt-token';
    loginService.logout.calls.reset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: LoginService, useValue: loginService }
      ]
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('adds the bearer token to API calls', () => {
    http.get('/api/commissions').subscribe();
    const req = backend.expectOne('/api/commissions');
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-token');
    req.flush([]);
  });

  it('never sends the token to other hosts or paths', () => {
    http.get('https://example.com/api/commissions').subscribe();
    http.get('/assets/logo.svg').subscribe();
    const external = backend.expectOne('https://example.com/api/commissions');
    const asset = backend.expectOne('/assets/logo.svg');
    expect(external.request.headers.has('Authorization')).toBeFalse();
    expect(asset.request.headers.has('Authorization')).toBeFalse();
    external.flush({});
    asset.flush('');
  });

  it('sends no header without a token', () => {
    token = null;
    http.get('/api/commissions').subscribe();
    const req = backend.expectOne('/api/commissions');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush([]);
  });

  it('logs out when the API rejects the token', () => {
    http.get('/api/commissions').subscribe({ error: () => {} });
    backend.expectOne('/api/commissions').flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(loginService.logout).toHaveBeenCalled();
  });

  it('does not log out on a failed login attempt', () => {
    http.post('/api/users/login', {}).subscribe({ error: () => {} });
    backend.expectOne('/api/users/login').flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(loginService.logout).not.toHaveBeenCalled();
  });

  it('does not log out on other errors', () => {
    http.get('/api/commissions/x').subscribe({ error: () => {} });
    backend.expectOne('/api/commissions/x').flush(null, { status: 403, statusText: 'Forbidden' });
    expect(loginService.logout).not.toHaveBeenCalled();
  });
});
