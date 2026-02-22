import { PrismaClient } from '@prisma/client';

// DATABASE_URL is set to test DB by setupEnv.ts before tests run
const testPrisma = new PrismaClient();

export default testPrisma;
