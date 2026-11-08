import { config } from 'dotenv';
config({ path: new URL('../.env', import.meta.url), quiet: true });
import mysql from 'mysql2/promise';
import { spawnSync } from 'node:child_process';
const conn = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT || 3307),
  user: process.env.DB_USER || 'vcs', password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'vcs_talent',
});
let empty;
try {
  const [rows] = await conn.execute('SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=?', [process.env.DB_NAME || 'vcs_talent']);
  empty = rows.length === 0;
} finally { await conn.end(); }
{
  const scripts = ['database/init.ts'];
  if (empty && process.env.SEED_DEMO === 'true' && process.env.NODE_ENV !== 'production') scripts.push('database/seed.ts');
  for (const file of scripts) {
    const result = spawnSync(process.execPath, ['--import', 'tsx', file], { stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status || 1);
  }
}

