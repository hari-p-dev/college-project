import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
const hashPassword = (p: string) => bcrypt.hash(p, 10);

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create Super Admin
  const hashedPassword = await hashPassword('admin123');
  
  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin@learn2drive.com' },
    update: {},
    create: {
      email: 'superadmin@learn2drive.com',
      password: hashedPassword,
      role: 'SUPER_ADMIN',
      firstName: 'Super',
      lastName: 'Admin',
      phone: '+1 (555) 000-0000',
    },
  });

  console.log('✅ Super Admin created:', superAdmin.email);
  console.log('   Email: superadmin@learn2drive.com');
  console.log('   Password: admin123');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
