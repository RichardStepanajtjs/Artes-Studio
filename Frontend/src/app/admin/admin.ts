import { Component, HostListener, OnInit, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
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
import { CommissionService } from '../services/commission.service';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
})
export class AdminComponent implements OnInit {
  // Access is enforced by adminGuard (route) and the backend (API).
  private themeService = inject(ThemeService);
  private langService = inject(LanguageService);
  private commissionService = inject(CommissionService);

  statusFilter: CommissionStatus | 'all' = 'all';
  commissions = signal<Commission[]>([]);
  loading = signal(true);
  error = signal(false);

  readonly ALL_STATUSES = COMMISSION_STATUSES;
  readonly FILTER_OPTIONS = ['all', ...COMMISSION_STATUSES] as const;
  // Key of the open status menu: a commission id, 'filter', or null.
  statusMenu = signal<string | null>(null);
  statusLabels = computed(() => COMMISSION_STATUS_LABELS[this.langService.lang()]);
  pieceTypeLabels = computed(() => PIECE_TYPE_LABELS[this.langService.lang()]);
  metalLabels = computed(() => METAL_LABELS[this.langService.lang()]);

  private readonly PT = {
    en: {
      "admin.eyebrow": "Admin",
      "admin.title": "Incoming commissions.",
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
      "admin.download": "Download",
      "admin.status": "Status",
      "admin.client": "Client",
      "admin.name": "Name",
      "admin.studio": "Studio",
      "admin.piece": "Piece",
      "admin.type": "Type",
      "admin.description": "Description",
      "admin.notes": "Notes",
      "admin.files": "Reference files"
    },
    nl: {
      "admin.eyebrow": "Admin",
      "admin.title": "Binnengekomen opdrachten.",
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
      "admin.download": "Downloaden",
      "admin.status": "Status",
      "admin.client": "Klant",
      "admin.name": "Naam",
      "admin.studio": "Atelier",
      "admin.piece": "Stuk",
      "admin.type": "Type",
      "admin.description": "Omschrijving",
      "admin.notes": "Opmerkingen",
      "admin.files": "Referentiebestanden"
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

  toggleStatusMenu(key: string, event: Event): void {
    event.stopPropagation();
    const opening = this.statusMenu() !== key;
    this.statusMenu.set(opening ? key : null);
    if (opening) setTimeout(() => this.focusOption(key));
  }

  @HostListener('document:click')
  closeStatusMenu(): void {
    this.statusMenu.set(null);
  }

  chooseStatus(commission: Commission, status: CommissionStatus): void {
    this.closeMenuAndRefocus(commission._id);
    if (status !== commission.status) this.updateCommissionStatus(commission, status);
  }

  chooseFilter(status: CommissionStatus | 'all'): void {
    this.closeMenuAndRefocus('filter');
    if (status === this.statusFilter) return;
    this.statusFilter = status;
    this.loadCommissions();
  }

  // Arrow keys move between options, Escape closes, Tab leaves the menu.
  onStatusMenuKey(event: KeyboardEvent, key: string): void {
    const options = Array.from(
      (event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('.status-option')
    );
    const index = options.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      options[(index + step + options.length) % options.length]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      options[event.key === 'Home' ? 0 : options.length - 1]?.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.closeMenuAndRefocus(key);
    } else if (event.key === 'Tab') {
      this.statusMenu.set(null);
    }
  }

  private closeMenuAndRefocus(key: string): void {
    this.statusMenu.set(null);
    document.getElementById('status-trigger-' + key)?.focus();
  }

  private focusOption(key: string): void {
    const menu = document.getElementById('status-menu-' + key);
    const current = menu?.querySelector<HTMLElement>('.is-current');
    (current ?? menu?.querySelector<HTMLElement>('.status-option'))?.focus();
  }

  // Cards start collapsed; several can be open at once.
  private openIds = signal<ReadonlySet<string>>(new Set());

  isOpen(id: string): boolean {
    return this.openIds().has(id);
  }

  toggle(id: string): void {
    this.openIds.update(ids => {
      const next = new Set(ids);
      if (!next.delete(id)) next.add(id);
      return next;
    });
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
