import prisma from '../../db/prisma';

export class NoteRepository {
    async saveNote(studentId: string, lessonId: string, content: string) {
        return prisma.note.upsert({
            where: {
                studentId_lessonId: {
                    studentId,
                    lessonId,
                },
            },
            update: {
                content,
            },
            create: {
                studentId,
                lessonId,
                content,
            },
        });
    }

    async getNote(studentId: string, lessonId: string) {
        return prisma.note.findUnique({
            where: {
                studentId_lessonId: {
                    studentId,
                    lessonId,
                },
            },
        });
    }

    async getStudentByUserId(userId: string) {
        return prisma.student.findUnique({
            where: { userId },
            select: { id: true }
        });
    }
}
