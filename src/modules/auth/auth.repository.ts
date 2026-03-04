import prisma from '../../db/prisma';

export class AuthRepository {
    findUserByEmail(email: string) {
        return prisma.user.findUnique({ where: { email } });
    }

    updateUser(id: string, data: any) {
        return prisma.user.update({ where: { id }, data });
    }
}
