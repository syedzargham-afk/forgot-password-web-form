/**
 * Email utility using Nodemailer
 * Sends beautifully formatted password reset emails
 */
const nodemailer = require('nodemailer');

/**
 * Create reusable transporter
 * Supports Gmail, Outlook, or any SMTP service
 */
function createTransporter() {
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
    tls: {
      rejectUnauthorized: false,
    },
  });
}

/**
 * Generate a beautiful HTML email template for the reset code
 */
function generateEmailHTML(name, code) {
  const digits = code.split('');

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Password Reset Code</title>
</head>
<body style="margin:0;padding:0;background-color:#0a0a1a;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0a1a;padding:40px 20px;">
    <tr>
      <td align="center">
        <table role="presentation" width="520" cellpadding="0" cellspacing="0" style="background:linear-gradient(145deg,#13132b,#1e1e3f);border-radius:20px;overflow:hidden;border:1px solid rgba(102,126,234,0.2);box-shadow:0 24px 80px rgba(0,0,0,0.6);">

          <!-- Header with gradient -->
          <tr>
            <td style="background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);padding:40px 40px 30px;text-align:center;">
              <div style="width:70px;height:70px;background:rgba(255,255,255,0.2);border-radius:50%;display:inline-block;line-height:70px;font-size:32px;margin-bottom:16px;">🔐</div>
              <h1 style="color:#ffffff;font-size:26px;font-weight:700;margin:0;letter-spacing:-0.5px;">Password Reset</h1>
              <p style="color:rgba(255,255,255,0.8);font-size:14px;margin:8px 0 0;">Secure verification code</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:36px 40px 20px;">
              <p style="color:#e4e4f0;font-size:16px;line-height:1.6;margin:0 0 8px;">Hello <strong style="color:#667eea;">${name}</strong>,</p>
              <p style="color:#9999b8;font-size:14px;line-height:1.7;margin:0 0 32px;">We received a request to reset your password. Enter the following verification code to proceed:</p>

              <!-- Code Display -->
              <div style="background:rgba(102,126,234,0.08);border:2px solid rgba(102,126,234,0.25);border-radius:16px;padding:28px 20px;text-align:center;margin:0 0 28px;">
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;">
                  <tr>
                    ${digits.map(d => `
                    <td style="padding:0 5px;">
                      <div style="width:48px;height:56px;background:rgba(102,126,234,0.12);border:2px solid rgba(102,126,234,0.3);border-radius:10px;font-size:28px;font-weight:800;color:#667eea;font-family:'Courier New',monospace;line-height:56px;text-align:center;">${d}</div>
                    </td>
                    `).join('')}
                  </tr>
                </table>
              </div>

              <!-- Timer Warning -->
              <div style="background:rgba(255,159,67,0.08);border-left:3px solid #ff9f43;border-radius:0 8px 8px 0;padding:14px 18px;margin:0 0 28px;">
                <p style="color:#ff9f43;font-size:13px;font-weight:600;margin:0;">⏰ This code expires in 10 minutes</p>
              </div>

              <p style="color:#666680;font-size:13px;line-height:1.6;margin:0;">If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.</p>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding:0 40px;">
              <div style="height:1px;background:linear-gradient(to right,transparent,rgba(102,126,234,0.2),transparent);"></div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 40px 32px;text-align:center;">
              <p style="color:#44445e;font-size:12px;margin:0 0 4px;">🔒 Secure Password Reset System</p>
              <p style="color:#33334e;font-size:11px;margin:0;">This is an automated email. Please do not reply.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

/**
 * Send password reset email with the 6-digit code
 */
async function sendResetEmail(to, name, code) {
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;

  if (!user || !pass || user.includes('your-email') || pass.includes('your-app-password')) {
    console.log('\n  ⚠️  [DEV MODE] Email credentials not configured or using placeholders.');
    console.log('  ┌──────────────────────────────────────────────────┐');
    console.log(`  │   📧 Verification Code: ${code}                           │`);
    console.log(`  │   To: ${to.padEnd(46)} │`);
    console.log('  └──────────────────────────────────────────────────┘\n');
    return { messageId: 'mock-dev-message-id' };
  }

  const transporter = createTransporter();

  const mailOptions = {
    from: process.env.EMAIL_FROM || `"Password Reset" <${user}>`,
    to,
    subject: `🔐 Your Password Reset Code: ${code}`,
    text: `Hello ${name},\n\nYour password reset code is: ${code}\n\nThis code expires in 10 minutes.\n\nIf you didn't request this, please ignore this email.`,
    html: generateEmailHTML(name, code),
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`  📧 Reset email sent to ${to} (Message ID: ${info.messageId})`);
    return info;
  } catch (error) {
    console.error('  ❌ Failed to send email:', error.message);
    throw error;
  }
}

module.exports = { sendResetEmail };
