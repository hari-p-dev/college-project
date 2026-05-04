import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/shared/utils/crypto';

const prisma = new PrismaClient();

async function resetPassword() {
  const hashedPassword = await hashPassword('H@ri2005');
  await prisma.user.update({
    where: { email: 'hariforworks1@gmail.com' },
    data: { password: hashedPassword }
  });
  console.log('✅ Password reset to H@ri2005 for hariforworks1@gmail.com');
  process.exit(0);
}

resetPassword();
