/**
 * Authentication Routes
 * Handles: register, forgot-password, verify-code, reset-password
 */
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const { getDB } = require('../database/db');
const { sendResetEmail } = require('../utils/mailer');

// ─── Rate Limiters ────────────────────────────────────────────────

const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many reset requests. Please try again after 15 minutes.' },
});

const verifyCodeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many verification attempts. Please try again later.' },
});

// ─── Helper: Validate Email Format ────────────────────────────────

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ─── POST /api/auth/register ──────────────────────────────────────
// Register a new user account (for testing the flow)

router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Validation
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are all required.',
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.',
      });
    }

    if (name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Name must be at least 2 characters.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long.',
      });
    }

    const db = getDB();

    // Check if email already exists
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase().trim());
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }

    // Hash password with strong salt rounds
    const hashedPassword = await bcrypt.hash(password, 12);

    // Insert user
    const result = db.prepare(
      'INSERT INTO users (name, email, password) VALUES (?, ?, ?)'
    ).run(name.trim(), email.toLowerCase().trim(), hashedPassword);

    console.log(`  ✅ New user registered: ${email} (ID: ${result.lastInsertRowid})`);

    res.status(201).json({
      success: true,
      message: 'Account created successfully! You can now sign in.',
    });
  } catch (error) {
    console.error('  ❌ Registration error:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
});

// ─── POST /api/auth/login ─────────────────────────────────────────
// Authenticate user credentials

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const db = getDB();

    // Find user
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim());
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    // Verify password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    console.log(`  🔑 User logged in: ${user.email} (ID: ${user.id})`);

    res.json({
      success: true,
      message: 'Login successful!',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error('  ❌ Login error:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
});

// ─── POST /api/auth/forgot-password ───────────────────────────────
// Send 6-digit reset code to user's email

router.post('/forgot-password', forgotPasswordLimiter, async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email address is required.',
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.',
      });
    }

    const db = getDB();

    // Find user by email
    const user = db.prepare(
      'SELECT id, name, email FROM users WHERE email = ?'
    ).get(email.toLowerCase().trim());

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No account found with this email address.',
      });
    }

    // Generate cryptographically secure 6-digit code
    const code = crypto.randomInt(100000, 999999).toString();

    // Generate unique session token
    const token = crypto.randomBytes(32).toString('hex');

    // Code expires in 10 minutes
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    // Invalidate any existing reset codes for this user
    db.prepare('DELETE FROM reset_codes WHERE user_id = ?').run(user.id);

    // Store new reset code
    db.prepare(
      'INSERT INTO reset_codes (user_id, code, token, expires_at) VALUES (?, ?, ?, ?)'
    ).run(user.id, code, token, expiresAt);

    // Send the email
    await sendResetEmail(user.email, user.name, code);

    // Mask email for privacy in response
    const [localPart, domain] = user.email.split('@');
    const maskedEmail = localPart.charAt(0) +
      '*'.repeat(Math.max(localPart.length - 2, 1)) +
      localPart.charAt(localPart.length - 1) +
      '@' + domain;

    res.json({
      success: true,
      message: `Verification code sent to ${maskedEmail}`,
      token: token,
      expiresIn: 600, // 10 minutes in seconds
    });
  } catch (error) {
    console.error('  ❌ Forgot password error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send reset email. Please try again.',
    });
  }
});

// ─── POST /api/auth/verify-code ───────────────────────────────────
// Verify the 6-digit code

router.post('/verify-code', verifyCodeLimiter, async (req, res) => {
  try {
    const { token, code } = req.body;

    if (!token || !code) {
      return res.status(400).json({
        success: false,
        message: 'Verification code is required.',
      });
    }

    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({
        success: false,
        message: 'Code must be a 6-digit number.',
      });
    }

    const db = getDB();

    // Find the reset code record
    const resetRecord = db.prepare(
      'SELECT * FROM reset_codes WHERE token = ?'
    ).get(token);

    if (!resetRecord) {
      return res.status(400).json({
        success: false,
        message: 'Invalid reset session. Please request a new code.',
      });
    }

    // Check expiry
    if (new Date(resetRecord.expires_at) < new Date()) {
      db.prepare('DELETE FROM reset_codes WHERE id = ?').run(resetRecord.id);
      return res.status(400).json({
        success: false,
        message: 'Verification code has expired. Please request a new one.',
      });
    }

    // Check max attempts (prevent brute force)
    if (resetRecord.attempts >= 5) {
      db.prepare('DELETE FROM reset_codes WHERE id = ?').run(resetRecord.id);
      return res.status(429).json({
        success: false,
        message: 'Too many incorrect attempts. Please request a new code.',
      });
    }

    // Verify the code
    if (resetRecord.code !== code) {
      // Increment attempt counter
      db.prepare(
        'UPDATE reset_codes SET attempts = attempts + 1 WHERE id = ?'
      ).run(resetRecord.id);

      const remaining = 5 - (resetRecord.attempts + 1);
      return res.status(400).json({
        success: false,
        message: `Invalid code. ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining.`,
      });
    }

    // Mark as verified
    db.prepare(
      'UPDATE reset_codes SET is_verified = 1 WHERE id = ?'
    ).run(resetRecord.id);

    res.json({
      success: true,
      message: 'Code verified successfully!',
    });
  } catch (error) {
    console.error('  ❌ Verify code error:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
});

// ─── POST /api/auth/reset-password ────────────────────────────────
// Reset the password after verification

router.post('/reset-password', async (req, res) => {
  try {
    const { token, password, confirmPassword } = req.body;

    // Validation
    if (!token || !password || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long.',
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Passwords do not match.',
      });
    }

    // Check password strength
    const hasUpper = /[A-Z]/.test(password);
    const hasLower = /[a-z]/.test(password);
    const hasNumber = /\d/.test(password);
    const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);

    if (!(hasUpper && hasLower && hasNumber)) {
      return res.status(400).json({
        success: false,
        message: 'Password must contain uppercase, lowercase, and a number.',
      });
    }

    const db = getDB();

    // Find verified reset record
    const resetRecord = db.prepare(
      'SELECT * FROM reset_codes WHERE token = ? AND is_verified = 1'
    ).get(token);

    if (!resetRecord) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or unverified reset session. Please start over.',
      });
    }

    // Check expiry (give extra 5 minutes after verification for typing)
    const expiryWithGrace = new Date(new Date(resetRecord.expires_at).getTime() + 5 * 60 * 1000);
    if (expiryWithGrace < new Date()) {
      db.prepare('DELETE FROM reset_codes WHERE id = ?').run(resetRecord.id);
      return res.status(400).json({
        success: false,
        message: 'Reset session has expired. Please start over.',
      });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Update password
    db.prepare(
      'UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).run(hashedPassword, resetRecord.user_id);

    // Delete all reset codes for this user
    db.prepare('DELETE FROM reset_codes WHERE user_id = ?').run(resetRecord.user_id);

    console.log(`  ✅ Password reset for user ID: ${resetRecord.user_id}`);

    res.json({
      success: true,
      message: 'Password has been reset successfully!',
    });
  } catch (error) {
    console.error('  ❌ Reset password error:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
});

module.exports = router;
