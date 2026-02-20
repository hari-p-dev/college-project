import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../../shared/config/env';
import { StudentRepository } from './student.repository';

const repo = new StudentRepository();

export class StudentService {
  async register(body: any) {
    const { name, email, phone, password, tenantId, dateOfBirth, address } = body;

    const tenant = await repo.findTenantById(tenantId);
    if (!tenant) throw Object.assign(new Error('School not found'), { status: 404 });
    if (tenant.status !== 'ACTIVE') throw Object.assign(new Error('School is not accepting registrations'), { status: 403 });

    if (await repo.findUserByEmail(email)) throw Object.assign(new Error('Email already registered'), { status: 409 });

    const [firstName, ...rest] = name.trim().split(' ');
    const lastName = rest.join(' ') || firstName;
    const hashedPassword = await bcrypt.hash(password, 10);

    return repo.createUserAndStudent(
      { firstName, lastName, email, phone, password: hashedPassword, role: 'STUDENT', tenantId },
      { tenantId, dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : new Date(), address: address || '', city: '', state: '', zipCode: '', gender: '', emergencyPhone: phone, howHeardAboutUs: 'Online' }
    );
  }

  async login(email: string, password: string) {
    const user = await repo.findUserByEmail(email);
    if (!user || user.role !== 'STUDENT') throw Object.assign(new Error('Invalid credentials'), { status: 401 });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) throw Object.assign(new Error('Invalid credentials'), { status: 401 });

    if (user.tenant?.status !== 'ACTIVE') throw Object.assign(new Error('School is currently unavailable'), { status: 403 });
    if (!user.studentProfile) throw Object.assign(new Error('Student profile not found'), { status: 403 });

    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role, tenantId: user.tenantId },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN } as any
    );

    return { token, user: { id: user.id, name: `${user.firstName} ${user.lastName}`, email: user.email, role: user.role, tenantId: user.tenantId }, student: { id: user.studentProfile.id }, school: user.tenant };
  }

  async getProfile(userId: string) {
    const user = await repo.findUserById(userId);
    if (!user) throw Object.assign(new Error('Student not found'), { status: 404 });
    return user;
  }
}
