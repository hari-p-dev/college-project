import nodemailer from 'nodemailer';
import { env } from '../config/env';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
  },
});

/**
 * Sends an OTP email to a student
 */
export async function sendOtpEmail(toEmail: string, otp: string, studentName: string) {
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: toEmail,
    subject: 'Verify Your Email — Learn2Drive Academy',
    html: `
      <!DOCTYPE html>
      <html>
        <body style="font-family: Arial, sans-serif; background: #f4f7fb; margin: 0; padding: 0;">
          <table width="100%" cellpadding="0" cellspacing="0" style="padding: 40px 0;">
            <tr>
              <td align="center">
                <table width="520" cellpadding="0" cellspacing="0"
                  style="background: #ffffff; border-radius: 12px; overflow: hidden;
                         box-shadow: 0 4px 24px rgba(0,0,0,0.08);">
                  <!-- Header -->
                  <tr>
                    <td style="background: #1e3a5f; padding: 32px 40px; text-align: center;">
                      <h1 style="color: #ffffff; margin: 0; font-size: 22px; letter-spacing: 0.5px;">
                        🚗 Learn2Drive Academy
                      </h1>
                    </td>
                  </tr>
                  <!-- Body -->
                  <tr>
                    <td style="padding: 40px 40px 32px;">
                      <p style="color: #374151; font-size: 16px; margin: 0 0 12px;">
                        Hi <strong>${studentName}</strong>,
                      </p>
                      <p style="color: #374151; font-size: 15px; margin: 0 0 28px;">
                        Thanks for registering with Learn2Drive Academy!
                        Use the code below to verify your email address.
                      </p>
                      <!-- OTP Box -->
                      <div style="text-align: center; margin: 0 0 28px;">
                        <div style="display: inline-block; background: #f0f4ff; border: 2px dashed #4f76c8;
                                    border-radius: 10px; padding: 18px 48px;">
                          <span style="font-size: 40px; font-weight: 800; letter-spacing: 12px;
                                       color: #1e3a5f; font-family: monospace;">
                            ${otp}
                          </span>
                        </div>
                      </div>
                      <p style="color: #6b7280; font-size: 13px; margin: 0 0 8px;">
                        ⏱ This code expires in <strong>10 minutes</strong>.
                      </p>
                      <p style="color: #6b7280; font-size: 13px; margin: 0;">
                        If you didn't create an account, you can safely ignore this email.
                      </p>
                    </td>
                  </tr>
                  <!-- Footer -->
                  <tr>
                    <td style="background: #f9fafb; padding: 20px 40px; text-align: center;
                                 border-top: 1px solid #e5e7eb;">
                      <p style="color: #9ca3af; font-size: 12px; margin: 0;">
                        © ${new Date().getFullYear()} Learn2Drive Academy. All rights reserved.
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>
    `,
  };

  await transporter.sendMail(mailOptions);
}

/**
 * Sends a notification email to the admin about a new registration
 */
export async function sendAdminNotification(details: {
  type: string;
  name: string;
  email: string;
  phone?: string;
  vendorName?: string;
}) {
  const mailOptions = {
    from: `"Learn2Drive Alerts" <${env.SMTP_USER}>`,
    to: env.SMTP_USER, // Notifying the admin (using SMTP_USER as the admin email here)
    subject: `New ${details.type} Registration: ${details.name}`,
    html: `
      <h2>New Registration Alert</h2>
      <p>A new ${details.type} has registered.</p>
      <ul>
        <li><strong>Name:</strong> ${details.name}</li>
        <li><strong>Email:</strong> ${details.email}</li>
        <li><strong>Phone:</strong> ${details.phone || 'N/A'}</li>
        ${details.vendorName ? `<li><strong>Vendor:</strong> ${details.vendorName}</li>` : ''}
      </ul>
      <p>Please check the admin dashboard for details.</p>
    `,
  };

  await transporter.sendMail(mailOptions);
}

/**
 * Sends a welcome email to a new vendor (admin)
 */
export async function sendVendorWelcomeEmail(toEmail: string, adminName: string, vendorName: string) {
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: toEmail,
    subject: 'Welcome to Learn2Drive Academy!',
    html: `
      <h2>Welcome ${adminName}!</h2>
      <p>Thank you for registering <strong>${vendorName}</strong> with Learn2Drive Academy.</p>
      <p>Your application is currently being reviewed by our team. We'll notify you once it's approved.</p>
      <p>Best regards,<br/>The Learn2Drive Team</p>
    `,
  };
  await transporter.sendMail(mailOptions);
}

/**
 * Sends an approval notification to a vendor
 */
export async function sendVendorApprovalEmail(toEmail: string, adminName: string, vendorName: string, subscriptionFee?: number) {
  const loginUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/vendor/login`;
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: toEmail,
    subject: 'Your Vendor Account is Approved!',
    html: `
      <h2>Congratulations ${adminName}!</h2>
      <p>Your vendor, <strong>${vendorName}</strong>, has been approved on Learn2Drive Academy.</p>
      ${subscriptionFee ? `<p>Your monthly subscription fee is <strong>$${subscriptionFee}/month</strong>. You will need to complete the subscription payment upon login to activate your dashboard.</p>` : ''}
      <p>Please log in to get started:</p>
      <p><a href="${loginUrl}" style="display:inline-block;padding:12px 24px;background:#c83d18;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;">Login to Your Dashboard</a></p>
      <p style="margin-top:16px;font-size:12px;color:#666;">Or copy this link: ${loginUrl}</p>
    `,
  };
  await transporter.sendMail(mailOptions);
}

/**
 * Sends a rejection notification to a vendor
 */
export async function sendVendorRejectionEmail(toEmail: string, adminName: string, vendorName: string, remarks?: string) {
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: toEmail,
    subject: 'Update Regarding Your Vendor Registration',
    html: `
      <h2>Hello ${adminName},</h2>
      <p>Regarding your registration for <strong>${vendorName}</strong>.</p>
      <p>Unfortunately, your application could not be approved at this time.</p>
      ${remarks ? `<p><strong>Reason:</strong> ${remarks}</p>` : ''}
      <p>Please contact support if you have any questions.</p>
    `,
  };
  await transporter.sendMail(mailOptions);
}

/**
 * Sends a forgot password OTP email
 */
export async function sendForgotPasswordOtp(toEmail: string, otp: string, name: string) {
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: toEmail,
    subject: 'Reset Your Password — Learn2Drive Academy',
    html: `
      <h2>Hello ${name},</h2>
      <p>We received a request to reset your password.</p>
      <p>Use the OTP below to proceed with resetting your password:</p>
      <div style="background: #f0f4ff; border: 2px dashed #4f76c8; border-radius: 10px; padding: 18px; text-align: center; width: 200px; margin: 20px 0;">
        <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #1e3a5f;">${otp}</span>
      </div>
      <p>This code will expire in 10 minutes.</p>
      <p>If you didn't request this, you can safely ignore this email.</p>
      <p>Best regards,<br/>The Learn2Drive Team</p>
    `,
  };
  await transporter.sendMail(mailOptions);
}

/**
 * Sends a payment reminder email to a student
 */
export async function sendPaymentReminderEmail(details: {
  toEmail: string;
  studentName: string;
  courseName: string;
  amount: number;
  loginUrl: string;
}) {
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: details.toEmail,
    subject: `Action Required: Payment for ${details.courseName}`,
    html: `
      <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 12px; overflow: hidden;">
        <div style="background: #1e3a5f; padding: 30px; text-align: center;">
          <h1 style="color: #fff; margin: 0;">Learn2Drive Academy</h1>
        </div>
        <div style="padding: 40px;">
          <h2 style="color: #1e3a5f;">Complete Your Enrollment</h2>
          <p>Hi <strong>${details.studentName}</strong>,</p>
          <p>You recently enrolled in <strong>${details.courseName}</strong> using the "Pay Later" option.</p>
          <p>To access the course content and start your lessons, please complete the payment of <strong>$${details.amount}</strong> within the next 2 days.</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${details.loginUrl}" style="background: #c83d18; color: #fff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
              Login & Pay Now
            </a>
          </div>
          
          <p style="color: #666; font-size: 14px;">If you've already made the payment, please disregard this email or contact support if your access is still restricted.</p>
          <p>Best regards,<br/>The Learn2Drive Team</p>
        </div>
        <div style="background: #f9f9f9; padding: 20px; text-align: center; font-size: 12px; color: #999;">
          &copy; ${new Date().getFullYear()} Learn2Drive Academy. All rights reserved.
        </div>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
}

/**
 * Sends a subscription payment reminder to a vendor admin
 */
export async function sendVendorSubscriptionReminder(details: {
  toEmail: string;
  adminName: string;
  vendorName: string;
  subscriptionFee: number;
  subscriptionStatus: string;
  checkoutUrl: string;
}) {
  const isFirstTime = details.subscriptionStatus === 'pending_payment';
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: details.toEmail,
    subject: isFirstTime
      ? `Action Required: Complete Your Subscription Setup — ${details.vendorName}`
      : `Subscription Payment Overdue — ${details.vendorName}`,
    html: `
      <!DOCTYPE html>
      <html>
        <body style="font-family: Arial, sans-serif; background: #f4f7fb; margin: 0; padding: 0;">
          <table width="100%" cellpadding="0" cellspacing="0" style="padding: 40px 0;">
            <tr><td align="center">
              <table width="520" cellpadding="0" cellspacing="0"
                style="background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08);">
                <tr>
                  <td style="background: #c83d18; padding: 32px 40px; text-align: center;">
                    <h1 style="color: #ffffff; margin: 0; font-size: 22px;">⚠️ Action Required</h1>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 40px;">
                    <p style="color: #374151; font-size: 16px; margin: 0 0 12px;">
                      Hi <strong>${details.adminName}</strong>,
                    </p>
                    <p style="color: #374151; font-size: 15px; margin: 0 0 20px;">
                      ${isFirstTime
                        ? `Your vendor <strong>${details.vendorName}</strong> has been approved on Learn2Drive Academy. To activate your dashboard, please complete your monthly subscription payment.`
                        : `Your subscription for <strong>${details.vendorName}</strong> is currently <strong>${details.subscriptionStatus}</strong>. Please update your payment to restore dashboard access.`
                      }
                    </p>
                    <div style="background: #fff7ed; border: 1px solid #fed7aa; border-radius: 10px; padding: 20px; margin: 0 0 28px; text-align: center;">
                      <p style="margin: 0 0 4px; color: #92400e; font-size: 13px;">Monthly Subscription Fee</p>
                      <p style="margin: 0; color: #c83d18; font-size: 32px; font-weight: 800;">$${details.subscriptionFee}<span style="font-size: 16px; font-weight: normal;">/mo</span></p>
                    </div>
                    <div style="text-align: center; margin: 0 0 28px;">
                      <a href="${details.checkoutUrl}"
                        style="background: #c83d18; color: #fff; padding: 16px 40px; text-decoration: none;
                               border-radius: 10px; font-weight: bold; font-size: 16px; display: inline-block;">
                        Complete Payment →
                      </a>
                    </div>
                    <p style="color: #6b7280; font-size: 13px; margin: 0;">
                      If you have any questions, please contact our support team.
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="background: #f9fafb; padding: 20px 40px; text-align: center; border-top: 1px solid #e5e7eb;">
                    <p style="color: #9ca3af; font-size: 12px; margin: 0;">
                      © ${new Date().getFullYear()} Learn2Drive Academy. All rights reserved.
                    </p>
                  </td>
                </tr>
              </table>
            </td></tr>
          </table>
        </body>
      </html>
    `,
  };
  await transporter.sendMail(mailOptions);
}

/**
 * Sends branch admin credentials after approval
 */
export async function sendBranchCredentialsEmail(toEmail: string, adminName: string, branchName: string, password: string) {
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: toEmail,
    subject: 'Branch Account Approved — Login Credentials',
    html: `
      <div style="font-family: sans-serif; padding: 20px;">
        <h2>Branch Approved!</h2>
        <p>Hello ${adminName},</p>
        <p>Your branch <strong>${branchName}</strong> has been approved. You can now log in to the Branch Admin dashboard using the credentials below:</p>
        <div style="background: #f4f4f4; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Email:</strong> ${toEmail}</p>
          <p><strong>Password:</strong> <code style="background: #fff; padding: 2px 5px; border: 1px solid #ccc;">${password}</code></p>
        </div>
        <p>For security reasons, please change your password after your first login.</p>
        <p><a href="${process.env.FRONTEND_URL}/branch/login" style="background: #1e3a5f; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Login Now</a></p>
      </div>
    `,
  };
  await transporter.sendMail(mailOptions);
}

/**
 * Sends a rejection notification to a branch admin
 */
export async function sendBranchRejectionEmail(toEmail: string, adminName: string, branchName: string, remarks?: string) {
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: toEmail,
    subject: 'Update Regarding Your Branch Registration',
    html: `
      <div style="font-family: sans-serif; padding: 20px;">
        <h2>Branch Registration Update</h2>
        <p>Hello ${adminName},</p>
        <p>Regarding your registration for the branch: <strong>${branchName}</strong>.</p>
        <p>Unfortunately, your application could not be approved at this time.</p>
        ${remarks ? `<p><strong>Reason/Feedback:</strong> ${remarks}</p>` : ''}
        <p>If you have any questions, please contact your vendor administrator.</p>
        <p>Best regards,<br/>Learn2Drive Team</p>
      </div>
    `,
  };
  await transporter.sendMail(mailOptions);
}


/**
 * Sends a 6-digit OTP for branch admin login
 */
export async function sendLoginOtpEmail(toEmail: string, otp: string, name: string) {
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: toEmail,
    subject: 'Login Verification Code — Learn2Drive Academy',
    html: `
      <div style="font-family: sans-serif; padding: 20px;">
        <h2>Login Verification</h2>
        <p>Hello ${name},</p>
        <p>Use the 6-digit code below to complete your login:</p>
        <div style="background: #f0f4ff; border: 2px dashed #4f76c8; border-radius: 10px; padding: 18px; text-align: center; width: 200px; margin: 20px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #1e3a5f;">${otp}</span>
        </div>
        <p>This code will expire in 10 minutes.</p>
        <p>If you didn't attempt to login, please secure your account.</p>
      </div>
    `,
  };
  await transporter.sendMail(mailOptions);
}

/**
 * Sends a notification to the branch admin when an instructor's course is approved
 */
export async function sendBranchAdminCourseApprovalEmail(
  toEmail: string,
  adminName: string,
  instructorName: string,
  courseName: string
) {
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: toEmail,
    subject: `Course Approved in Your Branch: ${courseName}`,
    html: `
      <div style="font-family: sans-serif; padding: 20px;">
        <h2>Branch Course Update</h2>
        <p>Hello ${adminName},</p>
        <p>This is to inform you that <strong>${instructorName}</strong> and their course <strong>${courseName}</strong> has been approved of your branch instructor.</p>
        <p>The course is now live for student enrollment in your branch.</p>
        <p>Best regards,<br/>Learn2Drive Team</p>
      </div>
    `,
  };
  await transporter.sendMail(mailOptions);
}

/**
 * Sends a notification to the branch admin when an instructor's course is rejected
 */
export async function sendBranchAdminCourseRejectionEmail(
  toEmail: string,
  adminName: string,
  instructorName: string,
  courseName: string,
  remarks?: string
) {
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: toEmail,
    subject: `Course Rejected in Your Branch: ${courseName}`,
    html: `
      <div style="font-family: sans-serif; padding: 20px;">
        <h2>Branch Course Update</h2>
        <p>Hello ${adminName},</p>
        <p>This is to inform you that the course <strong>${courseName}</strong> submitted by <strong>${instructorName}</strong> has been <strong>rejected</strong>.</p>
        ${remarks ? `<p><strong>Reason for rejection:</strong> ${remarks}</p>` : ''}
        <p>The instructor has been notified to address the feedback and resubmit.</p>
        <p>Best regards,<br/>Learn2Drive Team</p>
      </div>
    `,
  };
  await transporter.sendMail(mailOptions);
}

/**
 * Sends course approval/rejection email
 */
export async function sendCourseStatusEmail(
  toEmail: string,
  instructorName: string,
  courseName: string,
  status: 'APPROVED' | 'REJECTED',
  remarks?: string
) {
  const isApproved = status === 'APPROVED';
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: toEmail,
    subject: `Course ${isApproved ? 'Approved' : 'Rejected'}: ${courseName}`,
    html: `
      <div style="font-family: sans-serif; padding: 20px;">
        <h2>Course ${isApproved ? 'Approved! 🎉' : 'Update'}</h2>
        <p>Hello ${instructorName},</p>
        <p>Your course <strong>${courseName}</strong> has been <strong>${status.toLowerCase()}</strong>.</p>
        ${!isApproved && remarks ? `<p><strong>Feedback:</strong> ${remarks}</p>` : ''}
        ${isApproved ? '<p>Your course is now live and visible to students for enrollment.</p>' : '<p>Please address the feedback and resubmit for approval.</p>'}
        <p>Best regards,<br/>Learn2Drive Team</p>
      </div>
    `,
  };
  await transporter.sendMail(mailOptions);
}
/**
 * Sends an auto-generated password to a user
 */
export async function sendNewPasswordEmail(toEmail: string, name: string, newPassword: string) {
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: toEmail,
    subject: 'Your New Password — Learn2Drive Academy',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 12px; overflow: hidden;">
        <div style="background: #1e3a5f; padding: 30px; text-align: center;">
          <h1 style="color: #fff; margin: 0;">Learn2Drive Academy</h1>
        </div>
        <div style="padding: 40px;">
          <h2 style="color: #1e3a5f;">Your Password has been Reset</h2>
          <p>Hi <strong>${name}</strong>,</p>
          <p>We received a request to reset your password. We've generated a new, temporary password for you:</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <div style="background: #f4f7fb; border: 1px solid #e2e8f0; padding: 20px; border-radius: 8px; font-family: monospace; font-size: 24px; font-weight: bold; color: #1e3a5f; display: inline-block;">
              ${newPassword}
            </div>
          </div>
          
          <p>You can use this password to log in to your account. For your security, we recommend changing this password immediately after logging in.</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="http://localhost:3000/login" style="background: #c83d18; color: #fff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
              Login to Dashboard
            </a>
          </div>
          
          <p style="color: #666; font-size: 14px;">If you didn't request a password reset, please contact support immediately.</p>
          <p>Best regards,<br/>The Learn2Drive Team</p>
        </div>
        <div style="background: #f9f9f9; padding: 20px; text-align: center; font-size: 12px; color: #999;">
          &copy; ${new Date().getFullYear()} Learn2Drive Academy. All rights reserved.
        </div>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
}

/**
 * Sends a confirmation email after a successful password reset
 */
export async function sendPasswordResetSuccessEmail(toEmail: string, name: string, role?: string) {
  let loginPath = '/login';
  if (role === 'BRANCH_ADMIN') loginPath = '/branch/login';
  else if (role === 'INSTRUCTOR') loginPath = '/instructor/login';
  else if (role === 'VENDOR' || role === 'SUPER_ADMIN') loginPath = '/admin/login';

  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: toEmail,
    subject: 'Password Updated Successfully — Learn2Drive Academy',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 12px; overflow: hidden;">
        <div style="background: #1e3a5f; padding: 30px; text-align: center;">
          <h1 style="color: #fff; margin: 0;">Learn2Drive Academy</h1>
        </div>
        <div style="padding: 40px;">
          <h2 style="color: #1e3a5f; text-align: center;">Security Update</h2>
          <p>Hi <strong>${name}</strong>,</p>
          <p>This email is to confirm that your account password has been successfully updated.</p>
          
          <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 20px; margin: 24px 0; text-align: center;">
             <p style="color: #166534; font-weight: bold; margin: 0;">Password Reset Complete</p>
          </div>

          <p>If you made this change, you can safely ignore this email. You can now use your new password to log in to your dashboard.</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}${loginPath}" style="background: #c83d18; color: #fff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
              Login to Dashboard
            </a>
          </div>
          
          <p style="color: #666; font-size: 14px;"><strong>Important:</strong> If you did NOT authorize this change, please contact our security team immediately at <a href="mailto:support@learn2drive.com">support@learn2drive.com</a>.</p>
          <p>Best regards,<br/>The Learn2Drive Team</p>
        </div>
        <div style="background: #f9f9f9; padding: 20px; text-align: center; font-size: 12px; color: #999;">
          &copy; ${new Date().getFullYear()} Learn2Drive Academy. All rights reserved.
        </div>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
}

/**
 * Sends an invitation email to a new instructor with temporary credentials
 */
export async function sendInstructorInvitation(toEmail: string, name: string, tempPassword: string) {
  const loginUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/instructor/login`;
  
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: toEmail,
    subject: 'Welcome to the Team! — Your Instructor Credentials',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 12px; overflow: hidden;">
        <div style="background: #c83d18; padding: 30px; text-align: center;">
          <h1 style="color: #fff; margin: 0;">Learn2Drive Academy</h1>
        </div>
        <div style="padding: 40px;">
          <h2 style="color: #1e3a5f;">Welcome to the Team, ${name}!</h2>
          <p>You have been added as an instructor at Learn2Drive Academy. Your account has been created successfully.</p>
          <p>Please use the temporary credentials below to log in to your dashboard:</p>
          
          <div style="background: #f4f7fb; border: 1px solid #e2e8f0; padding: 20px; border-radius: 12px; margin: 24px 0;">
            <p style="margin: 0 0 8px; color: #64748b; font-size: 13px; font-weight: bold; text-transform: uppercase;">Email Address</p>
            <p style="margin: 0 0 16px; color: #1e293b; font-weight: bold;">${toEmail}</p>
            <p style="margin: 0 0 8px; color: #64748b; font-size: 13px; font-weight: bold; text-transform: uppercase;">Temporary Password</p>
            <p style="margin: 0; color: #c83d18; font-family: monospace; font-size: 20px; font-weight: bold;">${tempPassword}</p>
          </div>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${loginUrl}" style="background: #1e3a5f; color: #fff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
              Login to Instructor Dashboard
            </a>
          </div>
          
          <p style="color: #64748b; font-size: 14px;">For your security, we recommend changing your password after your first login.</p>
          <p>Best regards,<br/>The Learn2Drive Team</p>
        </div>
        <div style="background: #f9f9f9; padding: 20px; text-align: center; font-size: 12px; color: #9ca3af; border-top: 1px solid #eee;">
          &copy; ${new Date().getFullYear()} Learn2Drive Academy. All rights reserved.
        </div>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
}
/**
 * Sends an enrollment expiry reminder email to a student
 */
export async function sendEnrollmentExpiryReminder(details: {
  toEmail: string;
  studentName: string;
  courseName: string;
  daysRemaining: number;
  expiryDate: Date;
}) {
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: details.toEmail,
    subject: `Action Required: Your access to ${details.courseName} expires in ${details.daysRemaining} days`,
    html: `
      <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 12px; overflow: hidden;">
        <div style="background: #1e3a5f; padding: 30px; text-align: center;">
          <h1 style="color: #fff; margin: 0;">Learn2Drive Academy</h1>
        </div>
        <div style="padding: 40px;">
          <h2 style="color: #c83d18;">Access Expiring Soon</h2>
          <p>Hi <strong>${details.studentName}</strong>, admin</p>
          <p>This is a friendly reminder that your enrollment for <strong>${details.courseName}</strong> is set to expire on <strong>${details.expiryDate.toLocaleDateString()}</strong>.</p>
          <p>You have <strong>${details.daysRemaining} days remaining</strong> to complete your lessons and assessments.</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/student/dashboard" style="background: #c83d18; color: #fff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
              Continue Learning Now
            </a>
          </div>
          
          <p style="color: #666; font-size: 14px;">Once your access expires, you will no longer be able to access the course content. We recommend completing your remaining lessons as soon as possible.</p>
          <p>Best regards,<br/>The Learn2Drive Team</p>
        </div>
        <div style="background: #f9f9f9; padding: 20px; text-align: center; font-size: 12px; color: #999;">
          &copy; ${new Date().getFullYear()} Learn2Drive Academy. All rights reserved.
        </div>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
}

export async function sendCourseDeactivationEmail(
  toEmail: string,
  recipientName: string,
  courseName: string,
  remarks: string,
  vendorName: string
) {
  const mailOptions = {
    from: `"Learn2Drive Platform" <${process.env.SMTP_FROM || 'noreply@learn2drive.com'}>`,
    to: toEmail,
    subject: `Course Deactivated: ${courseName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #dc2626, #991b1b); padding: 30px; text-align: center;">
          <h1 style="color: #fff; margin: 0; font-size: 24px;">Course Deactivated</h1>
        </div>
        <div style="padding: 30px;">
          <p>Hi <strong>${recipientName}</strong>,</p>
          <p>The following course has been <strong>deactivated</strong> by the Super Admin:</p>
          <div style="background: #fef2f2; border-left: 4px solid #dc2626; padding: 16px; margin: 20px 0; border-radius: 4px;">
            <p style="margin: 0 0 8px 0;"><strong>Course:</strong> ${courseName}</p>
            <p style="margin: 0 0 8px 0;"><strong>Vendor:</strong> ${vendorName}</p>
            <p style="margin: 0;"><strong>Reason:</strong> ${remarks}</p>
          </div>
          <p style="color: #666; font-size: 14px;">This course is no longer visible to students and cannot be reactivated without Super Admin approval. Existing enrolled students will retain access to their current progress.</p>
          <p style="color: #666; font-size: 14px;">If you believe this was done in error, please contact the Super Admin.</p>
          <p>Best regards,<br/>The Learn2Drive Platform Team</p>
        </div>
        <div style="background: #f9f9f9; padding: 20px; text-align: center; font-size: 12px; color: #999;">
          &copy; ${new Date().getFullYear()} Learn2Drive Academy. All rights reserved.
        </div>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
}

export async function sendCourseActivationEmail(
  toEmail: string,
  recipientName: string,
  courseName: string,
  vendorName: string
) {
  const mailOptions = {
    from: `"Learn2Drive Platform" <${process.env.SMTP_FROM || 'noreply@learn2drive.com'}>`,
    to: toEmail,
    subject: `Course Reactivated: ${courseName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #059669, #047857); padding: 30px; text-align: center;">
          <h1 style="color: #fff; margin: 0; font-size: 24px;">Course Reactivated</h1>
        </div>
        <div style="padding: 30px;">
          <p>Hi <strong>${recipientName}</strong>,</p>
          <p>Great news! The following course has been <strong>reactivated</strong> by the Super Admin:</p>
          <div style="background: #ecfdf5; border-left: 4px solid #059669; padding: 16px; margin: 20px 0; border-radius: 4px;">
            <p style="margin: 0 0 8px 0;"><strong>Course:</strong> ${courseName}</p>
            <p style="margin: 0;"><strong>Vendor:</strong> ${vendorName}</p>
          </div>
          <p style="color: #666; font-size: 14px;">This course is now visible to students again and open for new enrollments.</p>
          <p>Best regards,<br/>The Learn2Drive Platform Team</p>
        </div>
        <div style="background: #f9f9f9; padding: 20px; text-align: center; font-size: 12px; color: #999;">
          &copy; ${new Date().getFullYear()} Learn2Drive Academy. All rights reserved.
        </div>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
}

export async function sendParentLinkRequestEmail(toEmail: string, studentName: string, parentName: string) {
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: toEmail,
    subject: 'Parent Link Request — Learn2Drive Academy',
    html: `
      <div style="font-family: Arial, sans-serif; background: #f4f7fb; padding: 40px 0;">
        <table width="520" align="center" style="background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08);">
          <tr><td style="background: #1e3a5f; padding: 32px 40px; text-align: center;"><h1 style="color: #fff; margin: 0; font-size: 22px;">🚗 Learn2Drive Academy</h1></td></tr>
          <tr><td style="padding: 40px;">
            <h2 style="color: #1e3a5f; margin: 0 0 16px;">Hi ${studentName},</h2>
            <p style="color: #475569; line-height: 1.6;"><strong>${parentName}</strong> has sent you a parent link request. They would like to link their account as your parent to monitor your learning progress and assign courses to you.</p>
            <p style="color: #475569; line-height: 1.6;">Please log in to your student dashboard and approve or decline this request under the notifications section.</p>
            <div style="text-align: center; margin: 32px 0;"><a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/login" style="background: #c83d18; color: #fff; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: bold;">Go to Dashboard</a></div>
            <p style="color: #94a3b8; font-size: 12px;">If you don't recognize this person, you can safely ignore this email.</p>
          </td></tr>
        </table>
      </div>
    `,
  };
  await transporter.sendMail(mailOptions);
}

export async function sendChildLinkedConfirmationEmail(toEmail: string, parentName: string, studentName: string) {
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: toEmail,
    subject: 'Child Linked Successfully — Learn2Drive Academy',
    html: `
      <div style="font-family: Arial, sans-serif; background: #f4f7fb; padding: 40px 0;">
        <table width="520" align="center" style="background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08);">
          <tr><td style="background: #1e3a5f; padding: 32px 40px; text-align: center;"><h1 style="color: #fff; margin: 0; font-size: 22px;">🚗 Learn2Drive Academy</h1></td></tr>
          <tr><td style="padding: 40px;">
            <h2 style="color: #1e3a5f; margin: 0 0 16px;">Hi ${parentName},</h2>
            <p style="color: #475569; line-height: 1.6;"><strong>${studentName}</strong> has approved your link request. Your child is now linked to your account.</p>
            <p style="color: #475569; line-height: 1.6;">You can now assign courses, monitor progress, and manage their learning journey from your parent dashboard.</p>
            <div style="text-align: center; margin: 32px 0;"><a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/parent/dashboard" style="background: #c83d18; color: #fff; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: bold;">Go to Dashboard</a></div>
          </td></tr>
        </table>
      </div>
    `,
  };
  await transporter.sendMail(mailOptions);
}
