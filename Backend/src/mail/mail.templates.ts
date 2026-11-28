import type {
  CommissionDocument,
  CommissionStatus,
} from '../commissions/schemas/commissions.schema.js';

export interface MailContent {
  subject: string;
  text: string;
  html: string;
}

// A paragraph of plain text, or a link that is shown as its own URL.
type Block = string | { href: string };

// Same names as the frontend (Frontend/src/app/models/commission.model.ts).
const STATUS_LABELS: Record<'en' | 'nl', Record<CommissionStatus, string>> = {
  en: {
    received: 'Received',
    in_progress: 'In progress',
    awaiting_approval: 'Awaiting approval',
    complete: 'Complete',
    on_hold: 'On hold',
  },
  nl: {
    received: 'Ontvangen',
    in_progress: 'In uitvoering',
    awaiting_approval: 'Wacht op goedkeuring',
    complete: 'Afgerond',
    on_hold: 'On hold',
  },
};

export function passwordResetMail(link: string): MailContent {
  return bilingual(
    'Reset your password / Wachtwoord opnieuw instellen',
    [
      'We received a request to reset the password of your Artes Studio account. Use this link within one hour:',
      { href: link },
      'If you did not ask for this, you can ignore this e-mail.',
    ],
    [
      'We hebben een verzoek ontvangen om het wachtwoord van je Artes Studio-account opnieuw in te stellen. Gebruik deze link binnen een uur:',
      { href: link },
      'Heb je dit niet aangevraagd? Dan kun je deze e-mail negeren.',
    ],
  );
}

export function newCommissionMail(
  commission: CommissionDocument,
  adminUrl: string,
): MailContent {
  const details = (labels: string[]): string[] =>
    [
      commission.orderNumber,
      commission.name,
      commission.studio,
      commission.email,
      commission.phone,
      commission.pieceType,
      commission.metal,
    ]
      .map((value, i) => (value ? `${labels[i]}: ${value}` : ''))
      .filter(Boolean);

  return bilingual(
    `New commission / Nieuwe commissie: ${commission.orderNumber} · ${commission.name}`,
    [
      'A new commission has been submitted.',
      ...details([
        'Order',
        'Name',
        'Studio',
        'E-mail',
        'Phone',
        'Piece',
        'Metal',
      ]),
      commission.description,
      { href: adminUrl },
    ],
    [
      'Er is een nieuwe commissie ingediend.',
      ...details([
        'Order',
        'Naam',
        'Studio',
        'E-mail',
        'Telefoon',
        'Stuk',
        'Metaal',
      ]),
      { href: adminUrl },
    ],
  );
}

export function statusChangedMail(
  commission: CommissionDocument,
  portalUrl: string,
): MailContent {
  const piece = commission.pieceType ? ` (${commission.pieceType})` : '';
  // Commissions created before order numbers existed have none.
  const order = commission.orderNumber ? ` ${commission.orderNumber}` : '';
  return bilingual(
    `Commission update / Update van je commissie${order}`,
    [
      `Hello ${commission.name},`,
      `The status of your commission${order}${piece} is now: ${STATUS_LABELS.en[commission.status]}.`,
      'You can follow your commissions in your account:',
      { href: portalUrl },
    ],
    [
      `Hallo ${commission.name},`,
      `De status van je commissie${order}${piece} is nu: ${STATUS_LABELS.nl[commission.status]}.`,
      'Je kunt je commissies volgen in je account:',
      { href: portalUrl },
    ],
  );
}

// One e-mail with the English text first and the Dutch text below it.
function bilingual(subject: string, en: Block[], nl: Block[]): MailContent {
  const text = (blocks: Block[]) =>
    blocks.map((b) => (typeof b === 'string' ? b : b.href)).join('\n\n');
  const html = (blocks: Block[]) =>
    blocks
      .map((b) =>
        typeof b === 'string'
          ? `<p>${escapeHtml(b)}</p>`
          : `<p><a href="${escapeHtml(b.href)}">${escapeHtml(b.href)}</a></p>`,
      )
      .join('\n');

  return {
    subject,
    text: `${text(en)}\n\n---\n\n${text(nl)}\n\nArtes Studio`,
    html: `${html(en)}\n<hr>\n${html(nl)}\n<p>Artes Studio</p>`,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
