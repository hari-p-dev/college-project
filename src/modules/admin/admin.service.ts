import { hashPassword, comparePassword, signToken } from '../../shared/utils/crypto';
import { ROLES, VENDOR_STATUS, VENDOR_STATUS_ERRORS, ERROR_MESSAGES } from '../../shared/constants';
import { AdminRepository } from './admin.repository';

const repo = new AdminRepository();

export class AdminService {
  async register(body: {
    vendorName: string; vendorEmail: string; vendorPhone: string; vendorAddress: string;
    adminName: string; adminEmail: string; adminPhone?: string; password: string;
  }) {
    const { vendorName, vendorEmail, vendorPhone, vendorAddress, adminName, adminEmail, adminPhone, password } = body;

    if (await repo.findVendorByEmail(vendorEmail)) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_EMAIL_EXISTS), { status: 409 });
    if (await repo.findUserByEmail(adminEmail)) throw Object.assign(new Error(ERROR_MESSAGES.ADMIN_EMAIL_EXISTS), { status: 409 });

    const [firstName, ...rest] = adminName.trim().split(' ');
    const lastName = rest.join(' ') || firstName;
    const hashedPassword = await hashPassword(password);

    return repo.createVendorAndAdmin(
      { name: vendorName, email: vendorEmail, phone: vendorPhone, street: vendorAddress, city: '', state: '', zip: '', employees: '1', status: VENDOR_STATUS.PENDING },
      { firstName, lastName, email: adminEmail, phone: adminPhone, password: hashedPassword, role: ROLES.ADMIN }
    );
  }

  async login(email: string, password: string) {
    const admin = await repo.findUserByEmail(email);
    if (!admin || admin.role !== ROLES.ADMIN) throw Object.assign(new Error(ERROR_MESSAGES.INVALID_CREDENTIALS), { status: 401 });

    const valid = await comparePassword(password, admin.password);
    if (!valid) throw Object.assign(new Error(ERROR_MESSAGES.INVALID_CREDENTIALS), { status: 401 });

    const vendorStatus = admin.tenant?.status;
    if (vendorStatus && VENDOR_STATUS_ERRORS[vendorStatus]) throw Object.assign(new Error(VENDOR_STATUS_ERRORS[vendorStatus]), { status: 403 });

    const token = signToken({ userId: admin.id, email: admin.email, role: admin.role, tenantId: admin.tenantId });

    return {
      token,
      user: { id: admin.id, name: `${admin.firstName} ${admin.lastName}`, email: admin.email, role: admin.role, tenantId: admin.tenantId },
      vendor: admin.tenant,
    };
  }

  async getProfile(userId: string) {
    const admin = await repo.findUserById(userId);
    if (!admin) throw Object.assign(new Error(ERROR_MESSAGES.ADMIN_NOT_FOUND), { status: 404 });
    return admin;
  }
}
