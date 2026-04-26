import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: false,
    environment: 'node',
    env: {
      DB_HOST: 'localhost',
      DB_PORT: '5432',
      DB_NAME: 'university_inventory',
      DB_USER: 'postgres',
      DB_PASSWORD: 'yourpassword',
      JWT_SECRET: 'test_jwt_secret_for_vitest',
      JWT_REFRESH_SECRET: 'test_jwt_refresh_secret',
      ACCESS_TOKEN_EXPIRY: '15m',
      REFRESH_TOKEN_EXPIRY: '7d',
      GEMINI_API_KEY: 'test_gemini_key',
      EMAIL_USER: 'test@example.com',
      EMAIL_PASS: 'testpass',
      PORT: '5000',
      NODE_ENV: 'test',
      CLIENT_URL: 'http://localhost:5173',
    },
  },
  resolve: {
    alias: {
      '@inventory/shared': path.resolve(__dirname, '../shared/types/index.ts'),
    },
  },
});
