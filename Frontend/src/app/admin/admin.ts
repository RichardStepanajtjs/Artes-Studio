import { Component, OnInit, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl, Validators, FormsModule } from '@angular/forms';
import { Commission } from '../models/commission.model';
import { ThemeService } from '../services/theme.service';
import { LanguageService } from '../services/language.service';
import { NavComponent } from '../nav/nav';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterLink], 
  templateUrl: './admin.html',
  styleUrl: './admin.css',
})
export class AdminComponent implements OnInit {
  // Inject the services using the inject() function
  private themeService = inject(ThemeService);
  private langService = inject(LanguageService);

  isAuthenticated = false;
  loginError = '';
  passwordVisible = false;

  statusFilter = 'all';
  allCommissions: Commission[] = [];
  filteredCommissions: Commission[] = [];

  readonly STATUS_LABELS: Record<string, string> = {
    received: 'Received',
    in_progress: 'In progress',
    awaiting_approval: 'Awaiting approval',
    complete: 'Complete',
    on_hold: 'On hold'
  };
  readonly ALL_STATUSES = Object.keys(this.STATUS_LABELS);

  form = new FormGroup({
    email: new FormControl('', [Validators.required, Validators.email]),
    password: new FormControl('', Validators.required)
  });

  constructor() {
    effect(() => {
      const theme = this.themeService.theme();
      const lang = this.langService.lang();
      const qs = `?theme=${theme}&lang=${lang}`;
      
      try {
        history.replaceState(null, '', window.location.pathname + qs + window.location.hash);
      } catch (e) {}
    });
  }

  ngOnInit(): void {
    this.checkSession();
  }

  togglePasswordVisibility(): void {
    this.passwordVisible = !this.passwordVisible;
  }
  
  onSubmit(): void {
    this.loginError = '';
    if (this.form.valid) {
      this.isAuthenticated = true;
      this.loadCommissions();
    } else {
      this.loginError = 'Please enter a valid email and password.';
    }
  }

  logout(): void {
    this.isAuthenticated = false;
    this.form.reset();
    this.allCommissions = [];
    this.filteredCommissions = [];
  }

  private checkSession(): void {
    this.isAuthenticated = false; 
    if (this.isAuthenticated) {
      this.loadCommissions();
    }
  }

  private loadCommissions(): void {
    this.allCommissions = [{
      id: '1', client_name: 'Jane Doe', client_email: 'jane@example.com',
      client_phone: '555-0199', piece_type: 'Custom Necklace',
      description: 'Gold chain with a small pendant.', status: 'received',
      created_at: new Date().toISOString()
    }];
    this.filterCommissions();
  }

  filterCommissions(): void {
    if (this.statusFilter === 'all') {
      this.filteredCommissions = [...this.allCommissions];
    } else {
      this.filteredCommissions = this.allCommissions.filter(c => c.status === this.statusFilter);
    }
  }

  updateCommissionStatus(id: string, newStatus: string): void {
    const commission = this.allCommissions.find(c => c.id === id);
    if (commission) {
      commission.status = newStatus;
      this.filterCommissions();
    }
  }
}