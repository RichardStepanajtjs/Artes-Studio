import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();
  });

  it('should create with the navigation and a router outlet', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    expect(fixture.componentInstance).toBeTruthy();
    expect(element.querySelector('app-nav')).not.toBeNull();
    expect(element.querySelector('router-outlet')).not.toBeNull();
  });

  it('is not authenticated without a token', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance.isAuthenticated()).toBeFalse();
  });
});
