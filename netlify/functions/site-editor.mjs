import { getDatabase } from '@netlify/database';

import {
  createHash,
  timingSafeEqual,
} from 'node:crypto';

import { z } from 'zod';

import authHandler from '../lib/admin-auth.mjs';

import {
  createStore,
  fail,
  pageKey,
} from '../../shared/content-store.mjs';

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

function getAction(url) {
  const prefixes = [
    '/api/admin/site',
    '/.netlify/functions/site-editor',
  ];

  for (const prefix of prefixes) {
    if (
      url.pathname === prefix ||
      url.pathname.startsWith(`${prefix}/`)
    ) {
      return (
        url.pathname
          .slice(prefix.length)
          .replace(/\/+$/, '') || '/'
      );
    }
  }

  return null;
}

async function readJson(request) {
  const contentType = (
    request.headers.get('content-type') || ''
  ).split(';')[0].trim().toLowerCase();

  if (contentType !== 'application/json') {
    fail('JSON tələb olunur.');
  }

  if (!request.body) {
    fail('Sorğu boşdur.');
  }

  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      size += value.byteLength;

      if (size > 128 * 1024) {
        await reader.cancel();
        fail('Sorğu çox böyükdür.', 413);
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  let body;

  try {
    body = JSON.parse(
      Buffer.concat(chunks).toString('utf8'),
    );
  } catch {
    fail('JSON düzgün deyil.');
  }

  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body)
  ) {
    fail('Sorğunun formatı düzgün deyil.');
  }

  return body;
}

async function verifyMutation(request, database) {
  const appOrigin = new URL(
    process.env.APP_ORIGIN ||
    'https://phoenixforge.pro',
  ).origin;

  if (request.headers.get('origin') !== appOrigin) {
    fail('Sorğunun mənbəyi qəbul edilmir.', 403);
  }

  const cookie = (
    request.headers.get('cookie') || ''
  )
    .split(';')
    .map((part) => part.trim())
    .find((part) =>
      part.startsWith('__Secure-phnx.admin='),
    );

  const token = cookie
    ? cookie.slice('__Secure-phnx.admin='.length)
    : '';

  const provided =
    request.headers.get('x-csrf-token') || '';

  if (
    !/^[a-f0-9]{64}$/.test(token) ||
    !/^[a-f0-9]{64}$/.test(provided)
  ) {
    fail('Sessiyanı yenilə.', 403);
  }

  const tokenHash = createHash('sha256')
    .update(token)
    .digest('hex');

  const rows = await database.sql`
    SELECT s.csrf_token
    FROM hosted_admin_sessions s
    JOIN admins a ON a.id = s.admin_id
    WHERE s.token_hash = ${tokenHash}
      AND s.expires_at > NOW()
      AND a.is_active = TRUE
    LIMIT 1
  `;

  const expected = rows[0]?.csrf_token;

  if (
    typeof expected !== 'string' ||
    !/^[a-f0-9]{64}$/.test(expected) ||
    !timingSafeEqual(
      Buffer.from(provided, 'hex'),
      Buffer.from(expected, 'hex'),
    )
  ) {
    fail('Sessiyanı yenilə.', 403);
  }
}

export default async function handler(request, context) {
  try {
    const url = new URL(request.url);
    const action = getAction(url);

    const publicMatch =
      /^\/api\/site\/pages\/([^/]+)\/?$/.exec(
        url.pathname,
      ) ||
      /^\/published\/([^/]+)$/.exec(action || '');

    // Этот маршрут отдаёт только опубликованный документ.
    if (publicMatch) {
      if (request.method !== 'GET') {
        return json(
          { message: 'Bu metod dəstəklənmir.' },
          405,
          { Allow: 'GET' },
        );
      }

      const page = pageKey(publicMatch[1]);
      const database = getDatabase();

      const store = createStore(
        async (sql, params) =>
          database.sql.unsafe(sql, params),
        z,
      );

      return json(await store.published(page));
    }

    const restoreMatch =
      /^\/restore\/([1-9]\d*)$/.exec(action || '');

    const requiredMethod =
      action === '/'
        ? 'GET'
        : action === '/draft'
          ? 'PUT'
          : action === '/publish' || restoreMatch
            ? 'POST'
            : null;

    if (!requiredMethod) {
      return json(
        { message: 'Marşrut tapılmadı.' },
        404,
      );
    }

    const authUrl = new URL(request.url);
    authUrl.pathname = '/api/admin/me';
    authUrl.search = '';

    const authResponse = await authHandler(
      new Request(authUrl, {
        method: 'GET',
        headers: {
          cookie: request.headers.get('cookie') || '',
        },
      }),
      context,
    );

    if (!authResponse.ok) {
      return authResponse;
    }

    if (request.method !== requiredMethod) {
      return json(
        { message: 'Bu metod dəstəklənmir.' },
        405,
        { Allow: requiredMethod },
      );
    }

    if (url.searchParams.getAll('page').length > 1) {
      fail('Yalnız bir səhifə seç.');
    }

    const page = pageKey(
      url.searchParams.get('page') ?? 'home',
    );

    const database = getDatabase();

    const store = createStore(
      async (sql, params) =>
        database.sql.unsafe(sql, params),
      z,
    );

    if (requiredMethod === 'GET') {
      return json(await store.state(page));
    }

    await verifyMutation(request, database);

    const body = await readJson(request);

    if (action === '/draft') {
      return json(await store.save(page, body));
    }

    if (action === '/publish') {
      return json(await store.publish(page, body));
    }

    return json(
      await store.restore(
        page,
        restoreMatch[1],
        body,
      ),
    );
  } catch (error) {
    if (
      [400, 403, 404, 409, 413, 503].includes(
        error?.status,
      )
    ) {
      return json(
        { message: error.message },
        error.status,
      );
    }

    console.error('Site editor error:', {
      name: error?.name,
      code: error?.code,
    });

    return json(
      {
        message:
          'Redaktor əlçatan deyil. Bir az sonra yoxla.',
      },
      503,
    );
  }
}