export interface EnvironmentVariables {
  PORT: number;
  MONGODB_URI: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
  UPLOAD_DIR: string;
}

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

  const jwtExpiresIn = (config.JWT_EXPIRES_IN as string | undefined) || '8h';
  if (!/^\d+[smhd]?$/.test(jwtExpiresIn)) {
    errors.push('JWT_EXPIRES_IN must look like 3600, 30m, 8h or 7d');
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
  };
}
