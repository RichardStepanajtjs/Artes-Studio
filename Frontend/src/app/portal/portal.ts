import { Component, OnInit, inject, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavComponent } from '../nav/nav';
import { ThemeService } from '../services/theme.service';
import { LanguageService } from '../services/language.service';
import { Commission } from '../models/commission.model';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-portal',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './portal.html',
  styleUrl: './portal.css',
})
export class PortalComponent implements OnInit {
  private themeService = inject(ThemeService);
  private langService = inject(LanguageService);

  // Data State
  commissions: Commission[] = [];

  readonly STATUS_LABELS: Record<string, string> = {
    received: "Received",
    in_progress: "In progress",
    awaiting_approval: "Awaiting approval",
    complete: "Complete",
    on_hold: "On hold"
  };

  private readonly PT = {
    en: {
      "portal.eyebrow": "Client Portal",
      "portal.dashTitle": "Your commissions.",
      "portal.emptyState": "Nothing here yet. Once you send in a design, it'll show up here with its status."
    },
    nl: {
      "portal.eyebrow": "Klantenportaal",
      "portal.dashTitle": "Jouw ontwerpen.",
      "portal.emptyState": "Nog niets hier. Zodra je een ontwerp instuurt, verschijnt deze hier met de status."
    }
  } as const;

  t = computed(() => this.PT[this.langService.lang()]);

  constructor() {
    effect(() => {
      const theme = this.themeService.theme();
      const lang = this.langService.lang();
      const qs = `?theme=${theme}&lang=${lang}`;
      
      try {
        history.replaceState(null, '', window.location.pathname + qs + window.location.hash);
      } catch (e) {}

      document.title = lang === 'nl' ? 'Klantenportaal — ARTES STUDIO' : 'Client Portal — ARTES STUDIO';
    });
  }

  ngOnInit(): void {
    this.loadCommissions();
  }

  // --- Data Flow ---
  private loadCommissions(): void {
    this.commissions = [
      {
        id: '1',
        client_name: 'Current User',
        client_email: 'user@example.com',
        client_phone: '555-0000',
        piece_type: 'Custom Signet Ring',
        metal: '14k Yellow Gold',
        description: 'Engraved with family crest.',
        status: 'in_progress',
        created_at: new Date().toISOString()
      }
    ];
  }

  formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }
}
