import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';

import { NavComponent } from './nav';
import { LoginService } from '../services/login.service';

describe('Nav', () => {
  let fixture: ComponentFixture<NavComponent>;
  const loginService = { isLoggedIn: signal(false), isAdmin: signal(false) };

  const accountLink = (): HTMLAnchorElement =>
    fixture.nativeElement.querySelector('.nav-actions .nav-text-link');

  beforeEach(async () => {
    loginService.isLoggedIn.set(false);
    loginService.isAdmin.set(false);

    await TestBed.configureTestingModule({
      imports: [NavComponent],
      providers: [provideRouter([]), { provide: LoginService, useValue: loginService }]
    })
    .compileComponents();

    fixture = TestBed.createComponent(NavComponent);
    fixture.detectChanges();
  });

  it('links logged-out visitors to the portal', () => {
    expect(accountLink().getAttribute('href')).toBe('/portal');
    expect(accountLink().textContent?.trim()).toBe('Commissions');
  });

  it('links clients to the portal', () => {
    loginService.isLoggedIn.set(true);
    fixture.detectChanges();
    expect(accountLink().getAttribute('href')).toBe('/portal');
  });

  it('links admins to the admin page', () => {
    loginService.isLoggedIn.set(true);
    loginService.isAdmin.set(true);
    fixture.detectChanges();
    expect(accountLink().getAttribute('href')).toBe('/admin');
    expect(accountLink().textContent?.trim()).toBe('Customers');
  });
});
