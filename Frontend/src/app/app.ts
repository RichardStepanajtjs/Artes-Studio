import { Component, signal, inject, computed } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavComponent } from './nav/nav';
import { LanguageService } from './services/language.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NavComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})

export class App {
  protected readonly title = signal('artes-studio');
  private langService = inject(LanguageService);

  isAuthenticated = false; // Tip: Koppel dit later aan een AuthService
  private readonly PT = {
    en: { "nav.back": "← Back to site" },
    nl: { "nav.back": "← Terug naar site" }
  } as const;

  t = computed(() => this.PT[this.langService.lang()]);

  logout(): void {
    this.isAuthenticated = false;
    // Voeg hier eventuele globale logout-logica toe (bijv. redirect naar home)
  }
}