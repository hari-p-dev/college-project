import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const email = 'hariforworks2@gmail.com';
  console.log(`Checking user: ${email}`);
  
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      branch: true,
      tenant: true
    }
  });

  if (user) {
    console.log('User found:');
    console.log({
      id: user.id,
      email: user.email,
      role: user.role,
      branchId: user.branchId,
      branchName: user.branch?.branchName,
      branchStatus: user.branch?.status,
      tenantId: user.tenantId,
      tenantStatus: user.tenant?.status
    });
  } else {
    console.log('User not found');
  }
  
  await prisma.$disconnect();
}

main();
