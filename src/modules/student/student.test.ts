import request from 'supertest';
import app, { swaggerSpec } from '../../app';
import testPrisma from '../../tests/testPrisma';
import jestOpenAPI from 'jest-openapi';

const STUDENT_EMAIL = 'student@studenttest.com';
const PASSWORD = 'Student123';
let vendorId: string;
let token: string;

beforeAll(async () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  jestOpenAPI(swaggerSpec as any);
  const vendor = await testPrisma.tenant.create({
    data: { name: 'Student Test Vendor', email: 'vendor@studenttest.com', phone: '1234567890', street: '123 St', city: 'City', state: 'ST', zip: '12345', employees: '1', status: 'ACTIVE' },
  });
  vendorId = vendor.id;
});

afterAll(async () => {
  await testPrisma.enrollment.deleteMany();
  await testPrisma.student.deleteMany({ where: { tenantId: vendorId } });
  await testPrisma.user.deleteMany({ where: { email: STUDENT_EMAIL } });
  await testPrisma.tenant.deleteMany({ where: { id: vendorId } });
  await testPrisma.$disconnect();
});

describe('POST /api/student/register', () => {
  it('registers a student', async () => {
    const res = await request(app).post('/api/student/register').send({
      name: 'Jane Doe',
      email: STUDENT_EMAIL,
      phone: '9876543210',
      password: PASSWORD,
      vendorId,
      dateOfBirth: '2000-01-01',
      address: '456 Oak Street',
      zipCode: '12345',
    });
    if (res.status !== 201) console.error('Student registration error:', res.body);
    expect(res.status).toBe(201);
    expect(res).toSatisfyApiSpec();
  });

  it('rejects duplicate email', async () => {
    const res = await request(app).post('/api/student/register').send({
      name: 'Jane Doe',
      email: STUDENT_EMAIL,
      phone: '9876543210',
      password: PASSWORD,
      vendorId,
      zipCode: '12345',
    });
    expect(res.status).toBe(409);
  });

  it('rejects invalid vendorId', async () => {
    const res = await request(app).post('/api/student/register').send({
      name: 'Test User',
      email: 'other@studenttest.com',
      phone: '9876543210',
      password: PASSWORD,
      vendorId: '00000000-0000-0000-0000-000000000000',
      zipCode: '12345',
    });
    expect(res.status).toBe(403);
  });
});

describe('POST /api/student/login', () => {
  it('logs in successfully', async () => {
    const res = await request(app).post('/api/student/login')
      .send({ email: STUDENT_EMAIL, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeDefined();
    expect(res).toSatisfyApiSpec();
    token = res.body.data.token;
  });

  it('rejects wrong password', async () => {
    const res = await request(app).post('/api/student/login')
      .send({ email: STUDENT_EMAIL, password: 'WrongPass1' });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/student/profile', () => {
  it('returns profile with valid token', async () => {
    const res = await request(app).get('/api/student/profile')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(STUDENT_EMAIL);
    expect(res).toSatisfyApiSpec();
  });

  it('rejects without token', async () => {
    const res = await request(app).get('/api/student/profile');
    expect(res.status).toBe(401);
  });
});

describe('PATCH /api/student/profile', () => {
  it('updates profile successfully with string dateOfBirth', async () => {
    const res = await request(app).patch('/api/student/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        firstName: 'Jane',
        lastName: 'Doe',
        phone: '1234567890',
        studentProfile: {
          dateOfBirth: '2026-03-11',
          address: 'A',
          city: 'Mumbai',
          state: 'Bihar',
          zipCode: '811201',
          gender: 'male'
        }
      });
    
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.studentProfile.dateOfBirth).toBeDefined();
  });
});
