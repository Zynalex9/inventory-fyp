import app from './app';
import { env } from './config/env';
import { pool } from './config/db';

const server = app.listen(env.PORT, async () => {
  try {
    await pool.query('SELECT 1');
    console.warn(`Server running on port ${env.PORT}`);
  } catch (err) {
    console.error('Database connection failed:', err);
    process.exit(1);
  }
});

export default server;
