import { getDatabase } from '@netlify/database';
import bcrypt from 'bcryptjs';

import {
  createHash,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

const COOKIE_NAME = '__Secure-phnx.admin';
const COOKIE_PATH = '/api/admin';

const ANONYMOUS_SECONDS = 15 * 60;
const ADMIN_SECONDS = 8 * 60 * 60;

const dummyHash = bcrypt.hash(
  randomBytes(32).toString('hex'),
  12,
);

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

function randomToken() {
  return randomBytes(32).toString('hex');
}

function sessionCookie(token, seconds) {
  return (
    `${COOKIE_NAME}=${token}; ` +
    `Path=${COOKIE_PATH}; ` +
    `Max-Age=${seconds}; ` +
    'HttpOnly; Secure; SameSite=Strict'
  );
}

function readCookie(request) {
  const cookies = (request.headers.get('cookie') || '')
    .split(';')
    .map((part) => part.trim());

  const item = cookies.find(
    (part) => part.startsWith(`${COOKIE_NAME}=`),
  );

  const token = item
    ? item.slice(COOKIE_NAME.length + 1)
    : '';

  return /^[a-f0-9]{64}$/.test(token) ? token : null;
}

function getAction(url) {
  for (const prefix of [
    '/api/admin',
    '/.netlify/functions/admin',
  ]) {
    if (
      url.pathname === prefix ||
      url.pathname.startsWith(`${prefix}/`)
    ) {
      return (
        url.pathname.slice(prefix.length).replace(/\/+$/, '') ||
        '/'
      );
    }
  }

  return null;
}

function validCsrf(request, session) {
  const provided = request.headers.get('x-csrf-token');

  if (
    !session ||
    typeof provided !== 'string' ||
    !/^[a-f0-9]{64}$/.test(provided)
  ) {
    return false;
  }

  return timingSafeEqual(
    Buffer.from(provided, 'hex'),
    Buffer.from(session.csrf_token, 'hex'),
  );
}

async function createSession(database, adminId, seconds) {
  const token = randomToken();
  const csrfToken = randomToken();

  await database.sql`
    INSERT INTO hosted_admin_sessions (
      token_hash,
      admin_id,
      csrf_token,
      expires_at
    )
    VALUES (
      ${hash(token)},
      ${adminId},
      ${csrfToken},
      NOW() + ${seconds} * INTERVAL '1 second'
    )
  `;

  return { token, csrfToken };
}

async function readBody(request) {
  const text = await request.text();

  if (Buffer.byteLength(text, 'utf8') > 16384) {
    return null;
  }

  try {
    const body = JSON.parse(text);

    return (
      body &&
      typeof body === 'object' &&
      !Array.isArray(body)
    )
      ? body
      : null;
  } catch {
    return null;
  }
}

export default async function handler(request, context) {
  const url = new URL(request.url);
  const action = getAction(url);
  const method = request.method;

  if (action === null) {
    return json({ message: 'Marşrut tapılmadı.' }, 404);
  }

  try {
    const database = getDatabase();

    const token = readCookie(request);
    const tokenHash = token ? hash(token) : null;

    let session = null;

    if (tokenHash) {
      const rows = await database.sql`
        SELECT token_hash, admin_id, csrf_token
        FROM hosted_admin_sessions
        WHERE token_hash = ${tokenHash}
          AND expires_at > NOW()
        LIMIT 1
      `;

      session = rows[0] || null;
    }

    if (action === '/csrf' && method === 'GET') {
      if (session) {
        return json({ csrfToken: session.csrf_token });
      }

      await database.sql`
        DELETE FROM hosted_admin_sessions
        WHERE expires_at <= NOW()
      `;

      const created = await createSession(
        database,
        null,
        ANONYMOUS_SECONDS,
      );

      return json(
        { csrfToken: created.csrfToken },
        200,
        {
          'Set-Cookie': sessionCookie(
            created.token,
            ANONYMOUS_SECONDS,
          ),
        },
      );
    }

    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      const allowedOrigin = new URL(
        process.env.APP_ORIGIN ||
        'https://phoenixforgeweb.netlify.app',
      ).origin;

      const origin = request.headers.get('origin');

      if (origin && origin !== allowedOrigin) {
        return json(
          { message: 'Sorğunun mənbəyi qəbul edilmir.' },
          403,
        );
      }

      if (!validCsrf(request, session)) {
        return json(
          {
            message: 'Sessiyanı yenilə və yenidən cəhd et.',
          },
          403,
        );
      }
    }

    if (action === '/login' && method === 'POST') {
      const body = await readBody(request);

      const email =
        typeof body?.email === 'string'
          ? body.email.trim().toLowerCase()
          : '';

      const password =
        typeof body?.password === 'string'
          ? body.password
          : '';

      if (
        !email ||
        email.length > 254 ||
        !password ||
        Buffer.byteLength(password, 'utf8') > 72
      ) {
        return json(
          { message: 'Email və parolu düzgün daxil et.' },
          400,
        );
      }

      // context.ip задаётся платформой Netlify.
      const ip = context?.ip || 'unknown';
      const bucketKey = hash(`admin-login:${ip}`);

      await database.sql`
        DELETE FROM hosted_admin_login_limits
        WHERE expires_at <= NOW()
      `;

      const attempts = await database.sql`
        INSERT INTO hosted_admin_login_limits (
          bucket_key,
          attempts,
          expires_at
        )
        VALUES (
          ${bucketKey},
          1,
          NOW() + INTERVAL '15 minutes'
        )
        ON CONFLICT (bucket_key)
        DO UPDATE SET
          attempts = hosted_admin_login_limits.attempts + 1
        RETURNING attempts
      `;

      if (Number(attempts[0].attempts) > 10) {
        return json(
          {
            message: 'Giriş limiti bitdi. 15 dəqiqə sonra yoxla.',
          },
          429,
          { 'Retry-After': '900' },
        );
      }

      const admins = await database.sql`
        SELECT id, name, email, password_hash, is_active
        FROM admins
        WHERE email = ${email}
        LIMIT 1
      `;

      const admin = admins[0];

      const passwordMatches = await bcrypt.compare(
        password,
        admin?.password_hash || await dummyHash,
      );

      if (!admin || !admin.is_active || !passwordMatches) {
        return json(
          { message: 'Email və ya parol yanlışdır.' },
          401,
        );
      }

      const created = await createSession(
        database,
        admin.id,
        ADMIN_SECONDS,
      );

      await database.sql`
        DELETE FROM hosted_admin_sessions
        WHERE token_hash = ${tokenHash}
      `;

      return json(
        {
          admin: {
            id: admin.id,
            name: admin.name,
            email: admin.email,
          },
          csrfToken: created.csrfToken,
        },
        200,
        {
          'Set-Cookie': sessionCookie(
            created.token,
            ADMIN_SECONDS,
          ),
        },
      );
    }

    if (action === '/logout' && method === 'POST') {
      await database.sql`
        DELETE FROM hosted_admin_sessions
        WHERE token_hash = ${tokenHash}
      `;

      return json(
        { message: 'Sessiya bağlandı.' },
        200,
        { 'Set-Cookie': sessionCookie('', 0) },
      );
    }

    let admin = null;

    if (session?.admin_id) {
      const admins = await database.sql`
        SELECT id, name, email
        FROM admins
        WHERE id = ${session.admin_id}
          AND is_active = TRUE
        LIMIT 1
      `;

      admin = admins[0] || null;
    }

    if (!admin) {
      return json(
        { message: 'Administrator girişi tələb olunur.' },
        401,
      );
    }

    if (action === '/me' && method === 'GET') {
      return json({ admin });
    }

    // Только чтение списка на этом этапе.
    if (action === '/products' && method === 'GET') {
      const products = await database.sql`
        SELECT
          id, name, slug, category,
          short_description, description,
          price, currency, cover_image, gallery,
          is_published, is_featured, is_demo,
          created_at, updated_at
        FROM products
        ORDER BY created_at DESC, id DESC
        LIMIT 100
      `;

      const summary = await database.sql`
        SELECT
          COUNT(*)::integer AS total,
          COUNT(*) FILTER (
            WHERE is_published = TRUE
          )::integer AS published
        FROM products
      `;

      return json({
        data: products,
        summary: summary[0],
      });
    }

    return json(
      {
        message:
          'Bu funksiya növbəti mərhələdə qoşulacaq.',
      },
      503,
    );
  } catch (error) {
    // Не выводим запросы, пароли или содержимое сессий в логи.
    console.error('Hosted admin error:', {
      name: error?.name,
      code: error?.code,
    });

    return json(
      {
        message:
          'Administrator xidməti əlçatan deyil. Bir az sonra yoxla.',
      },
      503,
    );
  }
}