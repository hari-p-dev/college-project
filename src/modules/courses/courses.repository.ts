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
        return prisma.course.findMany({
            where: {
                tenantId: filters.tenantId,
                isActive: filters.isActive,
            },
            orderBy: {
                createdAt: 'desc',
            },
        });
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
        return prisma.course.findUnique({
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
