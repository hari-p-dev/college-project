import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../../shared/config/env';
import { AdminRepository } from './admin.repository';

const repo = new AdminRepository();

export class AdminService {
  async register(body: any) {
    const { schoolName, schoolEmail, schoolPhone, schoolAddress, adminName, adminEmail, adminPhone, password } = body;

    if (await repo.findTenantByEmail(schoolEmail)) throw Object.assign(new Error('School email already registered'), { status: 409 });
    if (await repo.findUserByEmail(adminEmail)) throw Object.assign(new Error('Admin email already registered'), { status: 409 });

    const [firstName, ...rest] = adminName.trim().split(' ');
    const lastName = rest.join(' ') || firstName;
    const hashedPassword = await bcrypt.hash(password, 10);

    return repo.createTenantAndAdmin(
      { name: schoolName, email: schoolEmail, phone: schoolPhone, street: schoolAddress, city: '', state: '', zip: '', employees: '1', status: 'PENDING' },
      { firstName, lastName, email: adminEmail, phone: adminPhone, password: hashedPassword, role: 'ADMIN' }
    );
  }

  async login(email: string, password: string) {
    const admin = await repo.findUserByEmail(email);
    if (!admin || admin.role !== 'ADMIN') throw Object.assign(new Error('Invalid credentials'), { status: 401 });

    const valid = await bcrypt.compare(password, admin.password);
    if (!valid) throw Object.assign(new Error('Invalid credentials'), { status: 401 });

    const statusErrors: Record<string, string> = {
      PENDING: 'School registration pending approval',
      INACTIVE: 'School account is inactive',
      SUSPENDED: 'School account is suspended',
    };
    const tenantStatus = admin.tenant?.status;
    if (tenantStatus && statusErrors[tenantStatus]) throw Object.assign(new Error(statusErrors[tenantStatus]), { status: 403 });

    const token = jwt.sign(
      { userId: admin.id, email: admin.email, role: admin.role, tenantId: admin.tenantId },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN } as any
    );

    return { token, user: { id: admin.id, name: `${admin.firstName} ${admin.lastName}`, email: admin.email, role: admin.role, tenantId: admin.tenantId }, school: admin.tenant };
  }

  async getProfile(userId: string) {
    const admin = await repo.findUserById(userId);
    if (!admin) throw Object.assign(new Error('Admin not found'), { status: 404 });
    return admin;
  }
}
