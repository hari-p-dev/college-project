import { Request, Response } from 'express';
import { CoursesService } from './courses.service';
import { asyncHandler, success } from '../../shared/utils/response';
import prisma from '../../db/prisma';

const service = new CoursesService();

export class CoursesController {
    createCourse = asyncHandler(async (req: Request, res: Response) => {
        const { tenantId: userTenantId } = (req as any).user;
        // For VENDOR/ADMIN, use their tenantId.
        const tenantId = userTenantId;

        const { name, content, fee, duration, category, subcategory, schedule, materials, mcqs, thumbnailUrl, chapters: chaptersFromBody } = req.body;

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
                        title: 'Final MCQ',
                        type: 'MCQ',
                        order: 1,
                        mcq: {
                            title: `${name} MCQ`,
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
            schedule,
            categoryGroup: group,
            categoryLabel: label,
            thumbnail: thumbnailUrl,
            chapters: builtChapters,
        };

        const course = await service.create(courseData);
        return res.status(201).json(success(course, 'Course created successfully'));
    });

    getAllCourses = asyncHandler(async (req: Request, res: Response) => {
        const user = (req as any).user;
        let tenantId = req.query.tenantId as string;

        // Security: Validate the incoming tenantId format to prevent NoSQL/Query injection
        if (tenantId && typeof tenantId !== 'string') {
            throw Object.assign(new Error('Invalid tenant ID format'), { status: 400 });
        }

        // Security: Force vendor's own tenant by default if they are logged in and haven't requested a specific tenant catalog
        // This ensures admin-facing pages (Rosters, Dashboard, Admin Course List) remain isolated.
        if (user && user.role === 'VENDOR' && user.tenantId && !tenantId) {
            tenantId = user.tenantId;
        }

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

        // Security: Strip sensitive MCQ data for students/guests
        const user = (req as any).user;
        const isStudent = user && (user.role === 'STUDENT' || user.role === 'GUEST_STUDENT');
        const isPrivileged = user && (user.role === 'VENDOR' || user.role === 'ADMIN' || user.role === 'SUPER_ADMIN');

        if (!isPrivileged) {
            // Remove correctAnswer from all MCQs in the response
            course.chapters?.forEach((chapter: any) => {
                chapter.lessons?.forEach((lesson: any) => {
                    if (lesson.type === 'MCQ' && lesson.mcq) {
                        lesson.mcq.questions?.forEach((q: any) => {
                            delete q.correctAnswer;
                        });
                    }
                });
            });
        }

        if (isStudent) {
            const student = await prisma.student.findUnique({ where: { userId: user.userId } });
            if (student) {
                const isPaid = await service.isCoursePaid(student.id, id);
                
                if (!isPaid) {
                    // SECURE: Strip all restricted content for unpaid students
                    course.chapters?.forEach((chapter: any) => {
                        chapter.lessons?.forEach((lesson: any) => {
                            lesson.contentUrl = null;
                            lesson.content = 'Payment required to view content.';
                            if (lesson.type === 'MCQ' && lesson.mcq) {
                                lesson.mcq.questions = [];
                                lesson.mcq.isLocked = true;
                                lesson.mcq.lockMessage = 'Payment required to access this assessment.';
                            }
                        });
                    });
                    // Do NOT throw 403 here, we need metadata for checkout/dashboard previews
                    (course as any).isPaid = false;
                    (course as any).paymentRequired = true;
                } else {
                    (course as any).isPaid = true;
                    // If paid, implement sequential locking logic
                    // If paid, implement sequential locking logic
                    // We now check each lesson individually to avoid the lock-out deadlock
                    if (course.chapters) {
                        // Optimization: Fetch all completions once
                        const allLessonIds = course.chapters.flatMap((c: any) => c.lessons.map((l: any) => l.id));
                        const completions = await prisma.lessonCompletion.findMany({
                            where: {
                                studentId: student.id,
                                lessonId: { in: allLessonIds }
                            }
                        });
                        const completedIds = new Set(completions.map(c => c.lessonId));

                        const allLessons = course.chapters.flatMap((c: any) => c.lessons);
                        const requiredLessons = allLessons.filter((l: any) => l.type === 'VIDEO' || l.type === 'PPT');

                        for (const chapter of course.chapters) {
                            if (!chapter.lessons) continue;
                            for (const lesson of chapter.lessons) {
                                if (lesson.type === 'MCQ' && lesson.mcq) {
                                    // Check if all previous required lessons are completed
                                    const currentIdx = allLessons.findIndex((l: any) => l.id === lesson.id);
                                    const previousRequired = requiredLessons.filter((l: any) => {
                                        const lIdx = allLessons.findIndex((prev: any) => prev.id === l.id);
                                        return lIdx < currentIdx;
                                    });

                                    const isLocked = previousRequired.some((prev: any) => !completedIds.has(prev.id));
                                    
                                    if (isLocked) {
                                        lesson.mcq.questions = [];
                                        lesson.mcq.isLocked = true;
                                        lesson.mcq.lockMessage = 'Finish all previous lessons to unlock this assessment.';
                                    }
                                }
                            }
                        }
                    }
                }
            }
        } else if (!isPrivileged) {
            // Guest access: Strip MCQ content entirely for security
            course.chapters?.forEach((chapter: any) => {
                chapter.lessons?.forEach((lesson: any) => {
                    if (lesson.type === 'MCQ' && lesson.mcq) {
                        lesson.mcq.questions = [];
                        lesson.mcq.isLocked = true;
                    }
                });
            });
        }

        return res.json(success(course, 'Course retrieved successfully'));
    });

    updateCourse = asyncHandler(async (req: Request, res: Response) => {
        const id = req.params.id as string;
        const tenantId = (req as any).user.tenantId;
        const { name, content, fee, duration, category, subcategory, schedule, materials, mcqs, thumbnailUrl, chapters: chaptersFromBody } = req.body;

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
        if (schedule !== undefined) updateData.schedule = schedule;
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
                            title: 'Final MCQ',
                            type: 'MCQ',
                            order: 1,
                            mcq: {
                                title: `${name || 'Course'} MCQ`,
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

        const course = await service.update(id, tenantId, updateData);
        return res.json(success(course, 'Course updated successfully'));
    });

    deleteCourse = asyncHandler(async (req: Request, res: Response) => {
        const id = req.params.id as string;
        const tenantId = (req as any).user.tenantId;
        await service.delete(id, tenantId);
        return res.json(success(null, 'Course deleted successfully'));
    });
}
