import { Component, OnInit, inject, computed, effect, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ThemeService } from '../services/theme.service';
import { LanguageService } from '../services/language.service';
import { CommissionService } from '../services/commission.service';
import {
  Commission,
  COMMISSION_STATUS_LABELS,
  METAL_LABELS,
  PIECE_TYPE_LABELS,
  ReferenceFile
} from '../models/commission.model';
import { saveBlob } from '../utils/save-blob';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-portal',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './portal.html',
  styleUrl: './portal.css',
})
export class PortalComponent implements OnInit {
  private themeService = inject(ThemeService);
  private langService = inject(LanguageService);
  private commissionService = inject(CommissionService);

  // Data State
  commissions = signal<Commission[]>([]);
  loading = signal(true);
  loadFailed = signal(false);
  downloadFailed = signal(false);

  statusLabels = computed(() => COMMISSION_STATUS_LABELS[this.langService.lang()]);
  pieceTypeLabels = computed(() => PIECE_TYPE_LABELS[this.langService.lang()]);
  metalLabels = computed(() => METAL_LABELS[this.langService.lang()]);

  private readonly PT = {
    en: {
      "portal.eyebrow": "Client Portal",
      "portal.dashTitle": "Your commissions.",
      "portal.emptyState": "Nothing here yet. Once you send in a design, it'll show up here with its status.",
      "portal.loading": "Loading your commissions…",
      "portal.loadFailed": "Your commissions could not be loaded. Please try again later.",
      "portal.customPiece": "Custom piece",
      "portal.submitted": "Submitted",
      "portal.newDesign": "Start a new design",
      "portal.download": "Download",
      "portal.downloadFailed": "The file could not be downloaded. Please try again.",
      "portal.piece": "Your piece",
      "portal.orderNumber": "Order number",
      "portal.type": "Type",
      "portal.metal": "Metal",
      "portal.size": "Size",
      "portal.centerStone": "Center stone",
      "portal.accentStones": "Accent stones",
      "portal.deadline": "Needed by",
      "portal.description": "Description",
      "portal.notes": "Notes",
      "portal.files": "Reference files"
    },
    nl: {
      "portal.eyebrow": "Klantenportaal",
      "portal.dashTitle": "Jouw ontwerpen.",
      "portal.emptyState": "Nog niets hier. Zodra je een ontwerp instuurt, verschijnt deze hier met de status.",
      "portal.loading": "Je ontwerpen worden geladen…",
      "portal.loadFailed": "Je ontwerpen konden niet geladen worden. Probeer het later opnieuw.",
      "portal.customPiece": "Ontwerp op maat",
      "portal.submitted": "Ingestuurd",
      "portal.newDesign": "Start een nieuw ontwerp",
      "portal.download": "Download",
      "portal.downloadFailed": "Het bestand kon niet gedownload worden. Probeer opnieuw.",
      "portal.piece": "Jouw stuk",
      "portal.orderNumber": "Ordernummer",
      "portal.type": "Type",
      "portal.metal": "Metaal",
      "portal.size": "Maat",
      "portal.centerStone": "Middensteen",
      "portal.accentStones": "Bijstenen",
      "portal.deadline": "Nodig tegen",
      "portal.description": "Omschrijving",
      "portal.notes": "Opmerkingen",
      "portal.files": "Referentiebestanden"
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
    this.commissionService.getCommissions().subscribe({
      next: commissions => {
        this.commissions.set(commissions);
        this.loading.set(false);
      },
      error: () => {
        this.loadFailed.set(true);
        this.loading.set(false);
      }
    });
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

  download(commission: Commission, file: ReferenceFile): void {
    this.downloadFailed.set(false);
    this.commissionService.downloadFile(commission._id, file._id).subscribe({
      next: blob => saveBlob(blob, file.originalName),
      error: () => this.downloadFailed.set(true)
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
}
