import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import supertest from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../../src/app';
import { pool } from '../../src/config/db';

const request = supertest(app);

let adminToken: string;
let staffToken: string;
let adminUserId: string;
let staffUserId: string;
let deptId: string;
let categoryId: string;
let buildingId: string;
let locationId: string;
let itemId: string;
let requestId: string;

async function loginAs(email: string, password: string): Promise<string> {
  const res = await request.post('/api/auth/login').send({ email, password });
  return res.body.data.accessToken;
}

beforeAll(async () => {
  const hash = await bcrypt.hash('Test@1234', 10);

  // Users
  const adminRoleRes = await pool.query(`SELECT id FROM roles WHERE name = 'super_admin'`);
  const staffRoleRes = await pool.query(`SELECT id FROM roles WHERE name = 'staff_readwrite'`);
  
  const adminRes = await pool.query(
    `INSERT INTO users (username, email, password_hash, full_name, role_id)
     VALUES ('req_admin', 'req_admin@test.com', $1, 'Req Admin', $2) RETURNING id`,
    [hash, adminRoleRes.rows[0].id]
  );
  adminUserId = adminRes.rows[0].id;

  const staffRes = await pool.query(
    `INSERT INTO users (username, email, password_hash, full_name, role_id)
     VALUES ('req_staff', 'req_staff@test.com', $1, 'Req Staff', $2) RETURNING id`,
    [hash, staffRoleRes.rows[0].id]
  );
  staffUserId = staffRes.rows[0].id;

  adminToken = await loginAs('req_admin@test.com', 'Test@1234');
  staffToken = await loginAs('req_staff@test.com', 'Test@1234');

  // Basic inventory structure for item requests
  const deptRes = await request.post('/api/departments').set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Req Dept', code: 'REQ' });
  deptId = deptRes.body.data.id;

  await pool.query(
    `INSERT INTO user_department_permissions (user_id, department_id, permission_type) VALUES ($1, $2, 'write')`,
    [staffUserId, deptId]
  );

  const catRes = await request.post(`/api/departments/${deptId}/categories`).set('Authorization', `Bearer ${staffToken}`)
    .send({ name: 'Req Cat' });
  categoryId = catRes.body.data.id;

  const itemRes = await request.post('/api/items').set('Authorization', `Bearer ${staffToken}`)
    .send({ name: 'Req Item', categoryId, departmentId: deptId, quantity: 5, minQuantity: 2, unit: 'pc', condition: 'new' });
  itemId = itemRes.body.data.id;
});

afterAll(async () => {
  await pool.query(`DELETE FROM notifications WHERE related_request_id IS NOT NULL OR user_id IN ($1, $2)`, [adminUserId, staffUserId]);
  await pool.query(`DELETE FROM item_requests WHERE item_id = $1`, [itemId]);
  await pool.query(`DELETE FROM item_transactions WHERE item_id = $1`, [itemId]);
  await pool.query(`DELETE FROM audit_logs WHERE entity_id = $1`, [itemId]);
  await pool.query(`DELETE FROM items WHERE id = $1`, [itemId]);
  await pool.query(`DELETE FROM categories WHERE id = $1`, [categoryId]);
  await pool.query(`DELETE FROM user_department_permissions WHERE department_id = $1`, [deptId]);
  await pool.query(`DELETE FROM departments WHERE id = $1`, [deptId]);
  await pool.query(`DELETE FROM refresh_tokens WHERE user_id IN ($1, $2)`, [adminUserId, staffUserId]);
  await pool.query(`DELETE FROM users WHERE id IN ($1, $2)`, [adminUserId, staffUserId]);
});

describe('4.5 — Requests API', () => {
  it('POST /api/requests — creates a request', async () => {
    const res = await request
      .post('/api/requests')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        itemId,
        requestType: 'reorder',
        requestedQuantity: 10,
        notes: 'Need more for next semester',
        priority: 'high'
      });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('pending');
    requestId = res.body.data.id;
  });

  it('GET /api/requests — returns list of requests', async () => {
    const res = await request
      .get('/api/requests')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
  });

  it('GET /api/requests/:id — returns a single request', async () => {
    const res = await request
      .get(`/api/requests/${requestId}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(requestId);
    expect(res.body.data.requestType).toBe('reorder');
  });

  it('PATCH /api/requests/:id/review — manager approves request', async () => {
    const res = await request
      .patch(`/api/requests/${requestId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved', reviewNotes: 'Approved for budget' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('approved');
    expect(res.body.data.reviewNotes).toBe('Approved for budget');
  });

  it('PATCH /api/requests/:id/fulfill — manager fulfills request and updates quantity', async () => {
    const res = await request
      .patch(`/api/requests/${requestId}/fulfill`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('fulfilled');

    // Verify item quantity increased
    const itemRes = await request.get(`/api/items/${itemId}`).set('Authorization', `Bearer ${adminToken}`);
    expect(itemRes.body.data.quantity).toBe(15); // 5 initial + 10 requested
  });
});
