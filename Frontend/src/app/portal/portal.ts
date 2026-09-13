import { Component, OnInit, inject, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { NavComponent } from '../nav/nav';
import { ThemeService } from '../services/theme.service';
import { LanguageService } from '../services/language.service';
import { Commission } from '../models/commission.model';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-portal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './portal.html',
  styleUrl: './portal.css',
})
export class PortalComponent implements OnInit {
  private themeService = inject(ThemeService);
  private langService = inject(LanguageService);

  // View State
  isAuthenticated = false;
  activeTab: 'login' | 'signup' = 'login';
  isRecoveryMode = false;
  passwordVisible = false;
  
  // Messages
  authError = '';
  authSuccess = '';

  // Data State
  commissions: Commission[] = [];

  readonly STATUS_LABELS: Record<string, string> = {
    received: "Received",
    in_progress: "In progress",
    awaiting_approval: "Awaiting approval",
    complete: "Complete",
    on_hold: "On hold"
  };

  // Forms
  loginForm = new FormGroup({
    email: new FormControl('', [Validators.required, Validators.email]),
    password: new FormControl('', Validators.required)
  });

  signupForm = new FormGroup({
    email: new FormControl('', [Validators.required, Validators.email]),
    password: new FormControl('', [Validators.required, Validators.minLength(6)])
  });

  recoveryForm = new FormGroup({
    password: new FormControl('', [Validators.required, Validators.minLength(6)])
  });

  private readonly PT = {
    en: {
      "nav.back": "← Back to site",
      "portal.logout": "Log out",
      "portal.eyebrow": "Client Portal",
      "portal.authTitle": "Track your commission.",
      "portal.authIntro": "Log in to see the status of everything you've sent in, from brief to finished piece.",
      "portal.tabLogin": "Log in",
      "portal.tabSignup": "Sign up",
      "portal.email": "Email",
      "portal.password": "Password",
      "portal.forgot": "Forgot password?",
      "portal.createAccount": "Create account",
      "portal.authNote": "You'll use this account to submit briefs and check their status here.",
      "portal.recoveryIntro": "Choose a new password for your account.",
      "portal.newPassword": "New password",
      "portal.setPassword": "Set new password",
      "portal.dashTitle": "Your commissions.",
      "portal.emptyState": "Nothing here yet. Once you send in a brief, it'll show up here with its status.",
      "portal.checkEmail": "Check your email for a password reset link."
    },
    nl: {
      "nav.back": "← Terug naar site",
      "portal.logout": "Uitloggen",
      "portal.eyebrow": "Klantenportaal",
      "portal.authTitle": "Volg je briefing.",
      "portal.authIntro": "Log in om de status te zien van alles wat je hebt ingestuurd, van briefing tot afgewerkt stuk.",
      "portal.tabLogin": "Inloggen",
      "portal.tabSignup": "Registreren",
      "portal.email": "E-mail",
      "portal.password": "Wachtwoord",
      "portal.forgot": "Wachtwoord vergeten?",
      "portal.createAccount": "Account aanmaken",
      "portal.authNote": "Met dit account stuur je briefings in en volg je hier hun status.",
      "portal.recoveryIntro": "Kies een nieuw wachtwoord voor je account.",
      "portal.newPassword": "Nieuw wachtwoord",
      "portal.setPassword": "Wachtwoord instellen",
      "portal.dashTitle": "Jouw briefings.",
      "portal.emptyState": "Nog niets hier. Zodra je een briefing instuurt, verschijnt deze hier met de status.",
      "portal.checkEmail": "Controleer je e-mail voor een wachtwoordherstel link."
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
    this.checkSession();
  }

  // --- Auth Flow ---
  switchTab(tab: 'login' | 'signup'): void {
    this.activeTab = tab;
    this.clearMessages();
  }

  togglePasswordVisibility(): void {
    this.passwordVisible = !this.passwordVisible;
  }

  clearMessages(): void {
    this.authError = '';
    this.authSuccess = '';
  }

  onLogin(): void {
    this.clearMessages();
    if (this.loginForm.valid) {
      // Mock Login
      this.isAuthenticated = true;
      this.loadCommissions();
    } else {
      this.authError = 'Please enter a valid email and password.';
    }
  }

  onSignup(): void {
    this.clearMessages();
    if (this.signupForm.valid) {
      // Mock Signup
      this.authSuccess = 'Account created. You can now log in.';
      this.signupForm.reset();
      this.switchTab('login');
    } else {
      this.authError = 'Please provide a valid email and a password of at least 6 characters.';
    }
  }

  onForgotPassword(): void {
    this.clearMessages();
    const email = this.loginForm.get('email')?.value;
    if (!email) {
      this.authError = 'Enter your email above first, then tap "Forgot password?" again.';
      return;
    }
    // Mock Recovery Trigger
    this.authSuccess = this.t()['portal.checkEmail'];
  }

  onRecoverPassword(): void {
    this.clearMessages();
    if (this.recoveryForm.valid) {
      this.authSuccess = 'Password updated. Taking you to your dashboard…';
      setTimeout(() => {
        this.isRecoveryMode = false;
        this.isAuthenticated = true;
        this.loadCommissions();
      }, 1500);
    } else {
      this.authError = 'Password must be at least 6 characters.';
    }
  }

  logout(): void {
    this.isAuthenticated = false;
    this.isRecoveryMode = false;
    this.commissions = [];
    this.loginForm.reset();
  }

  private checkSession(): void {
    this.isAuthenticated = false;
    if (this.isAuthenticated) {
      this.loadCommissions();
    }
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