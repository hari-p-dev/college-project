import { LessonType } from '@prisma/client';
import prisma from '../../db/prisma';

export interface CreateCourseData {
    tenantId: string;
    name: string;
    content: string;
    fee: number;
    duration: string;
    category: string;
    subcategory: string;
    categoryGroup: string;
    categoryLabel: string;
    thumbnail?: string;
    schedule?: string;
    chapters: {
        title: string;
        order: number;
        lessons: {
            title: string;
            content?: string;
            type: LessonType;
            contentUrl?: string;
            order: number;
            mcq?: {
                title: string;
                questions: {
                    question: string;
                    options: string[];
                    correctAnswer: number;
                }[];
            };
        }[];
    }[];
}

export class CoursesRepository {
    async create(data: CreateCourseData) {
        return prisma.$transaction(async (tx) => {
            const course = await tx.course.create({
                data: {
                    tenantId: data.tenantId,
                    name: data.name,
                    content: data.content,
                    fee: data.fee,
                    duration: data.duration,
                    category: data.category,
                    subcategory: data.subcategory,
                    categoryGroup: data.categoryGroup,
                    categoryLabel: data.categoryLabel,
                    thumbnail: data.thumbnail,
                    schedule: data.schedule,
                    chapters: {
                        create: data.chapters.map((chapter) => ({
                            title: chapter.title,
                            order: chapter.order,
                            lessons: {
                                create: chapter.lessons.map((lesson) => ({
                                    title: lesson.title,
                                    content: lesson.content,
                                    type: lesson.type,
                                    contentUrl: lesson.contentUrl,
                                    order: lesson.order,
                                    mcq: lesson.mcq ? {
                                        create: {
                                            title: lesson.mcq.title,
                                            questions: {
                                                create: lesson.mcq.questions.map((q) => ({
                                                    question: q.question,
                                                    options: q.options,
                                                    correctAnswer: q.correctAnswer,
                                                })),
                                            },
                                        }
                                    } : undefined,
                                })),
                            },
                        })),
                    },
                },
                include: {
                    chapters: {
                        include: {
                            lessons: {
                                include: {
                                    mcq: {
                                        include: {
                                            questions: true
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            });
            return course;
        }, { timeout: 30000 });
    }

    async findAll(filters: { tenantId?: string; isActive?: boolean } = {}) {
        const where: import('@prisma/client').Prisma.CourseWhereInput = {};
        
        // Strict tenant filtering:
        // 1. If tenantId is explicitly provided (guid), use it.
        // 2. If it's an empty string or null, block results (prevents bypass).
        // 3. If it's undefined, we skip the filter (public browse).
        if (filters.tenantId !== undefined) {
            where.tenantId = filters.tenantId || 'BLOCK_ALL_TENANTS';
        }
        
        if (filters.isActive !== undefined) {
            where.isActive = filters.isActive;
        }

        const courses = await prisma.course.findMany({
            where,
            include: {
                tenant: {
                    select: {
                        name: true,
                    }
                }
            },
            orderBy: {
                createdAt: 'desc',
            },
        });
        return courses;
    }

    async update(id: string, data: Omit<CreateCourseData, 'tenantId'>) {
        return prisma.$transaction(async (tx) => {
            if (data.chapters) await tx.chapter.deleteMany({ where: { courseId: id } });
            return tx.course.update({
                where: { id },
                data: {
                    name: data.name,
                    content: data.content,
                    fee: data.fee,
                    duration: data.duration,
                    category: data.category,
                    subcategory: data.subcategory,
                    categoryGroup: data.categoryGroup,
                    categoryLabel: data.categoryLabel,
                    thumbnail: data.thumbnail,
                    schedule: data.schedule,
                    ...(data.chapters && {
                        chapters: {
                            create: data.chapters.map((chapter) => ({
                                title: chapter.title,
                                order: chapter.order,
                                lessons: {
                                    create: chapter.lessons.map((lesson) => ({
                                        title: lesson.title,
                                        content: lesson.content,
                                        type: lesson.type,
                                        contentUrl: lesson.contentUrl,
                                        order: lesson.order,
                                        ...(lesson.mcq && {
                                            mcq: {
                                                create: {
                                                    title: lesson.mcq.title,
                                                    questions: { create: lesson.mcq.questions },
                                                },
                                            },
                                        }),
                                    })),
                                },
                            })),
                        },
                    }),
                },
                include: { chapters: { include: { lessons: { include: { mcq: { include: { questions: true } } } } } } },
            });
        }, { timeout: 30000 });
    }

    async findById(id: string) {
        try {
            const course = await prisma.course.findUnique({
                where: { id },
                include: {
                    chapters: {
                        orderBy: { order: 'asc' },
                        include: {
                            lessons: {
                                orderBy: { order: 'asc' },
                                include: {
                                    mcq: { include: { questions: true } },
                                },
                            },
                        },
                    },
                },
            });
            if (!course) {
                throw Object.assign(new Error('Course not found'), { status: 404 });
            }
            return course;
        } catch (error: any) {
            if (error.status) throw error;
            throw Object.assign(new Error('Failed to fetch course'), { status: 500 });
        }
    }

    async delete(id: string) {
        return prisma.course.update({
            where: { id },
            data: { isActive: false }
        });
    }

    async hardDelete(id: string) {
        return prisma.course.delete({
            where: { id }
        });
    }
}
