import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/shared/utils/crypto';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin@learn2drive.com' },
    update: {},
    create: {
      email: 'superadmin@learn2drive.com',
      password: await hashPassword('admin123'),
      role: 'SUPER_ADMIN',
      firstName: 'Super',
      lastName: 'Admin',
      phone: '+1 (555) 000-0000',
    },
  });

  console.log('✅ Super Admin created:', superAdmin.email);
  console.log('   Password: admin123');
}

main()
  .catch((e) => { console.error('❌ Seed error:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
