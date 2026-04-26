import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import supertest from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../../src/app';
import { pool } from '../../src/config/db';

const request = supertest(app);

let adminToken: string;
let adminUserId: string;
let testUserId: string;
let deptId: string;

async function loginAs(email: string, password: string): Promise<string> {
  const res = await request.post('/api/auth/login').send({ email, password });
  return res.body.data.accessToken;
}

beforeAll(async () => {
  const hash = await bcrypt.hash('Test@1234', 10);
  const adminRoleRes = await pool.query(`SELECT id FROM roles WHERE name = 'super_admin'`);
  
  const adminRes = await pool.query(
    `INSERT INTO users (username, email, password_hash, full_name, role_id)
     VALUES ('users_admin', 'users_admin@test.com', $1, 'Users Admin', $2) RETURNING id`,
    [hash, adminRoleRes.rows[0].id]
  );
  adminUserId = adminRes.rows[0].id;
  adminToken = await loginAs('users_admin@test.com', 'Test@1234');

  const deptRes = await request.post('/api/departments').set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Users Dept', code: 'USR' });
  deptId = deptRes.body.data.id;
});

afterAll(async () => {
  await pool.query(`DELETE FROM user_department_permissions WHERE user_id = $1`, [testUserId]);
  await pool.query(`DELETE FROM departments WHERE id = $1`, [deptId]);
  await pool.query(`DELETE FROM refresh_tokens WHERE user_id IN ($1, $2)`, [adminUserId, testUserId]);
  await pool.query(`DELETE FROM users WHERE id IN ($1, $2)`, [adminUserId, testUserId]);
});

describe('4.6 — Users Management API', () => {
  it('POST /api/users — creates a new user', async () => {
    const res = await request
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'testuser1',
        email: 'testuser1@test.com',
        password: 'Password1!',
        fullName: 'Test User One',
        roleName: 'staff_readonly'
      });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.username).toBe('testuser1');
    testUserId = res.body.data.id;
  });

  it('GET /api/users — returns list of users', async () => {
    const res = await request
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.some((u: any) => u.id === testUserId)).toBe(true);
  });

  it('GET /api/users/:id — returns a single user', async () => {
    const res = await request
      .get(`/api/users/${testUserId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(testUserId);
  });

  it('PUT /api/users/:id — updates a user', async () => {
    const res = await request
      .put(`/api/users/${testUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Test User One Updated'
      });
    expect(res.status).toBe(200);
    expect(res.body.data.fullName).toBe('Test User One Updated');
  });

  it('POST /api/users/:id/permissions — grants department permission', async () => {
    const res = await request
      .post(`/api/users/${testUserId}/permissions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        departmentId: deptId,
        permissionType: 'read'
      });
    expect(res.status).toBe(200);

    const checkRes = await request.get(`/api/users/${testUserId}/permissions`).set('Authorization', `Bearer ${adminToken}`);
    expect(checkRes.body.data.length).toBe(1);
    expect(checkRes.body.data[0].departmentId).toBe(deptId);
    expect(checkRes.body.data[0].permissionType).toBe('read');
  });

  it('DELETE /api/users/:id/permissions/:deptId — revokes permission', async () => {
    const res = await request
      .delete(`/api/users/${testUserId}/permissions/${deptId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);

    const checkRes = await request.get(`/api/users/${testUserId}/permissions`).set('Authorization', `Bearer ${adminToken}`);
    expect(checkRes.body.data.length).toBe(0);
  });

  it('DELETE /api/users/:id — soft deletes a user', async () => {
    const res = await request
      .delete(`/api/users/${testUserId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);

    // Verify it doesn't show up in findAll anymore
    const listRes = await request.get('/api/users').set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.body.data.some((u: any) => u.id === testUserId)).toBe(false);
  });
});
