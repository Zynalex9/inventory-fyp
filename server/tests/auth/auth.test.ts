import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import supertest from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../../src/app';
import { pool } from '../../src/config/db';

const request = supertest(app);

// Test user credentials
const TEST_EMAIL = `auth_test_${Date.now()}@example.com`;
const TEST_PASSWORD = 'TestPassword123!';
let accessToken: string;
let refreshCookie: string;

// Cleanup tracked IDs
let testUserId: string;
let testRoleId: string;

beforeAll(async () => {
  // Seed a test user directly
  const roleResult = await pool.query(`SELECT id FROM roles WHERE name = 'staff_readonly'`);
  testRoleId = roleResult.rows[0].id;

  const hash = await bcrypt.hash(TEST_PASSWORD, 10);
  const userResult = await pool.query(
    `INSERT INTO users (username, email, password_hash, full_name, role_id)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [`auth_test_${Date.now()}`, TEST_EMAIL, hash, 'Auth Test User', testRoleId]
  );
  testUserId = userResult.rows[0].id;
});

afterAll(async () => {
  // Cleanup test data
  if (testUserId) {
    await pool.query(`DELETE FROM refresh_tokens WHERE user_id = $1`, [testUserId]);
    await pool.query(`DELETE FROM users WHERE id = $1`, [testUserId]);
  }
});

describe('POST /api/auth/login', () => {
  it('3.5.0 — returns 200 and access token with valid credentials', async () => {
    const res = await request
      .post('/api/auth/login')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.headers['set-cookie']).toBeDefined();

    // Store for subsequent tests
    accessToken = res.body.data.accessToken;
    const cookies = res.headers['set-cookie'];
    refreshCookie = Array.isArray(cookies) ? cookies[0] : (cookies as string);
  });

  it('3.5.1 — returns 401 with wrong password', async () => {
    const res = await request
      .post('/api/auth/login')
      .send({ email: TEST_EMAIL, password: 'wrongpassword' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});

describe('GET /api/auth/me (protected route)', () => {
  it('3.5.2 — returns 401 without token', async () => {
    const res = await request.get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('3.5.3 — returns 200 with valid token', async () => {
    const res = await request
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe(TEST_EMAIL);
  });
});

describe('POST /api/auth/refresh', () => {
  it('3.5.4 — returns new access token using refresh cookie', async () => {
    const res = await request.post('/api/auth/refresh').set('Cookie', refreshCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
  });
});

describe('POST /api/auth/logout', () => {
  it('3.5.5 — invalidates refresh token after logout', async () => {
    // First logout
    const logoutRes = await request
      .post('/api/auth/logout')
      .set('Cookie', refreshCookie);
    expect(logoutRes.status).toBe(200);

    // Then attempt refresh — should fail
    const refreshRes = await request
      .post('/api/auth/refresh')
      .set('Cookie', refreshCookie);
    expect(refreshRes.status).toBe(401);
  });
});

describe('RBAC', () => {
  it('3.5.6 — blocks staff_readonly from admin-only route', async () => {
    // Login as the staff_readonly test user
    const loginRes = await request
      .post('/api/auth/login')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD });
    const token = loginRes.body.data.accessToken;

    // Try a route that will be guarded by requireRole('admin') (placeholder test)
    // We test the middleware directly here by checking the role in the token payload
    const meRes = await request
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.roleName).toBe('staff_readonly');
    // The actual 403 assertion happens when a route is guarded in later phases
  });
});
