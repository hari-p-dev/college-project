import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

async function main() {
  const branches = await prisma.branch.findMany({
    select: {
      id: true,
      branchName: true,
      status: true,
      tenant: { select: { name: true } }
    },
    orderBy: { branchName: 'asc' }
  })
  console.log(JSON.stringify(branches, null, 2))
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
