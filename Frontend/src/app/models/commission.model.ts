export const COMMISSION_STATUSES = [
  'received',
  'in_progress',
  'awaiting_approval',
  'complete',
  'on_hold'
] as const;
export type CommissionStatus = (typeof COMMISSION_STATUSES)[number];

// Shared by portal and admin so both show the same status names.
export const COMMISSION_STATUS_LABELS: Record<'en' | 'nl', Record<CommissionStatus, string>> = {
  en: {
    received: 'Received',
    in_progress: 'In progress',
    awaiting_approval: 'Awaiting approval',
    complete: 'Complete',
    on_hold: 'On hold'
  },
  nl: {
    received: 'Ontvangen',
    in_progress: 'In uitvoering',
    awaiting_approval: 'Wacht op goedkeuring',
    complete: 'Afgerond',
    on_hold: 'On hold'
  }
};

// Same limits as the backend (Backend/src/commissions/reference-files.ts).
export const ALLOWED_FILE_EXTENSIONS = [
  '.jpg', '.jpeg', '.png', '.webp', '.pdf', '.stl', '.3dm', '.obj'
] as const;
export const MAX_FILE_SIZE = 20 * 1024 * 1024;
export const MAX_FILES_PER_UPLOAD = 10;

export interface ReferenceFile {
  _id: string;
  originalName: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

// Field names match the backend schema (Backend/src/commissions/schemas).
export interface Commission {
  _id: string;
  owner: string;
  status: CommissionStatus;
  name: string;
  studio?: string;
  email: string;
  phone: string;
  vat?: string;
  pieceType?: string;
  metal?: string;
  size?: string;
  centerStone?: string;
  accentStones?: string;
  description: string;
  referenceFiles: ReferenceFile[];
  notes?: string;
  deadline?: string;
  createdAt: string;
  updatedAt: string;
}

// Body for POST /commissions: owner, status and files are set by the server.
export type NewCommission = Pick<Commission, 'name' | 'email' | 'phone' | 'description'> &
  Partial<Pick<Commission,
    'studio' | 'vat' | 'pieceType' | 'metal' | 'size' | 'centerStone' | 'accentStones' |
    'notes' | 'deadline'>>;
