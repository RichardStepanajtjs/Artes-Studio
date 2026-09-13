import { Injectable, signal, effect } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class LanguageService {
  lang = signal<'en' | 'nl'>(this.getInitialLang());

  constructor() {
    effect(() => {
      const currentLang = this.lang();
      document.documentElement.setAttribute('lang', currentLang);
      localStorage.setItem('av-lang', currentLang);
    });
  }

  toggleLang() {
    this.lang.update(l => l === 'en' ? 'nl' : 'en');
  }

  private getInitialLang(): 'en' | 'nl' {
    if (typeof window === 'undefined') return 'en';
    const params = new URLSearchParams(window.location.search);
    const langParam = params.get('lang');
    if (langParam === 'en' || langParam === 'nl') return langParam;

    const saved = localStorage.getItem('av-lang');
    if (saved === 'en' || saved === 'nl') return saved;
    return 'en';
  }
}
