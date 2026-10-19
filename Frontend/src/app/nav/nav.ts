import {
  Component, Input, Output, EventEmitter, HostListener, computed, inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ThemeService } from '../services/theme.service';
import { LanguageService } from '../services/language.service';
import { LoginService } from '../services/login.service';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-nav',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './nav.html',
  styleUrl: './nav.css'
})
export class NavComponent {
  @Input() mark: string = 'ARTES STUDIO';
  @Input() markSpan: string = '';
  @Input() showLangToggle: boolean = true;
  @Input() showLogout: boolean = false;
  @Input() navLinkText: string = '';
  @Input() showStartCommission: boolean = true;

  @Output() logout = new EventEmitter<void>();
  @Output() navLinkClick = new EventEmitter<void>();

  private readonly PT = {
    en: {
      "nav.startCommission": "Start design",
      "nav.pricing": "Pricing",
      "nav.customers": "Customers",
      "nav.commissions": "Commissions",
      "nav.logout": "Log out",
      "nav.toggleTheme": "Toggle light and dark theme"
    },
    nl: {
      "nav.startCommission": "Start ontwerp",
      "nav.pricing": "Tarieven",
      "nav.customers": "Klanten",
      "nav.commissions": "Opdrachten",
      "nav.logout": "Uitloggen",
      "nav.toggleTheme": "Wissel tussen licht en donker thema"
    }
  } as const;

  t = computed(() => this.PT[this.langService.lang()]);

  private loginService = inject(LoginService);

  // Logged-out visitors also get the portal link; loginGuard sends them to login first.
  accountLink = computed(() =>
    this.loginService.isAdmin()
      ? { path: '/admin', key: 'nav.customers' as const }
      : { path: '/portal', key: 'nav.commissions' as const }
  );

  private lastScrollTop = 0;
  isHidden = false;

  constructor(
    protected themeService: ThemeService,
    protected langService: LanguageService
  ) {}

  @HostListener('window:scroll', [])
  onWindowScroll() {
    const currentScroll = window.scrollY || document.documentElement.scrollTop;
    if (currentScroll > this.lastScrollTop && currentScroll > 50) {
      this.isHidden = true; 
    } else {
      this.isHidden = false; 
    }
    
    this.lastScrollTop = currentScroll <= 0 ? 0 : currentScroll;
  }
  
  onLogout() {
    this.logout.emit();
  }

  onNavLinkClick() {
    this.navLinkClick.emit();
  }
}
