import prisma from '../../db/prisma';

export class AuthRepository {
    findUserByEmail(email: string) {
        return prisma.user.findFirst({ 
            where: { email: { equals: email, mode: 'insensitive' } },
            include: { 
                branch: true,
                tenant: true
            }
        });
    }

    findUserById(id: string) {
        return prisma.user.findUnique({ 
            where: { id },
            include: { 
                branch: true,
                tenant: true
            }
        });
    }

    updateUser(id: string, data: any) {
        return prisma.user.update({ where: { id }, data });
    }
}
