import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { comparePassword, generateToken } from '../lib/auth';
import { requireAuth, requireRole } from '../middleware/auth';

const router = Router();

// Super Admin Login
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({
        success: false,
        error: 'Email and password are required',
      });
      return;
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || user.role !== 'SUPER_ADMIN') {
      res.status(401).json({
        success: false,
        error: 'Invalid credentials',
      });
      return;
    }

    // Verify password
    const isValidPassword = await comparePassword(password, user.password);
    if (!isValidPassword) {
      res.status(401).json({
        success: false,
        error: 'Invalid credentials',
      });
      return;
    }

    // Generate token
    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId || undefined,
    });

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        name: `${user.firstName} ${user.lastName}`,
      },
    });
  } catch (error) {
    console.error('Super admin login error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

// Get all schools (with optional status filter)
router.get('/schools', requireAuth, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  try {
    const { status } = req.query;

    const where = status && typeof status === 'string' ? { status: status as any } : {};

    const schools = await prisma.tenant.findMany({
      where,
      orderBy: { registeredAt: 'desc' },
    });

    res.json({
      success: true,
      schools,
    });
  } catch (error) {
    console.error('Get schools error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

// Get dashboard stats
router.get('/stats', requireAuth, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  try {
    const activeSchools = await prisma.tenant.count({
      where: { status: 'ACTIVE' },
    });

    const pendingApprovals = await prisma.tenant.count({
      where: { status: 'PENDING' },
    });

    const schools = await prisma.tenant.findMany({
      where: { status: 'ACTIVE' },
      select: { subscriptionFee: true },
    });

    const totalMRR = schools.reduce((sum, s) => sum + (s.subscriptionFee || 0), 0);

    res.json({
      success: true,
      stats: {
        totalLicensedSchools: activeSchools,
        totalMRR,
        pendingApprovals,
      },
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

// Approve school
router.post('/schools/:id/approve', requireAuth, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { subscriptionFee } = req.body;

    if (!subscriptionFee) {
      res.status(400).json({
        success: false,
        error: 'Subscription fee is required',
      });
      return;
    }

    const school = await prisma.tenant.update({
      where: { id: String(id) },
      data: {
        status: 'ACTIVE',
        subscriptionFee: parseFloat(subscriptionFee),
        approvedAt: new Date(),
      },
    });

    res.json({
      success: true,
      message: 'School approved successfully',
      school,
    });
  } catch (error) {
    console.error('Approve school error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

// Reject school
router.post('/schools/:id/reject', requireAuth, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { rejectionRemarks } = req.body;

    const school = await prisma.tenant.update({
      where: { id: String(id) },
      data: {
        status: 'INACTIVE',
        rejectionRemarks,
      },
    });

    res.json({
      success: true,
      message: 'School rejected',
      school,
    });
  } catch (error) {
    console.error('Reject school error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

export default router;
