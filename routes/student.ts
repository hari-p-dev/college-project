import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { hashPassword, comparePassword, generateToken } from '../lib/auth';
import { validate, studentRegisterSchema, studentLoginSchema } from '../lib/validation';
import { requireAuth } from '../middleware/auth';

const router = Router();

/**
 * POST /api/student/register
 * Student self-registration
 */
router.post('/register', async (req: Request, res: Response) => {
  try {
    // Validate request
    const validation = validate(studentRegisterSchema, req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.errors 
      });
    }

    const { name, email, phone, password, tenantId, dateOfBirth, address } = validation.data;

    // Split name into first and last
    const nameParts = name.trim().split(' ');
    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(' ') || firstName;

    // Check if tenant exists and is approved
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId }
    });

    if (!tenant) {
      return res.status(404).json({ error: 'School not found' });
    }

    if (tenant.status !== 'ACTIVE') {
      return res.status(403).json({ 
        error: 'School is not accepting registrations',
        schoolStatus: tenant.status
      });
    }

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user and student in transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create user
      const user = await tx.user.create({
        data: {
          firstName,
          lastName,
          email,
          phone,
          password: hashedPassword,
          role: 'STUDENT',
          tenantId,
        }
      });

      // Create student profile
      const student = await tx.student.create({
        data: {
          userId: user.id,
          tenantId,
          dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : new Date(),
          address: address || '',
          city: '',
          state: '',
          zipCode: '',
          gender: '',
          emergencyPhone: phone,
          howHeardAboutUs: 'Online',
        }
      });

      return { user, student };
    });

    res.status(201).json({
      message: 'Registration successful',
      user: {
        id: result.user.id,
        name: `${result.user.firstName} ${result.user.lastName}`,
        email: result.user.email,
        role: result.user.role,
      },
      student: {
        id: result.student.id,
      },
      school: {
        id: tenant.id,
        name: tenant.name,
      }
    });

  } catch (error) {
    console.error('Student registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

/**
 * POST /api/student/login
 * Student login with tenant validation
 */
router.post('/login', async (req: Request, res: Response) => {
  try {
    // Validate request
    const validation = validate(studentLoginSchema, req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.errors 
      });
    }

    const { email, password } = validation.data;

    // Find student user with tenant and student profile
    const user = await prisma.user.findUnique({
      where: { email },
      include: { 
        tenant: true,
        studentProfile: true,
      }
    });

    if (!user || user.role !== 'STUDENT') {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Verify password
    const isValidPassword = await comparePassword(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check tenant status
    if (!user.tenant) {
      return res.status(403).json({ error: 'School not found' });
    }

    if (user.tenant.status !== 'ACTIVE') {
      return res.status(403).json({ 
        error: 'School is currently unavailable',
        schoolStatus: user.tenant.status
      });
    }

    // Check student exists
    if (!user.studentProfile) {
      return res.status(403).json({ error: 'Student profile not found' });
    }

    // Generate JWT token
    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId!,
    });

    res.json({
      token,
      user: {
        id: user.id,
        name: `${user.firstName} ${user.lastName}`,
        email: user.email,
        role: user.role,
        tenantId: user.tenantId,
      },
      student: {
        id: user.studentProfile.id,
      },
      school: {
        id: user.tenant.id,
        name: user.tenant.name,
      }
    });

  } catch (error) {
    console.error('Student login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

/**
 * GET /api/student/profile
 * Get student profile (protected)
 */
router.get('/profile', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: 'User ID not found in token' });
    }

    const user = await prisma.user.findUnique({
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
          }
        },
        studentProfile: {
          select: {
            id: true,
            dateOfBirth: true,
            address: true,
            city: true,
            state: true,
            zipCode: true,
            enrollments: {
              select: {
                id: true,
                status: true,
                enrolledAt: true,
                course: {
                  select: {
                    id: true,
                    name: true,
                    fee: true,
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!user) {
      return res.status(404).json({ error: 'Student not found' });
    }

    res.json(user);

  } catch (error) {
    console.error('Get student profile error:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

export default router;
