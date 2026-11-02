import { getDatabase } from '@netlify/database';
import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

import authHandler from '../lib/admin-auth.mjs';

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,

    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extra,
    },
  });
}

function fail(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function getAction(request) {
  const pathname = new URL(request.url).pathname;

  for (const prefix of [
    '/api/admin/site',
    '/.netlify/functions/site-editor',
  ]) {
    if (
      pathname === prefix ||
      pathname.startsWith(`${prefix}/`)
    ) {
      return (
        pathname.slice(prefix.length).replace(/\/+$/, '') ||
        '/'
      );
    }
  }

  return null;
}

function safeLink(value) {
  if (value === '') return true;

  if (/[\s\\\u0000-\u001f\u007f]/.test(value)) {
    return false;
  }

  if (value.startsWith('/')) {
    return !value.startsWith('//');
  }

  try {
    const url = new URL(value);

    return (
      ['https:', 'mailto:', 'tel:'].includes(url.protocol) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

const linkSchema = z.string().max(1000).refine(safeLink);

const imageSchema = z.string().max(500).refine(
  (value) =>
    value === '' ||
    /^\/brand\/[a-zA-Z0-9_.-]+\.(png|jpg|jpeg|webp)$/i.test(value) ||
    /^\/api\/media\/[a-f0-9-]+\.webp$/.test(value),
);

const blockSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),

  type: z.enum([
    'hero',
    'text',
    'products',
    'steps',
    'banner',
  ]),

  visible: z.boolean(),

  eyebrow: z.string().max(150),
  title: z.string().max(200),
  text: z.string().max(2000),

  image: imageSchema,

  buttonText: z.string().max(80),
  buttonUrl: linkSchema,

  secondText: z.string().max(80),
  secondUrl: linkSchema,

  limit: z.number().int().min(1).max(12),

  items: z.array(
    z.object({
      title: z.string().max(120),
      text: z.string().max(600),
    }).strict(),
  ).max(6),
}).strict().refine(
  (block) =>
    (!block.buttonText || Boolean(block.buttonUrl)) &&
    (!block.secondText || Boolean(block.secondUrl)),

  {
    message: 'Düymənin mətni varsa, keçidini də daxil et.',
  },
);

const documentSchema = z.object({
  socials: z.array(
    z.object({
      label: z.string().trim().min(1).max(40),
      url: linkSchema.refine((value) => value !== ''),
    }).strict(),
  ).max(12),

  blocks: z.array(blockSchema).min(1).max(12),
}).strict().refine(
  (document) =>
    new Set(document.blocks.map((block) => block.id)).size ===
    document.blocks.length,

  {
    message: 'Blok identifikatorları təkrarlana bilməz.',
  },
);

const revisionSchema = z.number()
  .int()
  .min(0)
  .max(2147483646);

function parse(schema, value) {
  const result = schema.safeParse(value);

  if (!result.success) {
    const issue = result.error.issues[0];

    fail(
      `${issue.path.join('.') || 'Səhifə'}: ${issue.message}`,
    );
  }

  return result.data;
}

async function readJson(request) {
  const contentType = request.headers.get('content-type') || '';

  if (
    contentType.split(';')[0].trim().toLowerCase() !==
    'application/json'
  ) {
    fail('JSON məlumatları tələb olunur.');
  }

  if (!request.body) {
    fail('Sorğunun məlumatları yoxdur.');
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
        fail('Sorğu maksimum 128 KB ola bilər.', 413);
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
    fail('JSON məlumatları düzgün deyil.');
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

  const provided = request.headers.get('x-csrf-token');

  if (
    !/^[a-f0-9]{64}$/.test(token) ||
    !/^[a-f0-9]{64}$/.test(provided || '')
  ) {
    fail('Sessiyanı yenilə və yenidən cəhd et.', 403);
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
    fail('Sessiyanı yenilə və yenidən cəhd et.', 403);
  }
}

async function history(database) {
  return database.sql`
    SELECT id, created_at
    FROM site_publications
    ORDER BY id DESC
    LIMIT 20
  `;
}

async function state(database, row) {
  if (!row) {
    const rows = await database.sql`
      SELECT draft, revision, updated_at
      FROM site_content
      WHERE id = 1
    `;

    row = rows[0];
  }

  if (!row) {
    fail('Səhifənin məzmunu hazırlanmayıb.', 503);
  }

  return {
    draft: row.draft,
    revision: row.revision,
    updated_at: row.updated_at,
    history: await history(database),
  };
}

async function checkChanged(database, rows) {
  if (rows[0]) {
    return state(database, rows[0]);
  }

  const current = await database.sql`
    SELECT id
    FROM site_content
    WHERE id = 1
  `;

  if (!current[0]) {
    fail('Səhifənin məzmunu hazırlanmayıb.', 503);
  }

  fail(
    'Səhifə başqa yerdə dəyişdirilib. ' +
      'Yenidən yüklə və dəyişiklikləri yoxla.',
    409,
  );
}

export default async function handler(request, context) {
  try {
    const action = getAction(request);

    const restoreMatch = /^\/restore\/([1-9]\d*)$/.exec(
      action || '',
    );

    let allowed;

    if (action === '/') {
      allowed = 'GET';
    } else if (action === '/draft') {
      allowed = 'PUT';
    } else if (action === '/publish' || restoreMatch) {
      allowed = 'POST';
    } else {
      return json(
        { message: 'Marşrut tapılmadı.' },
        404,
      );
    }

    // Используем существующий вход администратора.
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

    if (request.method !== allowed) {
      return json(
        { message: 'Bu metod dəstəklənmir.' },
        405,
        { Allow: allowed },
      );
    }

    const database = getDatabase();

    if (allowed === 'GET') {
      return json(await state(database));
    }

    await verifyMutation(request, database);

    const body = await readJson(request);

    const expectedRevision = parse(
      revisionSchema,
      body.expectedRevision,
    );

    let rows;

    if (action === '/draft') {
      const document = parse(
        documentSchema,
        body.document,
      );

      rows = await database.sql`
        UPDATE site_content
        SET
          draft = ${JSON.stringify(document)}::jsonb,
          revision = revision + 1,
          updated_at = NOW()
        WHERE id = 1
          AND revision = ${expectedRevision}
        RETURNING draft, revision, updated_at
      `;
    } else if (action === '/publish') {
      const current = await database.sql`
        SELECT draft
        FROM site_content
        WHERE id = 1
      `;

      if (!current[0]) {
        fail('Səhifənin məzmunu hazırlanmayıb.', 503);
      }

      parse(documentSchema, current[0].draft);

      // Публикация и история сохраняются атомарно.
      rows = await database.sql`
        WITH changed AS (
          UPDATE site_content
          SET
            published = draft,
            revision = revision + 1,
            updated_at = NOW()
          WHERE id = 1
            AND revision = ${expectedRevision}
          RETURNING draft, published, revision, updated_at
        ),
        saved AS (
          INSERT INTO site_publications(document)
          SELECT published
          FROM changed
          RETURNING id
        )
        SELECT draft, revision, updated_at
        FROM changed
        WHERE EXISTS (
          SELECT 1 FROM saved
        )
      `;
    } else {
      const id = Number(restoreMatch[1]);

      if (
        !Number.isSafeInteger(id) ||
        id > 2147483647
      ) {
        fail('Versiya düzgün deyil.');
      }

      const publications = await database.sql`
        SELECT document
        FROM site_publications
        WHERE id = ${id}
      `;

      if (!publications[0]) {
        fail('Versiya tapılmadı.', 404);
      }

      const document = parse(
        documentSchema,
        publications[0].document,
      );

      // Восстановление меняет только черновик.
      rows = await database.sql`
        UPDATE site_content
        SET
          draft = ${JSON.stringify(document)}::jsonb,
          revision = revision + 1,
          updated_at = NOW()
        WHERE id = 1
          AND revision = ${expectedRevision}
        RETURNING draft, revision, updated_at
      `;
    }

    return json(await checkChanged(database, rows));
  } catch (error) {
    if (
      [400, 403, 404, 409, 413, 503].includes(error?.status)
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