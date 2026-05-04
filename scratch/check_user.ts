import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function checkUser() {
  const user = await prisma.user.findFirst({
    where: { email: 'hariforworks1@gmail.com' }
  });
  console.log('USER_INFO:', JSON.stringify(user, null, 2));
  process.exit(0);
}

checkUser();
