import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/shared/utils/crypto';

const prisma = new PrismaClient();

async function main() {
  const email = 'hariforworks2@gmail.com';
  const newPassword = 'H@ri2005';
  
  console.log(`Resetting password for: ${email}`);
  
  const hashedPassword = await hashPassword(newPassword);
  
  await prisma.user.update({
    where: { email },
    data: { password: hashedPassword }
  });

  console.log('Password reset successfully to: H@ri2005');
  
  await prisma.$disconnect();
}

main();
