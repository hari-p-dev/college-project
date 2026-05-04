import prisma from '../../db/prisma';

export class AuthRepository {
    findUserByEmail(email: string) {
        return prisma.user.findUnique({ 
            where: { email },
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
