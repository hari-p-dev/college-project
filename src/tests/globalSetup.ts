import { execSync } from 'child_process';
import * as dotenv from 'dotenv';

dotenv.config();

export default async function globalSetup() {
  const testUrl = process.env.DATABASE_URL_TEST;
  if (!testUrl) throw new Error('DATABASE_URL_TEST is not set in .env');

  execSync('npx prisma db push --accept-data-loss', {
    env: { ...process.env, DATABASE_URL: testUrl },
    stdio: 'inherit',
  });
}
