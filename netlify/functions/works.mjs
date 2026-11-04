import { getDatabase } from '@netlify/database';
import { getStore } from '@netlify/blobs';
import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

import authHandler from '../lib/admin-auth.mjs';

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  });
}

function fail(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function route(request) {
  const path = new URL(request.url).pathname
    .replace(/\/+$/, '');

  if (path === '/api/completed-works') {
    return '/public';
  }

  for (const prefix of [
    '/api/admin/completed-works',
    '/.netlify/functions/works',
  ]) {
    if (
      path === prefix ||
      path.startsWith(`${prefix}/`)
    ) {
      return path.slice(prefix.length) || '/';
    }
  }

  return null;
}

const mediaPattern =
  /^\/api\/media\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.webp$/;

const schema = z.object({
  title: z.string().trim().min(1).max(160),

  description: z.string().trim().max(2000),

  images: z.array(
    z.string().regex(mediaPattern),
  ).min(1).max(10).refine(
    (images) => new Set(images).size === images.length,
  ),

  is_published: z.boolean(),

  sort_order: z.number().int().min(0).max(10000),
}).strict();

async function readJson(request) {
  const contentType = (
    request.headers.get('content-type') || ''
  ).split(';')[0].trim().toLowerCase();

  if (contentType !== 'application/json') {
    fail('JSON tələb olunur.');
  }

  if (!request.body) fail('Sorğu boşdur.');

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

  const result = schema.safeParse(body);

  if (!result.success) {
    const issue = result.error.issues[0];

    fail(
      `${issue.path.join('.')}: ${issue.message}`,
    );
  }

  const store = getStore({
    name: 'phoenix-forge-media',
    consistency: 'strong',
  });

  for (const image of result.data.images) {
    const filename = image.slice('/api/media/'.length);

    if (await store.getMetadata(filename) === null) {
      fail('Şəkil tapılmadı. Yenidən yüklə.');
    }
  }

  return result.data;
}

async function verifyMutation(request, database) {
  const allowedOrigin = new URL(
    process.env.APP_ORIGIN || 'https://phoenixforge.pro',
  ).origin;

  if (request.headers.get('origin') !== allowedOrigin) {
    fail('Sorğunun mənbəyi qəbul edilmir.', 403);
  }

  const cookie = (request.headers.get('cookie') || '')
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

  const hash = createHash('sha256')
    .update(token)
    .digest('hex');

  const rows = await database.sql`
    SELECT s.csrf_token
    FROM hosted_admin_sessions s
    JOIN admins a ON a.id = s.admin_id
    WHERE s.token_hash = ${hash}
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
    const action = route(request);
    const method = request.method;

    if (action === '/public') {
      if (method !== 'GET') {
        return json(
          { message: 'Bu metod dəstəklənmir.' },
          405,
          { Allow: 'GET' },
        );
      }

      const database = getDatabase();

      const data = await database.sql`
        SELECT id, title, description, images
        FROM completed_works
        WHERE is_published = TRUE
        ORDER BY sort_order ASC, id DESC
      `;

      return json({ data });
    }

    const match = /^\/([1-9]\d*)$/.exec(action || '');

    if (action !== '/' && !match) {
      return json(
        { message: 'Marşrut tapılmadı.' },
        404,
      );
    }

    const checkUrl = new URL(request.url);
    checkUrl.pathname = '/api/admin/me';
    checkUrl.search = '';

    const authentication = await authHandler(
      new Request(checkUrl, {
        method: 'GET',
        headers: {
          cookie: request.headers.get('cookie') || '',
        },
      }),
      context,
    );

    if (!authentication.ok) {
      return authentication;
    }

    const allowed = action === '/'
      ? ['GET', 'POST']
      : ['PUT', 'DELETE'];

    if (!allowed.includes(method)) {
      return json(
        { message: 'Bu metod dəstəklənmir.' },
        405,
        { Allow: allowed.join(', ') },
      );
    }

    const database = getDatabase();

    if (method === 'GET') {
      const data = await database.sql`
        SELECT *
        FROM completed_works
        ORDER BY sort_order ASC, id DESC
      `;

      return json({ data });
    }

    await verifyMutation(request, database);

    const id = match ? Number(match[1]) : null;

    if (
      id !== null &&
      (
        !Number.isSafeInteger(id) ||
        id > 2147483647
      )
    ) {
      fail('İşin nömrəsi düzgün deyil.');
    }

    let rows;

    if (method === 'DELETE') {
      rows = await database.sql`
        DELETE FROM completed_works
        WHERE id = ${id}
        RETURNING id
      `;
    } else {
      const work = await readJson(request);

      if (method === 'POST') {
        rows = await database.sql`
          INSERT INTO completed_works (
            title,
            description,
            images,
            is_published,
            sort_order
          )
          VALUES (
            ${work.title},
            ${work.description},
            ${JSON.stringify(work.images)}::jsonb,
            ${work.is_published},
            ${work.sort_order}
          )
          RETURNING *
        `;
      } else {
        rows = await database.sql`
          UPDATE completed_works
          SET
            title = ${work.title},
            description = ${work.description},
            images = ${JSON.stringify(work.images)}::jsonb,
            is_published = ${work.is_published},
            sort_order = ${work.sort_order},
            updated_at = NOW()
          WHERE id = ${id}
          RETURNING *
        `;
      }
    }

    if (!rows[0]) {
      fail('İş tapılmadı.', 404);
    }

    return json(
      {
        data: rows[0],
        message: method === 'DELETE'
          ? 'İş silindi.'
          : 'İş saxlanıldı.',
      },
      method === 'POST' ? 201 : 200,
    );
  } catch (error) {
    if (
      [400, 403, 404, 413].includes(error?.status)
    ) {
      return json(
        { message: error.message },
        error.status,
      );
    }

    console.error('Completed works error:', {
      name: error?.name,
      code: error?.code,
    });

    return json(
      {
        message:
          'Xidmət əlçatan deyil. Bir az sonra yoxla.',
      },
      503,
    );
  }
}