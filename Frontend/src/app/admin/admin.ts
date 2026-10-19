import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  Commission,
  CommissionStatus,
  COMMISSION_STATUSES,
  COMMISSION_STATUS_LABELS,
  METAL_LABELS,
  PIECE_TYPE_LABELS,
  ReferenceFile
} from '../models/commission.model';
import { saveBlob } from '../utils/save-blob';
import { ThemeService } from '../services/theme.service';
import { LanguageService } from '../services/language.service';
import { LoginService } from '../services/login.service';
import { CommissionService } from '../services/commission.service';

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
  private commissionService = inject(CommissionService);

  statusFilter: CommissionStatus | 'all' = 'all';
  commissions = signal<Commission[]>([]);
  loading = signal(true);
  error = signal(false);

  readonly ALL_STATUSES = COMMISSION_STATUSES;
  statusLabels = computed(() => COMMISSION_STATUS_LABELS[this.langService.lang()]);
  pieceTypeLabels = computed(() => PIECE_TYPE_LABELS[this.langService.lang()]);
  metalLabels = computed(() => METAL_LABELS[this.langService.lang()]);

  private readonly PT = {
    en: {
      "admin.eyebrow": "Admin",
      "admin.title": "Incoming commissions.",
      "admin.logout": "Log out",
      "admin.filter": "Filter",
      "admin.allStatuses": "All statuses",
      "admin.error": "Something went wrong talking to the server. Please try again.",
      "admin.loading": "Loading commissions…",
      "admin.empty": "No commissions match this status.",
      "admin.customPiece": "Custom piece",
      "admin.submitted": "Submitted",
      "admin.email": "Email",
      "admin.phone": "Phone",
      "admin.vat": "VAT",
      "admin.metal": "Metal",
      "admin.size": "Size",
      "admin.centerStone": "Center stone",
      "admin.accentStones": "Accent stones",
      "admin.deadline": "Needed by",
      "admin.download": "Download"
    },
    nl: {
      "admin.eyebrow": "Admin",
      "admin.title": "Binnengekomen opdrachten.",
      "admin.logout": "Uitloggen",
      "admin.filter": "Filter",
      "admin.allStatuses": "Alle statussen",
      "admin.error": "Er ging iets mis bij het contact met de server. Probeer het opnieuw.",
      "admin.loading": "Opdrachten laden…",
      "admin.empty": "Geen opdrachten met deze status.",
      "admin.customPiece": "Maatwerk",
      "admin.submitted": "Ingediend",
      "admin.email": "E-mail",
      "admin.phone": "Telefoon",
      "admin.vat": "Btw",
      "admin.metal": "Metaal",
      "admin.size": "Maat",
      "admin.centerStone": "Middensteen",
      "admin.accentStones": "Bijstenen",
      "admin.deadline": "Nodig tegen",
      "admin.download": "Downloaden"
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
    });
  }

  ngOnInit(): void {
    this.loadCommissions();
  }

  logout(): void {
    this.loginService.logout();
  }

  // The status filter is applied by the backend (?status=).
  loadCommissions(): void {
    this.loading.set(true);
    this.error.set(false);
    const status = this.statusFilter === 'all' ? undefined : this.statusFilter;
    this.commissionService.getCommissions(status).subscribe({
      next: commissions => {
        this.commissions.set(commissions);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      }
    });
  }

  updateCommissionStatus(commission: Commission, newStatus: CommissionStatus): void {
    const previous = commission.status;
    this.setStatus(commission._id, newStatus);
    this.commissionService.updateStatus(commission._id, newStatus).subscribe({
      next: () => {
        // Drop the card when it no longer matches the active filter.
        if (this.statusFilter !== 'all' && this.statusFilter !== newStatus) {
          this.commissions.update(list => list.filter(c => c._id !== commission._id));
        }
      },
      error: () => {
        this.setStatus(commission._id, previous);
        this.error.set(true);
      }
    });
  }

  download(commission: Commission, file: ReferenceFile): void {
    this.commissionService.downloadFile(commission._id, file._id).subscribe({
      next: blob => saveBlob(blob, file.originalName),
      error: () => this.error.set(true)
    });
  }

  formatSize(bytes: number): string {
    if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString(this.langService.lang(), {
      year: 'numeric', month: 'short', day: 'numeric'
    });
  }

  private setStatus(id: string, status: CommissionStatus): void {
    this.commissions.update(list => list.map(c => (c._id === id ? { ...c, status } : c)));
  }
}
