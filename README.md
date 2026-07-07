# 🔐 Secure Password Reset System

A production-ready, highly secure **Password Reset System** implementing OTP (One-Time Password) email verification, secure session-based state verification, rate limiting, and an SQLite backend. Designed with premium dark-mode glassmorphism styling, clean architecture, and modern security practices.

---

## 🚀 Key Features

* **🔑 Cryptographically Secure OTP**: Verification codes are generated using cryptographically strong pseudo-random numbers via Node's native `crypto.randomInt()`.
* **🛡️ Session-Based Verification**: Employs a unique 32-byte cryptographic session token. The password reset API is strictly locked behind a verified token state, preventing unauthorized direct requests.
* **🛑 Rate Limiting & Brute-Force Protection**: Includes configurable endpoint rate-limiting using `express-rate-limit` to prevent brute-force attacks on OTP entries (max 5 attempts, then code is invalidated) and password reset requests.
* **🔒 Professional Hashing**: Passwords are securely salted and hashed using `bcryptjs` with a work factor of `12`.
* **🚫 SQL Injection Mitigation**: Database operations are built using parameterized queries and prepared statements via SQLite.
* **📦 Lightweight & Modern Database**: Utilizes Node 22’s built-in `node:sqlite` API, removing the need for heavy external database dependencies.
* **📧 Fallback Development Mode**: Automatically detects missing SMTP credentials and prints the verification OTP code directly to the server terminal. **No SMTP setup required for local evaluation!**
* **🎨 Premium Frontend**: Responsive modern UI built with vanilla HTML, CSS, and JS. Featuring animated gradient backgrounds, glassmorphism, toast alerts, password strength analyzer, and seamless step-by-step state animations.

---

## 🛠️ Tech Stack

* **Backend**: Node.js (v22+ recommended), Express, SQLite (`node:sqlite`)
* **Security & Auth**: `bcryptjs`, `express-rate-limit`, `helmet`, `cors`, `crypto`
* **Emailing**: `nodemailer`
* **Frontend**: HTML5, CSS3 (Custom Variables, CSS Keyframes, CSS Grid/Flexbox), Javascript (Vanilla ES6)

---

## 📁 Project Structure

```
├── data/                    # SQLite database storage (Generated at runtime)
├── database/
│   └── db.js                # Database connection, schemas, and indexing setup
├── routes/
│   └── auth.js              # Authentication and reset API routes (Rate-limiters here)
├── public/                  # Frontend static files
│   ├── css/
│   │   └── style.css        # Premium dark glassmorphism styling
│   ├── js/
│   │   └── app.js           # Client-side validation, UI flows, and API requests
│   └── index.html           # Main SPA layout
├── utils/
│   └── mailer.js            # Email generator (Beautiful HTML template) & sender
├── .env.example             # Template for configuration variables
├── db-cli.js                # Command-line database inspector utility
├── demo.js                  # Automated End-to-End API Integration test script
├── server.js                # Application entry point
└── package.json             # NPM dependencies & running scripts
```

---

## ⚙️ Installation & Running

### 1. Prerequisites
Ensure you have **Node.js (v22.x or higher)** installed to use the native `node:sqlite` module.

### 2. Clone and Install Dependencies
```bash
# Install NPM packages
npm install
```

### 3. Environment Setup
Copy the `.env.example` file to create a `.env` file:
```bash
cp .env.example .env
```
*By default, the server will run in **Developer Mock Mode**. In this mode, no emails will be sent out, and the OTP code will be output directly in the console where the server is running.*

*(Optional)* To test real emails, update the `.env` variables with your SMTP host credentials (e.g. Gmail App Passwords).

### 4. Run the Application
Start the development server using:
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## 🧪 Testing and Inspection Tools

This repository comes with two utility scripts to demonstrate test coverage and database integrity:

### 1. Automated Integration Tests (`demo.js`)
With the server running (`npm run dev`), open another terminal window and run:
```bash
node demo.js
```
This script executes a full end-to-end integration test of the system:
1. Deletes existing test users.
2. Registers a new test user (`janu@example.com`).
3. Attempts to log in with correct/incorrect credentials.
4. Triggers a forgot password request to fetch a session token.
5. Inspects the SQLite database directly to grab the OTP code.
6. Verifies the code and resets the password.
7. Validates login behavior under the new password.

### 2. Database Inspector CLI (`db-cli.js`)
You can view the active users and reset sessions in real-time. Run:
```bash
node db-cli.js
```

---

## 🛡️ Security Implementations to Highlight

If evaluated by an interviewer, make sure to highlight:
1. **Reset Session Isolation**: The client cannot request password changes using just the email; they must verify the OTP to flip `is_verified` inside the DB. The reset endpoint then checks if that session token has been successfully verified.
2. **Brute Force Protection**: The `reset_codes` table tracks verification `attempts`. If an attacker tries to guess the OTP 5 times, the record is immediately wiped.
3. **Database Security**: Indexed email lookups on the `users` table for $O(1)$ lookups, foreign key constraints cascading on deletion, and parameterized queries across all SQL calls.

