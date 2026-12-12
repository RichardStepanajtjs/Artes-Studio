import { Component, inject, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ThemeService } from '../services/theme.service';
import { LanguageService } from '../services/language.service';
import { LoginService } from '../services/login.service';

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

  // View State
  activeTab: 'login' | 'signup' = 'login';
  // Read before the constructor effect rewrites the URL. New links carry the
  // token in the fragment (#reset=), older ones in the query string.
  private resetToken = readResetToken();
  isRecoveryMode = Boolean(this.resetToken);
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
    password: new FormControl('', [
      Validators.required, Validators.minLength(8), Validators.maxLength(72)
    ])
  });

  recoveryForm = new FormGroup({
    password: new FormControl('', [
      Validators.required, Validators.minLength(8), Validators.maxLength(72)
    ])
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
      "portal.checkEmail": "Check your email for a password reset link.",
      "portal.show": "Show",
      "portal.hide": "Hide",
      "error.loginFailed": "Login failed. Please verify your email and password.",
      "error.loginInvalid": "Please enter a valid email and password.",
      "error.tooManyAttempts": "Too many attempts. Please wait a minute and try again.",
      "error.server": "Something went wrong. Please try again later.",
      "error.emailTaken": "This email is already registered. Log in instead.",
      "error.signupInvalid": "Please provide a valid email and a password of 8 to 72 characters.",
      "error.forgotNeedsEmail": "Enter your email above first, then tap \"Forgot password?\" again.",
      "error.passwordLength": "Password must be 8 to 72 characters.",
      "error.resetInvalid": "This reset link is invalid or has expired. Request a new one.",
      "success.accountCreated": "Account created. You can now log in.",
      "success.passwordUpdated": "Password updated. You can now log in."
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
      "portal.checkEmail": "Controleer je e-mail voor een wachtwoordherstel link.",
      "portal.show": "Toon",
      "portal.hide": "Verberg",
      "error.loginFailed": "Inloggen mislukt. Controleer je e-mailadres en wachtwoord.",
      "error.loginInvalid": "Vul een geldig e-mailadres en wachtwoord in.",
      "error.tooManyAttempts": "Te veel pogingen. Wacht een minuut en probeer opnieuw.",
      "error.server": "Er ging iets mis. Probeer het later opnieuw.",
      "error.emailTaken": "Dit e-mailadres is al geregistreerd. Log in.",
      "error.signupInvalid": "Vul een geldig e-mailadres en een wachtwoord van 8 tot 72 tekens in.",
      "error.forgotNeedsEmail": "Vul eerst hierboven je e-mailadres in en tik dan opnieuw op \"Wachtwoord vergeten?\".",
      "error.passwordLength": "Het wachtwoord moet 8 tot 72 tekens lang zijn.",
      "error.resetInvalid": "Deze herstellink is ongeldig of verlopen. Vraag een nieuwe aan.",
      "success.accountCreated": "Account aangemaakt. Je kunt nu inloggen.",
      "success.passwordUpdated": "Wachtwoord gewijzigd. Je kunt nu inloggen."
    }
  } as const;

  t = computed(() => this.PT[this.langService.lang()]);

  constructor() {
    effect(() => {
      const theme = this.themeService.theme();
      const lang = this.langService.lang();
      const qs = `?theme=${theme}&lang=${lang}`;
      
      try {
        // Drops the reset token from the address bar and browser history.
        const hash = /reset=/.test(window.location.hash) ? '' : window.location.hash;
        history.replaceState(null, '', window.location.pathname + qs + hash);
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
        error: (err: HttpErrorResponse) => {
          this.authError = this.errorMessage(err, 'error.loginFailed');
        }
      });
    } else {
      this.authError = this.t()['error.loginInvalid'];
    }
  }

  onSignup(): void {
    this.clearMessages();
    if (this.signupForm.valid) {
      const email = this.signupForm.value.email!;
      const password = this.signupForm.value.password!;

      this.loginService.signup(email, password).subscribe({
        next: () => {
          this.signupForm.reset();
          this.switchTab('login');
          this.loginForm.patchValue({ email });
          this.authSuccess = this.t()['success.accountCreated'];
        },
        error: (err: HttpErrorResponse) => {
          this.authError = err.status === 409
            ? this.t()['error.emailTaken']
            : this.errorMessage(err, 'error.signupInvalid');
        }
      });
    } else {
      this.authError = this.t()['error.signupInvalid'];
    }
  }

  onForgotPassword(): void {
    this.clearMessages();
    const emailControl = this.loginForm.controls.email;
    if (!emailControl.value || emailControl.invalid) {
      this.authError = this.t()['error.forgotNeedsEmail'];
      return;
    }

    // The API answers the same for unknown addresses, so this always shows success.
    this.loginService.requestPasswordReset(emailControl.value).subscribe({
      next: () => {
        this.authSuccess = this.t()['portal.checkEmail'];
      },
      error: (err: HttpErrorResponse) => {
        this.authError = this.errorMessage(err, 'error.loginInvalid');
      }
    });
  }

  onRecoverPassword(): void {
    this.clearMessages();
    if (!this.recoveryForm.valid || !this.resetToken) {
      this.authError = this.t()['error.passwordLength'];
      return;
    }

    const password = this.recoveryForm.value.password!;
    this.loginService.recoverPassword(password, this.resetToken).subscribe({
      next: () => {
        this.leaveRecoveryMode();
        this.authSuccess = this.t()['success.passwordUpdated'];
      },
      error: (err: HttpErrorResponse) => {
        // An unusable link: back to the login form, where a new one can be requested.
        if (err.status === 400) {
          this.leaveRecoveryMode();
          this.authError = this.t()['error.resetInvalid'];
        } else {
          this.authError = this.errorMessage(err, 'error.resetInvalid');
        }
      }
    });
  }

  private leaveRecoveryMode(): void {
    this.resetToken = null;
    this.recoveryForm.reset();
    this.isRecoveryMode = false;
    this.switchTab('login');
  }

  private errorMessage(
    err: HttpErrorResponse,
    fallback:
      | 'error.loginFailed'
      | 'error.loginInvalid'
      | 'error.signupInvalid'
      | 'error.resetInvalid'
  ): string {
    if (err.status === 429) return this.t()['error.tooManyAttempts'];
    if (err.status === 0 || err.status >= 500) return this.t()['error.server'];
    return this.t()[fallback];
  }
}

function readResetToken(): string | null {
  const fromHash = new URLSearchParams(window.location.hash.slice(1)).get('reset');
  return fromHash ?? new URLSearchParams(window.location.search).get('reset');
}
