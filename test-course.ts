import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
    const course = await prisma.course.findFirst({
        orderBy: { createdAt: 'desc' },
        include: {
            chapters: {
                include: {
                    lessons: {
                        include: {
                            mcq: {
                                include: { questions: true }
                            }
                        }
                    }
                }
            }
        }
    });
    console.log(JSON.stringify(course, null, 2));
}
main().catch(console.error).finally(() => prisma.$disconnect());
