import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../../shared/config/env';
import { SuperAdminRepository } from './superadmin.repository';

const repo = new SuperAdminRepository();

export class SuperAdminService {
  async login(email: string, password: string) {
    const user = await repo.findUserByEmail(email);
    if (!user || user.role !== 'SUPER_ADMIN') throw Object.assign(new Error('Invalid credentials'), { status: 401 });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) throw Object.assign(new Error('Invalid credentials'), { status: 401 });

    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN } as any
    );

    return { token, user: { id: user.id, email: user.email, role: user.role, name: `${user.firstName} ${user.lastName}` } };
  }

  async getSchools(status?: string) {
    return repo.findAllSchools(status);
  }

  async getStats() {
    const [totalLicensedSchools, pendingApprovals, fees] = await Promise.all([
      repo.countSchools('ACTIVE'),
      repo.countSchools('PENDING'),
      repo.getActiveSchoolFees(),
    ]);
    const totalMRR = fees.reduce((sum, s) => sum + (s.subscriptionFee || 0), 0);
    return { totalLicensedSchools, pendingApprovals, totalMRR };
  }

  async approveSchool(id: string, subscriptionFee: number) {
    return repo.updateSchool(id, { status: 'ACTIVE', subscriptionFee, approvedAt: new Date() });
  }

  async rejectSchool(id: string, rejectionRemarks: string) {
    return repo.updateSchool(id, { status: 'INACTIVE', rejectionRemarks });
  }
}
