import { CoursesRepository, CreateCourseData } from './courses.repository';

const repo = new CoursesRepository();

export class CoursesService {
    async create(data: CreateCourseData) {
        // Business logic or validation can go here
        return repo.create(data);
    }

    async getAll(filters: { tenantId?: string; isActive?: boolean } = {}) {
        return repo.findAll(filters);
    }

    async getById(id: string) {
        return repo.findById(id);
    }

    async update(id: string, data: Partial<CreateCourseData>) {
        return repo.update(id, data as Omit<CreateCourseData, 'tenantId'>);
    }

    async delete(id: string) {
        return repo.delete(id);
    }

    async hardDelete(id: string) {
        return repo.hardDelete(id);
    }

    // Helper to generate group and label from category if needed
    static getCategoryMetadata(category: string) {
        // e.g. "Teen Driver ED" -> group: "Teen", label: "Driver Education"
        const parts = category.split(' ');
        return {
            group: parts[0] || 'General',
            label: category
        };
    }
}
