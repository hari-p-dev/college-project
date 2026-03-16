import request from 'supertest';
import app, { swaggerSpec } from '../../app';
import testPrisma from '../../tests/testPrisma';
import jestOpenAPI from 'jest-openapi';

let token: string;
let tenantId: string;
let courseId: string;
const VENDOR_EMAIL = 'course-vendor@test.com';
const PASSWORD = 'Password123!';

beforeAll(async () => {
    try {
        jestOpenAPI(swaggerSpec as any);

        // Setup a test tenant and user
        await testPrisma.course.deleteMany();
        await testPrisma.user.deleteMany();
        await testPrisma.tenant.deleteMany();

        const tenant = await testPrisma.tenant.create({
            data: {
                name: 'Course Test Tenant',
                email: 'course-tenant@test.com',
                phone: '1234567890',
                employees: '1-10',
                street: '123 Test St',
                city: 'Test City',
                state: 'Test State',
                zip: '12345',
                status: 'ACTIVE'
            }
        });
        tenantId = tenant.id;

        await request(app).post('/api/vendor/register').send({
            vendorName: 'Course Test Vendor',
            vendorEmail: 'course-vendor-org@test.com',
            vendorPhone: '9876543210',
            vendorAddress: '123 Main St',
            vendorUserName: 'Course Vendor',
            vendorUserEmail: VENDOR_EMAIL,
            password: PASSWORD
        });

        // Approve the vendor so we can login
        const vendor = await testPrisma.tenant.findUnique({ where: { email: 'course-vendor-org@test.com' } });
        await testPrisma.tenant.update({
            where: { id: vendor!.id },
            data: { status: 'ACTIVE' }
        });
        tenantId = vendor!.id; // Use this vendor for student registration tests

        const loginRes = await request(app).post('/api/vendor/login').send({
            email: VENDOR_EMAIL,
            password: PASSWORD
        });

        if (!loginRes.body.success) {
            console.error('Login failed during test setup:', loginRes.body);
            throw new Error(`Login failed: ${loginRes.body.message}`);
        }

        token = loginRes.body.data.token;
    } catch (error) {
        console.error('Error in beforeAll setup:', error);
        throw error;
    }
});

afterAll(async () => {
    await testPrisma.course.deleteMany();
    await testPrisma.user.deleteMany();
    await testPrisma.tenant.deleteMany();
    await testPrisma.$disconnect();
});

describe('Courses Module', () => {
    describe('POST /api/courses', () => {
        it('creates a new course', async () => {
            const payload = {
                name: 'Test Course',
                content: 'Test content',
                fee: 100,
                duration: '2 hours',
                category: 'PRIVATE_DRIVING_LESSONS',
                subcategory: 'Beginner',
                thumbnailUrl: 'https://example.com/thumb.png'
            };

            console.log('Testing POST /api/courses with payload:', JSON.stringify(payload, null, 2));
            console.log('Using token:', token ? 'Token exists' : 'Token is missing');

            const res = await request(app)
                .post('/api/courses')
                .set('Authorization', `Bearer ${token}`)
                .send(payload);

            console.log('POST /api/courses response status:', res.status);
            console.log('POST /api/courses response body:', JSON.stringify(res.body, null, 2));

            if (res.status !== 201) {
                console.error('Create course failed:', res.body);
            }
            expect(res.status).toBe(201);
            expect(res).toSatisfyApiSpec();
            courseId = res.body.data.id;
        });
    });

    describe('GET /api/courses', () => {
        it('retrieves all courses', async () => {
            const res = await request(app).get('/api/courses');
            expect(res.status).toBe(200);
            expect(res).toSatisfyApiSpec();
            expect(Array.isArray(res.body.data)).toBe(true);
        });
    });

    describe('GET /api/courses/:id', () => {
        it('retrieves a course by ID', async () => {
            const res = await request(app).get(`/api/courses/${courseId}`);
            expect(res.status).toBe(200);
            expect(res).toSatisfyApiSpec();
            expect(res.body.data.name).toBe('Test Course');
        });
    });

    describe('PUT /api/courses/:id', () => {
        it('updates an existing course', async () => {
            const res = await request(app)
                .put(`/api/courses/${courseId}`)
                .set('Authorization', `Bearer ${token}`)
                .send({
                    name: 'Updated Test Course',
                    fee: 150
                });

            expect(res.status).toBe(200);
            expect(res).toSatisfyApiSpec();
            expect(res.body.data.name).toBe('Updated Test Course');
            expect(res.body.data.fee).toBe(150);
        });
    });

    describe('DELETE /api/courses/:id', () => {
        it('deletes a course', async () => {
            const res = await request(app)
                .delete(`/api/courses/${courseId}`)
                .set('Authorization', `Bearer ${token}`);

            expect(res.status).toBe(200);
            expect(res).toSatisfyApiSpec();
            expect(res.body.success).toBe(true);
        });
    });
});
