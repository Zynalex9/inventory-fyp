import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import supertest from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../../src/app';
import { pool } from '../../src/config/db';

const request = supertest(app);

// Shared state across tests
let adminToken: string;
let staffToken: string;
let deptId: string;
let categoryId: string;
let buildingId: string;
let locationId: string;
let itemId: string;

// Cleanup registry
let adminUserId: string;
let staffUserId: string;

async function loginAs(email: string, password: string): Promise<string> {
  const res = await request.post('/api/auth/login').send({ email, password });
  return res.body.data.accessToken;
}

beforeAll(async () => {
  const hash = await bcrypt.hash('Test@1234', 10);

  // Seed admin user
  const adminRoleRes = await pool.query(`SELECT id FROM roles WHERE name = 'super_admin'`);
  const adminRoleId = adminRoleRes.rows[0].id;
  const adminRes = await pool.query(
    `INSERT INTO users (username, email, password_hash, full_name, role_id)
     VALUES ('inv_admin_test', 'inv_admin@test.com', $1, 'Inv Admin', $2) RETURNING id`,
    [hash, adminRoleId]
  );
  adminUserId = adminRes.rows[0].id;

  // Seed staff user
  const staffRoleRes = await pool.query(`SELECT id FROM roles WHERE name = 'staff_readwrite'`);
  const staffRoleId = staffRoleRes.rows[0].id;
  const staffRes = await pool.query(
    `INSERT INTO users (username, email, password_hash, full_name, role_id)
     VALUES ('inv_staff_test', 'inv_staff@test.com', $1, 'Inv Staff', $2) RETURNING id`,
    [hash, staffRoleId]
  );
  staffUserId = staffRes.rows[0].id;

  adminToken = await loginAs('inv_admin@test.com', 'Test@1234');
  staffToken = await loginAs('inv_staff@test.com', 'Test@1234');
});

afterAll(async () => {
  // Cleanup in reverse dependency order
  if (itemId) await pool.query(`DELETE FROM item_transactions WHERE item_id = $1`, [itemId]);
  if (itemId) await pool.query(`DELETE FROM audit_logs WHERE entity_id = $1`, [itemId]);
  if (itemId) await pool.query(`DELETE FROM items WHERE id = $1`, [itemId]);
  if (categoryId) await pool.query(`DELETE FROM categories WHERE id = $1`, [categoryId]);
  if (deptId) await pool.query(`DELETE FROM user_department_permissions WHERE department_id = $1`, [deptId]);
  if (deptId) await pool.query(`DELETE FROM departments WHERE id = $1`, [deptId]);
  if (locationId) await pool.query(`DELETE FROM locations WHERE id = $1`, [locationId]);
  if (buildingId) await pool.query(`DELETE FROM buildings WHERE id = $1`, [buildingId]);
  if (staffUserId) await pool.query(`DELETE FROM refresh_tokens WHERE user_id = $1`, [staffUserId]);
  if (staffUserId) await pool.query(`DELETE FROM users WHERE id = $1`, [staffUserId]);
  if (adminUserId) await pool.query(`DELETE FROM refresh_tokens WHERE user_id = $1`, [adminUserId]);
  if (adminUserId) await pool.query(`DELETE FROM users WHERE id = $1`, [adminUserId]);
});

// ─── 4.1 Departments ──────────────────────────────────────────────────────────
describe('4.1 — Departments API', () => {
  it('GET /api/departments — returns list (authenticated)', async () => {
    const res = await request.get('/api/departments').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('POST /api/departments — admin creates department', async () => {
    const res = await request
      .post('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Test CS Department', code: 'TCSTEST', description: 'Test dept' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.code).toBe('TCSTEST');
    deptId = res.body.data.id;
  });

  it('POST /api/departments — staff is forbidden', async () => {
    const res = await request
      .post('/api/departments')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ name: 'Unauthorized Dept', code: 'UNAUTH' });
    expect(res.status).toBe(403);
  });

  it('GET /api/departments/:id — returns single department', async () => {
    const res = await request
      .get(`/api/departments/${deptId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(deptId);
  });

  it('GET /api/departments/:id/stats — returns item stats', async () => {
    const res = await request
      .get(`/api/departments/${deptId}/stats`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('totalItems');
    expect(res.body.data).toHaveProperty('lowStockItems');
  });

  it('PUT /api/departments/:id — admin updates department', async () => {
    const res = await request
      .put(`/api/departments/${deptId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ description: 'Updated description' });
    expect(res.status).toBe(200);
    expect(res.body.data.description).toBe('Updated description');
  });
});

// ─── 4.2 Categories ───────────────────────────────────────────────────────────
describe('4.2 — Categories API', () => {
  beforeAll(async () => {
    // Give staff write permission on test dept
    if (deptId && staffUserId) {
      await pool.query(
        `INSERT INTO user_department_permissions (user_id, department_id, permission_type)
         VALUES ($1, $2, 'write') ON CONFLICT (user_id, department_id) DO NOTHING`,
        [staffUserId, deptId]
      );
    }
  });

  it('POST /api/departments/:id/categories — creates category', async () => {
    const res = await request
      .post(`/api/departments/${deptId}/categories`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ name: 'Test Computers', description: 'Computer equipment' });
    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('Test Computers');
    categoryId = res.body.data.id;
  });

  it('GET /api/departments/:id/categories — lists categories', async () => {
    const res = await request
      .get(`/api/departments/${deptId}/categories`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('PUT /api/categories/:id — updates category', async () => {
    const res = await request
      .put(`/api/categories/${categoryId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ description: 'Updated computers' });
    expect(res.status).toBe(200);
    expect(res.body.data.description).toBe('Updated computers');
  });
});

// ─── 4.3 Locations ────────────────────────────────────────────────────────────
describe('4.3 — Locations API', () => {
  it('GET /api/buildings — returns all buildings', async () => {
    const res = await request
      .get('/api/buildings')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('POST /api/buildings — admin creates building', async () => {
    const res = await request
      .post('/api/buildings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Test Building Alpha', code: 'TBATST' });
    expect(res.status).toBe(201);
    expect(res.body.data.code).toBe('TBATST');
    buildingId = res.body.data.id;
  });

  it('POST /api/buildings/:id/locations — creates location', async () => {
    const res = await request
      .post(`/api/buildings/${buildingId}/locations`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roomNumber: 'T101', roomName: 'Test Lab', floor: 1 });
    expect(res.status).toBe(201);
    expect(res.body.data.roomNumber).toBe('T101');
    locationId = res.body.data.id;
  });

  it('GET /api/buildings/:id/locations — returns locations', async () => {
    const res = await request
      .get(`/api/buildings/${buildingId}/locations`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
  });
});

// ─── 4.4 Items ────────────────────────────────────────────────────────────────
describe('4.4 — Items API', () => {
  it('POST /api/items — creates item with transaction + audit log', async () => {
    const res = await request
      .post('/api/items')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        name: 'Dell Latitude Laptop',
        categoryId,
        departmentId: deptId,
        locationId,
        quantity: 10,
        minQuantity: 2,
        unit: 'piece',
        condition: 'new',
        isConsumable: false,
      });
    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('Dell Latitude Laptop');
    expect(res.body.data.quantity).toBe(10);
    expect(res.body.data.isLowStock).toBe(false);
    itemId = res.body.data.id;
  });

  it('GET /api/items — returns paginated list', async () => {
    const res = await request
      .get('/api/items')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('data');
    expect(res.body.data).toHaveProperty('total');
    expect(res.body.data).toHaveProperty('totalPages');
  });

  it('GET /api/items/:id — returns full item with joins', async () => {
    const res = await request
      .get(`/api/items/${itemId}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.categoryName).toBeDefined();
    expect(res.body.data.departmentName).toBeDefined();
    expect(res.body.data.locationLabel).toBeDefined();
  });

  it('PATCH /api/items/:id/quantity — updates quantity and writes transaction', async () => {
    const res = await request
      .patch(`/api/items/${itemId}/quantity`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ quantity: 1, reason: 'Used in lab', transactionType: 'remove' });
    expect(res.status).toBe(200);
    expect(res.body.data.quantity).toBe(1);
    expect(res.body.data.isLowStock).toBe(true); // 1 <= minQuantity(2)
  });

  it('GET /api/items/:id/transactions — returns audit trail', async () => {
    const res = await request
      .get(`/api/items/${itemId}/transactions`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(2); // create + quantity update
  });

  it('GET /api/items/low-stock — returns low stock items (admin)', async () => {
    const res = await request
      .get('/api/items/low-stock')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('GET /api/items/search?q= — full-text search', async () => {
    const res = await request
      .get('/api/items/search?q=laptop')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.data.some((i: { name: string }) => i.name.toLowerCase().includes('laptop'))).toBe(true);
  });

  it('PUT /api/items/:id — updates item metadata', async () => {
    const res = await request
      .put(`/api/items/${itemId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ notes: 'Assigned to Lab A', condition: 'good' });
    expect(res.status).toBe(200);
    expect(res.body.data.notes).toBe('Assigned to Lab A');
    expect(res.body.data.condition).toBe('good');
  });

  it('GET /api/items — filters by departmentId', async () => {
    const res = await request
      .get(`/api/items?departmentId=${deptId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.data.every((i: { departmentId: string }) => i.departmentId === deptId)).toBe(true);
  });

  it('DELETE /api/items/:id — admin soft-deletes item', async () => {
    const res = await request
      .delete(`/api/items/${itemId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    // Verify it's gone from normal queries
    const check = await request
      .get(`/api/items/${itemId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(check.status).toBe(404);
  });
});
