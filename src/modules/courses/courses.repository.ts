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
            type: 'VIDEO' | 'PPT' | 'QUIZ' | 'TEXT';
            contentUrl?: string;
            order: number;
            quiz?: {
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
                                    quiz: lesson.quiz ? {
                                        create: {
                                            title: lesson.quiz.title,
                                            questions: {
                                                create: lesson.quiz.questions.map((q) => ({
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
                                    quiz: {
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
        });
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
            // Delete existing chapters (cascades to lessons/quiz/questions)
            await tx.chapter.deleteMany({ where: { courseId: id } });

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
                                    ...(lesson.quiz && {
                                        quiz: {
                                            create: {
                                                title: lesson.quiz.title,
                                                questions: { create: lesson.quiz.questions },
                                            },
                                        },
                                    }),
                                })),
                            },
                        })),
                    },
                },
                include: { chapters: { include: { lessons: { include: { quiz: { include: { questions: true } } } } } } },
            });
        });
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
                                quiz: {
                                    include: {
                                        questions: true,
                                    },
                                },
                            },
                        },
                    },
                },
            },
        });
    }

    async update(id: string, data: Partial<CreateCourseData>) {
        await prisma.$transaction(async (tx) => {
            const { chapters, ...basicInfo } = data;

            await tx.course.update({
                where: { id },
                data: {
                    ...basicInfo,
                    fee: basicInfo.fee !== undefined ? basicInfo.fee : undefined,
                } as any
            });

            if (chapters) {
                // Delete old chapters (cascading deletes lessons/quizzes/questions if configured, 
                // but let's be explicit if not sure).
                await tx.chapter.deleteMany({ where: { courseId: id } });

                await tx.course.update({
                    where: { id },
                    data: {
                        chapters: {
                            create: chapters.map((chapter) => ({
                                title: chapter.title,
                                order: chapter.order,
                                lessons: {
                                    create: chapter.lessons.map((lesson) => ({
                                        title: lesson.title,
                                        content: lesson.content,
                                        type: lesson.type,
                                        contentUrl: lesson.contentUrl,
                                        order: lesson.order,
                                        quiz: lesson.quiz ? {
                                            create: {
                                                title: lesson.quiz.title,
                                                questions: {
                                                    create: lesson.quiz.questions.map((q) => ({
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
                    }
                });
            }
        });

        return this.findById(id);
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
