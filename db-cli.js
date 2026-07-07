/**
 * Database Inspector CLI
 * Run: node db-cli.js
 */
const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'app.db');
let db;

try {
  db = new DatabaseSync(dbPath);
} catch (err) {
  console.error('❌ Failed to open database file:', err.message);
  process.exit(1);
}

function showUsers() {
  console.log('\n👥 REGISTERED USERS:');
  console.log('=' .repeat(80));
  const users = db.prepare('SELECT id, name, email, created_at FROM users').all();
  if (users.length === 0) {
    console.log('   No users found.');
  } else {
    console.table(users);
  }
}

function showResetCodes() {
  console.log('\n🔑 ACTIVE PASSWORD RESET CODES / SESSIONS:');
  console.log('=' .repeat(80));
  const codes = db.prepare(`
    SELECT 
      rc.id, 
      u.email AS user_email, 
      rc.code, 
      rc.is_verified, 
      rc.attempts, 
      rc.expires_at 
    FROM reset_codes rc 
    JOIN users u ON rc.user_id = u.id
  `).all();
  
  if (codes.length === 0) {
    console.log('   No active reset codes in database.');
  } else {
    // Map is_verified to boolean for better reading in table
    const formatted = codes.map(c => ({
      ...c,
      is_verified: c.is_verified === 1 ? 'Yes ✅' : 'No ❌'
    }));
    console.table(formatted);
  }
}

console.log('🔐 --- SECURE PASSWORD RESET DATABASE INSPECTOR ---');
showUsers();
showResetCodes();
console.log('');
