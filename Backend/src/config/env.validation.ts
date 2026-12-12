export interface EnvironmentVariables {
  PORT: number;
  MONGODB_URI: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
  UPLOAD_DIR: string;
  SMTP_HOST?: string;
  SMTP_PORT: number;
  SMTP_SECURE: boolean;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  MAIL_FROM: string;
  MAIL_REPLY_TO?: string;
  ADMIN_NOTIFY_EMAIL?: string;
  APP_URL: string;
  MAX_OPEN_COMMISSIONS_PER_USER: number;
  MAX_UPLOAD_MB_PER_USER: number;
}

// Tokens are revocable (tokenVersion), but a short lifetime limits a stolen token.
const MAX_JWT_EXPIRY_SECONDS = 24 * 60 * 60;
const UNIT_SECONDS: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };

// Fails fast at startup when required configuration is missing or unsafe.
export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const errors: string[] = [];

  const mongoUri = config.MONGODB_URI;
  if (typeof mongoUri !== 'string' || !/^mongodb(\+srv)?:\/\//.test(mongoUri)) {
    errors.push('MONGODB_URI must be a mongodb:// or mongodb+srv:// URL');
  }

  const jwtSecret = config.JWT_SECRET;
  if (typeof jwtSecret !== 'string' || jwtSecret.length < 32) {
    errors.push('JWT_SECRET must be at least 32 characters long');
  }

  const isProduction = config.NODE_ENV === 'production';

  // A bare number means seconds; jsonwebtoken would read a unitless string as
  // milliseconds, so it is passed on with an explicit "s".
  let jwtExpiresIn = (config.JWT_EXPIRES_IN as string | undefined) || '8h';
  const expiry = /^(\d+)([smhd]?)$/.exec(jwtExpiresIn);
  if (!expiry) {
    errors.push('JWT_EXPIRES_IN must look like 3600, 30m, 8h or 1d');
  } else {
    const seconds = Number(expiry[1]) * UNIT_SECONDS[expiry[2] || 's'];
    if (seconds <= 0 || seconds > MAX_JWT_EXPIRY_SECONDS) {
      errors.push('JWT_EXPIRES_IN must be between 1 second and 24 hours');
    }
    if (!expiry[2]) jwtExpiresIn = `${expiry[1]}s`;
  }

  const port = Number(config.PORT ?? 3000);
  if (!Number.isInteger(port) || port <= 0) {
    errors.push('PORT must be a positive integer');
  }

  // The admin seed is optional, but both values are needed when one is set.
  const adminEmail = (config.ADMIN_EMAIL as string | undefined) || undefined;
  const adminPassword =
    (config.ADMIN_PASSWORD as string | undefined) || undefined;
  if (Boolean(adminEmail) !== Boolean(adminPassword)) {
    errors.push('ADMIN_EMAIL and ADMIN_PASSWORD must be set together');
  }
  if (
    adminPassword &&
    (adminPassword.length < 12 || adminPassword.length > 72)
  ) {
    errors.push('ADMIN_PASSWORD must be between 12 and 72 characters long');
  }

  // Reference files are stored here; a Docker volume in production.
  const uploadDir = (config.UPLOAD_DIR as string | undefined) || 'uploads';

  // Mail is optional: without SMTP_HOST messages are only logged.
  const smtpHost = (config.SMTP_HOST as string | undefined) || undefined;
  const smtpPort = Number(config.SMTP_PORT || 587);
  if (!Number.isInteger(smtpPort) || smtpPort <= 0) {
    errors.push('SMTP_PORT must be a positive integer');
  }
  const smtpSecure = (config.SMTP_SECURE as string | undefined) || 'false';
  if (!['true', 'false'].includes(smtpSecure)) {
    errors.push('SMTP_SECURE must be true or false');
  }
  const smtpUser = (config.SMTP_USER as string | undefined) || undefined;
  const smtpPass = (config.SMTP_PASS as string | undefined) || undefined;
  if (Boolean(smtpUser) !== Boolean(smtpPass)) {
    errors.push('SMTP_USER and SMTP_PASS must be set together');
  }
  if (isProduction && !config.MAIL_FROM) {
    errors.push('MAIL_FROM is required in production');
  }
  const mailFrom =
    (config.MAIL_FROM as string | undefined) ||
    'Artes Studio <no-reply@artesdesign.traefik.me>';
  // Optional contact inbox for replies to mails sent from MAIL_FROM.
  const mailReplyTo = (config.MAIL_REPLY_TO as string | undefined) || undefined;
  // Receives new-commission notifications; falls back to the admin account.
  const adminNotifyEmail =
    (config.ADMIN_NOTIFY_EMAIL as string | undefined) || adminEmail;

  // Base URL for links in e-mails, such as the password reset link.
  const appUrl = (
    (config.APP_URL as string | undefined) || 'https://artesdesign.traefik.me'
  ).replace(/\/+$/, '');
  if (!/^https?:\/\//.test(appUrl)) {
    errors.push('APP_URL must be an http:// or https:// URL');
  }
  if (isProduction && !String(config.APP_URL ?? '').startsWith('https://')) {
    errors.push('APP_URL must be set to an https:// URL in production');
  }

  // Abuse limits for clients (admins are exempt): open commissions and total
  // size of their reference files.
  const maxOpenCommissions = positiveInt(
    config.MAX_OPEN_COMMISSIONS_PER_USER,
    10,
    'MAX_OPEN_COMMISSIONS_PER_USER',
    errors,
  );
  const maxUploadMb = positiveInt(
    config.MAX_UPLOAD_MB_PER_USER,
    500,
    'MAX_UPLOAD_MB_PER_USER',
    errors,
  );

  if (errors.length > 0) {
    throw new Error(
      `Invalid environment configuration:\n- ${errors.join('\n- ')}`,
    );
  }

  return {
    ...config,
    PORT: port,
    MONGODB_URI: mongoUri as string,
    JWT_SECRET: jwtSecret as string,
    JWT_EXPIRES_IN: jwtExpiresIn,
    ADMIN_EMAIL: adminEmail,
    ADMIN_PASSWORD: adminPassword,
    UPLOAD_DIR: uploadDir,
    SMTP_HOST: smtpHost,
    SMTP_PORT: smtpPort,
    SMTP_SECURE: smtpSecure === 'true',
    SMTP_USER: smtpUser,
    SMTP_PASS: smtpPass,
    MAIL_FROM: mailFrom,
    MAIL_REPLY_TO: mailReplyTo,
    ADMIN_NOTIFY_EMAIL: adminNotifyEmail,
    APP_URL: appUrl,
    MAX_OPEN_COMMISSIONS_PER_USER: maxOpenCommissions,
    MAX_UPLOAD_MB_PER_USER: maxUploadMb,
  };
}

function positiveInt(
  value: unknown,
  fallback: number,
  name: string,
  errors: string[],
): number {
  const parsed = Number(value || fallback);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    errors.push(`${name} must be a positive integer`);
  }
  return parsed;
}
