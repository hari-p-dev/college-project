import { hashPassword, comparePassword, signToken } from '../../shared/utils/crypto';
import { ROLES, VENDOR_STATUS, ERROR_MESSAGES } from '../../shared/constants';
import { StudentRepository } from './student.repository';

const repo = new StudentRepository();

export class StudentService {
  async register(body: {
    name: string; email: string; phone: string; password: string;
    vendorId: string; dateOfBirth?: string; address?: string;
  }) {
    const { name, email, phone, password, vendorId, dateOfBirth, address } = body;

    const vendor = await repo.findVendorById(vendorId);
    if (!vendor) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_NOT_FOUND), { status: 404 });
    if (vendor.status !== VENDOR_STATUS.ACTIVE) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_NOT_ACCEPTING), { status: 403 });

    if (await repo.findUserByEmail(email)) throw Object.assign(new Error(ERROR_MESSAGES.EMAIL_EXISTS), { status: 409 });

    const [firstName, ...rest] = name.trim().split(' ');
    const lastName = rest.join(' ') || firstName;
    const hashedPassword = await hashPassword(password);

    return repo.createUserAndStudent(
      { firstName, lastName, email, phone, password: hashedPassword, role: ROLES.STUDENT, tenantId: vendorId },
      { tenantId: vendorId, dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : new Date(), address: address || '', city: '', state: '', zipCode: '', gender: '', emergencyPhone: phone, howHeardAboutUs: 'Online' }
    );
  }

  async login(email: string, password: string) {
    const user = await repo.findUserByEmail(email);
    if (!user || user.role !== ROLES.STUDENT) throw Object.assign(new Error(ERROR_MESSAGES.INVALID_CREDENTIALS), { status: 401 });

    const valid = await comparePassword(password, user.password);
    if (!valid) throw Object.assign(new Error(ERROR_MESSAGES.INVALID_CREDENTIALS), { status: 401 });

    if (user.tenant?.status !== VENDOR_STATUS.ACTIVE) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_UNAVAILABLE), { status: 403 });
    if (!user.studentProfile) throw Object.assign(new Error(ERROR_MESSAGES.STUDENT_PROFILE_NOT_FOUND), { status: 403 });

    const token = signToken({ userId: user.id, email: user.email, role: user.role, tenantId: user.tenantId });

    return {
      token,
      user: { id: user.id, name: `${user.firstName} ${user.lastName}`, email: user.email, role: user.role, tenantId: user.tenantId },
      student: { id: user.studentProfile.id },
      vendor: user.tenant,
    };
  }

  async getProfile(userId: string) {
    const user = await repo.findUserById(userId);
    if (!user) throw Object.assign(new Error(ERROR_MESSAGES.STUDENT_NOT_FOUND), { status: 404 });
    return user;
  }
}
