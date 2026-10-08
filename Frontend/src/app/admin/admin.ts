import { Component, OnInit, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Commission } from '../models/commission.model';
import { ThemeService } from '../services/theme.service';
import { LanguageService } from '../services/language.service';
import { LoginService } from '../services/login.service';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
})
export class AdminComponent implements OnInit {
  // Access is enforced by adminGuard (route) and the backend (API).
  private themeService = inject(ThemeService);
  private langService = inject(LanguageService);
  private loginService = inject(LoginService);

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
    this.loadCommissions();
  }

  logout(): void {
    this.loginService.logout();
  }

  // Mock data until the commissions API exists (roadmap phase 3).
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
