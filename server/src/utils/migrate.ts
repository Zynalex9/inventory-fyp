import fs from 'fs';
import path from 'path';
import { pool } from '../config/db';

async function runMigrations() {
  const client = await pool.connect();
  try {
    console.log('Starting migrations...');
    const migrationsDir = path.join(__dirname, '../../migrations');
    if (!fs.existsSync(migrationsDir)) {
      console.log('No migrations directory found. Skipping.');
      return;
    }
    const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
    
    for (const file of files) {
      console.log(`Running migration: ${file}`);
      const filePath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(filePath, 'utf-8');
      await client.query(sql);
      console.log(`Successfully completed migration: ${file}`);
    }
    console.log('All migrations executed successfully.');
  } catch (error) {
    console.error('Error executing migrations:', error);
    process.exit(1);
  } finally {
    client.release();
    pool.end();
  }
}

runMigrations();
