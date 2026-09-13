import { Injectable, signal, effect } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private readonly THEME_KEY = 'av-theme';
  theme = signal<'light' | 'dark'>(this.getInitialTheme());
  
  constructor() {
    effect(() => {
      const currentTheme = this.theme();
      document.body.classList.toggle('theme-light', currentTheme === 'light');
      try {
        localStorage.setItem(this.THEME_KEY, currentTheme);
      } catch (e) {
        console.warn('Could not save theme to localStorage', e);
      }
    });
  }

  toggleTheme() {
    this.theme.update(t => t === 'light' ? 'dark' : 'light');
  }

  private getInitialTheme(): 'light' | 'dark' {
    try {
      const saved = localStorage.getItem(this.THEME_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch (e) {}

    const params = new URLSearchParams(window.location.search);
    if (params.get('theme') === 'light') return 'light';

    return 'dark';
  }
}
