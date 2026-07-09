import { TenantStatus, UserRole, UserStatus } from '@prisma/client';
import { comparePassword, signToken, hashPassword, generateTempPassword } from '../../shared/utils/crypto';
import { ROLES, VENDOR_STATUS, ERROR_MESSAGES } from '../../shared/constants';
import { SuperAdminRepository } from './superadmin.repository';
import { sendVendorApprovalEmail, sendVendorRejectionEmail, sendVendorSubscriptionReminder, sendBranchCredentialsEmail } from '../../shared/utils/mailer';
import logger from '../../shared/utils/logger';
import stripe from '../../shared/stripe/stripe.client';
import prisma from '../../db/prisma';

const repo = new SuperAdminRepository();

export class SuperAdminService {
  async login(email: string, password: string) {
    const user = await repo.findUserByEmail(email);
    
    if (!user) {
      throw Object.assign(new Error(ERROR_MESSAGES.INVALID_CREDENTIALS), { status: 401 });
    }

    if (user.role !== ROLES.SUPER_ADMIN) {
      throw Object.assign(new Error(ERROR_MESSAGES.INVALID_CREDENTIALS), { status: 401 });
    }

    const valid = await comparePassword(password, user.password);
    if (!valid) {
      throw Object.assign(new Error(ERROR_MESSAGES.INVALID_CREDENTIALS), { status: 401 });
    }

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
    const vendorAdmin = vendor.users[0];

    // 1. Set vendor as ACTIVE with the subscription fee
    const result = await repo.updateVendor(id, { status: VENDOR_STATUS.ACTIVE, subscriptionFee, approvedAt: new Date() });

    // 2. Auto-create Stripe Customer + Checkout Session so vendor must pay before using dashboard
    let checkoutUrl: string | null = null;
    try {
      // Create Stripe Customer
      const customer = await stripe.customers.create({
        email: vendor.email,
        name: vendor.name,
        metadata: { tenantId: vendor.id },
      });

      // Create a recurring monthly price
      const price = await stripe.prices.create({
        unit_amount: Math.round(subscriptionFee * 100),
        currency: 'usd',
        recurring: { interval: 'month' },
        product_data: { name: `Learn2Drive SaaS — ${vendor.name}` },
      });

      // Create hosted Checkout Session for vendor to pay
      const session = await stripe.checkout.sessions.create({
        customer: customer.id,
        payment_method_types: ['card'],
        mode: 'subscription',
        line_items: [{ price: price.id, quantity: 1 }],
        consent_collection: { terms_of_service: 'required' },
        success_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/vendor/billing/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/vendor/billing/required`,
        metadata: { tenantId: vendor.id },
      });

      checkoutUrl = session.url;

      // Save Customer ID + pending status — subscription ID will be set by webhook after payment
      await prisma.tenant.update({
        where: { id },
        data: {
          stripeCustomerId: customer.id,
          subscriptionStatus: 'pending_payment',
        },
      });
    } catch (err) {
      // Log but don't fail the approval — super-admin can trigger billing setup manually
      logger.error('[approveVendor] Stripe billing setup failed:', err);
    }

    // 3. Send approval email (fire-and-forget)
    if (vendorAdmin) {
      sendVendorApprovalEmail(vendorAdmin.email, `${vendorAdmin.firstName} ${vendorAdmin.lastName}`, vendor.name, subscriptionFee)
        .catch(err => logger.error('Failed to send vendor approval email:', err));
    }

    return { ...result, checkoutUrl };
  }

  /**
   * Lists all vendor tenants with their Stripe subscription status for the subscriptions dashboard.
   */
  async getSubscriptions() {
    const tenants = await prisma.tenant.findMany({
      where: { status: VENDOR_STATUS.ACTIVE },
      select: {
        id: true,
        name: true,
        email: true,
        subscriptionFee: true,
        stripeCustomerId: true,
        stripeSubscriptionId: true,
        subscriptionStatus: true,
        approvedAt: true,
        users: { select: { firstName: true, lastName: true, email: true }, take: 1 },
      },
      orderBy: { approvedAt: 'desc' },
    });
    return tenants;
  }

  /**
   * Generates a fresh checkout URL and emails it to the vendor admin as a payment reminder.
   */
  async sendBillingReminder(tenantId: string) {
    const vendor = await repo.findVendorById(tenantId);
    if (!vendor) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_NOT_FOUND), { status: 404 });

    const vendorAdmin = vendor.users[0];
    if (!vendorAdmin) throw Object.assign(new Error('No admin user found for this vendor'), { status: 400 });
    if (!vendor.stripeCustomerId) throw Object.assign(new Error('No Stripe billing account found. Approve the vendor first.'), { status: 400 });
    if (vendor.subscriptionStatus === 'active') throw Object.assign(new Error('Vendor subscription is already active.'), { status: 400 });

    if (!vendor.subscriptionFee || vendor.subscriptionFee <= 0) {
      throw Object.assign(new Error('No subscription fee set for this vendor.'), { status: 400 });
    }

    // Create a fresh Stripe Checkout Session
    const price = await stripe.prices.create({
      unit_amount: Math.round(vendor.subscriptionFee * 100),
      currency: 'usd',
      recurring: { interval: 'month' },
      product_data: { name: `Learn2Drive SaaS — ${vendor.name}` },
    });

    const session = await stripe.checkout.sessions.create({
      customer: vendor.stripeCustomerId,
      payment_method_types: ['card'],
      mode: 'subscription',
      line_items: [{ price: price.id, quantity: 1 }],
      success_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/vendor/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/vendor/billing/required`,
      metadata: { tenantId: vendor.id },
    });

    // Send reminder email with the checkout link
    await sendVendorSubscriptionReminder({
      toEmail: vendorAdmin.email,
      adminName: `${vendorAdmin.firstName} ${vendorAdmin.lastName}`,
      vendorName: vendor.name,
      subscriptionFee: vendor.subscriptionFee,
      subscriptionStatus: vendor.subscriptionStatus || 'pending_payment',
      checkoutUrl: session.url!,
    });

    return {
      message: `Payment reminder sent to ${vendorAdmin.email}`,
      checkoutUrl: session.url,
    };
  }

  async rejectVendor(id: string, rejectionRemarks?: string) {
    const vendor = await repo.findVendorById(id);
    if (!vendor) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_NOT_FOUND), { status: 404 });
    const vendorAdmin = vendor.users[0];

    const result = await repo.updateVendor(id, { status: VENDOR_STATUS.REJECTED, rejectionRemarks });

    // Cascade: deactivate branches and courses
    await prisma.branch.updateMany({ where: { tenantId: id }, data: { status: TenantStatus.INACTIVE } });
    await prisma.course.updateMany({ where: { tenantId: id }, data: { isActive: false, deactivatedBySuperAdmin: true, deactivationRemarks: 'Vendor deactivated by Super Admin' } });

    if (vendorAdmin) {
      sendVendorRejectionEmail(vendorAdmin.email, `${vendorAdmin.firstName} ${vendorAdmin.lastName}`, vendor.name, rejectionRemarks)
        .catch(err => logger.error('Failed to send vendor rejection email:', err));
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

    // For reactivation of a declined vendor, reset subscriptionStatus so they see the billing page again
    if (status === VENDOR_STATUS.ACTIVE) {
      const tenant = await prisma.tenant.findUnique({ where: { id }, select: { subscriptionStatus: true } });
      if (tenant?.subscriptionStatus === 'declined') {
        await prisma.tenant.update({
          where: { id },
          data: { subscriptionStatus: 'pending_payment', rejectionRemarks: null },
        });
      }
    }

    const result = await repo.updateVendor(id, { status: status as TenantStatus });

    // Cascade: deactivate branches and courses when vendor is deactivated
    if (status === VENDOR_STATUS.INACTIVE || status === VENDOR_STATUS.REJECTED) {
      await prisma.branch.updateMany({
        where: { tenantId: id },
        data: { status: TenantStatus.INACTIVE },
      });
      await prisma.course.updateMany({
        where: { tenantId: id },
        data: { isActive: false, deactivatedBySuperAdmin: true, deactivationRemarks: 'Vendor deactivated by Super Admin' },
      });
    }

    // Cascade: reactivate branches and courses when vendor is activated
    if (status === VENDOR_STATUS.ACTIVE) {
      await prisma.branch.updateMany({
        where: { tenantId: id, status: TenantStatus.INACTIVE },
        data: { status: TenantStatus.ACTIVE },
      });
      await prisma.course.updateMany({
        where: { tenantId: id, isActive: false, deactivatedBySuperAdmin: true },
        data: { isActive: true, deactivatedBySuperAdmin: false, deactivationRemarks: null },
      });
    }

    return result;
  }

  /**
   * Permanently deletes a vendor and ALL associated data.
   * Cascades through: payments → enrollments → progress/quiz → lessons → chapters → courses
   *                   students → rosters → branches → users → tenant
   * Also cancels any active Stripe subscription.
   */
  async deleteVendor(id: string) {
    const vendor = await repo.findVendorById(id);
    if (!vendor) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_NOT_FOUND), { status: 404 });

    // Cancel Stripe subscription (fire-and-forget, non-blocking)
    if (vendor.stripeSubscriptionId) {
      stripe.subscriptions.cancel(vendor.stripeSubscriptionId)
        .catch(e => logger.warn('[deleteVendor] Could not cancel Stripe subscription:', e));
    }

    // Most child records have onDelete:Cascade in the schema, so deleting top-level
    // parents (Courses, Students, Branches, Users) will automatically cascade.
    // We must manually delete Payments & Enrollments (they reference both Tenant AND Student/Course).
    await prisma.$transaction(async (tx) => {
      // 1. Break cross-table references first
      await tx.payment.deleteMany({ where: { tenantId: id } });
      await tx.enrollment.deleteMany({ where: { tenantId: id } });

      // 2. Courses → Chapters → Lessons → (McqSubmissions, Mcqs, LessonCompletions, Notes) cascade via DB
      await tx.course.deleteMany({ where: { tenantId: id } });

      // 3. Rosters → (RosterSchedules, RosterSections) cascade via DB
      await tx.roster.deleteMany({ where: { tenantId: id } });

      // 4. Students cascade Payments/Enrollments but those are already deleted above
      await tx.student.deleteMany({ where: { tenantId: id } });

      // 5. Branches
      await tx.branch.deleteMany({ where: { tenantId: id } });

      // 6. Users → Sessions cascade via DB
      await tx.user.deleteMany({ where: { tenantId: id } });

      // 7. Tenant itself
      await tx.tenant.delete({ where: { id } });
    });

    return { message: `Vendor "${vendor.name}" and all associated data have been permanently deleted.` };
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

  /**
   * Creates a Stripe Checkout Session for the vendor to enter their payment details.
   * Returns a hosted URL the super-admin can share with the vendor.
   * On completion, Stripe webhook fires → subscription activated → subscriptionStatus = 'active'
   */
  async setupVendorBilling(tenantId: string) {
    const vendor = await repo.findVendorById(tenantId);
    if (!vendor) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_NOT_FOUND), { status: 404 });

    if (!vendor.subscriptionFee || vendor.subscriptionFee <= 0) {
      throw Object.assign(new Error('Vendor does not have a subscription fee set. Approve vendor first.'), { status: 400 });
    }

    // If already has an active subscription, return portal URL instead
    if (vendor.stripeCustomerId && vendor.stripeSubscriptionId) {
      const existingSub = await stripe.subscriptions.retrieve(vendor.stripeSubscriptionId);
      if (existingSub.status === 'active') {
        const portalSession = await stripe.billingPortal.sessions.create({
          customer: vendor.stripeCustomerId,
          return_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/vendor/dashboard`,
        });
        return {
          message: 'Subscription already active. Returning billing portal.',
          checkoutUrl: portalSession.url,
          subscriptionId: existingSub.id,
          status: existingSub.status,
        };
      }
    }

    // Create or reuse Stripe Customer
    let customerId = vendor.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: vendor.email,
        name: vendor.name,
        metadata: { tenantId: vendor.id },
      });
      customerId = customer.id;
      // Save customer ID immediately
      await prisma.tenant.update({
        where: { id: tenantId },
        data: { stripeCustomerId: customerId }
      });
    }

    // Create a recurring price
    const price = await stripe.prices.create({
      unit_amount: Math.round(vendor.subscriptionFee * 100),
      currency: 'usd',
      recurring: { interval: 'month' },
      product_data: { name: `Learn2Drive SaaS - ${vendor.name}` },
    });

    // Create a Stripe Checkout Session — vendor clicks this URL and pays
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ['card'],
      mode: 'subscription',
      line_items: [{ price: price.id, quantity: 1 }],
      success_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/vendor/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/vendor/billing/required`,
      metadata: { tenantId: vendor.id },
    });

    // Update tenant with pending subscription status
    await prisma.tenant.update({
      where: { id: tenantId },
      data: { subscriptionStatus: 'pending_payment' }
    });

    return {
      message: 'Checkout session created. Share this URL with the vendor to complete billing setup.',
      checkoutUrl: session.url,
      sessionId: session.id,
    };
  }

  /**
   * Cancels the vendor's Stripe subscription immediately.
   */
  async cancelVendorBilling(tenantId: string) {
    const vendor = await repo.findVendorById(tenantId);
    if (!vendor) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_NOT_FOUND), { status: 404 });

    if (!vendor.stripeSubscriptionId) {
      throw Object.assign(new Error('Vendor has no active Stripe subscription'), { status: 400 });
    }

    const canceled = await stripe.subscriptions.cancel(vendor.stripeSubscriptionId);

    await prisma.tenant.update({
      where: { id: tenantId },
      data: { subscriptionStatus: 'canceled' }
    });

    return { message: 'Subscription canceled', status: canceled.status };
  }

  /**
   * Retrieves live subscription status from Stripe.
   */
  async getVendorBillingStatus(tenantId: string) {
    const vendor = await repo.findVendorById(tenantId);
    if (!vendor) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_NOT_FOUND), { status: 404 });

    if (!vendor.stripeSubscriptionId) {
      return {
        hasSubscription: false,
        subscriptionStatus: vendor.subscriptionStatus || null,
        message: 'No Stripe subscription found for this vendor',
      };
    }

    const subscription = await stripe.subscriptions.retrieve(vendor.stripeSubscriptionId);
    const invoices = await stripe.invoices.list({
      customer: vendor.stripeCustomerId ?? undefined,
      limit: 5,
    });

    return {
      hasSubscription: true,
      subscriptionId: subscription.id,
      subscriptionStatus: subscription.status,
      currentPeriodEnd: new Date((subscription as any).current_period_end * 1000),
      recentInvoices: invoices.data.map(inv => ({
        id: inv.id,
        amount: inv.amount_paid / 100,
        status: inv.status,
        date: inv.created ? new Date(inv.created * 1000) : null,
      })),
    };
  }

  /**
   * Returns a Stripe Billing Portal URL for the vendor to manage their own subscription/card.
   * Used by the vendor dashboard — no super-admin needed.
   */
  async getVendorBillingPortal(tenantId: string) {
    const vendor = await repo.findVendorById(tenantId);
    if (!vendor) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_NOT_FOUND), { status: 404 });

    if (!vendor.stripeCustomerId) {
      throw Object.assign(new Error('No billing account found. Contact your administrator.'), { status: 400 });
    }

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: vendor.stripeCustomerId,
      return_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/vendor/dashboard`,
    });

    return { portalUrl: portalSession.url };
  }
  async getPendingCourses() {
    return prisma.course.findMany({
      where: { status: 'PENDING' },
      include: {
        tenant: {
          select: { name: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async getPendingBranches() {
    return prisma.branch.findMany({
      where: { status: TenantStatus.PENDING },
      include: {
        tenant: {
          select: { name: true, email: true }
        },
        users: {
          where: { role: UserRole.BRANCH_ADMIN },
          select: { email: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async approveBranch(id: string) {
    const branch = await prisma.branch.findUnique({
      where: { id },
      include: { 
        tenant: true,
        users: { where: { role: UserRole.BRANCH_ADMIN } }
      }
    });

    if (!branch) throw Object.assign(new Error('Branch not found'), { status: 404 });
    const branchAdmin = branch.users[0];

    // Validate branch admin email
    if (!branchAdmin || !branchAdmin.email || !branchAdmin.email.includes('@')) {
      throw Object.assign(new Error('Cannot approve branch: Branch administrator must have a valid email address'), { status: 400 });
    }

    // Only generate new credentials if user is currently PENDING
    const isNewUser = branchAdmin.status === UserStatus.PENDING;
    let rawPassword = '';
    let hashedPassword = '';

    if (isNewUser) {
      rawPassword = generateTempPassword(12);
      hashedPassword = await hashPassword(rawPassword);
    }

    return prisma.$transaction(async (tx) => {
      // 1. Update Branch status
      const updatedBranch = await tx.branch.update({
        where: { id },
        data: { status: TenantStatus.ACTIVE }
      });

      // 2. Update Branch Admin User if it exists
      if (branchAdmin) {
        const updateData: any = {
          status: UserStatus.ACTIVE,
          isVerified: true
        };

        // Only update password and requiresPasswordReset for new users
        if (isNewUser) {
          updateData.password = hashedPassword;
          updateData.requiresPasswordReset = true;
        }

        await tx.user.update({
          where: { id: branchAdmin.id },
          data: updateData
        });

        // 3. Only send Credentials Email for new users
        if (isNewUser) {
          sendBranchCredentialsEmail(branchAdmin.email, branchAdmin.firstName, branch.branchName, rawPassword)
            .catch(err => logger.error('Failed to send branch credentials email:', err));
        }
      }

      return updatedBranch;
    }, { timeout: 30000 });
  }

  async rejectBranch(id: string, rejectionRemarks?: string) {
    const branch = await prisma.branch.findUnique({
      where: { id },
      include: { 
        users: { where: { role: 'BRANCH_ADMIN' } }
      }
    });

    if (!branch) {
      throw Object.assign(new Error('Branch not found'), { status: 404 }) as any;
    }

    const branchAdmin = branch.users[0];

    // Send rejection email if admin exists
    if (branchAdmin) {
      const { sendBranchRejectionEmail } = await import('../../shared/utils/mailer');
      await sendBranchRejectionEmail(branchAdmin.email, branchAdmin.firstName, branch.branchName, rejectionRemarks);
    }

    // Update the branch status to REJECTED instead of deleting to maintain history
    return prisma.$transaction(async (tx) => {
      if (branchAdmin) {
        await tx.user.update({ 
          where: { id: branchAdmin.id },
          data: { status: UserStatus.REJECTED }
        });
      }
      return tx.branch.update({ 
        where: { id },
        data: { 
          status: TenantStatus.REJECTED,
          rejectionRemarks
        }
      });
    });
  }

  async getAllBranches() {
    try {
      const branches = await prisma.branch.findMany({
        include: {
          tenant: {
            select: { name: true, email: true, status: true }
          },
          users: {
            where: { role: 'BRANCH_ADMIN' as any },
            select: { email: true }
          }
        },
        orderBy: { createdAt: 'desc' }
      });
      return branches;
    } catch (err: any) {
      logger.error('[SuperAdminService] getAllBranches prisma error:', err);
      throw err;
    }
  }

  async updateBranchStatus(id: string, status: string) {
    const allowedStatuses = ['ACTIVE', 'PENDING', 'INACTIVE', 'REJECTED'];
    if (!allowedStatuses.includes(status)) {
      throw Object.assign(new Error('Invalid branch status'), { status: 400 });
    }

    const branch = await prisma.branch.update({
      where: { id },
      data: { status: status as TenantStatus }
    });

    // Cascade: deactivate courses when branch is deactivated
    if (status === 'INACTIVE' || status === 'REJECTED') {
      await prisma.course.updateMany({
        where: { branchId: id, isActive: true },
        data: { isActive: false, deactivatedBySuperAdmin: true, deactivationRemarks: 'Super Admin deactivated the branch' }
      });
    }

    // Cascade: reactivate courses when branch is activated
    if (status === 'ACTIVE') {
      await prisma.course.updateMany({
        where: { branchId: id, isActive: false, deactivatedBySuperAdmin: true, deactivationRemarks: 'Super Admin deactivated the branch' },
        data: { isActive: true, deactivatedBySuperAdmin: false, deactivationRemarks: null }
      });
    }

    return branch;
  }

  async getAllCourses(filters: { search?: string; status?: string; tenantId?: string; isActive?: string }) {
    const where: any = {};
    if (filters.status) where.status = filters.status;
    if (filters.tenantId) where.tenantId = filters.tenantId;
    if (filters.isActive !== undefined && filters.isActive !== '') where.isActive = filters.isActive === 'true';
    if (filters.search) where.name = { contains: filters.search, mode: 'insensitive' };

    return prisma.course.findMany({
      where,
      select: {
        id: true,
        name: true,
        category: true,
        fee: true,
        status: true,
        isActive: true,
        deactivatedBySuperAdmin: true,
        deactivationRemarks: true,
        createdAt: true,
        tenant: { select: { id: true, name: true, status: true } },
        creator: { select: { role: true, firstName: true, lastName: true } },
        _count: { select: { enrollments: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async toggleCourseActive(id: string, remarks?: string) {
    const course = await prisma.course.findUnique({
      where: { id },
      include: {
        tenant: { select: { name: true, email: true } },
        creator: { select: { id: true, email: true, firstName: true, lastName: true, role: true, branchId: true } },
      },
    });
    if (!course) throw Object.assign(new Error('Course not found'), { status: 404 });

    const isDeactivating = course.isActive;

    const updated = await prisma.course.update({
      where: { id },
      data: {
        isActive: !course.isActive,
        deactivatedBySuperAdmin: isDeactivating ? true : false,
        deactivationRemarks: isDeactivating ? (remarks || 'Super Admin deactivated this course') : null,
      },
      select: { id: true, name: true, isActive: true, deactivatedBySuperAdmin: true, deactivationRemarks: true },
    });

    // Send emails asynchronously
    try {
      const vendorName = course.tenant.name;

      if (isDeactivating && remarks) {
        // Deactivation emails
        const { sendCourseDeactivationEmail } = await import('../../shared/utils/mailer');

        sendCourseDeactivationEmail(course.tenant.email, vendorName, course.name, remarks, vendorName)
          .catch(err => logger.error('Failed to send deactivation email to vendor:', err));

        if (course.creator) {
          if (course.creator.role === 'BRANCH_ADMIN') {
            sendCourseDeactivationEmail(course.creator.email, `${course.creator.firstName} ${course.creator.lastName}`, course.name, remarks, vendorName)
              .catch(err => logger.error('Failed to send deactivation email to branch admin:', err));
          }

          if (course.creator.role === 'INSTRUCTOR') {
            sendCourseDeactivationEmail(course.creator.email, `${course.creator.firstName} ${course.creator.lastName}`, course.name, remarks, vendorName)
              .catch(err => logger.error('Failed to send deactivation email to instructor:', err));

            if (course.creator.branchId) {
              const branchAdmin = await prisma.user.findFirst({
                where: { branchId: course.creator.branchId, role: UserRole.BRANCH_ADMIN, status: UserStatus.ACTIVE },
                select: { email: true, firstName: true, lastName: true },
              });
              if (branchAdmin) {
                sendCourseDeactivationEmail(branchAdmin.email, `${branchAdmin.firstName} ${branchAdmin.lastName}`, course.name, remarks, vendorName)
                  .catch(err => logger.error('Failed to send deactivation email to branch admin:', err));
              }
            }
          }
        }
      } else if (!isDeactivating) {
        // Activation emails
        const { sendCourseActivationEmail } = await import('../../shared/utils/mailer');

        sendCourseActivationEmail(course.tenant.email, vendorName, course.name, vendorName)
          .catch(err => logger.error('Failed to send activation email to vendor:', err));

        if (course.creator) {
          if (course.creator.role === 'BRANCH_ADMIN') {
            sendCourseActivationEmail(course.creator.email, `${course.creator.firstName} ${course.creator.lastName}`, course.name, vendorName)
              .catch(err => logger.error('Failed to send activation email to branch admin:', err));
          }

          if (course.creator.role === 'INSTRUCTOR') {
            sendCourseActivationEmail(course.creator.email, `${course.creator.firstName} ${course.creator.lastName}`, course.name, vendorName)
              .catch(err => logger.error('Failed to send activation email to instructor:', err));

            if (course.creator.branchId) {
              const branchAdmin = await prisma.user.findFirst({
                where: { branchId: course.creator.branchId, role: UserRole.BRANCH_ADMIN, status: UserStatus.ACTIVE },
                select: { email: true, firstName: true, lastName: true },
              });
              if (branchAdmin) {
                sendCourseActivationEmail(branchAdmin.email, `${branchAdmin.firstName} ${branchAdmin.lastName}`, course.name, vendorName)
                  .catch(err => logger.error('Failed to send activation email to branch admin:', err));
              }
            }
          }
        }
      }
    } catch (err) {
      logger.error('Failed to send course status emails:', err);
    }

    return updated;
  }
}
