import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import nodemailer from 'nodemailer';
import { MailService } from './mail.service.js';
import {
  newCommissionMail,
  passwordResetMail,
  statusChangedMail,
} from './mail.templates.js';

const message = { to: 'a@example.com', subject: 'Hi', text: 'Hi', html: '' };

async function createService(env: Record<string, unknown>) {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      MailService,
      { provide: ConfigService, useValue: { get: (key: string) => env[key] } },
    ],
  }).compile();
  return module.get<MailService>(MailService);
}

describe('MailService', () => {
  const sendMail = vi.fn();

  beforeEach(() => {
    sendMail.mockReset();
    vi.spyOn(nodemailer, 'createTransport').mockReturnValue({
      sendMail,
    } as never);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends from MAIL_FROM when SMTP_HOST is set', async () => {
    const service = await createService({
      SMTP_HOST: 'mailpit',
      SMTP_PORT: 1025,
      MAIL_FROM: 'Artes <no-reply@example.com>',
    });

    await service.send(message);

    expect(sendMail).toHaveBeenCalledWith({
      from: 'Artes <no-reply@example.com>',
      ...message,
    });
  });

  it('sets Reply-To when MAIL_REPLY_TO is set', async () => {
    const service = await createService({
      SMTP_HOST: 'mailpit',
      MAIL_FROM: 'Artes <noreply@example.com>',
      MAIL_REPLY_TO: 'info@example.com',
    });

    await service.send(message);

    expect(sendMail).toHaveBeenCalledWith({
      from: 'Artes <noreply@example.com>',
      replyTo: 'info@example.com',
      ...message,
    });
  });

  it('does not create a transport without SMTP_HOST', async () => {
    const service = await createService({});

    await expect(service.send(message)).resolves.toBeUndefined();
    expect(nodemailer.createTransport).not.toHaveBeenCalled();
  });

  it('swallows send errors', async () => {
    sendMail.mockRejectedValue(new Error('connection refused'));
    const service = await createService({ SMTP_HOST: 'mailpit' });

    await expect(service.send(message)).resolves.toBeUndefined();
  });
});

describe('mail templates', () => {
  it('puts the reset link in both languages', () => {
    const mail = passwordResetMail('https://example.com/auth/login?reset=abc');

    expect(mail.text.match(/reset=abc/g)).toHaveLength(2);
    expect(mail.text).toContain('one hour');
    expect(mail.text).toContain('binnen een uur');
  });

  it('escapes user input in the HTML part', () => {
    const mail = statusChangedMail(
      { name: '<script>x</script>', status: 'complete' } as never,
      'https://example.com/portal',
    );

    expect(mail.html).not.toContain('<script>');
    expect(mail.html).toContain('&lt;script&gt;');
    expect(mail.text).toContain('Complete');
    expect(mail.text).toContain('Afgerond');
  });

  it('lists the commission details in both languages for the studio', () => {
    const mail = newCommissionMail(
      {
        orderNumber: 'AS-2026-0001',
        name: 'Jane',
        email: 'jane@example.com',
        phone: '123',
        pieceType: 'Pendant',
        description: 'Gold pendant',
      } as never,
      'https://example.com/admin',
    );

    expect(mail.subject).toContain('AS-2026-0001');
    expect(mail.text).toContain('Phone: 123');
    expect(mail.text).toContain('Telefoon: 123');
    expect(mail.text).toContain('https://example.com/admin');
    // Empty optional fields are left out instead of printed as "undefined".
    expect(mail.text).not.toContain('Studio:');
    expect(mail.text).not.toContain('undefined');
  });

  it('escapes the description in the studio mail', () => {
    const mail = newCommissionMail(
      { name: 'A', description: '<img src=x onerror=alert(1)>' } as never,
      'https://example.com/admin',
    );

    expect(mail.html).not.toContain('<img');
  });

  it('writes a status mail without an order number for old commissions', () => {
    const mail = statusChangedMail(
      { name: 'Jane', status: 'in_progress' } as never,
      'https://example.com/portal',
    );

    expect(mail.subject).not.toContain('undefined');
    expect(mail.text).toContain('In progress');
    expect(mail.text).toContain('In uitvoering');
  });
});
