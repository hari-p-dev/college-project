import { NoteRepository } from './note.repository';

const repo = new NoteRepository();

export class NoteService {
    async saveNote(userId: string, lessonId: string, content: string) {
        const student = await repo.getStudentByUserId(userId);
        if (!student) {
            throw Object.assign(new Error('Student profile not found'), { status: 404 });
        }
        return repo.saveNote(student.id, lessonId, content);
    }

    async getNote(userId: string, lessonId: string) {
        const student = await repo.getStudentByUserId(userId);
        if (!student) {
            throw Object.assign(new Error('Student profile not found'), { status: 404 });
        }
        return repo.getNote(student.id, lessonId);
    }
}
