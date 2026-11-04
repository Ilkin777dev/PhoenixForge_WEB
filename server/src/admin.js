import 'dotenv/config';

import { randomBytes, timingSafeEqual } from 'node:crypto';

import express from 'express';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';

import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';

import { pool } from './db.js';
import catalogRouter from './admin-catalog.js';
import { siteEditorRouter } from './site-content.js';
import { adminWorksRouter } from './completed-works.js';

const router = express.Router();
const PgSessionStore = connectPgSimple(session);

const sessionSecret = process.env.SESSION_SECRET;

if (
  !sessionSecret ||
  sessionSecret.length < 64 ||
  sessionSecret === 'PASTE_GENERATED_SECRET_HERE'
) {
  throw new Error(
    'Set SESSION_SECRET to the generated random value.',
  );
}

const appOrigin = new URL(
  process.env.APP_ORIGIN || 'http://localhost:5173',
).origin;

const cookieName = 'phnx.admin.sid';

const cookieOptions = {
  path: '/api/admin',
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
};

const sessionStore = new PgSessionStore({
  pool,
  tableName: 'admin_sessions',
  createTableIfMissing: true,
});

sessionStore.on('error', (error) => {
  console.error('Session store error:', error);
});

const sessionMiddleware = session({
  name: cookieName,
  store: sessionStore,
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,

  cookie: {
    ...cookieOptions,
    maxAge: 8 * 60 * 60 * 1000,
  },
});

const dummyPasswordHash = await bcrypt.hash(
  randomBytes(32).toString('hex'),
  12,
);

function sessionAction(req, action) {
  return new Promise((resolve, reject) => {
    req.session[action]((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

function csrfToken() {
  return randomBytes(32).toString('hex');
}

function verifyCsrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  const origin = req.get('origin');

  if (origin && origin !== appOrigin) {
    return res.status(403).json({
      message: 'Sorğunun mənbəyi qəbul edilmir.',
    });
  }

  const provided = req.get('x-csrf-token');
  const expected = req.session.csrfToken;

  if (
    typeof provided !== 'string' ||
    typeof expected !== 'string' ||
    !/^[a-f0-9]{64}$/.test(provided) ||
    !/^[a-f0-9]{64}$/.test(expected) ||
    !timingSafeEqual(
      Buffer.from(provided, 'hex'),
      Buffer.from(expected, 'hex'),
    )
  ) {
    return res.status(403).json({
      message: 'Sessiyanı yenilə və yenidən cəhd et.',
    });
  }

  next();
}

async function requireAdmin(req, res, next) {
  if (!req.session.adminId) {
    return res.status(401).json({
      message: 'Administrator girişi tələb olunur.',
    });
  }

  const result = await pool.query(
    `
      SELECT id, name, email
      FROM admins
      WHERE id = $1 AND is_active = TRUE
      LIMIT 1
    `,
    [req.session.adminId],
  );

  if (!result.rows[0]) {
    await sessionAction(req, 'destroy');
    res.clearCookie(cookieName, cookieOptions);

    return res.status(401).json({
      message: 'Administrator sessiyası etibarlı deyil.',
    });
  }

  req.admin = result.rows[0];
  next();
}

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,

  message: {
    message: 'Giriş limiti bitdi. Bir az sonra yoxla.',
  },
});

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.use(sessionMiddleware);
router.use(verifyCsrf);

router.get('/csrf', async (req, res) => {
  req.session.csrfToken ||= csrfToken();

  await sessionAction(req, 'save');

  res.json({
    csrfToken: req.session.csrfToken,
  });
});

router.post('/login', loginLimiter, async (req, res) => {
  const email =
    typeof req.body?.email === 'string'
      ? req.body.email.trim().toLowerCase()
      : '';

  const password =
    typeof req.body?.password === 'string'
      ? req.body.password
      : '';

  if (
    !email ||
    email.length > 254 ||
    !password ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    return res.status(400).json({
      message: 'Email və parolu düzgün daxil et.',
    });
  }

  const result = await pool.query(
    `
      SELECT id, name, email, password_hash, is_active
      FROM admins
      WHERE email = $1
      LIMIT 1
    `,
    [email],
  );

  const admin = result.rows[0];

  const validPassword = await bcrypt.compare(
    password,
    admin?.password_hash || dummyPasswordHash,
  );

  if (!admin || !admin.is_active || !validPassword) {
    return res.status(401).json({
      message: 'Email və ya parol yanlışdır.',
    });
  }

  await sessionAction(req, 'regenerate');

  req.session.adminId = admin.id;
  req.session.csrfToken = csrfToken();

  await sessionAction(req, 'save');

  res.json({
    admin: {
      id: admin.id,
      name: admin.name,
      email: admin.email,
    },

    csrfToken: req.session.csrfToken,
  });
});

router.get('/me', requireAdmin, (req, res) => {
  res.json({ admin: req.admin });
});

router.post('/logout', async (req, res) => {
  await sessionAction(req, 'destroy');

  res.clearCookie(cookieName, cookieOptions);

  res.json({
    message: 'Sessiya bağlandı.',
  });
});

router.use(requireAdmin);

router.use('/completed-works', adminWorksRouter);
router.use('/site', siteEditorRouter);
router.use(catalogRouter);

export default router;