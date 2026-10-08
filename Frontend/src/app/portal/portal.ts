import { Component, OnInit, inject, computed, effect, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ThemeService } from '../services/theme.service';
import { LanguageService } from '../services/language.service';
import { CommissionService } from '../services/commission.service';
import { Commission, COMMISSION_STATUS_LABELS } from '../models/commission.model';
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
  private commissionService = inject(CommissionService);

  // Data State
  commissions = signal<Commission[]>([]);
  loading = signal(true);
  loadFailed = signal(false);

  statusLabels = computed(() => COMMISSION_STATUS_LABELS[this.langService.lang()]);

  private readonly PT = {
    en: {
      "portal.eyebrow": "Client Portal",
      "portal.dashTitle": "Your commissions.",
      "portal.emptyState": "Nothing here yet. Once you send in a design, it'll show up here with its status.",
      "portal.loading": "Loading your commissions…",
      "portal.loadFailed": "Your commissions could not be loaded. Please try again later.",
      "portal.customPiece": "Custom piece",
      "portal.submitted": "Submitted",
      "portal.newDesign": "Start a new design"
    },
    nl: {
      "portal.eyebrow": "Klantenportaal",
      "portal.dashTitle": "Jouw ontwerpen.",
      "portal.emptyState": "Nog niets hier. Zodra je een ontwerp instuurt, verschijnt deze hier met de status.",
      "portal.loading": "Je ontwerpen worden geladen…",
      "portal.loadFailed": "Je ontwerpen konden niet geladen worden. Probeer het later opnieuw.",
      "portal.customPiece": "Ontwerp op maat",
      "portal.submitted": "Ingestuurd",
      "portal.newDesign": "Start een nieuw ontwerp"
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
    this.commissionService.getCommissions().subscribe({
      next: commissions => {
        this.commissions.set(commissions);
        this.loading.set(false);
      },
      error: () => {
        this.loadFailed.set(true);
        this.loading.set(false);
      }
    });
  }

  formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString(this.langService.lang(), {
      year: 'numeric', month: 'short', day: 'numeric'
    });
  }
}
