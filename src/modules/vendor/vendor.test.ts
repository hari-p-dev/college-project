import request from 'supertest';
import app, { swaggerSpec } from '../../app';
import testPrisma from '../../tests/testPrisma';
import jestOpenAPI from 'jest-openapi';

const VENDOR_EMAIL = 'vendor@vendortest.com';
const VENDOR_USER_EMAIL = 'user@vendortest.com';
const PASSWORD = 'Test1234';
let vendorId: string;
let token: string;

beforeAll(() => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  jestOpenAPI(swaggerSpec as any);
});

afterAll(async () => {
  await testPrisma.user.deleteMany({ where: { email: VENDOR_USER_EMAIL } });
  if (vendorId) await testPrisma.tenant.deleteMany({ where: { id: vendorId } });
  await testPrisma.$disconnect();
});

describe('POST /api/vendor/register', () => {
  it('registers a new vendor', async () => {
    const res = await request(app).post('/api/vendor/register').send({
      vendorName: 'Test Vendor',
      vendorEmail: VENDOR_EMAIL,
      vendorPhone: '9876543210',
      vendorAddress: '123 Main Street',
      vendorUserName: 'John Doe',
      vendorUserEmail: VENDOR_USER_EMAIL,
      password: PASSWORD,
    });
    expect(res.status).toBe(201);
    expect(res).toSatisfyApiSpec();
    vendorId = res.body.data.vendor.id;
  });

  it('rejects duplicate vendor email', async () => {
    const res = await request(app).post('/api/vendor/register').send({
      vendorName: 'Test Vendor 2',
      vendorEmail: VENDOR_EMAIL,
      vendorPhone: '9876543210',
      vendorAddress: '123 Main Street',
      vendorUserName: 'Jane Doe',
      vendorUserEmail: 'jane@vendortest.com',
      password: PASSWORD,
    });
    expect(res.status).toBe(409);
  });
});

describe('POST /api/vendor/login', () => {
  it('blocks login when vendor is PENDING', async () => {
    const res = await request(app).post('/api/vendor/login')
      .send({ email: VENDOR_USER_EMAIL, password: PASSWORD });
    expect(res.status).toBe(403);
  });

  it('allows login when vendor is ACTIVE', async () => {
    await testPrisma.tenant.update({ where: { id: vendorId }, data: { status: 'ACTIVE' } });
    const res = await request(app).post('/api/vendor/login')
      .send({ email: VENDOR_USER_EMAIL, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeDefined();
    expect(res).toSatisfyApiSpec();
    token = res.body.data.token;
  });

  it('rejects wrong password', async () => {
    const res = await request(app).post('/api/vendor/login')
      .send({ email: VENDOR_USER_EMAIL, password: 'WrongPass1' });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/vendor/profile', () => {
  it('returns profile with valid token', async () => {
    const res = await request(app).get('/api/vendor/profile')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(VENDOR_USER_EMAIL);
    expect(res).toSatisfyApiSpec();
  });

  it('rejects without token', async () => {
    const res = await request(app).get('/api/vendor/profile');
    expect(res.status).toBe(401);
  });
});
describe('PATCH /api/vendor/profile', () => {
  it('updates profile and branches successfully', async () => {
    const res = await request(app).patch('/api/vendor/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        firstName: 'Jane',
        tenant: {
          name: 'Updated School Name',
          branches: [
            { branchName: 'Branch 1', address: 'Address 1' },
            { branchName: 'Branch 2', address: 'Address 2' }
          ]
        }
      });
    expect(res.status).toBe(200);
    expect(res.body.data.user.firstName).toBe('Jane');
    expect(res.body.data.tenant.name).toBe('Updated School Name');
    expect(res.body.data.tenant.branches).toHaveLength(2);
  });

  it('updates existing branches and deletes removed ones', async () => {
    // Get current branches
    const profile = await request(app).get('/api/vendor/profile')
      .set('Authorization', `Bearer ${token}`);
    const branch1 = profile.body.data.tenant.branches[0];

    const res = await request(app).patch('/api/vendor/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        tenant: {
          branches: [
            { id: branch1.id, branchName: 'Updated Branch 1', address: 'Updated Address 1' },
            { branchName: 'New Branch 3', address: 'Address 3' }
          ]
        }
      });
    expect(res.status).toBe(200);
    expect(res.body.data.tenant.branches).toHaveLength(2);
    expect(res.body.data.tenant.branches.find((b: any) => b.id === branch1.id).branchName).toBe('Updated Branch 1');
  });

  it('prevents mass assignment of status', async () => {
    // Try to change status to PENDING
    const res = await request(app).patch('/api/vendor/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        tenant: {
          status: 'PENDING'
        }
      });
    
    // Status should remain ACTIVE (whitelisting should ignore the status field)
    const profile = await request(app).get('/api/vendor/profile')
      .set('Authorization', `Bearer ${token}`);
    expect(profile.body.data.tenant.status).toBe('ACTIVE');
  });

  it('fails validation for invalid website URL', async () => {
    const res = await request(app).patch('/api/vendor/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        tenant: {
          websiteUrl: 'not-a-url'
        }
      });
    expect(res.status).toBe(400);
  });
});
