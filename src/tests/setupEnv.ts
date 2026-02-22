// Runs before each test file — point Prisma at the test DB
import * as dotenv from 'dotenv';
dotenv.config();
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST!;
