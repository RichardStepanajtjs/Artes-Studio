import { Component, signal, inject, computed } from '@angular/core';
import { RouterOutlet, Router } from '@angular/router';
import { NavComponent } from './nav/nav';
import { LanguageService } from './services/language.service';
import { AuthService } from './services/auth.service';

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
  private authService = inject(AuthService);
  private router = inject(Router);

  isAuthenticated = computed(() => this.authService.isAuthenticated());

  private readonly PT = {
    en: { "nav.back": "← Back to site" },
    nl: { "nav.back": "← Terug naar site" }
  } as const;

  t = computed(() => this.PT[this.langService.lang()]);

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/']);
  }
}
