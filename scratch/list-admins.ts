import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Listing all Branch Admins:');
  const users = await prisma.user.findMany({
    where: { role: 'BRANCH_ADMIN' },
    include: { branch: true }
  });

  users.forEach(u => {
    console.log(`- Email: ${u.email}, Branch: ${u.branch?.branchName || 'None'}, Status: ${u.branch?.status || 'N/A'}`);
  });

  await prisma.$disconnect();
}

main();
