import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function check() {
  const user = await prisma.user.findUnique({
    where: { email: 'superadmin@learn2drive.com' }
  });
  console.log('User found:', user ? { ...user, password: '[HIDDEN]' } : 'NOT FOUND');
}

check().finally(() => prisma.$disconnect());
