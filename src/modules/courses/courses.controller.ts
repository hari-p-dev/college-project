import { Request, Response } from 'express';
import { CoursesService } from './courses.service';
import { asyncHandler, success } from '../../shared/utils/response';

const service = new CoursesService();

export class CoursesController {
    createCourse = asyncHandler(async (req: Request, res: Response) => {
        const { id: userId, tenantId: userTenantId, role } = (req as any).user;
        // For VENDOR/ADMIN, use their tenantId. 
        const tenantId = userTenantId;

        const { name, content, fee, duration, category, subcategory, materials, mcqs, thumbnailUrl } = req.body;

        const { group, label } = CoursesService.getCategoryMetadata(category);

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
            chapters: [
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
            ].filter(c => c.lessons.length > 0)
        };

        const course = await service.create(courseData);
        return res.status(201).json(success(course, 'Course created successfully'));
    });

    getAllCourses = asyncHandler(async (req: Request, res: Response) => {
        const tenantId = req.query.tenantId as string;
        const courses = await service.getAll({ tenantId, isActive: true });
        return res.json(success(courses, 'Courses retrieved successfully'));
    });

    getCourseById = asyncHandler(async (req: Request, res: Response) => {
        const id = req.params.id as string;
        const course = await service.getById(id);
        if (!course) {
            return res.status(404).json({ message: 'Course not found' });
        }
        return res.json(success(course, 'Course retrieved successfully'));
    });
}
