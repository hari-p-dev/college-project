import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

async function main() {
  const user = await prisma.user.findFirst({
    where: { firstName: 'Steve', lastName: 'Admin' },
    select: {
      id: true,
      email: true,
      role: true,
      tenantId: true,
      branchId: true,
      tenant: { select: { name: true } },
      branch: { select: { branchName: true } }
    }
  })
  console.log(JSON.stringify(user, null, 2))
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
