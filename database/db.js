/**
 * Database initialization and access layer
 * Uses SQLite via better-sqlite3 for zero-config persistence
 */
const { DatabaseSync } = require('node:sqlite');
const path = require('path');

let db;

/**
 * Initialize the database and create tables if they don't exist
 */
function initDB() {
  const dbPath = path.join(__dirname, '..', 'data', 'app.db');
  db = new DatabaseSync(dbPath);

  // Enable WAL mode for better concurrent performance
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA foreign_keys = ON');

  // Create users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL COLLATE NOCASE,
      password TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Create reset codes table
  db.exec(`
    CREATE TABLE IF NOT EXISTS reset_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      code TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      is_verified INTEGER DEFAULT 0,
      attempts INTEGER DEFAULT 0,
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Create index for faster email lookups
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_reset_codes_token ON reset_codes(token);
  `);

  console.log('  ✅ Database initialized');
  return db;
}

/**
 * Get the database instance
 */
function getDB() {
  if (!db) {
    throw new Error('Database not initialized. Call initDB() first.');
  }
  return db;
}

module.exports = { initDB, getDB };
