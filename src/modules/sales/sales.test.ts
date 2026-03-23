import request from 'supertest';
import app, { swaggerSpec } from '../../app';
import testPrisma from '../../tests/testPrisma';
import jestOpenAPI from 'jest-openapi';

let vendorToken: string;
let enrollmentId: string;
const VENDOR_EMAIL = 'sales-vendor@test.com';
const PASSWORD = 'Password123!';

beforeAll(async () => {
    jestOpenAPI(swaggerSpec as any);

    // Register vendor
    await request(app).post('/api/vendor/register').send({
        vendorName: 'Sales Test Vendor',
        vendorEmail: 'sales-vendor-org@test.com',
        vendorPhone: '1234567890',
        vendorAddress: '123 Main St',
        vendorUserName: 'Sales Vendor',
        vendorUserEmail: VENDOR_EMAIL,
        password: PASSWORD
    });

    // Activate vendor
    const vendor = await testPrisma.tenant.findUnique({ where: { email: 'sales-vendor-org@test.com' } });
    if (!vendor) throw new Error('Vendor not created');
    
    await testPrisma.tenant.update({
        where: { id: vendor.id },
        data: { status: 'ACTIVE' }
    });

    // Login vendor
    const loginRes = await request(app).post('/api/vendor/login').send({
        email: VENDOR_EMAIL,
        password: PASSWORD
    });
    vendorToken = loginRes.body.data.token;

    // Create course
    const course = await testPrisma.course.create({
        data: {
            tenantId: vendor.id,
            name: 'Sales Test Course',
            content: 'Test content for sales',
            fee: 100,
            duration: '1 hour',
            category: 'PRIVATE_DRIVING_LESSONS',
            subcategory: 'Beginner',
            categoryGroup: 'Lessons',
            categoryLabel: 'Private'
        }
    });

    // Register a student (logs them in / enrolls them automatically depending on setup, but let's do manual)
    const studentUser = await testPrisma.user.create({
        data: {
            email: 'sales-student@test.com',
            password: '$2a$10$xyz123mockHashedPasswordStringabc456qwe789zxc000MockHa', // Mocked bcrypt hash
            firstName: 'Sales',
            lastName: 'Student',
            phone: '0987654321',
            role: 'STUDENT',
            tenantId: vendor.id
        }
    });

    const student = await testPrisma.student.create({
        data: {
            userId: studentUser.id,
            tenantId: vendor.id,
            dateOfBirth: new Date('2000-01-01'),
            gender: 'Other',
            address: '123 Test St',
            city: 'Test City',
            state: 'Test State',
            zipCode: '12345',
            emergencyPhone: '1234567890',
            howHeardAboutUs: 'Internet'
        }
    });

    // Create enrollment
    const enrollment = await testPrisma.enrollment.create({
        data: {
            studentId: student.id,
            courseId: course.id,
            tenantId: vendor.id,
            expirationDate: new Date('2030-01-01T00:00:00Z')
        }
    });

    // Create payment explicitly as Sales relies on it
    await testPrisma.payment.create({
        data: {
            studentId: student.id,
            tenantId: vendor.id,
            amount: course.fee,
            status: 'COMPLETED',
            paymentMethod: 'card',
            paidAt: new Date()
        }
    });

    enrollmentId = enrollment.id;
});

afterAll(async () => {
    await testPrisma.enrollment.deleteMany();
    await testPrisma.course.deleteMany();
    await testPrisma.student.deleteMany();
    await testPrisma.user.deleteMany();
    await testPrisma.tenant.deleteMany();
    await testPrisma.$disconnect();
});

describe('Sales Module', () => {
    describe('GET /api/sales', () => {
        it('retrieves sales data for the vendor', async () => {
            const res = await request(app)
                .get('/api/sales')
                .set('Authorization', `Bearer ${vendorToken}`);

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(Array.isArray(res.body.data)).toBe(true);
            expect(res.body.data.length).toBeGreaterThanOrEqual(1);
            expect(res.body.data[0].studentId).toBeDefined();
            expect(res).toSatisfyApiSpec();
        });
    });

    describe('POST /api/sales/invite', () => {
        it('sends a payment reminder email', async () => {
            const res = await request(app)
                .post('/api/sales/invite')
                .set('Authorization', `Bearer ${vendorToken}`)
                .send({ enrollmentId });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.message).toBe('Reminder sent');
            expect(res).toSatisfyApiSpec();
        });

        it('returns 404 for missing enrollment', async () => {
            const fakeId = '00000000-0000-0000-0000-000000000000';
            const res = await request(app)
                .post('/api/sales/invite')
                .set('Authorization', `Bearer ${vendorToken}`)
                .send({ enrollmentId: fakeId });

            expect(res.status).toBe(404);
            expect(res.body.success).toBe(false);
        });
    });
});
