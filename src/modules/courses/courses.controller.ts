import { Request, Response } from 'express';
import { CoursesService } from './courses.service';
import { asyncHandler, success } from '../../shared/utils/response';
import prisma from '../../db/prisma';

const service = new CoursesService();

// Fisher-Yates shuffle — mutates and returns array
function shuffleArray<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

export class CoursesController {
    createCourse = asyncHandler(async (req: Request, res: Response) => {
        const { tenantId, userId, role } = req.user!;

        const { 
            name, content, fee, duration, category, subcategory, schedule, materials, 
            mcqs, thumbnailUrl, chapters: chaptersFromBody, eligibility,
            durationDays, minAge, maxStudents, trainingMode, departmentId, assignedTo, combos,
            // Offline mode location fields
            spotName, spotDescription, locationAddress, locationCity, locationState, locationZipCode, trainingLocationId
        } = req.body;

        // Branch Admin can assign course to an instructor or themselves
        const effectiveCreatedBy = (role === 'BRANCH_ADMIN' && assignedTo) ? assignedTo : userId;

        const { group, label } = CoursesService.getCategoryMetadata(category);

        // ... (builtChapters logic) ...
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
            branchId: req.user!.branchId || null,
            departmentId: departmentId || req.user!.departmentId || null,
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
            eligibility: eligibility || 'ALL',
            durationDays: durationDays ? parseInt(durationDays) : null,
            minAge: minAge ? parseInt(minAge) : null,
            maxStudents: maxStudents ? parseInt(maxStudents) : null,
            trainingMode: trainingMode || 'ONLINE',
            combos: combos || null,
            // Offline mode location fields (only saved when trainingMode is OFFLINE)
            ...(trainingMode === 'OFFLINE' ? {
                spotName: spotName || null,
                spotDescription: spotDescription || null,
                locationAddress: locationAddress || null,
                locationCity: locationCity || null,
                locationState: locationState || null,
                locationZipCode: locationZipCode || null,
                trainingLocationId: trainingLocationId || null,
            } : {}),
            createdBy: effectiveCreatedBy,
            status: (role === 'INSTRUCTOR' || role === 'BRANCH_ADMIN') ? 'PENDING' : 'APPROVED'
        };

        const course = await service.create(courseData as any);
        return res.status(201).json(success(course, 'Course created successfully'));
    });

    reviewCourse = asyncHandler(async (req: Request, res: Response) => {
        const { tenantId, role, branchId } = req.user!;
        const { id } = req.params;
        const { status, remarks } = req.body;

        if (!['APPROVED', 'REJECTED'].includes(status)) {
            throw Object.assign(new Error('Invalid status. Must be APPROVED or REJECTED'), { status: 400 });
        }

        // If SUPER_ADMIN, we don't restrict by tenantId or branchId (pass null)
        const reviewerTenantId = role === 'SUPER_ADMIN' ? null : tenantId;
        const reviewerBranchId = (role === 'SUPER_ADMIN' || role === 'VENDOR') ? null : branchId;

        const course = await service.approveStatus(id as string, reviewerTenantId ?? null, status as any, remarks as string, reviewerBranchId ?? null);
        
        return res.json(success(course, `Course ${status.toLowerCase()} successfully`));
    });

    getAllCourses = asyncHandler(async (req: Request, res: Response) => {
        const user = req.user;
        let tenantId = req.query.tenantId as string;
        let branchId = req.query.branchId as string;
        const status = req.query.status as any;

        // Security: Validate the incoming tenantId format
        if (tenantId && typeof tenantId !== 'string') {
            throw Object.assign(new Error('Invalid tenant ID format'), { status: 400 });
        }

        // Security: Force vendor's own tenant
        if (user && user.role === 'VENDOR' && user.tenantId && !tenantId) {
            tenantId = user.tenantId;
        }

        let createdBy = undefined;
        let isActive = true;

        // Security: Branch Admins see all in their branch if branchId is specified (Admin Console)
        // Otherwise, they only see their own created courses (Courses section)
        if (user && user.role === 'BRANCH_ADMIN') {
            if (req.query.branchId) {
                // Admin Console view - Force their own branch
                branchId = user.branchId!;
            } else {
                // Personal Courses view - Restrict to their own creations
                createdBy = user.userId;
            }
        }

        // Security: Instructors ONLY see their own courses for the current branch
        if (user && user.role === 'INSTRUCTOR') {
            createdBy = user.userId;
            branchId = user.branchId!;
            if (status === 'ALL') {
                isActive = true;
            }
        }

        const page = parseInt(req.query.page as string) || 0;
        const limit = parseInt(req.query.limit as string) || 0;
        const studentAge = req.query.studentAge ? parseInt(req.query.studentAge as string) : undefined;

        const result = await service.getAll({ tenantId, branchId, isActive, status, createdBy, user, page, limit, studentAge });
        return res.json(success(result.data, 'Courses retrieved successfully', {
            ...(page && limit ? { pagination: { page, limit, total: result.total, totalPages: Math.ceil(result.total / limit) } } : {})
        }));
    });

    getMyCourses = asyncHandler(async (req: Request, res: Response) => {
        const { tenantId } = req.user!;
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
        const user = req.user;
        const isStudent = user && (user.role === 'STUDENT' || user.role === 'GUEST_STUDENT' || user.role === 'PARENT');
        const isPrivileged = user && (user.role === 'VENDOR' || user.role === 'SUPER_ADMIN' || user.role === 'BRANCH_ADMIN' || user.role === 'INSTRUCTOR');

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
                    // Check if student is enrolled (pay-later)
                    const enrollment = await prisma.enrollment.findFirst({ where: { studentId: student.id, courseId: id } });
                    (course as any).isEnrolled = !!enrollment;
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
                                    } else if (lesson.mcq.questions?.length) {
                                        // Shuffle questions order for each student
                                        shuffleArray(lesson.mcq.questions);
                                        // Shuffle options within each question and remap correctAnswer index
                                        lesson.mcq.questions.forEach((q: any) => {
                                            if (!Array.isArray(q.options)) return;
                                            const indexed = q.options.map((opt: string, i: number) => ({ opt, i }));
                                            shuffleArray(indexed);
                                            q.options = indexed.map((x: any) => x.opt);
                                            // correctAnswer is already stripped for students — skip remap
                                        });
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
        const tenantId = req.user!.tenantId!;
        const { 
            name, content, fee, duration, category, subcategory, schedule, 
            materials, mcqs, thumbnailUrl, chapters: chaptersFromBody, eligibility,
            durationDays, minAge, maxStudents, trainingMode, departmentId, combos,
            // Offline mode location fields
            spotName, spotDescription, locationAddress, locationCity, locationState, locationZipCode, trainingLocationId
        } = req.body;

        const updateData: any = {};
        if (name) updateData.name = name;
        if (content) updateData.content = content;
        if (fee) updateData.fee = parseFloat(fee);
        if (duration) updateData.duration = duration;
        if (eligibility) updateData.eligibility = eligibility;
        if (durationDays !== undefined) updateData.durationDays = durationDays ? parseInt(durationDays) : null;
        if (minAge !== undefined) updateData.minAge = minAge ? parseInt(minAge) : null;
        if (maxStudents !== undefined) updateData.maxStudents = maxStudents ? parseInt(maxStudents) : null;
        if (trainingMode) updateData.trainingMode = trainingMode;
        if (departmentId) updateData.departmentId = departmentId;
        if (combos !== undefined) updateData.combos = combos || null;
        if (category) {
            updateData.category = category;
            const { group, label } = CoursesService.getCategoryMetadata(category);
            updateData.categoryGroup = group;
            updateData.categoryLabel = label;
        }
        if (subcategory) updateData.subcategory = subcategory;
        if (schedule !== undefined) updateData.schedule = schedule;
        if (thumbnailUrl) updateData.thumbnail = thumbnailUrl;

        // Offline mode location fields (only when trainingMode is OFFLINE)
        const effectiveMode = trainingMode || updateData.trainingMode;
        if (effectiveMode === 'OFFLINE') {
            if (spotName !== undefined) updateData.spotName = spotName || null;
            if (spotDescription !== undefined) updateData.spotDescription = spotDescription || null;
            if (locationAddress !== undefined) updateData.locationAddress = locationAddress || null;
            if (locationCity !== undefined) updateData.locationCity = locationCity || null;
            if (locationState !== undefined) updateData.locationState = locationState || null;
            if (locationZipCode !== undefined) updateData.locationZipCode = locationZipCode || null;
            if (trainingLocationId !== undefined) updateData.trainingLocationId = trainingLocationId || null;
        } else if (trainingMode && trainingMode !== 'OFFLINE') {
            // Clear location fields if switching away from OFFLINE
            updateData.spotName = null;
            updateData.spotDescription = null;
            updateData.locationAddress = null;
            updateData.locationCity = null;
            updateData.locationState = null;
            updateData.locationZipCode = null;
            updateData.trainingLocationId = null;
        }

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

        // Security/Business Logic: If an Instructor or Branch Admin updates a course, 
        // reset status to PENDING and clear rejection remarks for a fresh review.
        const user = req.user!;
        if (user.role === 'INSTRUCTOR' || user.role === 'BRANCH_ADMIN') {
            updateData.status = 'PENDING';
            updateData.rejectionRemarks = null;
        }

        const course = await service.update(id, tenantId, updateData);
        return res.json(success(course, 'Course updated successfully'));
    });

    deleteCourse = asyncHandler(async (req: Request, res: Response) => {
        const id = req.params.id as string;
        const tenantId = req.user!.tenantId!;
        await service.delete(id, tenantId);
        return res.json(success(null, 'Course deleted successfully'));
    });
}
