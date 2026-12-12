import { TestBed } from '@angular/core/testing';
import { LanguageService } from './language.service';

describe('LanguageService', () => {
  const originalUrl = window.location.pathname + window.location.search + window.location.hash;

  function create(search: string): LanguageService {
    history.replaceState(null, '', window.location.pathname + search);
    TestBed.configureTestingModule({});
    return TestBed.inject(LanguageService);
  }

  beforeEach(() => localStorage.removeItem('av-lang'));
  afterEach(() => {
    localStorage.removeItem('av-lang');
    history.replaceState(null, '', originalUrl);
  });

  it('defaults to English', () => {
    expect(create('').lang()).toBe('en');
  });

  it('uses the saved language', () => {
    localStorage.setItem('av-lang', 'nl');
    expect(create('').lang()).toBe('nl');
  });

  it('lets ?lang override the saved language', () => {
    localStorage.setItem('av-lang', 'nl');
    expect(create('?lang=en').lang()).toBe('en');
  });

  it('ignores unknown values', () => {
    localStorage.setItem('av-lang', 'fr');
    expect(create('?lang=de').lang()).toBe('en');
  });

  it('toggles, saves and sets the document language', () => {
    const service = create('');
    service.toggleLang();
    TestBed.tick();
    expect(service.lang()).toBe('nl');
    expect(localStorage.getItem('av-lang')).toBe('nl');
    expect(document.documentElement.getAttribute('lang')).toBe('nl');
  });
});
