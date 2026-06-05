import { LessonType, Prisma, CourseStatus, Eligibility } from '@prisma/client';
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
    branchId?: string;
    departmentId?: string;
    createdBy?: string;
    eligibility?: Eligibility;
    status?: CourseStatus;
    isActive?: boolean;
    rejectionRemarks?: string;
    durationDays?: number;
    minAge?: number;
    maxStudents?: number;
    trainingMode?: import('@prisma/client').TrainingMode;
    chapters: {
        title: string;
        order: number;
        lessons: {
            title: string;
            content?: string;
            type: LessonType;
            contentUrl?: string;
            order: number;
            isProctoredExam?: boolean;
            examPassScore?: number;
            examMaxAttempts?: number;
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
                    branchId: data.branchId,
                    departmentId: data.departmentId,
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
                    status: data.status,
                    eligibility: data.eligibility,
                    durationDays: data.durationDays,
                    minAge: data.minAge,
                    maxStudents: data.maxStudents,
                    trainingMode: data.trainingMode,
                    createdBy: data.createdBy,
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
                                    isProctoredExam: lesson.isProctoredExam ?? false,
                                    examPassScore: lesson.examPassScore,
                                    examMaxAttempts: lesson.examMaxAttempts,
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
                } as any,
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

    async findAll(filters: { 
        tenantId?: string; 
        branchId?: string; 
        isActive?: boolean; 
        status?: CourseStatus;
        eligibility?: Eligibility;
        createdBy?: string;
    } = {}) {
        const where: Prisma.CourseWhereInput = {};
        
        // Strict tenant filtering:
        if (filters.tenantId !== undefined) {
            where.tenantId = filters.tenantId || 'BLOCK_ALL_TENANTS';
        }
        
        if (filters.isActive !== undefined) {
            where.isActive = filters.isActive;
        }

        if (filters.branchId) {
            where.branchId = filters.branchId;
        }

        if (filters.status) {
            where.status = filters.status;
        }

        if (filters.eligibility) {
            where.eligibility = filters.eligibility;
        }

        if (filters.createdBy) {
            where.createdBy = filters.createdBy;
        }

        const courses = await prisma.course.findMany({
            where,
            include: {
                tenant: {
                    select: {
                        name: true,
                    }
                },
                branch: {
                    select: {
                        id: true,
                        branchName: true,
                    }
                },
                creator: {
                    select: {
                        firstName: true,
                        lastName: true
                    }
                }
            },
            orderBy: {
                createdAt: 'desc',
            },
        });
        return courses;
    }

    async update(id: string, data: any) {
        return prisma.$transaction(async (tx) => {
            const { chapters, ...rest } = data;

            // 1. Delete all existing chapters (and their lessons/mcqs/questions via cascade)
            if (chapters) {
                await tx.chapter.deleteMany({ where: { courseId: id } });
            }

            // 2. Perform the update
            return tx.course.update({
                where: { id },
                data: {
                    ...rest,
                    chapters: chapters ? {
                        create: chapters.map((chapter: any) => ({
                            title: chapter.title,
                            order: chapter.order,
                            lessons: {
                                create: (chapter.lessons || []).map((lesson: any) => ({
                                    title: lesson.title,
                                    content: lesson.content,
                                    type: lesson.type,
                                    contentUrl: lesson.contentUrl,
                                    order: lesson.order,
                                    isProctoredExam: lesson.isProctoredExam ?? false,
                                    examPassScore: lesson.examPassScore,
                                    examMaxAttempts: lesson.examMaxAttempts,
                                    mcq: lesson.mcq ? {
                                        create: {
                                            title: lesson.mcq.title,
                                            questions: {
                                                create: (lesson.mcq.questions || []).map((q: any) => ({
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
                    } : undefined,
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
