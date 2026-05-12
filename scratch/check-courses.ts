import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  const courses = await prisma.course.findMany({
    where: { creator: { role: 'INSTRUCTOR' } },
    select: { id: true, name: true, branchId: true, createdBy: true, creator: { select: { email: true, branchId: true } } }
  });
  console.log('Instructor courses:');
  for (const c of courses) {
    console.log(`  "${c.name}" | course.branchId: ${c.branchId} | creator: ${c.creator?.email}`);
  }
  await prisma.$disconnect();
}
main();
