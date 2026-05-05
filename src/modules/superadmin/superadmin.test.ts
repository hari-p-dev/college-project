import request from 'supertest';
import app, { swaggerSpec } from '../../app';
import testPrisma from '../../tests/testPrisma';
import { hashPassword } from '../../shared/utils/crypto';
import jestOpenAPI from 'jest-openapi';

const SA_EMAIL = 'superadmin@test.com';
const SA_PASSWORD = 'Admin1234';
let saToken: string;
let vendorId: string;

beforeAll(async () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  jestOpenAPI(swaggerSpec as any);
  await testPrisma.user.upsert({
    where: { email: SA_EMAIL },
    update: {},
    create: {
      email: SA_EMAIL,
      password: await hashPassword(SA_PASSWORD),
      role: 'SUPER_ADMIN',
      firstName: 'Super',
      lastName: 'Admin',
    },
  });
});

afterAll(async () => {
  await testPrisma.user.deleteMany({ where: { email: SA_EMAIL } });
  if (vendorId) await testPrisma.tenant.deleteMany({ where: { id: vendorId } });
  await testPrisma.$disconnect();
});

describe('POST /api/super-admin/login', () => {
  it('returns token on valid credentials', async () => {
    const res = await request(app).post('/api/super-admin/login')
      .send({ email: SA_EMAIL, password: SA_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeDefined();
    expect(res).toSatisfyApiSpec();
    saToken = res.body.data.token;
  });

  it('rejects invalid credentials', async () => {
    const res = await request(app).post('/api/super-admin/login')
      .send({ email: SA_EMAIL, password: 'wrongpass' });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('fails validation on bad email', async () => {
    const res = await request(app).post('/api/super-admin/login')
      .send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Validation failed');
  });
});

describe('GET /api/super-admin/vendors', () => {
  it('returns vendors list with valid token', async () => {
    const res = await request(app).get('/api/super-admin/vendors')
      .set('Authorization', `Bearer ${saToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res).toSatisfyApiSpec();
  });

  it('rejects without token', async () => {
    const res = await request(app).get('/api/super-admin/vendors');
    expect(res.status).toBe(401);
  });
});

describe('GET /api/super-admin/stats', () => {
  it('returns stats', async () => {
    const res = await request(app).get('/api/super-admin/stats')
      .set('Authorization', `Bearer ${saToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('totalLicensedVendors');
    expect(res.body.data).toHaveProperty('pendingApprovals');
    expect(res.body.data).toHaveProperty('totalMRR');
    expect(res).toSatisfyApiSpec();
  });
});

describe('POST /api/super-admin/vendors/:id/approve', () => {
  it('approves a pending vendor', async () => {
    const vendor = await testPrisma.tenant.create({
      data: { name: 'Test Vendor', email: 'vendor@test.com', phone: '1234567890', street: '123 St', city: 'City', state: 'ST', zip: '12345', employees: '1', status: 'PENDING' },
    });
    vendorId = vendor.id;

    const res = await request(app)
      .post(`/api/super-admin/vendors/${vendor.id}/approve`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({ subscriptionFee: 99.99 });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('rejects a vendor', async () => {
    const res = await request(app)
      .post(`/api/super-admin/vendors/${vendorId}/reject`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({ rejectionRemarks: 'Test rejection' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
describe('GET /api/super-admin/profile', () => {
  it('returns super admin profile', async () => {
    const res = await request(app).get('/api/super-admin/profile')
      .set('Authorization', `Bearer ${saToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(SA_EMAIL);
    expect(res).toSatisfyApiSpec();
  });
});

describe('PATCH /api/super-admin/profile', () => {
  it('updates super admin profile successfully', async () => {
    const res = await request(app).patch('/api/super-admin/profile')
      .set('Authorization', `Bearer ${saToken}`)
      .send({ firstName: 'UpdatedSuper', lastName: 'UpdatedAdmin' });
    expect(res.status).toBe(200);
    expect(res.body.data.firstName).toBe('UpdatedSuper');
  });

  it('fails validation for invalid phone number', async () => {
    const res = await request(app).patch('/api/super-admin/profile')
      .set('Authorization', `Bearer ${saToken}`)
      .send({ phone: '123' }); // Too short for regex
    expect(res.status).toBe(400);
  });

  it('prevents mass assignment of role', async () => {
    // Try to change role to STUDENT
    await request(app).patch('/api/super-admin/profile')
      .set('Authorization', `Bearer ${saToken}`)
      .send({ role: 'STUDENT' });
    
    // Role should remain SUPER_ADMIN
    const res = await request(app).get('/api/super-admin/profile')
      .set('Authorization', `Bearer ${saToken}`);
    expect(res.body.data.role).toBe('SUPER_ADMIN');
  });
});
