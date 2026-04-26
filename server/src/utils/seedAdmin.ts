import bcrypt from 'bcryptjs';
import { pool } from '../config/db';

async function seedAdmin() {
  const client = await pool.connect();
  try {
    console.log('Seeding superadmin password...');
    const hash = await bcrypt.hash('Admin@123', 12);
    
    // Check if user exists
    const res = await client.query(`SELECT id, password_hash FROM users WHERE username = 'superadmin'`);
    if (res.rows.length === 0) {
      // If the migration didn't insert for some reason, insert it here
      const roleRes = await client.query(`SELECT id FROM roles WHERE name = 'super_admin'`);
      if (roleRes.rows.length > 0) {
        const roleId = roleRes.rows[0].id;
        await client.query(
          `INSERT INTO users (username, email, password_hash, full_name, role_id) VALUES ($1, $2, $3, $4, $5)`,
          ['superadmin', 'admin@university.edu', hash, 'System Administrator', roleId]
        );
        console.log('Super admin created successfully.');
      } else {
        console.log('Roles not found. Make sure to run migrations first.');
      }
    } else {
      // Update if it has the placeholder hash
      if (res.rows[0].password_hash === '$2b$12$placeholderHashReplaceAtRuntime') {
        await client.query(
          `UPDATE users SET password_hash = $1 WHERE username = 'superadmin'`,
          [hash]
        );
        console.log('Super admin password hash updated successfully.');
      } else {
        console.log('Super admin already configured.');
      }
    }
  } catch (error) {
    console.error('Error seeding admin password:', error);
    process.exit(1);
  } finally {
    client.release();
    pool.end();
  }
}

seedAdmin();
