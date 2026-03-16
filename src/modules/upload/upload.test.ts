import request from 'supertest';
import app, { swaggerSpec } from '../../app';
import path from 'path';
import fs from 'fs';
import jestOpenAPI from 'jest-openapi';
import testPrisma from '../../tests/testPrisma';

let token: string;
const VENDOR_EMAIL = 'upload-vendor@test.com';
const PASSWORD = 'Password123!';

beforeAll(async () => {
    jestOpenAPI(swaggerSpec as any);

    await request(app).post('/api/vendor/register').send({
        vendorName: 'Upload Test Vendor',
        vendorEmail: 'upload-vendor-org@test.com',
        vendorPhone: '9876543210',
        vendorAddress: '123 Main St',
        vendorUserName: 'Upload Vendor',
        vendorUserEmail: VENDOR_EMAIL,
        password: PASSWORD
    });

    const vendor = await testPrisma.tenant.findUnique({ where: { email: 'upload-vendor-org@test.com' } });
    await testPrisma.tenant.update({
        where: { id: vendor!.id },
        data: { status: 'ACTIVE' }
    });

    const loginRes = await request(app).post('/api/vendor/login').send({
        email: VENDOR_EMAIL,
        password: PASSWORD
    });
    token = loginRes.body.data.token;
});

afterAll(async () => {
    await testPrisma.user.deleteMany();
    await testPrisma.tenant.deleteMany();
    await testPrisma.$disconnect();
});

describe('POST /api/upload', () => {
    const testFilePath = path.join(__dirname, 'test-file.txt');

    beforeAll(() => {
        fs.writeFileSync(testFilePath, 'test file content');
    });

    afterAll(() => {
        if (fs.existsSync(testFilePath)) {
            fs.unlinkSync(testFilePath);
        }
    });

    it('requests a pre-signed url successfully with vendor token', async () => {
        const res = await request(app)
            .post('/api/upload/presign')
            .set('Authorization', `Bearer ${token}`)
            .send({
                filename: 'test-file.txt',
                mimetype: 'text/plain',
                folder: 'test-folder'
            });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data).toBeDefined(); // expects string URL
    });
});
