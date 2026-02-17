import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { hashPassword, comparePassword, generateToken } from '../lib/auth';
import { validate, adminRegisterSchema, adminLoginSchema } from '../lib/validation';
import { requireAuth } from '../middleware/auth';

const router = Router();

/**
 * POST /api/admin/register
 * Register new school with admin user
 * Creates tenant and admin atomically
 */
router.post('/register', async (req: Request, res: Response) => {
  try {
    // Validate request
    const validation = validate(adminRegisterSchema, req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.errors 
      });
    }

    const { schoolName, schoolEmail, schoolPhone, schoolAddress, adminName, adminEmail, adminPhone, password } = validation.data;

    // Split admin name into first and last
    const nameParts = adminName.trim().split(' ');
    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(' ') || firstName;

    // Check if school email already exists
    const existingTenant = await prisma.tenant.findUnique({
      where: { email: schoolEmail }
    });

    if (existingTenant) {
      return res.status(409).json({ error: 'School email already registered' });
    }

    // Check if admin email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: adminEmail }
    });

    if (existingUser) {
      return res.status(409).json({ error: 'Admin email already registered' });
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create tenant and admin user in transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create tenant (school)
      const tenant = await tx.tenant.create({
        data: {
          name: schoolName,
          email: schoolEmail,
          phone: schoolPhone,
          street: schoolAddress,
          city: '',
          state: '',
          zip: '',
          employees: '1',
          status: 'PENDING', // Awaits super admin approval
        }
      });

      // Create admin user
      const admin = await tx.user.create({
        data: {
          firstName,
          lastName,
          email: adminEmail,
          phone: adminPhone,
          password: hashedPassword,
          role: 'ADMIN',
          tenantId: tenant.id,
        }
      });

      return { tenant, admin };
    });

    res.status(201).json({
      message: 'School registered successfully. Awaiting approval from super admin.',
      school: {
        id: result.tenant.id,
        name: result.tenant.name,
        status: result.tenant.status,
      },
      admin: {
        id: result.admin.id,
        name: `${result.admin.firstName} ${result.admin.lastName}`,
        email: result.admin.email,
      }
    });

  } catch (error) {
    console.error('Admin registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

/**
 * POST /api/admin/login
 * Admin login with tenant validation
 */
router.post('/login', async (req: Request, res: Response) => {
  try {
    // Validate request
    const validation = validate(adminLoginSchema, req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.errors 
      });
    }

    const { email, password } = validation.data;

    // Find admin user with tenant
    const admin = await prisma.user.findUnique({
      where: { email },
      include: { tenant: true }
    });

    if (!admin || admin.role !== 'ADMIN') {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Verify password
    const isValidPassword = await comparePassword(password, admin.password);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check tenant status
    if (!admin.tenant) {
      return res.status(403).json({ error: 'School not found' });
    }

    if (admin.tenant.status === 'PENDING') {
      return res.status(403).json({ 
        error: 'School registration pending approval',
        status: 'PENDING'
      });
    }

    if (admin.tenant.status === 'INACTIVE') {
      return res.status(403).json({ 
        error: 'School account is inactive',
        status: 'INACTIVE'
      });
    }

    if (admin.tenant.status === 'SUSPENDED') {
      return res.status(403).json({ 
        error: 'School account is suspended',
        status: 'SUSPENDED'
      });
    }

    // Generate JWT token
    const token = generateToken({
      userId: admin.id,
      email: admin.email,
      role: admin.role,
      tenantId: admin.tenantId!,
    });

    res.json({
      token,
      user: {
        id: admin.id,
        name: `${admin.firstName} ${admin.lastName}`,
        email: admin.email,
        role: admin.role,
        tenantId: admin.tenantId,
      },
      school: {
        id: admin.tenant.id,
        name: admin.tenant.name,
        status: admin.tenant.status,
      }
    });

  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

/**
 * GET /api/admin/profile
 * Get admin profile (protected)
 */
router.get('/profile', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: 'User ID not found in token' });
    }

    const admin = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        role: true,
        tenantId: true,
        createdAt: true,
        tenant: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            street: true,
            city: true,
            state: true,
            zip: true,
            status: true,
          }
        }
      }
    });

    if (!admin) {
      return res.status(404).json({ error: 'Admin not found' });
    }

    res.json(admin);

  } catch (error) {
    console.error('Get admin profile error:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

export default router;
