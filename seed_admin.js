const { Pool } = require('pg');
require('dotenv').config({ path: 'server/.env' });
const bcrypt = require('bcryptjs');

async function seed() {
  const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  
  try {
    const res = await pool.query("SELECT * FROM users WHERE email = 'admin@aust.com'");
    if (res.rows.length === 0) {
      console.log('Admin not found, inserting...');
      const roleRes = await pool.query("SELECT id FROM roles WHERE name = 'super_admin'");
      if (roleRes.rows.length > 0) {
         // password hash for 'root'
         const hash = '$2b$12$1J3sLE8Vl1Mk9W7kxl.7deC7xe.m7Si3IrBC2dKFjHExF6wLHk2ui';
         await pool.query(
            "INSERT INTO users (username, email, password_hash, full_name, role_id) VALUES ($1, $2, $3, $4, $5)",
            ['admin', 'admin@aust.com', hash, 'System Administrator', roleRes.rows[0].id]
         );
         console.log('Inserted admin@aust.com with password: root');
      } else {
         console.log('super_admin role not found! Run DB migrations first.');
      }
    } else {
      console.log('admin@aust.com already exists. Updating password to root...');
      const hash = '$2b$12$1J3sLE8Vl1Mk9W7kxl.7deC7xe.m7Si3IrBC2dKFjHExF6wLHk2ui';
      await pool.query("UPDATE users SET password_hash = $1 WHERE email = 'admin@aust.com'", [hash]);
      console.log('Password updated.');
    }
  } catch(e) {
    console.error(e);
  } finally {
    await pool.end();
  }
}
seed();
