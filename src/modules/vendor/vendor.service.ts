import { TenantStatus, UserRole, Prisma } from '@prisma/client';
import { hashPassword, comparePassword, signToken } from '../../shared/utils/crypto';
import { VENDOR_STATUS_ERRORS, ERROR_MESSAGES } from '../../shared/constants';
import { VendorRepository } from './vendor.repository';
import { sendAdminNotification, sendVendorWelcomeEmail } from '../../shared/utils/mailer';
import prisma from '../../db/prisma';
import stripe from '../../shared/stripe/stripe.client';
import logger from '../../shared/utils/logger';

interface BranchInput {
  id?: string;
  branchName: string;
  managerName?: string;
  address: string;
}

const repo = new VendorRepository();

export class VendorService {
  async register(body: {
    vendorName: string; vendorEmail: string; vendorPhone: string; vendorAddress: string;
    description?: string; operatingHours?: string;
    vendorUserName: string; vendorUserEmail: string; vendorUserUserPhone?: string; password: string;
    websiteUrl?: string; facebookUrl?: string; instagramUrl?: string; whatsappNumber?: string;
    branches?: BranchInput[];
  }) {
    const {
      vendorName, vendorEmail, vendorPhone, vendorAddress,
      description, operatingHours,
      vendorUserName, vendorUserEmail, vendorUserUserPhone, password,
      websiteUrl, facebookUrl, instagramUrl, whatsappNumber, branches
    } = body;

    if (await repo.findVendorByEmail(vendorEmail)) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_EMAIL_EXISTS), { status: 409 });
    if (await repo.findUserByEmail(vendorUserEmail)) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_USER_EMAIL_EXISTS), { status: 409 });

    const [firstName, ...rest] = vendorUserName.trim().split(' ');
    const lastName = rest.join(' ') || firstName;
    const hashedPassword = await hashPassword(password);

    const vendorData: Prisma.TenantCreateInput = {
      name: vendorName, email: vendorEmail, phone: vendorPhone, street: vendorAddress,
      city: '', state: '', zip: '', employees: '1', status: TenantStatus.PENDING,
      description, operatingHours, websiteUrl, facebookUrl, instagramUrl, whatsappNumber
    };

    if (branches && branches.length > 0) {
      vendorData.branches = {
        create: branches as any, // BranchInput matches mostly, but Prisma types are strict
      };
    }

    const result = await repo.createVendor(
      vendorData,
      { firstName, lastName, email: vendorUserEmail, phone: vendorUserUserPhone, password: hashedPassword, role: UserRole.VENDOR, isVerified: true }
    );

    // Notify Super Admin
    sendAdminNotification({
      type: 'Vendor',
      name: vendorUserName,
      email: vendorUserEmail,
      phone: vendorUserUserPhone,
      vendorName: vendorName
    }).catch(err => logger.error(`Failed to send admin notification for vendor: ${err.message}`));

    // Notify Vendor Admin
    sendVendorWelcomeEmail(vendorUserEmail, vendorUserName, vendorName).catch(err => logger.error(`Failed to send vendor welcome email: ${err.message}`));

    return result;
  }

  async checkEmailExists(email: string): Promise<{ exists: boolean }> {
    const normalizedEmail = email.toLowerCase().trim();
    const tenantExists = await repo.findVendorByEmail(normalizedEmail);
    if (tenantExists) return { exists: true };
    const userExists = await repo.findUserByEmail(normalizedEmail);
    if (userExists) return { exists: true };
    return { exists: false };
  }

  async login(email: string, password: string) {
    const normalizedEmail = email.toLowerCase().trim();
    const user = await repo.findUserByEmail(normalizedEmail);
    const allowedRoles: UserRole[] = [UserRole.VENDOR, UserRole.BRANCH_ADMIN, UserRole.INSTRUCTOR];
    
    if (!user || !allowedRoles.includes(user.role as UserRole)) {
      throw Object.assign(new Error(ERROR_MESSAGES.INVALID_CREDENTIALS), { status: 401 });
    }

    // Check vendor status BEFORE password — pending vendors get a clear message
    const vendorStatus = user.tenant?.status;
    if (user.role === UserRole.VENDOR && vendorStatus && VENDOR_STATUS_ERRORS[vendorStatus]) {
      throw Object.assign(new Error(VENDOR_STATUS_ERRORS[vendorStatus]), { status: 403 });
    }

    const valid = await comparePassword(password, user.password);
    if (!valid) throw Object.assign(new Error(ERROR_MESSAGES.INVALID_CREDENTIALS), { status: 401 });

    // Branch Admin status check
    if (user.role === UserRole.BRANCH_ADMIN) {
      if (!user.branch || user.branch.status !== 'ACTIVE') {
        throw Object.assign(new Error('Super Admin deactivated your branch'), { status: 403 });
      }
    }

    // Instructor branch check
    if (user.role === UserRole.INSTRUCTOR) {
      if (user.branch && user.branch.status !== 'ACTIVE') {
        throw Object.assign(new Error('Your branch is deactivated by Super Admin'), { status: 403 });
      }
    }
 
    // Sync subscription status from Stripe if out of sync
    if (user.tenant && user.tenant.subscriptionStatus !== 'active') {
      try {
        if (user.tenant.stripeSubscriptionId) {
          const sub = await stripe.subscriptions.retrieve(user.tenant.stripeSubscriptionId);
          logger.info(`[Login Sync] Tenant ${user.tenantId} has subscriptionId ${user.tenant.stripeSubscriptionId}, Stripe status: ${sub.status}`);
          if (sub.status === 'active') {
            await prisma.tenant.update({ where: { id: user.tenantId! }, data: { subscriptionStatus: 'active' } });
            user.tenant.subscriptionStatus = 'active';
          }
        } else if (user.tenant.stripeCustomerId) {
          const subs = await stripe.subscriptions.list({ customer: user.tenant.stripeCustomerId, status: 'active', limit: 1 });
          logger.info(`[Login Sync] Tenant ${user.tenantId} has customerId ${user.tenant.stripeCustomerId}, active subs found: ${subs.data.length}`);
          if (subs.data.length > 0) {
            await prisma.tenant.update({ where: { id: user.tenantId! }, data: { subscriptionStatus: 'active', stripeSubscriptionId: subs.data[0].id } });
            user.tenant.subscriptionStatus = 'active';
          }
        } else {
          logger.info(`[Login Sync] Tenant ${user.tenantId} has no stripeCustomerId or stripeSubscriptionId. Current status: ${user.tenant.subscriptionStatus}`);
        }
      } catch (err: any) { logger.error(`[Login Sync] Failed for tenant ${user.tenantId}: ${err.message}`); }
    }

    const resolvedTenantId = user.tenantId || user.branch?.tenantId || undefined;

    const token = signToken({ 
      userId: user.id, 
      email: user.email, 
      role: user.role, 
      tenantId: resolvedTenantId,
      branchId: user.branchId || undefined
    });
 
    return {
      token,
      user: { 
        id: user.id, 
        name: (() => {
          // For branch admins with legacy 'Admin' lastName, show only firstName
          if (user.role === UserRole.BRANCH_ADMIN && user.lastName === 'Admin') return user.firstName;
          return user.lastName && user.lastName !== user.firstName ? `${user.firstName} ${user.lastName}` : user.firstName;
        })(),
        email: user.email, 
        role: user.role, 
        tenantId: resolvedTenantId,
        branchId: user.branchId,
        branchName: user.branch?.branchName || undefined,
        requiresPasswordReset: user.requiresPasswordReset
      },
      vendor: user.tenant,
    };
  }

  async getProfile(userId: string) {
    const user = await repo.findUserById(userId);
    if (!user) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_USER_NOT_FOUND), { status: 404 });

    // For instructors, only show branches they are assigned to
    if (user.role === 'INSTRUCTOR' && user.tenant) {
      const assignments = await prisma.instructorBranch.findMany({
        where: { userId },
        select: { branchId: true },
      });
      const assignedBranchIds = new Set(assignments.map(a => a.branchId));
      (user as any).tenant.branches = (user.tenant as any).branches.filter(
        (b: any) => assignedBranchIds.has(b.id)
      );
    }

    // For branch admins, only show their assigned branch
    if (user.role === 'BRANCH_ADMIN' && user.tenant && (user as any).branchId) {
      (user as any).tenant.branches = (user.tenant as any).branches.filter(
        (b: any) => b.id === (user as any).branchId
      );
    }

    return user;
  }

  async getDashboard(tenantId: string, branchId?: string, createdBy?: string) {
    return repo.getDashboardData(tenantId, branchId, createdBy);
  }

  async getInstructors(tenantId: string, branchId?: string) {
    return repo.findInstructorsByTenant(tenantId, branchId);
  }

  async updateProfile(userId: string, data: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    tenant?: {
      name?: string;
      street?: string;
      description?: string;
      operatingHours?: string;
      websiteUrl?: string;
      facebookUrl?: string;
      instagramUrl?: string;
      whatsappNumber?: string;
      branches?: BranchInput[];
    };
  }) {
    const user = await repo.findUserById(userId);
    if (!user) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_USER_NOT_FOUND), { status: 404 });

    const { firstName, lastName, phone, tenant } = data;

    return prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: { firstName, lastName, phone },
      });

      // Branch admins and instructors can update their own user details
      // Branch admins can also update tenant social links
      if (user.role === 'BRANCH_ADMIN' || user.role === 'INSTRUCTOR') {
        if (user.role === 'BRANCH_ADMIN' && tenant && user.tenantId) {
          const { websiteUrl, facebookUrl, instagramUrl, whatsappNumber } = tenant;
          const updatedTenant = await tx.tenant.update({
            where: { id: user.tenantId },
            data: { websiteUrl, facebookUrl, instagramUrl, whatsappNumber },
          });
          return { user: updatedUser, tenant: updatedTenant };
        }
        return { user: updatedUser, tenant: null };
      }

      let updatedTenant = null;
      if (tenant && user.tenantId) {
        // Strict whitelisting for tenant data — prevents mass assignment (B-1)
        const {
          name, street, // status and subscriptionFee intentionally excluded (sensitive fields)
          description, operatingHours, websiteUrl,
          facebookUrl, instagramUrl, whatsappNumber,
          branches
        } = tenant;

        const tenantUpdateData: Prisma.TenantUpdateInput = {
          name, street, description, operatingHours,
          websiteUrl, facebookUrl, instagramUrl, whatsappNumber
        };

        if (branches) {
          const validBranches = await tx.branch.findMany({ where: { tenantId: user.tenantId }, select: { id: true } });
          const validBranchIds = new Set(validBranches.map(b => b.id));
          const invalidBranches = branches.filter(b => b.id && !validBranchIds.has(b.id));
          
          if (invalidBranches.length > 0) {
            throw Object.assign(new Error('Forbidden: Unauthorized branch modification'), { status: 403 });
          }
        }

        updatedTenant = await tx.tenant.update({
          where: { id: user.tenantId },
          data: {
            ...tenantUpdateData,
            branches: branches ? {
              deleteMany: {
                id: { notIn: branches.filter((b: BranchInput) => b.id).map((b: BranchInput) => b.id as string) }
              },
              update: branches.filter((b: BranchInput) => b.id).map((b: BranchInput) => ({
                where: { id: b.id },
                data: {
                  branchName: b.branchName,
                  managerName: b.managerName,
                  address: b.address,
                }
              })),
              create: branches.filter((b: BranchInput) => !b.id).map((b: BranchInput) => ({
                branchName: b.branchName,
                managerName: b.managerName,
                address: b.address,
              }))
            } : undefined,
          },
          include: { branches: true },
        });
      }

      return { user: updatedUser, tenant: updatedTenant };
    });
  }

  /**
   * Returns a Stripe Billing Portal URL so the vendor can manage their own subscription/card.
   * Accessible even when subscription is past_due — so they can fix it.
   */
  async getBillingPortal(tenantId: string) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { stripeCustomerId: true }
    });

    if (!tenant?.stripeCustomerId) {
      throw Object.assign(new Error('No billing account found. Contact your administrator to complete billing setup.'), { status: 400 });
    }

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: tenant.stripeCustomerId,
      return_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/vendor/dashboard`,
    });

    return { portalUrl: portalSession.url };
  }

  /**
   * Creates a new Stripe Checkout Session for the vendor to complete payment.
   * Called from the frontend BillingRequired page.
   */
  async getCheckoutUrl(tenantId: string) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, email: true, stripeCustomerId: true, subscriptionFee: true, subscriptionStatus: true }
    });

    if (!tenant) throw Object.assign(new Error('Tenant not found'), { status: 404 });
    if (!tenant.stripeCustomerId) throw Object.assign(new Error('No billing account found. Contact your administrator.'), { status: 400 });
    if (tenant.subscriptionStatus === 'active') return { checkoutUrl: null, alreadyActive: true };

    // Ensure there's a subscription fee set
    if (!tenant.subscriptionFee || tenant.subscriptionFee <= 0) {
      throw Object.assign(new Error('No subscription fee configured. Contact your administrator.'), { status: 400 });
    }

    const price = await stripe.prices.create({
      unit_amount: Math.round(tenant.subscriptionFee * 100),
      currency: 'usd',
      recurring: { interval: 'month' },
      product_data: { name: `Learn2Drive SaaS — ${tenant.name}` },
    });

    const session = await stripe.checkout.sessions.create({
      customer: tenant.stripeCustomerId,
      payment_method_types: ['card'],
      mode: 'subscription',
      line_items: [{ price: price.id, quantity: 1 }],
      consent_collection: { terms_of_service: 'required' },
      success_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/vendor/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/vendor/billing/required`,
      metadata: { tenantId: tenant.id },
    });

    return { checkoutUrl: session.url, subscriptionFee: tenant.subscriptionFee };
  }

  async verifySession(sessionId: string, tenantId: string) {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status === 'paid' && session.metadata?.tenantId === tenantId) {
      await prisma.tenant.update({
        where: { id: tenantId },
        data: {
          stripeSubscriptionId: typeof session.subscription === 'string' ? session.subscription : session.subscription?.id,
          subscriptionStatus: 'active',
        },
      });
      return { success: true, status: 'active' };
    }
    return { success: false, status: session.payment_status };
  }

  async cancelSubscription(tenantId: string) {
    await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        status: TenantStatus.INACTIVE,
        subscriptionStatus: 'declined',
        rejectionRemarks: 'Vendor declined subscription payment',
      },
    });
    return { success: true };
  }
}
