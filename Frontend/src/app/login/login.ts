import { Component, inject, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ThemeService } from '../services/theme.service';
import { LanguageService } from '../services/language.service';
import { LoginService } from '../services/login.service';
import { UserService } from '../services/user.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class LoginComponent {
  private themeService = inject(ThemeService);
  private langService = inject(LanguageService);
  private loginService = inject(LoginService);
  private userService = inject(UserService);
  private router = inject(Router);

  // View State
  activeTab: 'login' | 'signup' = 'login';
  isRecoveryMode = false;
  passwordVisible = false;
  
  // Messages
  authError = '';
  authSuccess = '';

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
      "portal.eyebrow": "Client Portal",
      "portal.authTitle": "Track your commission.",
      "portal.authIntro": "Log in to see the status of everything you've sent in, from design to finished piece.",
      "portal.tabLogin": "Log in",
      "portal.tabSignup": "Sign up",
      "portal.email": "Email",
      "portal.password": "Password",
      "portal.forgot": "Forgot password?",
      "portal.createAccount": "Create account",
      "portal.authNote": "You'll use this account to submit designs and check their status here.",
      "portal.recoveryIntro": "Choose a new password for your account.",
      "portal.newPassword": "New password",
      "portal.setPassword": "Set new password",
      "portal.checkEmail": "Check your email for a password reset link."
    },
    nl: {
      "portal.eyebrow": "Klantenportaal",
      "portal.authTitle": "Volg je ontwerp.",
      "portal.authIntro": "Log in om de status te zien van alles wat je hebt ingestuurd, van ontwerp tot afgewerkt stuk.",
      "portal.tabLogin": "Inloggen",
      "portal.tabSignup": "Registreren",
      "portal.email": "E-mail",
      "portal.password": "Wachtwoord",
      "portal.forgot": "Wachtwoord vergeten?",
      "portal.createAccount": "Account aanmaken",
      "portal.authNote": "Met dit account stuur je ontwerpen in en volg je hier hun status.",
      "portal.recoveryIntro": "Kies een nieuw wachtwoord voor je account.",
      "portal.newPassword": "Nieuw wachtwoord",
      "portal.setPassword": "Wachtwoord instellen",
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

      document.title = lang === 'nl' ? 'Inloggen — ARTES STUDIO' : 'Login — ARTES STUDIO';
    });
  }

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
      const email = this.loginForm.value.email!;
      const password = this.loginForm.value.password!;

      this.loginService.login(email, password).subscribe({
        next: () => {
        },
        error: () => {
          this.authError = 'Login failed. Please verify your email and password.';
        }
      });
    } else {
      this.authError = 'Please enter a valid email and password.';
    }
  }

  onSignup(): void {
    this.clearMessages();
    if (this.signupForm.valid) {
      const email = this.signupForm.value.email!;
      const password = this.signupForm.value.password!;

      this.userService.addUser({ email, password, role: 'user' } as any).subscribe({
        next: () => {
          this.authSuccess = 'Account created. You can now log in.';
          this.signupForm.reset();
          this.switchTab('login');
        },
        error: (err) => {
          this.authError = 'Registration failed. This email might already be in use.';
        }
      });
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
    // Still mocked for now until you have a password reset endpoint
    this.authSuccess = this.t()['portal.checkEmail'];
  }

  onRecoverPassword(): void {
    this.clearMessages();
    if (this.recoveryForm.valid) {
      this.authSuccess = 'Password updated. Taking you to your dashboard…';
      setTimeout(() => {
        this.isRecoveryMode = false;
        this.router.navigate(['/home']); 
      }, 1500);
    } else {
      this.authError = 'Password must be at least 6 characters.';
    }
  }
}