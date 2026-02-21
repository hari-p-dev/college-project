import { hashPassword, comparePassword, signToken } from '../../shared/utils/crypto';
import { ROLES, VENDOR_STATUS, ERROR_MESSAGES } from '../../shared/constants';
import { SuperAdminRepository } from './superadmin.repository';

const repo = new SuperAdminRepository();

export class SuperAdminService {
  async login(email: string, password: string) {
    const user = await repo.findUserByEmail(email);
    if (!user || user.role !== ROLES.SUPER_ADMIN) throw Object.assign(new Error(ERROR_MESSAGES.INVALID_CREDENTIALS), { status: 401 });

    const valid = await comparePassword(password, user.password);
    if (!valid) throw Object.assign(new Error(ERROR_MESSAGES.INVALID_CREDENTIALS), { status: 401 });

    const token = signToken({ userId: user.id, email: user.email, role: user.role });

    return { token, user: { id: user.id, email: user.email, role: user.role, name: `${user.firstName} ${user.lastName}` } };
  }

  async getVendors(status?: string) {
    return repo.findAllVendors(status);
  }

  async getStats() {
    const [totalLicensedVendors, pendingApprovals, fees] = await Promise.all([
      repo.countVendors(VENDOR_STATUS.ACTIVE),
      repo.countVendors(VENDOR_STATUS.PENDING),
      repo.getActiveVendorFees(),
    ]);
    const totalMRR = fees.reduce((sum, v) => sum + (v.subscriptionFee || 0), 0);
    return { totalLicensedVendors, pendingApprovals, totalMRR };
  }

  async approveVendor(id: string, subscriptionFee: number) {
    return repo.updateVendor(id, { status: VENDOR_STATUS.ACTIVE, subscriptionFee, approvedAt: new Date() });
  }

  async rejectVendor(id: string, rejectionRemarks?: string) {
    return repo.updateVendor(id, { status: VENDOR_STATUS.INACTIVE, rejectionRemarks });
  }
}
