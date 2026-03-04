import request from 'supertest';
import app, { swaggerSpec } from '../../app';
import testPrisma from '../../tests/testPrisma';
import jestOpenAPI from 'jest-openapi';

let token: string;
let courseId: string;
const STUDENT_EMAIL = 'student-test@test.com';
const PASSWORD = 'Password123!';

beforeAll(async () => {
    jestOpenAPI(swaggerSpec as any);

    // Setup a test tenant
    const tenant = await testPrisma.tenant.create({
        data: {
            name: 'Enrollment Test Tenant',
            email: 'enroll-test@test.com',
            phone: '1234567890',
            employees: '1-10',
            street: '123 Test St',
            city: 'Test City',
            state: 'Test State',
            zip: '12345',
            status: 'ACTIVE'
        }
    });

    const course = await testPrisma.course.create({
        data: {
            tenantId: tenant.id,
            name: 'Enrollment Test Course',
            content: 'Test content',
            fee: 100,
            duration: '1 hour',
            category: 'PRIVATE_DRIVING_LESSONS',
            subcategory: 'Beginner',
            categoryGroup: 'Lessons',
            categoryLabel: 'Private'
        }
    });

    const secondCourse = await testPrisma.course.create({
        data: {
            tenantId: tenant.id,
            name: 'Enrollment Test Course 2',
            content: 'Test content 2',
            fee: 150,
            duration: '2 hours',
            category: 'PRIVATE_DRIVING_LESSONS',
            subcategory: 'Advanced',
            categoryGroup: 'Lessons',
            categoryLabel: 'Private'
        }
    });
    courseId = secondCourse.id;

    // Register student
    await request(app).post('/api/student/register').send({
        name: 'Enroll Student',
        email: STUDENT_EMAIL,
        phone: '1234567890',
        password: PASSWORD,
        zipCode: '12345',
        vendorId: tenant.id,
        courseId: course.id
    });

    // Login student
    const loginRes = await request(app).post('/api/student/login').send({
        email: STUDENT_EMAIL,
        password: PASSWORD
    });
    token = loginRes.body.data.token;
});

afterAll(async () => {
    await testPrisma.enrollment.deleteMany();
    await testPrisma.course.deleteMany();
    await testPrisma.student.deleteMany();
    await testPrisma.user.deleteMany();
    await testPrisma.tenant.deleteMany();
    await testPrisma.$disconnect();
});

describe('Enrollments Module', () => {
    describe('POST /api/enrollments', () => {
        it('enrolls a student in a course', async () => {
            const res = await request(app)
                .post('/api/enrollments')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    courseId: courseId,
                    isPayLater: false
                });

            if (res.status !== 201) console.error('Enrollment creation error:', res.body);
            expect(res.status).toBe(201);
            expect(res).toSatisfyApiSpec();
        });
    });

    describe('GET /api/enrollments/my', () => {
        it('retrieves student enrollments', async () => {
            const res = await request(app)
                .get('/api/enrollments/my')
                .set('Authorization', `Bearer ${token}`);

            expect(res.status).toBe(200);
            expect(res).toSatisfyApiSpec();
            expect(Array.isArray(res.body.data)).toBe(true);
        });
    });
});
