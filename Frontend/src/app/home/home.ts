import { Component, ElementRef, OnInit, AfterViewInit, OnDestroy, ViewChild, inject, computed, effect, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import * as THREE from 'three';
import { ThemeService } from '../services/theme.service';
import { LanguageService } from '../services/language.service';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { switchMap, of } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { RingTheme } from '../models/ringtheme.models';
import { LoginService } from '../services/login.service';
import { CommissionService } from '../services/commission.service';
import {
  ALLOWED_FILE_EXTENSIONS,
  MAX_FILE_SIZE,
  MAX_FILES_PER_UPLOAD,
  METALS,
  METAL_LABELS,
  NewCommission,
  PIECE_TYPES,
  PIECE_TYPE_LABELS
} from '../models/commission.model';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class HomeComponent implements OnInit, AfterViewInit, OnDestroy {
  // Services
  private themeService = inject(ThemeService);
  private langService = inject(LanguageService);
  private route = inject(ActivatedRoute);
  private loginService = inject(LoginService);
  private commissionService = inject(CommissionService);

  // View State
  currentView: 'home' | 'commission' = 'home';
  isAuthenticated = this.loginService.isLoggedIn;
  submitStatus: '' | 'submit.sending' | 'submit.sent' | 'submit.loginRequired' | 'submit.failed'
    | 'submit.uploadFailed' | 'submit.limitReached' | 'submit.quotaReached' = '';
  fileError: '' | 'files.tooMany' | 'files.rejected' = '';
  readonly acceptedFiles = ALLOWED_FILE_EXTENSIONS.join(',');
  
  // Element Refs
  @ViewChild('fxCanvas') fxCanvasRef!: ElementRef<HTMLDivElement>;
  @ViewChild('fxCanvasLens') fxCanvasLensRef!: ElementRef<HTMLDivElement>;
  @ViewChild('ringLensFrame') ringLensFrameRef!: ElementRef<HTMLDivElement>;
  @ViewChild('stepsContainer') stepsContainerRef!: ElementRef<HTMLElement>;
  @ViewChild('fileInput') fileInputRef?: ElementRef<HTMLInputElement>;
  
  // Three.js Properties
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private group!: THREE.Group;
  private wireMaterial!: THREE.MeshBasicMaterial;
  private solidMaterial!: THREE.MeshStandardMaterial;
  private lights: { ambient: THREE.AmbientLight, key: THREE.DirectionalLight, fill: THREE.DirectionalLight, rim: THREE.PointLight } = {} as any;
  
  // Lens specific
  private lensScene!: THREE.Scene;
  private lensRenderer!: THREE.WebGLRenderer;
  private lensGroup!: THREE.Group;
  private lensWireMaterial!: THREE.MeshBasicMaterial;
  private lensSolidMaterial!: THREE.MeshStandardMaterial;
  private lensLights: typeof this.lights = {} as any;
  private raycaster = new THREE.Raycaster();
  private pointerNDC = new THREE.Vector2();
  private lensActive = false;
  private readonly LENS_RADIUS = 90;

  private rafId: number | null = null;
  private stageFloat = 0;
  // Section highlighted in the gauge: -1 is the hero, 0-4 are the steps.
  activeSection = signal(-1);
  private reduceMotion = false;
  private hasFinePointer = false;

  private readonly STEP_COUNT = 5;
  private lastViewportWidth = 0;
  
  // Comparison Slider
  comparePercent = 50;
  isDraggingCompare = false;

  // Form State
  uploadedFiles: File[] = [];
  commissionForm = new FormGroup({
    name: new FormControl('', Validators.required),
    studio: new FormControl(''),
    email: new FormControl('', [Validators.required, Validators.email]),
    phone: new FormControl('', Validators.required),
    vat: new FormControl(''),
    pieceType: new FormControl('Engagement ring'),
    metal: new FormControl('Yellow gold'),
    size: new FormControl(''),
    centerStone: new FormControl(''),
    accentStones: new FormControl(''),
    description: new FormControl('', Validators.required),
    notes: new FormControl(''),
    deadline: new FormControl('')
  });

  // --- Configuration ---
  private readonly RING_THEMES: Record<'light' | 'dark', RingTheme> = {
    dark: {
      keyframes: [
        { wire: 1.0, solid: 0.0, metal: 0.10, rough: 0.90, warm: 0.00, grid: 1.00, color: "#D8D8D8" },
        { wire: 0.85, solid: 0.28, metal: 0.15, rough: 0.85, warm: 0.06, grid: 0.85, color: "#5B6572" },
        { wire: 0.5, solid: 0.70, metal: 0.20, rough: 0.70, warm: 0.14, grid: 0.60, color: "#8B929B" },
        { wire: 0.12, solid: 1.00, metal: 0.35, rough: 0.50, warm: 0.24, grid: 0.30, color: "#B7BCC2" },
        { wire: 0.0, solid: 1.00, metal: 0.82, rough: 0.28, warm: 0.40, grid: 0.08, color: "#E4E7E9" }
      ],
      wireColor: "#D8D8D8", ambient: 0.85, keyIntensity: 1.5, keyColor: 0xf5f6f8,
      fillIntensity: 0.75, fillColor: 0xdcdcdc, rimColor: 0xdfe4e8, rimMultiplier: 3.2
    },
    light: {
      keyframes: [
        { wire: 1.0, solid: 0.0, metal: 0.10, rough: 0.90, warm: 0.00, grid: 1.00, color: "#B9BEC2" },
        { wire: 0.85, solid: 0.28, metal: 0.15, rough: 0.85, warm: 0.06, grid: 0.85, color: "#6B7378" },
        { wire: 0.5, solid: 0.70, metal: 0.20, rough: 0.70, warm: 0.14, grid: 0.60, color: "#7C8388" },
        { wire: 0.12, solid: 1.00, metal: 0.45, rough: 0.45, warm: 0.24, grid: 0.30, color: "#8E9498" },
        { wire: 0.0, solid: 1.00, metal: 0.65, rough: 0.34, warm: 0.40, grid: 0.08, color: "#A7ACB0" }
      ],
      wireColor: "#33383D", ambient: 0.55, keyIntensity: 1.1, keyColor: 0xffffff,
      fillIntensity: 0.5, fillColor: 0xd8dadc, rimColor: 0x4a4d50, rimMultiplier: 2.2
    }
  };

  private currentKeyframes = this.RING_THEMES['dark'].keyframes;
  private currentRimMultiplier = this.RING_THEMES['dark'].rimMultiplier;

  // Dictionary
  private readonly PT = {
    en: {
      "hero.eyebrow": "CAD for the trade",
      "hero.title1": "Every detail your client",
      "hero.title2": "described. Every dimension",
      "hero.title3": "your bench needs.",
      "hero.sub": "Send me the design. I return a casting-ready CAD file and photoreal renders your client can approve before a single gram of metal moves.",
      "hero.startCommission": "Start a design",
      "hero.seeHow": "See how it's built ↓",
      "step1.eyebrow": "01 — The design",
      "step1.title": "What your client already told you",
      "step1.body": "A phone sketch. A pinned photo. A ring size and a stone they inherited. Send it as it comes — I don't need a technical drawing to start one.",
      "step2.eyebrow": "02 — Blocking the form",
      "step2.title": "The shape finds its proportions",
      "step2.body": "Band width, shank profile, the weight of the piece in the hand — blocked out in 3D so the geometry is right before a single detail gets added.",
      "step3.eyebrow": "03 — Detailing & engineering",
      "step3.title": "Prongs, seats, and clearances",
      "step3.body": "Stone seats cut to the exact culet, prong height checked against your setter's tools, wall thickness held to what your caster needs.",
      "step4.eyebrow": "04 — The production file",
      "step4.title": "Ready for your caster, not just your screen",
      "step4.body": "STL for print, 3DM for your workflow, or a wax file — annotated with every dimension so nothing gets reinterpreted on the bench.",
      "step5.eyebrow": "05 — The render",
      "step5.title": "Something your client can say yes to",
      "step5.body": "Photoreal renders in desired materials — so approval happens before you cut metal, not after.",
      "portfolio.eyebrow": "Recent work",
      "portfolio.title": "From the last few commissions.",
      "portfolio.desc": "A handful of pieces built the same way — sketch to CAD to render. Hover a piece to see the file before the finish.",
      "portfolio.scrollHint": "Scroll for more →",
      "portfolio.note1": "Placeholder tiles — drop your own images into a ",
      "portfolio.note2": " folder next to this page, named to match (e.g. ",
      "portfolio.note3": ", ",
      "portfolio.note4": "), and they'll appear automatically. The CAD image shows on hover; skip it and only the render will show if you don't have one.",
      "port1.meta": "18k white gold · 1.2ct round",
      "port2.meta": "14k yellow gold · 0.8ct oval + halo",
      "port3.meta": "Platinum · 1.5ct emerald + trapezoids",
      "port4.meta": "18k rose gold · milgrain detail",
      "port5.meta": "Platinum · 0.9ct round bezel-set",
      "port6.meta": "18k yellow gold · mixed cut cluster",
      "compare.eyebrow": "See the difference",
      "compare.title": "Render vs. reality.",
      "compare.desc": "Drag to compare the CAD render against the finished, cast piece.",
      "compare.tagLeft": "CAD render",
      "compare.tagRight": "Final piece",
      "cta.eyebrow": "Next design",
      "cta.title": "Send whatever you've got.",
      "cta.desc": "A sketch, a reference photo, a stone spec sheet — attach it as it comes. I'll come back with a scope and a turnaround.",
      "cta.startCommission": "Start a commission",
      "cta.orEmail": "Or email directly at ",
      "cta.emailAddress": "info@artesdesign.be",
      "cta.deliv1": "CAD file (STL / 3DM)",
      "cta.deliv2": "Technical drawing",
      "cta.deliv3": "Photoreal renders",
      "cta.deliv4": "Revisions included",
      "footer.tagline": "Bespoke CAD for jewellers & goldsmiths",
      "commission.eyebrow": "Start a design",
      "commission.title": "Tell me about the piece.",
      "commission.intro": "Fill in what you already know — skip anything you don't. This becomes the starting point for the CAD file, so the more specific, the fewer rounds of back-and-forth before the first render.",
      "auth.gateMessage": "You'll need an account to submit a design — that's also how you'll check its status afterward. ",
      "auth.gateLink": "Log in or create one here",
      "form.name": "Your name",
      "form.studio": "Studio / company",
      "form.email": "Email",
      "form.phone": "Phone",
      "form.vat": "VAT number",
      "form.pieceType": "Piece type",
      "form.metal": "Metal",
      "form.size": "Ring size / dimensions",
      "form.centerStone": "Center stone",
      "form.accentStones": "Accent stones / pavé",
      "form.description": "Describe the piece",
      "form.files": "Reference files",
      "form.notes": "Additional notes",
      "form.deadline": "Needed by",
      "form.optional": "(optional)",
      "section.contact": "Contact",
      "section.piece": "The piece",
      "section.commission": "The design",
      "section.timeline": "Timeline",
      "submit.button": "Send this design",
      "submit.sending": "Sending your design…",
      "submit.sent": "Sent! You can track its status in the client portal.",
      "submit.loginRequired": "Please log in to submit a design.",
      "submit.failed": "Sending failed. Check the fields and try again.",
      "submit.portalLink": "Go to the portal",
      "submit.uploadFailed": "Your design was sent, but the files could not be uploaded. Please email them instead.",
      "submit.limitReached": "You have reached the maximum number of open commissions. Contact us if you need more.",
      "submit.quotaReached": "Your design was sent, but your upload limit is reached. Please email the files instead.",
      "files.hint": "JPG, PNG, WEBP, PDF, STL, 3DM or OBJ · max. 20 MB per file, 10 files",
      "files.tooMany": "You can attach up to 10 files.",
      "files.rejected": "Some files were skipped: only JPG, PNG, WEBP, PDF, STL, 3DM or OBJ up to 20 MB.",
      "files.remove": "Remove file",
      "direct.email": "Prefer to write it yourself? Email directly at "
    },
    nl: {
      "hero.eyebrow": "CAD voor de vakhandel",
      "hero.title1": "Elk detail dat je klant",
      "hero.title2": "beschreef. Elke maat",
      "hero.title3": "die je werkbank nodig heeft.",
      "hero.sub": "Stuur me het ontwerp. Ik lever een gietklaar CAD-bestand en fotorealistische renders die je klant kan goedkeuren voordat er één gram metaal beweegt.",
      "hero.startCommission": "Start een ontwerp",
      "hero.seeHow": "Bekijk hoe het werkt ↓",
      "step1.eyebrow": "01 — Het ontwerp",
      "step1.title": "Wat je klant je al vertelde",
      "step1.body": "Een schets op de telefoon. Een gepinde foto. Een ringmaat en een steen die ze erfden. Stuur het zoals het is — ik heb geen technische tekening nodig om te starten.",
      "step2.eyebrow": "02 — Vorm bepalen",
      "step2.title": "De vorm krijgt zijn verhoudingen",
      "step2.body": "Bandbreedte, profiel van de band, het gewicht van het stuk in de hand — uitgewerkt in 3D zodat de geometrie klopt voordat er één detail wordt toegevoegd.",
      "step3.eyebrow": "03 — Detaillering & techniek",
      "step3.title": "Griffen, zettingen en speling",
      "step3.body": "Zettingen op maat van de stenen, griffhoogte gecontroleerd aan de hand van het gereedschap van je zetter, wanddikte afgestemd op wat je gieter nodig heeft.",
      "step4.eyebrow": "04 — Het productiebestand",
      "step4.title": "Klaar voor je gieter, niet enkel voor je scherm",
      "step4.body": "STL om te printen, 3DM voor je workflow, of een wasmodel — met elke maat genoteerd, zodat niets op de bank verkeerd wordt geïnterpreteerd.",
      "step5.eyebrow": "05 — De render",
      "step5.title": "Iets waar je klant volmondig ja op zegt",
      "step5.body": "Fotorealistische renders in het gewenste materiaal — zodat goedkeuring gebeurt voordat je in het metaal zaagt, niet erna.",
      "portfolio.eyebrow": "Recent werk",
      "portfolio.title": "Uit de laatste commissies.",
      "portfolio.desc": "Een aantal stukken op dezelfde manier gemaakt — van schets naar CAD naar render. Beweeg over een stuk om het bestand te zien vóór de afwerking.",
      "portfolio.scrollHint": "Scroll voor meer →",
      "portfolio.note1": "Placeholders — plaats je eigen afbeeldingen in een ",
      "portfolio.note2": "-map naast deze pagina, met dezelfde naamgeving (bv. ",
      "portfolio.note3": ", ",
      "portfolio.note4": "), en ze verschijnen automatisch. De CAD-afbeelding verschijnt bij hover; laat die weg en enkel de render wordt getoond als je er geen hebt.",
      "port1.meta": "18k witgoud · 1.2ct rond",
      "port2.meta": "14k geelgoud · 0.8ct ovaal + halo",
      "port3.meta": "Platina · 1.5ct smaragd + trapezium",
      "port4.meta": "18k roségoud · millegrain detail",
      "port5.meta": "Platina · 0.9ct rond, chaton gezet",
      "port6.meta": "18k geelgoud · gemengde slijpvormen",
      "compare.eyebrow": "Bekijk het verschil",
      "compare.title": "Render vs. realiteit.",
      "compare.desc": "Sleep om de CAD-render te vergelijken met het afgewerkte, gegoten stuk.",
      "compare.tagLeft": "CAD render",
      "compare.tagRight": "Eindstuk",
      "cta.eyebrow": "Volgend ontwerp",
      "cta.title": "Stuur wat je hebt.",
      "cta.desc": "Een schets, een referentiefoto, een steenspecificatie — voeg het toe zoals het is. Ik kom terug met een scope en een doorlooptijd.",
      "cta.startCommission": "Start een ontwerp",
      "cta.orEmail": "Of mail rechtstreeks naar ",
      "cta.emailAddress": "info@artesdesign.be",
      "cta.deliv1": "CAD-bestand (STL / 3DM)",
      "cta.deliv2": "Technische tekening",
      "cta.deliv3": "Fotorealistische renders",
      "cta.deliv4": "Revisies inbegrepen",
      "footer.tagline": "Op maat gemaakte CAD voor juweliers & goudsmeden",
      "commission.eyebrow": "Start een ontwerp",
      "commission.title": "Vertel me over het stuk.",
      "commission.intro": "Vul in wat je al weet — sla over wat je niet weet. Dit is het startpunt voor het CAD-bestand, dus hoe specifieker, hoe minder heen-en-weer voor de eerste render.",
      "auth.gateMessage": "Je hebt een account nodig om een ontwerp te versturen — zo kun je ook de status ervan volgen. ",
      "auth.gateLink": "Log hier in of maak er een aan",
      "form.name": "Je naam",
      "form.studio": "Atelier / bedrijf",
      "form.email": "E-mail",
      "form.phone": "Telefoon",
      "form.vat": "Btw-nummer",
      "form.pieceType": "Soort stuk",
      "form.metal": "Metaal",
      "form.size": "Ringmaat / afmetingen",
      "form.centerStone": "Middensteen",
      "form.accentStones": "Bijstenen / pavé",
      "form.description": "Beschrijf het stuk",
      "form.files": "Referentiebestanden",
      "form.notes": "Extra opmerkingen",
      "form.deadline": "Nodig tegen",
      "form.optional": "(optioneel)",
      "section.contact": "Contact",
      "section.piece": "Het stuk",
      "section.commission": "Het ontwerp",
      "section.timeline": "Tijdlijn",
      "submit.button": "Verstuur dit ontwerp",
      "submit.sending": "Je ontwerp wordt verstuurd…",
      "submit.sent": "Verstuurd! Je kunt de status volgen in het klantenportaal.",
      "submit.loginRequired": "Log in om een ontwerp te versturen.",
      "submit.failed": "Versturen mislukt. Controleer de velden en probeer opnieuw.",
      "submit.portalLink": "Naar het portaal",
      "submit.uploadFailed": "Je ontwerp is verstuurd, maar de bestanden konden niet geüpload worden. Mail ze ons liever.",
      "submit.limitReached": "Je hebt het maximum aantal openstaande opdrachten bereikt. Neem contact op als je er meer nodig hebt.",
      "submit.quotaReached": "Je ontwerp is verstuurd, maar je uploadlimiet is bereikt. Mail de bestanden ons liever.",
      "files.hint": "JPG, PNG, WEBP, PDF, STL, 3DM of OBJ · max. 20 MB per bestand, 10 bestanden",
      "files.tooMany": "Je kunt maximaal 10 bestanden toevoegen.",
      "files.rejected": "Sommige bestanden zijn overgeslagen: alleen JPG, PNG, WEBP, PDF, STL, 3DM of OBJ tot 20 MB.",
      "files.remove": "Bestand verwijderen",
      "direct.email": "Liever zelf schrijven? Mail rechtstreeks naar "
    }
  } as const;

  t = computed(() => this.PT[this.langService.lang()]);

  readonly pieceTypes = PIECE_TYPES;
  readonly metals = METALS;
  pieceTypeLabels = computed(() => PIECE_TYPE_LABELS[this.langService.lang()]);
  metalLabels = computed(() => METAL_LABELS[this.langService.lang()]);

  constructor() {
    effect(() => {
      const theme = this.themeService.theme();
      this.applyRingTheme(theme);
    });
  }

  ngOnInit(): void {
    if (this.isAuthenticated()) this.resetCommissionForm(); // prefill e-mail
    this.reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.hasFinePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    
    this.route.fragment.subscribe(frag => {
      if (frag === 'commission') {
        this.currentView = 'commission';
        window.scrollTo({ top: 0 });
      } else {
        this.currentView = 'home';
        setTimeout(() => this.computeStage(), 0);
      }
    });
  }

  ngAfterViewInit(): void {
    if (typeof window !== 'undefined') {
      if (this.fxCanvasRef?.nativeElement) {
        this.initThreeJs();
        this.animate();
      }
      window.addEventListener('resize', this.onResize.bind(this));
      window.addEventListener('scroll', this.onScroll.bind(this), { passive: true });
    }
  }

  ngOnDestroy(): void {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize.bind(this));
    window.removeEventListener('scroll', this.onScroll.bind(this));
  }

  // UI Interactions
  switchView(view: 'home' | 'commission'): void {
    this.currentView = view;
    window.scrollTo({ top: 0 });
    
    if (view === 'home') {
      history.replaceState(null, '', window.location.pathname);
      setTimeout(() => {
        if (!this.scene && this.fxCanvasRef?.nativeElement) {
          this.initThreeJs();
          this.animate();
        }
        this.computeStage();
      }, 0);
    } else {
      history.replaceState(null, '', window.location.pathname + '#commission');
    }
  }

  scrollToSteps(): void {
    this.stepsContainerRef?.nativeElement.scrollIntoView({ behavior: 'smooth' });
  }

  jumpToStep(index: number): void {
    const stepEls = this.stepsContainerRef.nativeElement.querySelectorAll('.step');
    if (stepEls[index]) {
      stepEls[index].scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // Template binding instead of an inline onerror, which the CSP blocks.
  hideBrokenImage(event: Event): void {
    (event.target as HTMLElement).style.display = 'none';
  }

  // Form & File Handling
  // Same rules as the backend, so users see problems before submitting.
  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const selected = Array.from(input.files ?? []);
    const accepted = selected.filter(file => {
      const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
      return (ALLOWED_FILE_EXTENSIONS as readonly string[]).includes(ext)
        && file.size <= MAX_FILE_SIZE;
    });
    this.fileError = accepted.length < selected.length ? 'files.rejected' : '';
    if (accepted.length > MAX_FILES_PER_UPLOAD) this.fileError = 'files.tooMany';
    this.uploadedFiles = accepted.slice(0, MAX_FILES_PER_UPLOAD);
  }

  removeFile(index: number): void {
    this.uploadedFiles.splice(index, 1);
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  onSubmitCommission(): void {
    if (!this.isAuthenticated()) {
      this.submitStatus = 'submit.loginRequired';
      return;
    }
    if (this.commissionForm.invalid) return;

    this.commissionForm.disable();
    this.submitStatus = 'submit.sending';
    const files = [...this.uploadedFiles];
    let created = false;
    this.commissionService.createCommission(this.buildCommission()).pipe(
      switchMap(commission => {
        created = true;
        return files.length ? this.commissionService.uploadFiles(commission._id, files) : of(commission);
      })
    ).subscribe({
      next: () => {
        this.submitStatus = 'submit.sent';
        this.clearSubmittedForm();
      },
      error: (err: HttpErrorResponse) => {
        // The commission exists even when only the file upload failed.
        if (created) {
          this.submitStatus = /upload limit/i.test(err.error?.message ?? '')
            ? 'submit.quotaReached'
            : 'submit.uploadFailed';
        } else {
          this.submitStatus = err.status === 403 ? 'submit.limitReached' : 'submit.failed';
        }
        if (created) this.clearSubmittedForm();
        else this.commissionForm.enable();
      }
    });
  }

  // Optional fields left empty are omitted, so the backend validators skip them.
  private buildCommission(): NewCommission {
    const entries = Object.entries(this.commissionForm.getRawValue())
      .map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
      .filter(([, value]) => value !== '' && value !== null);
    return Object.fromEntries(entries) as NewCommission;
  }

  private clearSubmittedForm(): void {
    this.commissionForm.enable();
    this.resetCommissionForm();
    this.uploadedFiles = [];
    this.fileError = '';
    if (this.fileInputRef) this.fileInputRef.nativeElement.value = '';
  }

  private resetCommissionForm(): void {
    this.commissionForm.reset({
      pieceType: 'Engagement ring',
      metal: 'Yellow gold',
      email: this.loginService.getEmail() ?? ''
    });
  }

  // Compare Slider
  startCompareDrag(event: PointerEvent): void {
    this.isDraggingCompare = true;
    this.updateComparePosition(event);
    const wrap = event.currentTarget as HTMLElement;
    if (wrap.setPointerCapture) wrap.setPointerCapture(event.pointerId);
  }

  moveCompareDrag(event: PointerEvent): void {
    if (this.isDraggingCompare) {
      this.updateComparePosition(event);
    }
  }

  endCompareDrag(): void {
    this.isDraggingCompare = false;
  }

  private updateComparePosition(event: PointerEvent): void {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    let pct = ((event.clientX - rect.left) / rect.width) * 100;
    this.comparePercent = Math.max(0, Math.min(100, pct));
  }

  // Three.js Implementation
  private initThreeJs(): void {
    const mount = this.fxCanvasRef.nativeElement;
    const w = mount.clientWidth;
    const h = mount.clientHeight;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, w / h, 0.1, 100);
    this.camera.position.set(0, 0.25, 5.4);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    mount.appendChild(this.renderer.domElement);

    this.lights.ambient = new THREE.AmbientLight(0xffffff, 0.85);
    this.scene.add(this.lights.ambient);
    this.lights.key = new THREE.DirectionalLight(0xf5f6f8, 1.5);
    this.lights.key.position.set(3, 4, 3.5);
    this.scene.add(this.lights.key);
    this.lights.fill = new THREE.DirectionalLight(0xdcdcdc, 0.75);
    this.lights.fill.position.set(-4, -1, 2);
    this.scene.add(this.lights.fill);
    this.lights.rim = new THREE.PointLight(0xdfe4e8, 0, 8);
    this.lights.rim.position.set(-1.5, 1.5, -2);
    this.scene.add(this.lights.rim);

    this.group = new THREE.Group();
    this.group.rotation.x = 0.55;
    this.group.rotation.z = 0.08;
    this.scene.add(this.group);

    this.wireMaterial = new THREE.MeshBasicMaterial({ color: 0xD8D8D8, wireframe: true, transparent: true, opacity: 1 });
    this.solidMaterial = new THREE.MeshStandardMaterial({ color: 0x5B6572, metalness: 0.1, roughness: 0.9, transparent: true, opacity: 0 });

    const bandGeo = new THREE.TorusGeometry(1.05, 0.155, 28, 120);
    const bandSolid = new THREE.Mesh(bandGeo, this.solidMaterial);
    const bandWire = new THREE.Mesh(bandGeo, this.wireMaterial);
    this.group.add(bandSolid, bandWire);

    this.initLensScene(bandGeo, w, h);
    this.applyRingTheme(this.themeService.theme());
  }

  private initLensScene(geo: THREE.TorusGeometry, w: number, h: number): void {
    const lensMount = this.fxCanvasLensRef.nativeElement;
    this.lensScene = new THREE.Scene();
    
    this.lensLights.ambient = new THREE.AmbientLight(0xffffff, 0.85);
    this.lensScene.add(this.lensLights.ambient);
    this.lensLights.key = new THREE.DirectionalLight(0xf5f6f8, 1.5);
    this.lensLights.key.position.set(3, 4, 3.5);
    this.lensScene.add(this.lensLights.key);
    this.lensLights.fill = new THREE.DirectionalLight(0xdcdcdc, 0.75);
    this.lensLights.fill.position.set(-4, -1, 2);
    this.lensScene.add(this.lensLights.fill);
    this.lensLights.rim = new THREE.PointLight(0xdfe4e8, 0, 8);
    this.lensLights.rim.position.set(-1.5, 1.5, -2);
    this.lensScene.add(this.lensLights.rim);

    this.lensWireMaterial = new THREE.MeshBasicMaterial({ color: 0xD8D8D8, wireframe: true, transparent: true, opacity: 0 });
    this.lensSolidMaterial = new THREE.MeshStandardMaterial({ color: 0x5B6572, metalness: 0.1, roughness: 0.9, transparent: true, opacity: 1 });
    
    this.lensGroup = new THREE.Group();
    this.lensGroup.rotation.x = 0.55;
    this.lensGroup.rotation.z = 0.08;
    this.lensGroup.add(new THREE.Mesh(geo, this.lensSolidMaterial), new THREE.Mesh(geo, this.lensWireMaterial));
    this.lensScene.add(this.lensGroup);

    this.lensRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.lensRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.lensRenderer.setSize(w, h);
    lensMount.appendChild(this.lensRenderer.domElement);

    if (this.hasFinePointer) {
      window.addEventListener('pointermove', (e) => this.onPointerMoveLens(e, this.group.children));
    }
  }

  private onPointerMoveLens(e: PointerEvent, targets: THREE.Object3D[]): void {
    if (this.currentView !== 'home') return;
    
    this.pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    this.pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    
    const hits = this.raycaster.intersectObjects(targets, false);
    this.lensActive = hits.length > 0;

    const frame = this.ringLensFrameRef.nativeElement;
    const mount = this.fxCanvasLensRef.nativeElement;
    
    if (this.lensActive) {
      mount.style.clipPath = `circle(${this.LENS_RADIUS}px at ${e.clientX}px ${e.clientY}px)`;
      frame.style.display = "block";
      frame.style.left = `${e.clientX}px`;
      frame.style.top = `${e.clientY}px`;
    } else {
      mount.style.clipPath = "circle(0px at 50% 50%)";
      frame.style.display = "none";
    }
  }

  private applyRingTheme(themeName: 'light' | 'dark'): void {
    if (!this.wireMaterial) return;
    
    const t = this.RING_THEMES[themeName];
    this.currentKeyframes = t.keyframes;
    this.currentRimMultiplier = t.rimMultiplier;
    
    this.wireMaterial.color.set(t.wireColor);
    this.lights.ambient.intensity = t.ambient;
    this.lights.key.intensity = t.keyIntensity;
    this.lights.key.color.set(t.keyColor);
    this.lights.fill.intensity = t.fillIntensity;
    this.lights.fill.color.set(t.fillColor);
    this.lights.rim.color.set(t.rimColor);

    this.lensWireMaterial.color.set(t.wireColor);
    this.lensLights.ambient.intensity = t.ambient;
    this.lensLights.key.intensity = t.keyIntensity;
    this.lensLights.key.color.set(t.keyColor);
    this.lensLights.fill.intensity = t.fillIntensity;
    this.lensLights.fill.color.set(t.fillColor);
    this.lensLights.rim.color.set(t.rimColor);
  }

  private lerp(a: number, b: number, t: number) { return a + (b - a) * t; }
  private paramsAt(stage: number) {
    const i = Math.max(0, Math.min(this.currentKeyframes.length - 2, Math.floor(stage)));
    const t = Math.max(0, Math.min(1, stage - i));
    const a = this.currentKeyframes[i];
    const b = this.currentKeyframes[i + 1];
    return {
      wire: this.lerp(a.wire, b.wire, t),
      solid: this.lerp(a.solid, b.solid, t),
      metal: this.lerp(a.metal, b.metal, t),
      rough: this.lerp(a.rough, b.rough, t),
      warm: this.lerp(a.warm, b.warm, t),
      grid: this.lerp(a.grid, b.grid, t),
      colorA: a.color, colorB: b.color, t
    };
  }

  private animate = (): void => {
    if (!this.renderer) return;

    const p = this.paramsAt(this.stageFloat);
    this.wireMaterial.opacity = p.wire;
    this.solidMaterial.opacity = p.solid;

    const c1 = new THREE.Color(p.colorA);
    const c2 = new THREE.Color(p.colorB);
    this.solidMaterial.color.copy(c1).lerp(c2, p.t);
    this.solidMaterial.metalness = p.metal;
    this.solidMaterial.roughness = p.rough;
    this.lights.rim.intensity = p.warm * this.currentRimMultiplier;

    if (!this.reduceMotion) {
      this.group.rotation.y += 0.0035;
    }

    const lensStage = Math.max(0, Math.min(4, 4 - this.stageFloat));
    const lp = this.paramsAt(lensStage);
    this.lensWireMaterial.opacity = lp.wire;
    this.lensSolidMaterial.opacity = lp.solid;
    this.lensSolidMaterial.color.copy(new THREE.Color(lp.colorA)).lerp(new THREE.Color(lp.colorB), lp.t);
    this.lensSolidMaterial.metalness = lp.metal;
    this.lensSolidMaterial.roughness = lp.rough;
    this.lensLights.rim.intensity = lp.warm * this.currentRimMultiplier;
    this.lensGroup.rotation.y = this.group.rotation.y;

    this.renderer.render(this.scene, this.camera);
    if (this.lensActive) {
      this.lensRenderer.render(this.lensScene, this.camera);
    }
    
    this.rafId = requestAnimationFrame(this.animate);
  }

  private onResize(): void {
    if (window.innerWidth === this.lastViewportWidth) return;
    this.lastViewportWidth = window.innerWidth;
    
    if (!this.camera || !this.fxCanvasRef) return;
    const w = this.fxCanvasRef.nativeElement.clientWidth;
    const h = this.fxCanvasRef.nativeElement.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.lensRenderer.setSize(w, h);
    this.computeStage();
  }

  private onScroll(): void {
    if (this.currentView === 'home') {
      requestAnimationFrame(() => this.computeStage());
    }
  }

  private computeStage(): void {
    if (!this.stepsContainerRef) return;
    const rect = this.stepsContainerRef.nativeElement.getBoundingClientRect();
    const vh = window.innerHeight;
    const total = rect.height - vh;
    const progress = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 0;
    this.stageFloat = progress * (this.STEP_COUNT - 1);
    
    const p = this.paramsAt(this.stageFloat);
    const gridEl = document.getElementById('fx-grid');
    const warmEl = document.getElementById('fx-warm');
    if (gridEl) gridEl.style.opacity = p.grid.toString();
    if (warmEl) warmEl.style.opacity = p.warm.toString();

    // The last step whose top has passed the middle of the screen is the current one.
    const steps = this.stepsContainerRef.nativeElement.querySelectorAll('.step') as NodeListOf<HTMLElement>;
    let active = -1;
    steps.forEach((step, i) => {
      if (step.getBoundingClientRect().top <= vh / 2) active = i;
    });
    this.activeSection.set(active);

    const cards = this.stepsContainerRef.nativeElement.querySelectorAll('.step-card') as NodeListOf<HTMLElement>;
    cards.forEach(card => {
      const cardRect = card.getBoundingClientRect();
      const offset = Math.abs((cardRect.top + cardRect.height / 2) - vh / 2);
      const raw = Math.min(1, offset / (vh * 0.42));
      const t = raw * raw * (3 - 2 * raw);
      card.style.opacity = String(1 - t * 0.45);
      card.style.transform = `translateY(${t * 6}px)`;
    });
  }
}