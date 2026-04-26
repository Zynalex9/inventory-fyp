import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('env configuration', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('throws an error if a required env var is missing', async () => {
    delete process.env.DB_HOST;
    await expect(async () => {
      await import('../../src/config/env');
    }).rejects.toThrow('Missing required env var: DB_HOST');
  });

  it('loads successfully when all env vars are present', async () => {
    process.env.DB_HOST = 'localhost';
    process.env.DB_PORT = '5432';
    process.env.DB_NAME = 'testdb';
    process.env.DB_USER = 'testuser';
    process.env.DB_PASSWORD = 'testpassword';
    process.env.JWT_SECRET = 'secret';
    process.env.JWT_REFRESH_SECRET = 'secret2';
    process.env.GEMINI_API_KEY = 'apikey';
    process.env.EMAIL_USER = 'test@example.com';
    process.env.EMAIL_PASS = 'emailpass';
    process.env.CLIENT_URL = 'http://localhost:5173';

    const { env } = await import('../../src/config/env');
    expect(env.DB_HOST).toBe('localhost');
    expect(env.DB_PORT).toBe(5432);
  });
});
