import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.join(__dirname, '..');
const prismaDir = path.join(backendDir, 'prisma');
const envPath = path.join(backendDir, '.env');

const dbUrl = process.env.DATABASE_URL || '';

if (dbUrl.startsWith('postgres://') || dbUrl.startsWith('postgresql://')) {
  console.log('[prepare-db] PostgreSQL DATABASE_URL detected. Activating schema.postgres.prisma...');
  fs.copyFileSync(
    path.join(prismaDir, 'schema.postgres.prisma'),
    path.join(prismaDir, 'schema.prisma')
  );
} else {
  console.log('[prepare-db] Using SQLite datasource (file:./dev.db).');
  if (!fs.existsSync(envPath) && !process.env.DATABASE_URL) {
    fs.writeFileSync(envPath, 'DATABASE_URL="file:./dev.db"\nPORT=4000\n');
  }
}

const runEnv = {
  ...process.env,
  DATABASE_URL: dbUrl || 'file:./dev.db'
};

execSync('npx prisma generate', { cwd: backendDir, stdio: 'inherit', env: runEnv });
execSync('npx prisma db push --accept-data-loss', { cwd: backendDir, stdio: 'inherit', env: runEnv });
console.log('[prepare-db] Prisma client and database schema are synchronized.');
