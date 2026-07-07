/**
 * Secure Password Reset — Frontend Application
 * Handles multi-step form flow, OTP input, password validation, and API communication
 */

// ═══════════════════════════════════════════════════════════════
//  State Management
// ═══════════════════════════════════════════════════════════════

const state = {
  currentStep: 1,
  token: null,
  email: null,
  expiresIn: 600,
  countdownInterval: null,
};

// ═══════════════════════════════════════════════════════════════
//  DOM References
// ═══════════════════════════════════════════════════════════════

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const elements = {
  // Cards
  loginCard: $('#login-card'),
  forgotCard: $('#forgot-card'),
  registerCard: $('#register-card'),
  dashboardCard: $('#dashboard-card'),

  // Step indicator
  stepIndicator: $('#step-indicator'),

  // Steps
  stepsContainer: $('#steps-container'),
  steps: $$('#forgot-card .step-content'),
  indicatorSteps: $$('.step-indicator .step'),
  indicatorLines: $$('.step-indicator .step-line'),

  // Login Form
  loginForm: $('#login-form'),
  loginEmail: $('#login-email'),
  loginPassword: $('#login-password'),
  loginEmailError: $('#login-email-error'),
  loginPasswordError: $('#login-password-error'),
  loginBtn: $('#login-btn'),
  loginForgotLink: $('#login-forgot-link'),
  goToSignup: $('#go-to-signup'),

  // Step 1 — Email
  emailForm: $('#email-form'),
  resetEmail: $('#reset-email'),
  emailError: $('#email-error'),
  sendCodeBtn: $('#send-code-btn'),

  // Step 2 — OTP Code
  codeForm: $('#code-form'),
  otpInputs: $$('.otp-input'),
  codeError: $('#code-error'),
  verifyBtn: $('#verify-btn'),
  maskedEmail: $('#masked-email'),
  countdownTimer: $('#countdown-timer'),
  timerWrapper: $('#timer-wrapper'),
  resendCode: $('#resend-code'),
  backToEmail: $('#back-to-email'),

  // Step 3 — New Password
  passwordForm: $('#password-form'),
  newPassword: $('#new-password'),
  confirmPassword: $('#confirm-password'),
  confirmError: $('#confirm-error'),
  resetBtn: $('#reset-btn'),
  strengthMeter: $('#strength-meter'),
  strengthFill: $('#strength-fill'),
  strengthText: $('#strength-text'),
  requirements: $('#password-requirements'),

  // Step 4 — Success
  backToLoginBtn: $('#back-to-login-btn'),

  // Navigation
  goToLogin: $('#go-to-login'),

  // Register form
  registerForm: $('#register-form'),
  goToForgot: $('#go-to-forgot'),

  // Dashboard
  logoutBtn: $('#logout-btn'),

  // Toast
  toastContainer: $('#toast-container'),
};

// ═══════════════════════════════════════════════════════════════
//  Toast Notifications
// ═══════════════════════════════════════════════════════════════

function showToast(message, type = 'info', duration = 4000) {
  const icons = {
    success: '✅',
    error: '❌',
    info: 'ℹ️',
  };

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type]}</span>
    <span>${message}</span>
  `;

  elements.toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('exit');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ═══════════════════════════════════════════════════════════════
//  Step Navigation
// ═══════════════════════════════════════════════════════════════

function goToStep(stepNumber) {
  // Animate out current step
  const currentStepEl = $(`#step-${state.currentStep}`);
  currentStepEl.classList.add('exit');

  setTimeout(() => {
    // Hide all steps
    elements.steps.forEach((s) => {
      s.classList.remove('active', 'exit');
    });

    // Show new step
    const newStepEl = $(`#step-${stepNumber}`);
    newStepEl.classList.add('active');

    // Update step indicator
    updateStepIndicator(stepNumber);

    state.currentStep = stepNumber;
  }, 280);
}

function updateStepIndicator(activeStep) {
  elements.indicatorSteps.forEach((step, index) => {
    const stepNum = index + 1;
    step.classList.remove('active', 'completed');

    if (stepNum < activeStep) {
      step.classList.add('completed');
    } else if (stepNum === activeStep) {
      step.classList.add('active');
    }
  });

  elements.indicatorLines.forEach((line, index) => {
    if (index < activeStep - 1) {
      line.classList.add('active');
    } else {
      line.classList.remove('active');
    }
  });
}

// ═══════════════════════════════════════════════════════════════
//  API Helpers
// ═══════════════════════════════════════════════════════════════

async function apiCall(endpoint, data) {
  try {
    const response = await fetch(`/api/auth/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    const result = await response.json();
    return { ok: response.ok, ...result };
  } catch (error) {
    console.error(`API Error (${endpoint}):`, error);
    return { ok: false, success: false, message: 'Network error. Please check your connection.' };
  }
}

function setButtonLoading(btn, loading) {
  if (loading) {
    btn.classList.add('loading');
    btn.disabled = true;
  } else {
    btn.classList.remove('loading');
    btn.disabled = false;
  }
}

// ═══════════════════════════════════════════════════════════════
//  Step 1: Email Form
// ═══════════════════════════════════════════════════════════════

elements.emailForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const email = elements.resetEmail.value.trim();

  // Validate
  if (!email) {
    showInputError(elements.resetEmail, elements.emailError, 'Please enter your email address.');
    return;
  }

  if (!isValidEmail(email)) {
    showInputError(elements.resetEmail, elements.emailError, 'Please enter a valid email address.');
    return;
  }

  clearInputError(elements.resetEmail, elements.emailError);
  setButtonLoading(elements.sendCodeBtn, true);

  // API call
  const result = await apiCall('forgot-password', { email });

  setButtonLoading(elements.sendCodeBtn, false);

  if (result.success) {
    state.token = result.token;
    state.email = email;
    state.expiresIn = result.expiresIn || 600;

    // Update masked email display
    elements.maskedEmail.textContent = result.message.includes('@')
      ? result.message.split('sent to ')[1]
      : email;

    showToast(result.message, 'success');

    // Start countdown
    startCountdown();

    // Move to Step 2
    goToStep(2);

    // Focus first OTP input
    setTimeout(() => elements.otpInputs[0].focus(), 500);
  } else {
    showToast(result.message, 'error');
    if (result.message.toLowerCase().includes('no account')) {
      showInputError(elements.resetEmail, elements.emailError, result.message);
    }
  }
});

// ═══════════════════════════════════════════════════════════════
//  Step 2: OTP Code Input
// ═══════════════════════════════════════════════════════════════

// OTP input handling
elements.otpInputs.forEach((input, index) => {
  // Only allow digits
  input.addEventListener('input', (e) => {
    const value = e.target.value;

    // Filter non-digits
    if (!/^\d$/.test(value)) {
      e.target.value = '';
      return;
    }

    // Add filled class
    input.classList.add('filled');
    input.classList.remove('error');

    // Auto-focus next input
    if (value && index < elements.otpInputs.length - 1) {
      elements.otpInputs[index + 1].focus();
    }

    // Auto-submit when all filled
    if (isOTPComplete()) {
      clearInputError(null, elements.codeError);
    }
  });

  // Handle backspace
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace') {
      if (!input.value && index > 0) {
        elements.otpInputs[index - 1].focus();
        elements.otpInputs[index - 1].value = '';
        elements.otpInputs[index - 1].classList.remove('filled');
      } else {
        input.classList.remove('filled');
      }
    }

    // Handle arrow keys
    if (e.key === 'ArrowLeft' && index > 0) {
      elements.otpInputs[index - 1].focus();
    }
    if (e.key === 'ArrowRight' && index < elements.otpInputs.length - 1) {
      elements.otpInputs[index + 1].focus();
    }
  });

  // Handle paste
  input.addEventListener('paste', (e) => {
    e.preventDefault();
    const pasted = (e.clipboardData || window.clipboardData).getData('text').trim();
    const digits = pasted.replace(/\D/g, '').slice(0, 6);

    if (digits.length > 0) {
      digits.split('').forEach((digit, i) => {
        if (elements.otpInputs[i]) {
          elements.otpInputs[i].value = digit;
          elements.otpInputs[i].classList.add('filled');
        }
      });

      // Focus the next empty input or the last one
      const nextEmpty = Array.from(elements.otpInputs).findIndex((inp) => !inp.value);
      if (nextEmpty !== -1) {
        elements.otpInputs[nextEmpty].focus();
      } else {
        elements.otpInputs[elements.otpInputs.length - 1].focus();
      }
    }
  });

  // Select all on focus
  input.addEventListener('focus', () => {
    input.select();
  });
});

function isOTPComplete() {
  return Array.from(elements.otpInputs).every((inp) => /^\d$/.test(inp.value));
}

function getOTPCode() {
  return Array.from(elements.otpInputs).map((inp) => inp.value).join('');
}

function clearOTP() {
  elements.otpInputs.forEach((inp) => {
    inp.value = '';
    inp.classList.remove('filled', 'error', 'success');
  });
}

// Verify code form
elements.codeForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  if (!isOTPComplete()) {
    showInputError(null, elements.codeError, 'Please enter the complete 6-digit code.');
    elements.otpInputs.forEach((inp) => {
      if (!inp.value) inp.classList.add('error');
    });
    return;
  }

  const code = getOTPCode();
  clearInputError(null, elements.codeError);
  setButtonLoading(elements.verifyBtn, true);

  const result = await apiCall('verify-code', { token: state.token, code });

  setButtonLoading(elements.verifyBtn, false);

  if (result.success) {
    // Success animation on OTP inputs
    elements.otpInputs.forEach((inp, i) => {
      setTimeout(() => inp.classList.add('success'), i * 80);
    });

    showToast('Code verified successfully!', 'success');
    stopCountdown();

    // Move to Step 3
    setTimeout(() => goToStep(3), 600);
    setTimeout(() => elements.newPassword.focus(), 900);
  } else {
    showToast(result.message, 'error');
    showInputError(null, elements.codeError, result.message);
    elements.otpInputs.forEach((inp) => inp.classList.add('error'));

    // Clear after shake
    setTimeout(() => {
      clearOTP();
      elements.otpInputs[0].focus();
    }, 600);
  }
});

// Resend code
elements.resendCode.addEventListener('click', async (e) => {
  e.preventDefault();

  const result = await apiCall('forgot-password', { email: state.email });

  if (result.success) {
    state.token = result.token;
    state.expiresIn = result.expiresIn || 600;
    startCountdown();
    clearOTP();
    elements.otpInputs[0].focus();
    showToast('New verification code sent!', 'success');
  } else {
    showToast(result.message, 'error');
  }
});

// Back to email
elements.backToEmail.addEventListener('click', (e) => {
  e.preventDefault();
  stopCountdown();
  clearOTP();
  goToStep(1);
});

// ═══════════════════════════════════════════════════════════════
//  Countdown Timer
// ═══════════════════════════════════════════════════════════════

function startCountdown() {
  stopCountdown();

  let remaining = state.expiresIn;
  elements.timerWrapper.classList.remove('expired');
  updateTimerDisplay(remaining);

  state.countdownInterval = setInterval(() => {
    remaining--;
    updateTimerDisplay(remaining);

    if (remaining <= 0) {
      stopCountdown();
      elements.timerWrapper.classList.add('expired');
      elements.countdownTimer.textContent = 'Expired';
      showToast('Verification code has expired. Please request a new one.', 'error');
    }
  }, 1000);
}

function stopCountdown() {
  if (state.countdownInterval) {
    clearInterval(state.countdownInterval);
    state.countdownInterval = null;
  }
}

function updateTimerDisplay(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  elements.countdownTimer.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
}

// ═══════════════════════════════════════════════════════════════
//  Step 3: Password Form
// ═══════════════════════════════════════════════════════════════

// Password strength checker
elements.newPassword.addEventListener('input', () => {
  const password = elements.newPassword.value;

  if (password.length > 0) {
    elements.strengthMeter.classList.add('visible');
    elements.requirements.classList.add('visible');
  } else {
    elements.strengthMeter.classList.remove('visible');
    elements.requirements.classList.remove('visible');
  }

  updatePasswordStrength(password);
  updateRequirements(password);
  validateConfirmPassword();
});

elements.confirmPassword.addEventListener('input', validateConfirmPassword);

function updatePasswordStrength(password) {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[a-z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) score++;

  const levels = ['', 'weak', 'fair', 'good', 'good', 'strong'];
  const labels = ['', 'Weak', 'Fair', 'Good', 'Good', 'Strong'];
  const level = levels[score] || '';
  const label = labels[score] || '';

  elements.strengthFill.className = `strength-fill ${level}`;
  elements.strengthText.className = `strength-text ${level}`;
  elements.strengthText.textContent = label;
}

function updateRequirements(password) {
  const checks = {
    'req-length': password.length >= 8,
    'req-upper': /[A-Z]/.test(password),
    'req-lower': /[a-z]/.test(password),
    'req-number': /\d/.test(password),
    'req-special': /[!@#$%^&*(),.?":{}|<>]/.test(password),
  };

  Object.entries(checks).forEach(([id, met]) => {
    const li = document.getElementById(id);
    if (met) {
      li.classList.add('met');
      li.querySelector('.req-icon').textContent = '✓';
    } else {
      li.classList.remove('met');
      li.querySelector('.req-icon').textContent = '○';
    }
  });
}

function validateConfirmPassword() {
  const password = elements.newPassword.value;
  const confirm = elements.confirmPassword.value;

  if (confirm && password !== confirm) {
    showInputError(elements.confirmPassword, elements.confirmError, 'Passwords do not match.');
  } else {
    clearInputError(elements.confirmPassword, elements.confirmError);
  }
}

// Password form submit
elements.passwordForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const password = elements.newPassword.value;
  const confirmPassword = elements.confirmPassword.value;

  // Validate
  if (password.length < 8) {
    showToast('Password must be at least 8 characters.', 'error');
    return;
  }

  if (!(/[A-Z]/.test(password) && /[a-z]/.test(password) && /\d/.test(password))) {
    showToast('Password must contain uppercase, lowercase, and a number.', 'error');
    return;
  }

  if (password !== confirmPassword) {
    showInputError(elements.confirmPassword, elements.confirmError, 'Passwords do not match.');
    return;
  }

  setButtonLoading(elements.resetBtn, true);

  const result = await apiCall('reset-password', {
    token: state.token,
    password,
    confirmPassword,
  });

  setButtonLoading(elements.resetBtn, false);

  if (result.success) {
    showToast('Password reset successfully!', 'success');
    goToStep(4);
  } else {
    showToast(result.message, 'error');
  }
});

// ═══════════════════════════════════════════════════════════════
//  Toggle Password Visibility
// ═══════════════════════════════════════════════════════════════

$$('.toggle-password').forEach((btn) => {
  btn.addEventListener('click', () => {
    const targetId = btn.dataset.target;
    const input = document.getElementById(targetId);
    const eyeOpen = btn.querySelector('.eye-open');
    const eyeClosed = btn.querySelector('.eye-closed');

    if (input.type === 'password') {
      input.type = 'text';
      eyeOpen.style.display = 'none';
      eyeClosed.style.display = 'block';
    } else {
      input.type = 'password';
      eyeOpen.style.display = 'block';
      eyeClosed.style.display = 'none';
    }
  });
});

// ═══════════════════════════════════════════════════════════════
//  Card Switching & Navigation
// ═══════════════════════════════════════════════════════════════

function showCard(cardEl) {
  const cards = [elements.loginCard, elements.forgotCard, elements.registerCard, elements.dashboardCard];
  
  // Hide all cards
  cards.forEach(card => {
    if (card) card.classList.add('hidden');
  });

  // Show selected card
  if (cardEl) {
    cardEl.classList.remove('hidden');
    cardEl.style.animation = 'cardEntrance 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275) both';
  }
}

// Navigation links configuration
if (elements.goToSignup) {
  elements.goToSignup.addEventListener('click', (e) => {
    e.preventDefault();
    showCard(elements.registerCard);
  });
}

if (elements.goToLogin) {
  elements.goToLogin.addEventListener('click', (e) => {
    e.preventDefault();
    resetEverything();
    showCard(elements.loginCard);
  });
}

const regToLogin = $('#register-to-login');
if (regToLogin) {
  regToLogin.addEventListener('click', (e) => {
    e.preventDefault();
    showCard(elements.loginCard);
  });
}

if (elements.loginForgotLink) {
  elements.loginForgotLink.addEventListener('click', (e) => {
    e.preventDefault();
    showCard(elements.forgotCard);
  });
}

if (elements.logoutBtn) {
  elements.logoutBtn.addEventListener('click', (e) => {
    e.preventDefault();
    showToast('Signed out successfully.', 'info');
    showCard(elements.loginCard);
  });
}

if (elements.backToLoginBtn) {
  elements.backToLoginBtn.addEventListener('click', (e) => {
    e.preventDefault();
    resetEverything();
    showCard(elements.loginCard);
  });
}

// ═══════════════════════════════════════════════════════════════
//  Login Form
// ═══════════════════════════════════════════════════════════════

if (elements.loginForm) {
  elements.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const email = elements.loginEmail.value.trim();
    const password = elements.loginPassword.value;

    let hasError = false;

    if (!email) {
      showInputError(elements.loginEmail, elements.loginEmailError, 'Please enter your email address.');
      hasError = true;
    } else if (!isValidEmail(email)) {
      showInputError(elements.loginEmail, elements.loginEmailError, 'Please enter a valid email address.');
      hasError = true;
    } else {
      clearInputError(elements.loginEmail, elements.loginEmailError);
    }

    if (!password) {
      showInputError(elements.loginPassword, elements.loginPasswordError, 'Please enter your password.');
      hasError = true;
    } else {
      clearInputError(elements.loginPassword, elements.loginPasswordError);
    }

    if (hasError) return;

    setButtonLoading(elements.loginBtn, true);

    const result = await apiCall('login', { email, password });

    setButtonLoading(elements.loginBtn, false);

    if (result.success) {
      showToast('Logged in successfully!', 'success');
      elements.loginForm.reset();
      
      // Update Dashboard Info
      $('#user-display-name').textContent = result.user.name;
      $('#db-user-name').textContent = result.user.name;
      $('#db-user-email').textContent = result.user.email;
      const initialsEl = $('#user-initials');
      if (initialsEl) {
        initialsEl.textContent = result.user.name.charAt(0).toUpperCase();
      }

      showCard(elements.dashboardCard);
    } else {
      showToast(result.message, 'error');
      if (result.message.toLowerCase().includes('password')) {
        showInputError(elements.loginPassword, elements.loginPasswordError, result.message);
      } else {
        showInputError(elements.loginEmail, elements.loginEmailError, result.message);
      }
    }
  });

  elements.loginEmail.addEventListener('input', () => {
    clearInputError(elements.loginEmail, elements.loginEmailError);
  });

  elements.loginPassword.addEventListener('input', () => {
    clearInputError(elements.loginPassword, elements.loginPasswordError);
  });
}

// ═══════════════════════════════════════════════════════════════
//  Register Form
// ═══════════════════════════════════════════════════════════════

elements.registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const name = $('#reg-name').value.trim();
  const email = $('#reg-email').value.trim();
  const password = $('#reg-password').value;

  if (!name || !email || !password) {
    showToast('Please fill in all fields.', 'error');
    return;
  }

  if (!isValidEmail(email)) {
    showToast('Please enter a valid email address.', 'error');
    return;
  }

  if (password.length < 8) {
    showToast('Password must be at least 8 characters.', 'error');
    return;
  }

  const btn = $('#register-btn');
  setButtonLoading(btn, true);

  const result = await apiCall('register', { name, email, password });

  setButtonLoading(btn, false);

  if (result.success) {
    showToast(result.message, 'success');
    elements.registerForm.reset();
    
    // Switch to Login Card after registration
    setTimeout(() => showCard(elements.loginCard), 1500);
  } else {
    showToast(result.message, 'error');
  }
});

// ═══════════════════════════════════════════════════════════════
//  Validation Helpers
// ═══════════════════════════════════════════════════════════════

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function showInputError(inputEl, errorEl, message) {
  if (inputEl) inputEl.classList.add('error');
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.classList.add('visible');
  }
}

function clearInputError(inputEl, errorEl) {
  if (inputEl) inputEl.classList.remove('error');
  if (errorEl) {
    errorEl.textContent = '';
    errorEl.classList.remove('visible');
  }
}

// Clear error on input
elements.resetEmail.addEventListener('input', () => {
  clearInputError(elements.resetEmail, elements.emailError);
});

// ═══════════════════════════════════════════════════════════════
//  Reset Everything
// ═══════════════════════════════════════════════════════════════

function resetEverything() {
  state.currentStep = 1;
  state.token = null;
  state.email = null;
  stopCountdown();

  // Reset forms
  elements.emailForm.reset();
  elements.passwordForm.reset();
  if (elements.loginForm) elements.loginForm.reset();
  clearOTP();

  // Clear errors
  clearInputError(elements.resetEmail, elements.emailError);
  clearInputError(null, elements.codeError);
  clearInputError(elements.confirmPassword, elements.confirmError);

  // Reset strength meter
  elements.strengthMeter.classList.remove('visible');
  elements.requirements.classList.remove('visible');

  // Reset steps
  elements.steps.forEach((s) => s.classList.remove('active', 'exit'));
  $('#step-1').classList.add('active');
  updateStepIndicator(1);
}

// ═══════════════════════════════════════════════════════════════
//  Theme Toggling Logic
// ═══════════════════════════════════════════════════════════════

const themeToggleBtn = $('#theme-toggle');
if (themeToggleBtn) {
  const sunIcon = themeToggleBtn.querySelector('.sun-icon');
  const moonIcon = themeToggleBtn.querySelector('.moon-icon');

  // Check saved theme or default to dark
  const savedTheme = localStorage.getItem('theme') || 'dark';

  if (savedTheme === 'light') {
    document.body.classList.add('light-theme');
    if (sunIcon) sunIcon.style.display = 'none';
    if (moonIcon) moonIcon.style.display = 'block';
  } else {
    document.body.classList.remove('light-theme');
    if (sunIcon) sunIcon.style.display = 'block';
    if (moonIcon) moonIcon.style.display = 'none';
  }

  themeToggleBtn.addEventListener('click', () => {
    const isLight = document.body.classList.toggle('light-theme');
    if (isLight) {
      localStorage.setItem('theme', 'light');
      if (sunIcon) sunIcon.style.display = 'none';
      if (moonIcon) moonIcon.style.display = 'block';
      showToast('Switched to Light Mode', 'info', 2000);
    } else {
      localStorage.setItem('theme', 'dark');
      if (sunIcon) sunIcon.style.display = 'block';
      if (moonIcon) moonIcon.style.display = 'none';
      showToast('Switched to Dark Mode', 'info', 2000);
    }
  });
}

// ═══════════════════════════════════════════════════════════════
//  Initialize
// ═══════════════════════════════════════════════════════════════

console.log('🔐 Secure Password Reset System — Ready');
