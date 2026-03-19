/**
 * Authentication routes.
 * Simple password-based auth with JWT tokens.
 * On first run, user creates an account. After that, login required.
 */

import { Router } from 'express';
import { getDb } from '../db/schema.js';
import crypto from 'crypto';

const router = Router();
const TOKEN_EXPIRY = 7 * 24 * 60 * 60 * 1000; // 7 days

// Simple token-based auth (no external JWT dependency)
function createToken(userId) {
  const payload = {
    userId,
    exp: Date.now() + TOKEN_EXPIRY,
    nonce: crypto.randomBytes(16).toString('hex'),
  };
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const secret = getOrCreateSecret();
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  try {
    const [data, sig] = token.split('.');
    const secret = getOrCreateSecret();
    const expectedSig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
    if (sig !== expectedSig) return null;

    const payload = JSON.parse(Buffer.from(data, 'base64url').toString());
    if (payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

function getOrCreateSecret() {
  const db = getDb();
  const row = db.prepare("SELECT value FROM settings WHERE key = 'auth_secret'").get();
  if (row) return row.value;

  const secret = crypto.randomBytes(32).toString('hex');
  db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('auth_secret', ?)").run(secret);
  return secret;
}

function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
}

// GET /api/auth/status — Check if setup is complete and if user is logged in
router.get('/status', (req, res) => {
  const db = getDb();
  const user = db.prepare("SELECT value FROM settings WHERE key = 'auth_user'").get();
  const isSetup = !!user;

  // Check if current request has valid token
  const authHeader = req.headers.authorization;
  let isLoggedIn = false;
  if (authHeader?.startsWith('Bearer ')) {
    const payload = verifyToken(authHeader.slice(7));
    isLoggedIn = !!payload;
  }

  res.json({ isSetup, isLoggedIn });
});

// POST /api/auth/setup — Create initial account (only works if no account exists)
router.post('/setup', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: true, message: 'Username and password are required' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: true, message: 'Password must be at least 6 characters' });
  }

  const db = getDb();
  const existing = db.prepare("SELECT value FROM settings WHERE key = 'auth_user'").get();
  if (existing) {
    return res.status(400).json({ error: true, message: 'Account already exists. Use login instead.' });
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hashed = hashPassword(password, salt);

  const userData = JSON.stringify({ username, password: hashed, salt });
  db.prepare("INSERT INTO settings (key, value) VALUES ('auth_user', ?)").run(userData);

  const token = createToken(username);
  res.json({ success: true, token, username });
});

// POST /api/auth/login — Login with credentials
router.post('/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: true, message: 'Username and password are required' });
  }

  const db = getDb();
  const row = db.prepare("SELECT value FROM settings WHERE key = 'auth_user'").get();
  if (!row) {
    return res.status(400).json({ error: true, message: 'No account exists. Please set up first.' });
  }

  const user = JSON.parse(row.value);
  const hashed = hashPassword(password, user.salt);

  if (user.username !== username || user.password !== hashed) {
    return res.status(401).json({ error: true, message: 'Invalid username or password' });
  }

  const token = createToken(username);
  res.json({ success: true, token, username });
});

// Middleware to protect routes
export function requireAuth(req, res, next) {
  // Skip auth for auth routes themselves
  if (req.path.startsWith('/api/auth')) return next();

  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: true, message: 'Authentication required' });
  }

  const payload = verifyToken(authHeader.slice(7));
  if (!payload) {
    return res.status(401).json({ error: true, message: 'Invalid or expired token' });
  }

  req.user = payload;
  next();
}

export default router;
