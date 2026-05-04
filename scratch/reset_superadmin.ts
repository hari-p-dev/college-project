import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function reset() {
  const password = 'admin123';
  const hash = await bcrypt.hash(password, 10);
  
  const user = await prisma.user.update({
    where: { email: 'superadmin@learn2drive.com' },
    data: { password: hash }
  });
  
  console.log('Password reset for:', user.email);
}

reset().finally(() => prisma.$disconnect());
