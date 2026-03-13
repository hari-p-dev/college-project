import { Request, Response } from 'express';
import { CoursesService } from './courses.service';
import { asyncHandler, success } from '../../shared/utils/response';
import prisma from '../../db/prisma';

const service = new CoursesService();

export class CoursesController {
    createCourse = asyncHandler(async (req: Request, res: Response) => {
        const { userId, tenantId: userTenantId, role } = (req as any).user;
        // For VENDOR/ADMIN, use their tenantId.
        const tenantId = userTenantId;

        const { name, content, fee, duration, category, subcategory, materials, mcqs, thumbnailUrl, chapters: chaptersFromBody } = req.body;

        const { group, label } = CoursesService.getCategoryMetadata(category);

        // Use pre-built chapters from the frontend if provided, otherwise build from materials/mcqs
        const builtChapters = chaptersFromBody ?? [
            {
                title: 'Course Content',
                order: 1,
                lessons: materials ? materials.map((m: any, idx: number) => ({
                    title: m.name,
                    content: m.description,
                    type: m.type.toUpperCase() as any,
                    contentUrl: m.contentUrl,
                    order: idx + 1,
                })) : []
            },
            {
                title: 'Assessments',
                order: 2,
                lessons: mcqs && mcqs.length > 0 ? [
                    {
                        title: 'Final Quiz',
                        type: 'QUIZ' as any,
                        order: 1,
                        quiz: {
                            title: `${name} Quiz`,
                            questions: mcqs.map((q: any) => ({
                                question: q.question,
                                options: q.options,
                                correctAnswer: q.correctAnswer,
                            }))
                        }
                    }
                ] : []
            }
        ].filter((c: any) => c.lessons.length > 0);

        const courseData = {
            tenantId,
            name,
            content,
            fee: parseFloat(fee),
            duration,
            category,
            subcategory,
            categoryGroup: group,
            categoryLabel: label,
            thumbnail: thumbnailUrl,
            chapters: builtChapters,
        };

        const course = await service.create(courseData);
        return res.status(201).json(success(course, 'Course created successfully'));
    });

    getAllCourses = asyncHandler(async (req: Request, res: Response) => {
        const tenantId = req.query.tenantId as string;
        const courses = await service.getAll({ tenantId, isActive: true });
        return res.json(success(courses, 'Courses retrieved successfully'));
    });

    getMyCourses = asyncHandler(async (req: Request, res: Response) => {
        const { tenantId } = (req as any).user;
        if (!tenantId) throw Object.assign(new Error('Tenant access required'), { status: 403 });
        const courses = await service.getVendorCourses(tenantId);
        return res.json(success(courses, 'My courses retrieved successfully'));
    });

    getCourseById = asyncHandler(async (req: Request, res: Response) => {
        const id = req.params.id as string;
        const course = await service.getById(id) as any;
        if (!course) {
            return res.status(404).json({ message: 'Course not found' });
        }

        // If student, check sequential access
        const user = (req as any).user;
        if (user && user.role === 'STUDENT') {
            const student = await prisma.student.findUnique({ where: { userId: user.id } });
            if (student) {
                const isLocked = await service.isQuizLocked(id, student.id);
                if (isLocked) {
                    // Lock the quiz by removing questions
                    course.chapters.forEach((chapter: any) => {
                        chapter.lessons.forEach((lesson: any) => {
                            if (lesson.type === 'QUIZ' && lesson.quiz) {
                                lesson.quiz.questions = [];
                                lesson.quiz.isLocked = true;
                                lesson.quiz.lockMessage = 'Finish all videos and PPTs to unlock this quiz.';
                            }
                        });
                    });
                } else if (course.chapters) {
                    // Mark as unlocked
                    course.chapters.forEach((chapter: any) => {
                        chapter.lessons.forEach((lesson: any) => {
                            if (lesson.type === 'QUIZ' && lesson.quiz) {
                                lesson.quiz.isLocked = false;
                            }
                        });
                    });
                }
            }
        }

        return res.json(success(course, 'Course retrieved successfully'));
    });

    updateCourse = asyncHandler(async (req: Request, res: Response) => {
        const id = req.params.id as string;
        const { name, content, fee, duration, category, subcategory, materials, mcqs, thumbnailUrl, chapters: chaptersFromBody } = req.body;

        const updateData: any = {};
        if (name) updateData.name = name;
        if (content) updateData.content = content;
        if (fee) updateData.fee = parseFloat(fee);
        if (duration) updateData.duration = duration;
        if (category) {
            updateData.category = category;
            const { group, label } = CoursesService.getCategoryMetadata(category);
            updateData.categoryGroup = group;
            updateData.categoryLabel = label;
        }
        if (subcategory) updateData.subcategory = subcategory;
        if (thumbnailUrl) updateData.thumbnail = thumbnailUrl;

        // Use pre-built chapters from the frontend if provided, otherwise build from materials/mcqs
        if (chaptersFromBody) {
            updateData.chapters = chaptersFromBody;
        } else if (materials || mcqs) {
            updateData.chapters = [
                {
                    title: 'Course Content',
                    order: 1,
                    lessons: materials ? materials.map((m: any, idx: number) => ({
                        title: m.name,
                        content: m.description,
                        type: m.type === 'video' ? 'VIDEO' : 'PPT',
                        contentUrl: m.contentUrl,
                        order: idx + 1,
                    })) : []
                },
                {
                    title: 'Assessments',
                    order: 2,
                    lessons: mcqs && mcqs.length > 0 ? [
                        {
                            title: 'Final Quiz',
                            type: 'QUIZ' as any,
                            order: 1,
                            quiz: {
                                title: `${name || 'Course'} Quiz`,
                                questions: mcqs.map((q: any) => ({
                                    question: q.question,
                                    options: q.options,
                                    correctAnswer: q.correctAnswer,
                                }))
                            }
                        }
                    ] : []
                }
            ].filter((c: any) => c.lessons.length > 0);
        }

        const course = await service.update(id, updateData);
        return res.json(success(course, 'Course updated successfully'));
    });

    deleteCourse = asyncHandler(async (req: Request, res: Response) => {
        const id = req.params.id as string;
        await service.delete(id);
        return res.json(success(null, 'Course deleted successfully'));
    });
}
