const { DatabaseSync } = require('node:sqlite');
const path = require('path');

async function testDemo() {
  const baseUrl = 'http://localhost:3000/api/auth';
  const testEmail = 'janu@example.com';
  const testName = 'Janu';
  const testPassword = 'Password123!';
  const newPassword = 'NewSecurePassword786!';

  console.log('--- 🚀 STARTING FULL AUTH SYSTEM INTEGRATION TEST ---');

  // Check if server is up
  try {
    const ping = await fetch('http://localhost:3000');
    if (!ping.ok) throw new Error();
  } catch (err) {
    console.error('❌ Server is not running on http://localhost:3000. Please start it first.');
    process.exit(1);
  }

  // 1. Clean old user if exists in SQLite db
  const db = new DatabaseSync(path.join(__dirname, 'data', 'app.db'));
  db.exec("DELETE FROM users WHERE email = 'janu@example.com'");
  
  // 2. Register
  console.log(`\n[Step 1] Registering test user: ${testName} (${testEmail})...`);
  const regRes = await fetch(`${baseUrl}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: testName, email: testEmail, password: testPassword })
  });
  const regJson = await regRes.json();
  console.log('Result:', regJson);
  if (!regJson.success) throw new Error('Registration failed');

  // 3. Login with correct password
  console.log(`\n[Step 2] Logging in with correct password (${testPassword})...`);
  const loginRes = await fetch(`${baseUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testEmail, password: testPassword })
  });
  const loginJson = await loginRes.json();
  console.log('Result:', loginJson);
  if (!loginJson.success) throw new Error('Login failed with correct credentials');

  // 4. Login with incorrect password
  console.log(`\n[Step 3] Logging in with incorrect password ('WrongPassword')...`);
  const loginFailRes = await fetch(`${baseUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testEmail, password: 'WrongPassword' })
  });
  const loginFailJson = await loginFailRes.json();
  console.log('Result:', loginFailJson);
  if (loginFailJson.success) throw new Error('Should not have logged in with wrong password');

  // 5. Initiate Forgot Password request
  console.log(`\n[Step 4] Requesting Password Reset OTP for: ${testEmail}...`);
  const resetReq = await fetch(`${baseUrl}/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testEmail })
  });
  const resetJson = await resetReq.json();
  console.log('Result:', resetJson);

  const token = resetJson.token;

  // 6. Retrieve OTP code from SQLite
  console.log('\n[Step 5] Fetching OTP verification code from database...');
  const row = db.prepare('SELECT code FROM reset_codes rc JOIN users u ON rc.user_id = u.id WHERE u.email = ?').get(testEmail);
  const code = row ? row.code : 'NOT_FOUND';
  console.log(`👉 Generated OTP Code is: ${code}`);

  // 7. Verify the code
  console.log(`\n[Step 6] Verifying OTP Code: ${code} with Session Token...`);
  const verifyRes = await fetch(`${baseUrl}/verify-code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, code })
  });
  const verifyJson = await verifyRes.json();
  console.log('Result:', verifyJson);
  if (!verifyJson.success) throw new Error('OTP Verification failed');

  // 8. Complete Reset
  console.log(`\n[Step 7] Resetting password to: ${newPassword}...`);
  const completeRes = await fetch(`${baseUrl}/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, password: newPassword, confirmPassword: newPassword })
  });
  const completeJson = await completeRes.json();
  console.log('Result:', completeJson);
  if (!completeJson.success) throw new Error('Password reset failed');

  // 9. Login with new password (should succeed)
  console.log(`\n[Step 8] Logging in with NEW password (${newPassword})...`);
  const loginNewRes = await fetch(`${baseUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testEmail, password: newPassword })
  });
  const loginNewJson = await loginNewRes.json();
  console.log('Result:', loginNewJson);
  if (!loginNewJson.success) throw new Error('Login failed with new credentials');

  // 10. Login with OLD password (should fail)
  console.log(`\n[Step 9] Logging in with OLD password (${testPassword})...`);
  const loginOldRes = await fetch(`${baseUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testEmail, password: testPassword })
  });
  const loginOldJson = await loginOldRes.json();
  console.log('Result:', loginOldJson);
  if (loginOldJson.success) throw new Error('Should not have logged in with old password');

  console.log('\n✨ ALL AUTH & RESET INTEGRATION TESTS PASSED SUCCESSFULLY! ✨');
}

testDemo();
