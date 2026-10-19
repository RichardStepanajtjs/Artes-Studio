import { Component, inject, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ThemeService } from '../services/theme.service';
import { LanguageService } from '../services/language.service';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-pricing',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './pricing.html',
  styleUrl: './pricing.css',
})
export class PricingComponent {
  private themeService = inject(ThemeService);
  private langService = inject(LanguageService);

  constructor() {
    effect(() => {
      const theme = this.themeService.theme();
      const lang = this.langService.lang();
      const qs = `?theme=${theme}&lang=${lang}`;
      
      try {
        history.replaceState(null, '', window.location.pathname + qs + window.location.hash);
      } catch (e) {}

      document.title = lang === 'nl' ? 'Tarieven — ARTES STUDIO' : 'Pricing — ARTES STUDIO';
    });
  }

  // Translation Dictionary
  private readonly PT = {
    en: {
      "pr.from": "From",
      "pr.eyebrow": "Pricing",
      "pr.title": "CAD pricing.",
      "pr.intro": "A straightforward rate for each type of piece. If your design mixes categories or needs something not listed here, send a design and I'll quote it directly.",
      "pr.boxTitle": "CAD Pricing",
      "pr.catRings": "Rings",
      "pr.catLoose": "Loose Setting",
      "pr.catBrac": "Bracelets & Bangles",
      "pr.catEar": "Earrings",
      "pr.catPend": "Pendants",
      "pr.ring1": "Simple profile ring",
      "pr.ring2": "Signet ring (base)",
      "pr.ring3": "Signet ring (with details)",
      "pr.ring4": "Loose stone setting",
      "pr.ring5": "Solitaire",
      "pr.ring6": "2 stone ring",
      "pr.ring7": "3 stone ring",
      "pr.ring8": "Eternity ring (half or full)",
      "pr.brac1": "Bangle",
      "pr.brac2": "Bracelet",
      "pr.ear1": "Studs (pair)",
      "pr.ear2": "Earrings (drop/dangle, pair)",
      "pr.pend1": "Pendant",
      "pr.dComplex": "Depending on complexity",
      "pr.dClasp": "Depending on link/clasp complexity",
      "pr.startCommission": "Start a design",
      "pr.ctaNote": "Ready to move forward? Send in the details."
    },
    nl: {
      "pr.from": "Vanaf",
      "pr.eyebrow": "Tarieven",
      "pr.title": "CAD-tarieven.",
      "pr.intro": "Een duidelijk tarief per type stuk. Als je ontwerp categorieën combineert of iets nodig heeft dat hier niet staat, stuur een ontwerp en ik geef je een offerte op maat.",
      "pr.boxTitle": "CAD-tarieven",
      "pr.catRings": "Ringen",
      "pr.catLoose": "Losse Zetting",
      "pr.catBrac": "Armbanden & Bangles",
      "pr.catEar": "Oorbellen",
      "pr.catPend": "Hangers",
      "pr.ring1": "Eenvoudige profielring",
      "pr.ring2": "Zegelring (basis)",
      "pr.ring3": "Zegelring (met details)",
      "pr.ring4": "Losse zetting",
      "pr.ring5": "Solitaire",
      "pr.ring6": "Ring met 2 stenen",
      "pr.ring7": "Ring met 3 stenen",
      "pr.ring8": "Alliancering (half of volledig)",
      "pr.brac1": "Bangle",
      "pr.brac2": "Armband",
      "pr.ear1": "Oorknopjes (paar)",
      "pr.ear2": "Oorbellen (drop/dangle, paar)",
      "pr.pend1": "Hanger",
      "pr.dComplex": "Afhankelijk van de complexiteit",
      "pr.dClasp": "Afhankelijk van schakel-/sluitingcomplexiteit",
      "pr.startCommission": "Start een ontwerp",
      "pr.ctaNote": "Klaar om verder te gaan? Stuur de details door."
    }
  } as const;

  t = computed(() => this.PT[this.langService.lang()]);
}