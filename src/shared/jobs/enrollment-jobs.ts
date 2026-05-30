import prisma from '../../db/prisma';
import logger from '../utils/logger';
import { sendEnrollmentExpiryReminder } from '../utils/mailer';

// Tracks sent reminders to prevent duplicates (enrollmentId:days)
const sentReminders = new Set<string>();

/**
 * Checks for expired enrollments and updates their status.
 * Also sends reminder emails for enrollments expiring in 7, 3, and 1 days.
 */
export async function processEnrollmentExpiries() {
  logger.info('⏳ Starting enrollment expiry processing...');

  try {
    const now = new Date();

    // 1. Auto-set status to EXPIRED for past-due enrollments
    const expiredCount = await prisma.enrollment.updateMany({
      where: {
        status: 'ACTIVE',
        expirationDate: { lt: now }
      },
      data: { status: 'EXPIRED' }
    });

    if (expiredCount.count > 0) {
      logger.info(`✅ Auto-expired ${expiredCount.count} enrollments.`);
    }

    // 2. Send automated reminders for upcoming expiries (7, 3, 1 days)
    const reminderDays = [7, 3, 1];
    
    for (const days of reminderDays) {
      const targetDateStart = new Date();
      targetDateStart.setDate(now.getDate() + days);
      targetDateStart.setHours(0, 0, 0, 0);

      const targetDateEnd = new Date(targetDateStart);
      targetDateEnd.setHours(23, 59, 59, 999);

      const expiringSoon = await prisma.enrollment.findMany({
        where: {
          status: 'ACTIVE',
          expirationDate: {
            gte: targetDateStart,
            lte: targetDateEnd
          }
        },
        include: {
          student: { include: { user: true } },
          course: true
        }
      });

      for (const enrollment of expiringSoon) {
        const reminderKey = `${enrollment.id}:${days}`;
        if (sentReminders.has(reminderKey)) continue;

        try {
          await sendEnrollmentExpiryReminder({
            toEmail: enrollment.student.user.email,
            studentName: `${enrollment.student.user.firstName} ${enrollment.student.user.lastName}`,
            courseName: enrollment.course.name,
            daysRemaining: days,
            expiryDate: enrollment.expirationDate
          });
          sentReminders.add(reminderKey);
          logger.info(`📧 Sent ${days}-day expiry reminder to ${enrollment.student.user.email} for ${enrollment.course.name}`);
        } catch (mailErr) {
          logger.error(`❌ Failed to send reminder to ${enrollment.student.user.email}:`, mailErr);
        }
      }
    }

    // Cleanup old entries (remove keys for enrollments that have expired)
    for (const key of sentReminders) {
      const [enrollmentId] = key.split(':');
      const enrollment = await prisma.enrollment.findUnique({
        where: { id: enrollmentId },
        select: { status: true }
      });
      if (!enrollment || enrollment.status !== 'ACTIVE') {
        sentReminders.delete(key);
      }
    }

    logger.info('✅ Enrollment expiry processing completed.');
  } catch (error) {
    logger.error('❌ Error during enrollment expiry processing:', error);
  }
}

/**
 * Starts the enrollment expiry job on a 24-hour interval.
 */
export function startEnrollmentExpiryJob() {
  // Run once on startup
  processEnrollmentExpiries();

  // Then run every 24 hours (86,400,000 ms)
  setInterval(processEnrollmentExpiries, 24 * 60 * 60 * 1000);
}
