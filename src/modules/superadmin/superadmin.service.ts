import { comparePassword, signToken } from '../../shared/utils/crypto';
import { ROLES, VENDOR_STATUS, ERROR_MESSAGES } from '../../shared/constants';
import { SuperAdminRepository } from './superadmin.repository';
import { sendVendorApprovalEmail, sendVendorRejectionEmail } from '../../shared/utils/mailer';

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
    const vendor = await repo.findVendorById(id);
    if (!vendor) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_NOT_FOUND), { status: 404 });
    const vendorAdmin = vendor.users[0]; // Assuming the first vendor user is the admin

    const result = await repo.updateVendor(id, { status: VENDOR_STATUS.ACTIVE, subscriptionFee, approvedAt: new Date() });

    if (vendorAdmin) {
      sendVendorApprovalEmail(vendorAdmin.email, `${vendorAdmin.firstName} ${vendorAdmin.lastName}`, vendor.name)
        .catch(err => console.error('Failed to send vendor approval email:', err));
    }

    return result;
  }

  async rejectVendor(id: string, rejectionRemarks?: string) {
    const vendor = await repo.findVendorById(id);
    if (!vendor) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_NOT_FOUND), { status: 404 });
    const vendorAdmin = vendor.users[0];

    const result = await repo.updateVendor(id, { status: VENDOR_STATUS.REJECTED, rejectionRemarks });

    if (vendorAdmin) {
      sendVendorRejectionEmail(vendorAdmin.email, `${vendorAdmin.firstName} ${vendorAdmin.lastName}`, vendor.name, rejectionRemarks)
        .catch(err => console.error('Failed to send vendor rejection email:', err));
    }

    return result;
  }

  async getVendorById(id: string) {
    const vendor = await repo.findVendorById(id);
    if (!vendor) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_NOT_FOUND), { status: 404 });
    return vendor;
  }

  async updateVendorStatus(id: string, status: string) {
    // Validate status is one of the allowed values
    if (!Object.values(VENDOR_STATUS).includes(status as any)) {
      throw Object.assign(new Error('Invalid vendor status'), { status: 400 });
    }
    return repo.updateVendor(id, { status });
  }

  async getProfile(userId: string) {
    const user = await repo.findUserById(userId);
    if (!user) throw Object.assign(new Error('Super admin user not found'), { status: 404 });
    return user;
  }

  async updateProfile(userId: string, data: any) {
    const { firstName, lastName, phone } = data;
    const updateData: any = {};
    if (firstName !== undefined) updateData.firstName = firstName;
    if (lastName !== undefined) updateData.lastName = lastName;
    if (phone !== undefined) updateData.phone = phone;
    
    return repo.updateUser(userId, updateData);
  }
}
