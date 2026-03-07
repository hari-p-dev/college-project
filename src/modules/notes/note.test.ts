import request from 'supertest';
import app, { swaggerSpec } from '../../app';
import testPrisma from '../../tests/testPrisma';
import jestOpenAPI from 'jest-openapi';

let studentToken: string;
let lessonId: string;
const STUDENT_EMAIL = 'note-student@test.com';
const PASSWORD = 'Password123!';

beforeAll(async () => {
    try {
        jestOpenAPI(swaggerSpec as any);

        // Clean up
        await testPrisma.note.deleteMany();
        await testPrisma.lesson.deleteMany();
        await testPrisma.chapter.deleteMany();
        await testPrisma.course.deleteMany();
        await testPrisma.student.deleteMany();
        await testPrisma.user.deleteMany();
        await testPrisma.tenant.deleteMany();

        // 1. Create Tenant
        const tenant = await testPrisma.tenant.create({
            data: {
                name: 'Note Test Tenant',
                email: 'note-tenant@test.com',
                phone: '1234567890',
                employees: '1-10',
                state: 'TX',
                street: '123 Test St',
                city: 'Austin',
                zip: '78701',
                status: 'ACTIVE'
            }
        });

        // 2. Create Student User & Profile
        const registerRes = await request(app).post('/api/student/register').send({
            name: 'Note Student',
            email: STUDENT_EMAIL,
            phone: '1112223333',
            password: PASSWORD,
            zipCode: '78701',
            vendorId: tenant.id,
            dateOfBirth: '2000-01-01',
            gender: 'Male',
            address: '456 Student Ave',
            city: 'Austin',
            state: 'TX',
            emergencyPhone: '911'
        });

        if (!registerRes.body.success) {
            throw new Error(`Student registration failed: ${registerRes.body.message}`);
        }

        // 3. Login Student
        const loginRes = await request(app).post('/api/student/login').send({
            email: STUDENT_EMAIL,
            password: PASSWORD
        });
        studentToken = loginRes.body.data.token;

        // 4. Create Course, Chapter, Lesson
        const course = await testPrisma.course.create({
            data: {
                tenantId: tenant.id,
                name: 'Note Test Course',
                content: 'Content',
                fee: 50,
                duration: '1 week',
                category: 'TEEN_DRIVER_ED',
                subcategory: 'Online',
                categoryGroup: 'Teen',
                categoryLabel: 'Driver Ed',
                chapters: {
                    create: {
                        title: 'Chapter 1',
                        order: 1,
                        lessons: {
                            create: {
                                title: 'Lesson 1',
                                type: 'VIDEO',
                                order: 1
                            }
                        }
                    }
                }
            },
            include: {
                chapters: {
                    include: {
                        lessons: true
                    }
                }
            }
        });
        lessonId = course.chapters[0].lessons[0].id;

    } catch (error) {
        console.error('Error in beforeAll setup:', error);
        throw error;
    }
});

afterAll(async () => {
    await testPrisma.note.deleteMany();
    await testPrisma.lesson.deleteMany();
    await testPrisma.chapter.deleteMany();
    await testPrisma.course.deleteMany();
    await testPrisma.student.deleteMany();
    await testPrisma.user.deleteMany();
    await testPrisma.tenant.deleteMany();
    await testPrisma.$disconnect();
});

describe('Notes Module', () => {
    describe('POST /api/notes', () => {
        it('should save a new note', async () => {
            const res = await request(app)
                .post('/api/notes')
                .set('Authorization', `Bearer ${studentToken}`)
                .send({
                    lessonId: lessonId,
                    content: 'Initial test note content'
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.content).toBe('Initial test note content');
            expect(res).toSatisfyApiSpec();
        });

        it('should update an existing note', async () => {
            const res = await request(app)
                .post('/api/notes')
                .set('Authorization', `Bearer ${studentToken}`)
                .send({
                    lessonId: lessonId,
                    content: 'Updated test note content'
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.content).toBe('Updated test note content');
            expect(res).toSatisfyApiSpec();
        });

        it('should return 400 for invalid UUID', async () => {
            const res = await request(app)
                .post('/api/notes')
                .set('Authorization', `Bearer ${studentToken}`)
                .send({
                    lessonId: 'invalid-uuid',
                    content: 'Content'
                });

            expect(res.status).toBe(400);
        });
    });

    describe('GET /api/notes/lesson/:lessonId', () => {
        it('should retrieve the saved note', async () => {
            const res = await request(app)
                .get(`/api/notes/lesson/${lessonId}`)
                .set('Authorization', `Bearer ${studentToken}`);

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.content).toBe('Updated test note content');
            expect(res).toSatisfyApiSpec();
        });

        it('should return null data if no note exists for the lesson', async () => {
            // Create another lesson
            const course = await testPrisma.course.findFirst({ include: { chapters: true } });
            const newLesson = await testPrisma.lesson.create({
                data: {
                    chapterId: course!.chapters[0].id,
                    title: 'Empty Lesson',
                    type: 'VIDEO',
                    order: 2
                }
            });

            const res = await request(app)
                .get(`/api/notes/lesson/${newLesson.id}`)
                .set('Authorization', `Bearer ${studentToken}`);

            expect(res.status).toBe(200);
            expect(res.body.data).toBeNull();
        });
    });
});
