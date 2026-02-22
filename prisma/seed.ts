import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/shared/utils/crypto';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  const email = process.env.SEED_SUPER_ADMIN_EMAIL;
  const password = process.env.SEED_SUPER_ADMIN_PASSWORD;
  if (!email) throw new Error('SEED_SUPER_ADMIN_EMAIL is required in .env');
  if (!password) throw new Error('SEED_SUPER_ADMIN_PASSWORD is required in .env');

  const superAdmin = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      password: await hashPassword(password),
      role: 'SUPER_ADMIN',
      firstName: 'Super',
      lastName: 'Admin',
      phone: '+1 (555) 000-0000',
    },
  });

  console.log('✅ Super Admin created:', superAdmin.email);
}

main()
  .catch((e) => { console.error('❌ Seed error:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
