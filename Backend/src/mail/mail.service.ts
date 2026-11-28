import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';
import { EnvironmentVariables } from '../config/env.validation.js';
import { MailContent } from './mail.templates.js';

export interface MailMessage extends MailContent {
  to: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly from: string;
  private readonly replyTo?: string;
  private readonly transporter?: Transporter;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    this.from = config.get('MAIL_FROM', { infer: true });
    this.replyTo = config.get('MAIL_REPLY_TO', { infer: true });
    const host = config.get('SMTP_HOST', { infer: true });
    if (!host) {
      this.logger.warn('SMTP_HOST is not set; e-mails will not be sent');
      return;
    }
    const user = config.get('SMTP_USER', { infer: true });
    this.transporter = nodemailer.createTransport({
      host,
      port: config.get('SMTP_PORT', { infer: true }),
      secure: config.get('SMTP_SECURE', { infer: true }),
      auth: user
        ? { user, pass: config.get('SMTP_PASS', { infer: true }) }
        : undefined,
    });
  }

  // Never throws: a failing mail server must not fail the request that sent it.
  async send(message: MailMessage): Promise<void> {
    if (!this.transporter) {
      this.logger.log(`Mail disabled; skipped "${message.subject}"`);
      return;
    }
    try {
      await this.transporter.sendMail({
        from: this.from,
        ...(this.replyTo && { replyTo: this.replyTo }),
        ...message,
      });
    } catch (error) {
      this.logger.error(
        `Could not send "${message.subject}" to ${message.to}: ${String(error)}`,
      );
    }
  }
}
