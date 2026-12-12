import { validateEnv } from './env.validation.js';

const valid = {
  MONGODB_URI: 'mongodb://database:27017/artes',
  JWT_SECRET: 'x'.repeat(32),
};

describe('validateEnv', () => {
  it('accepts a valid configuration and defaults PORT to 3000', () => {
    expect(validateEnv(valid)).toMatchObject({ ...valid, PORT: 3000 });
  });

  it('rejects a missing MONGODB_URI', () => {
    expect(() => validateEnv({ JWT_SECRET: valid.JWT_SECRET })).toThrow(
      /MONGODB_URI/,
    );
  });

  it('rejects a short JWT_SECRET', () => {
    expect(() => validateEnv({ ...valid, JWT_SECRET: 'short' })).toThrow(
      /JWT_SECRET/,
    );
  });

  it('defaults UPLOAD_DIR to uploads', () => {
    expect(validateEnv(valid).UPLOAD_DIR).toBe('uploads');
  });

  it('defaults JWT_EXPIRES_IN to 8h', () => {
    expect(validateEnv(valid).JWT_EXPIRES_IN).toBe('8h');
  });

  it('requires ADMIN_EMAIL and ADMIN_PASSWORD together', () => {
    expect(() =>
      validateEnv({ ...valid, ADMIN_EMAIL: 'admin@example.com' }),
    ).toThrow(/set together/);
  });

  it('rejects a short ADMIN_PASSWORD', () => {
    expect(() =>
      validateEnv({
        ...valid,
        ADMIN_EMAIL: 'admin@example.com',
        ADMIN_PASSWORD: 'short',
      }),
    ).toThrow(/ADMIN_PASSWORD/);
  });

  it('defaults the mail settings', () => {
    expect(validateEnv(valid)).toMatchObject({
      SMTP_HOST: undefined,
      SMTP_PORT: 587,
      SMTP_SECURE: false,
      APP_URL: 'https://artesstudio.traefik.me',
    });
  });

  it('parses SMTP_SECURE and strips a trailing slash from APP_URL', () => {
    expect(
      validateEnv({
        ...valid,
        SMTP_SECURE: 'true',
        APP_URL: 'https://example.com/',
      }),
    ).toMatchObject({ SMTP_SECURE: true, APP_URL: 'https://example.com' });
  });

  it('sends admin notifications to ADMIN_EMAIL by default', () => {
    expect(
      validateEnv({
        ...valid,
        ADMIN_EMAIL: 'admin@example.com',
        ADMIN_PASSWORD: 'admin-password-123',
      }).ADMIN_NOTIFY_EMAIL,
    ).toBe('admin@example.com');
  });

  it('requires SMTP_USER and SMTP_PASS together', () => {
    expect(() => validateEnv({ ...valid, SMTP_USER: 'mailer' })).toThrow(
      /SMTP_USER and SMTP_PASS/,
    );
  });

  it('rejects an invalid APP_URL', () => {
    expect(() => validateEnv({ ...valid, APP_URL: 'example.com' })).toThrow(
      /APP_URL/,
    );
  });

  it('reads a bare JWT_EXPIRES_IN as seconds, not milliseconds', () => {
    expect(validateEnv({ ...valid, JWT_EXPIRES_IN: '3600' }).JWT_EXPIRES_IN).toBe(
      '3600s',
    );
  });

  it.each(['25h', '2d', '90000', '0'])(
    'rejects JWT_EXPIRES_IN=%s (max 24 hours)',
    (value) => {
      expect(() => validateEnv({ ...valid, JWT_EXPIRES_IN: value })).toThrow(
        /JWT_EXPIRES_IN/,
      );
    },
  );

  it('accepts JWT_EXPIRES_IN up to 24 hours', () => {
    expect(() => validateEnv({ ...valid, JWT_EXPIRES_IN: '24h' })).not.toThrow();
    expect(() => validateEnv({ ...valid, JWT_EXPIRES_IN: '1d' })).not.toThrow();
  });

  it('defaults the abuse limits', () => {
    expect(validateEnv(valid)).toMatchObject({
      MAX_OPEN_COMMISSIONS_PER_USER: 10,
      MAX_UPLOAD_MB_PER_USER: 500,
    });
  });

  it.each(['MAX_OPEN_COMMISSIONS_PER_USER', 'MAX_UPLOAD_MB_PER_USER'])(
    'rejects a non-positive %s',
    (name) => {
      expect(() => validateEnv({ ...valid, [name]: '-1' })).toThrow(name);
      expect(() => validateEnv({ ...valid, [name]: 'abc' })).toThrow(name);
    },
  );

  describe('in production', () => {
    const production = {
      ...valid,
      NODE_ENV: 'production',
      APP_URL: 'https://artesdesign.be',
      MAIL_FROM: 'Artes <noreply@artesdesign.be>',
    };

    it('accepts a complete configuration', () => {
      expect(() => validateEnv(production)).not.toThrow();
    });

    it('requires APP_URL to be set and https', () => {
      expect(() => validateEnv({ ...production, APP_URL: undefined })).toThrow(
        /APP_URL/,
      );
      expect(() =>
        validateEnv({ ...production, APP_URL: 'http://artesdesign.be' }),
      ).toThrow(/APP_URL/);
    });

    it('requires MAIL_FROM', () => {
      expect(() => validateEnv({ ...production, MAIL_FROM: '' })).toThrow(
        /MAIL_FROM/,
      );
    });
  });
});
