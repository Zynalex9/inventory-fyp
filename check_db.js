const { Pool } = require('pg');
require('dotenv').config({ path: 'server/.env' });

async function check() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const res = await pool.query('SELECT username, email FROM users');
  console.log('Users in DB:');
  console.table(res.rows);
  await pool.end();
}
check().catch(console.error);
