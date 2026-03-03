import request from 'supertest';
import app, { swaggerSpec } from '../../app';
import testPrisma from '../../tests/testPrisma';
import jestOpenAPI from 'jest-openapi';

let token: string;
const STUDENT_EMAIL = 'payment-student@test.com';
const PASSWORD = 'Password123!';

beforeAll(async () => {
    jestOpenAPI(swaggerSpec as any);

    // Setup a test tenant
    const tenant = await testPrisma.tenant.create({
        data: {
            name: 'Payment Test Tenant',
            email: 'payment-test-tenant@test.com',
            phone: '1234567890',
            employees: '1-10',
            street: '123 Test St',
            city: 'Test City',
            state: 'Test State',
            zip: '12345',
            status: 'ACTIVE'
        }
    });

    // Register student
    await request(app).post('/api/student/register').send({
        name: 'Payment Student',
        email: STUDENT_EMAIL,
        phone: '1234567890',
        password: PASSWORD,
        zipCode: '12345',
        vendorId: tenant.id
    });

    // Login student
    const loginRes = await request(app).post('/api/student/login').send({
        email: STUDENT_EMAIL,
        password: PASSWORD
    });
    token = loginRes.body.data.token;
});

afterAll(async () => {
    await testPrisma.payment.deleteMany();
    await testPrisma.student.deleteMany();
    await testPrisma.user.deleteMany();
    await testPrisma.tenant.deleteMany();
    await testPrisma.$disconnect();
});

describe('Payments Module', () => {
    describe('GET /api/payments/my', () => {
        it('retrieves student payments', async () => {
            const res = await request(app)
                .get('/api/payments/my')
                .set('Authorization', `Bearer ${token}`);

            expect(res.status).toBe(200);
            expect(res).toSatisfyApiSpec();
            expect(Array.isArray(res.body.data)).toBe(true);
        });
    });

    describe('GET /api/payments/:id', () => {
        it('returns 404 for non-existent payment', async () => {
            const res = await request(app)
                .get('/api/payments/non-existent-id')
                .set('Authorization', `Bearer ${token}`);

            expect(res.status).toBe(404);
        });
    });
});
