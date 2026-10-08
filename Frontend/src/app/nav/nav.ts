import { Component, Input, Output, EventEmitter, HostListener, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ThemeService } from '../services/theme.service';
import { LanguageService } from '../services/language.service';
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
      "nav.logout": "Log out"
    },
    nl: {
      "nav.startCommission": "Start ontwerp",
      "nav.pricing": "Tarieven",
      "nav.logout": "Uitloggen"
    }
  } as const;

  t = computed(() => this.PT[this.langService.lang()]);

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
