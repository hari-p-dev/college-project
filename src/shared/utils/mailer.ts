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
export async function sendVendorApprovalEmail(toEmail: string, adminName: string, vendorName: string) {
  const mailOptions = {
    from: `"Learn2Drive Academy" <${env.SMTP_USER}>`,
    to: toEmail,
    subject: 'Your School Account is Approved!',
    html: `
      <h2>Congratulations ${adminName}!</h2>
      <p>Your school, <strong>${vendorName}</strong>, has been approved on Learn2Drive Academy.</p>
      <p>You can now log in and start managing your courses and students.</p>
      <p><a href="http://localhost:3000/login">Login to Dashboard</a></p>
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
    subject: 'Update Regarding Your School Registration',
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
