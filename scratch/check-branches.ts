import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  // Find all instructors and ensure they have entries in instructor_branches for their user.branchId
  const instructors = await prisma.user.findMany({ where: { role: 'INSTRUCTOR', branchId: { not: null } } });
  let created = 0;
  for (const inst of instructors) {
    if (!inst.branchId) continue;
    const existing = await prisma.instructorBranch.findUnique({
      where: { userId_branchId: { userId: inst.id, branchId: inst.branchId } }
    });
    if (!existing) {
      await prisma.instructorBranch.create({
        data: { userId: inst.id, branchId: inst.branchId, departmentId: inst.departmentId, isPrimary: true }
      });
      created++;
      console.log(`Created entry for ${inst.email} -> branchId ${inst.branchId}`);
    }
  }
  console.log(`Done. Created ${created} new entries.`);
  
  // Show final state
  const all = await prisma.instructorBranch.findMany({ include: { user: { select: { email: true } }, branch: { select: { branchName: true } } } });
  console.log('\nFinal instructor_branches:');
  for (const a of all) console.log(`  ${a.user.email} -> ${a.branch.branchName} (primary: ${a.isPrimary})`);
  await prisma.$disconnect();
}
main();
