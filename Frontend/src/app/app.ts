import { Component, signal, inject, computed } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavComponent } from './nav/nav';
import { LanguageService } from './services/language.service';
import { LoginService } from './services/login.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})

export class App {
  protected readonly title = signal('artes-studio');
  private langService = inject(LanguageService);
  private loginService = inject(LoginService);

  isAuthenticated = computed(() => this.loginService.isLoggedIn());

  private readonly PT = {
    en: { "nav.back": "← Back to site" },
    nl: { "nav.back": "← Terug naar site" }
  } as const;

  t = computed(() => this.PT[this.langService.lang()]);

  logout(): void {
    this.loginService.logout();
  }
}
