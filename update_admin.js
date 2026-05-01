const bcrypt = require('bcryptjs');
const { Pool } = require('pg');
require('dotenv').config({ path: 'server/.env' });

async function update() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const hash = await bcrypt.hash('root', 12);
  
  // Try to update superadmin if it exists, otherwise insert admin@aust.com
  const res = await pool.query('UPDATE users SET password_hash = $1 WHERE email = $2 RETURNING id', [hash, 'admin@university.edu']);
  
  if (res.rowCount === 0) {
     // insert admin@aust.com if nothing was updated
     const roleRes = await pool.query("SELECT id FROM roles WHERE name = 'super_admin'");
     if (roleRes.rowCount > 0) {
        await pool.query("INSERT INTO users (username, email, password_hash, full_name, role_id) VALUES ($1, $2, $3, $4, $5)", ['admin', 'admin@aust.com', hash, 'System Administrator', roleRes.rows[0].id]);
        console.log("Inserted admin@aust.com with password root");
     } else {
        console.log("Roles not found, DB might not be seeded.");
     }
  } else {
     console.log("Updated admin@university.edu with password root");
     
     // Also change the email to admin@aust.com so the user's request is exactly met
     await pool.query("UPDATE users SET email = 'admin@aust.com', username = 'admin' WHERE email = 'admin@university.edu'");
     console.log("Changed email to admin@aust.com");
  }
  
  await pool.end();
}
update().catch(console.error);
