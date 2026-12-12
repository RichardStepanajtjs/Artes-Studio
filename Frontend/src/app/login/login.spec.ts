import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { LoginComponent } from './login';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('LoginComponent password reset link', () => {
  const originalUrl = window.location.pathname + window.location.search + window.location.hash;

  function open(url: string): LoginComponent {
    history.replaceState(null, '', url);
    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  afterEach(() => history.replaceState(null, '', originalUrl));

  it('reads the token from the fragment and removes it from the address bar', () => {
    const component = open('/auth/login#reset=' + 'a'.repeat(64));
    expect(component.isRecoveryMode).toBeTrue();
    expect(window.location.hash).toBe('');
    expect(window.location.href).not.toContain('reset=');
  });

  it('still accepts older links with ?reset=', () => {
    const component = open('/auth/login?reset=' + 'b'.repeat(64));
    expect(component.isRecoveryMode).toBeTrue();
    expect(window.location.href).not.toContain('reset=');
  });

  it('opens the normal login without a token', () => {
    expect(open('/auth/login').isRecoveryMode).toBeFalse();
  });
});
