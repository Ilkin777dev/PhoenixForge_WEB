import { getDatabase } from '@netlify/database';
import { getStore } from '@netlify/blobs';
import sharp from 'sharp';
import { z } from 'zod';

import {
  createHash,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';

import authHandler from '../lib/admin-auth.mjs';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_IMAGE_BYTES + 64 * 1024;

const mediaPattern =
  /^\/api\/media\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.webp$/;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function fail(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function mediaStore() {
  return getStore({
    name: 'phoenix-forge-media',
    consistency: 'strong',
  });
}

function getAction(request) {
  const pathname = new URL(request.url).pathname;

  for (const prefix of [
    '/api/admin',
    '/.netlify/functions/admin',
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

async function readLimitedBody(request, limit) {
  if (!request.body) {
    return new Uint8Array();
  }

  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      size += value.byteLength;

      if (size > limit) {
        await reader.cancel();
        fail('Fayl və ya sorğu çox böyükdür.', 413);
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const output = new Uint8Array(size);
  let offset = 0;

  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return output;
}

async function readJson(request) {
  if (
    !request.headers
      .get('content-type')
      ?.toLowerCase()
      .startsWith('application/json')
  ) {
    fail('JSON məlumatları tələb olunur.');
  }

  const bytes = await readLimitedBody(
    request,
    128 * 1024,
  );

  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    fail('JSON məlumatları düzgün deyil.');
  }
}

async function verifyMutation(request, database) {
  const allowedOrigin = new URL(
    process.env.APP_ORIGIN ||
    'https://phoenixforgeweb.netlify.app',
  ).origin;

  const origin = request.headers.get('origin');

  if (origin && origin !== allowedOrigin) {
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
    typeof provided !== 'string' ||
    !/^[a-f0-9]{64}$/.test(provided)
  ) {
    fail('Sessiyanı yenilə və yenidən cəhd et.', 403);
  }

  const tokenHash = createHash('sha256')
    .update(token)
    .digest('hex');

  const sessions = await database.sql`
    SELECT s.csrf_token
    FROM hosted_admin_sessions s
    JOIN admins a ON a.id = s.admin_id
    WHERE s.token_hash = ${tokenHash}
      AND s.expires_at > NOW()
      AND a.is_active = TRUE
    LIMIT 1
  `;

  const expected = sessions[0]?.csrf_token;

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

const priceSchema = z.union([
  z.string(),
  z.number().finite(),
  z.null(),
]).transform((value, context) => {
  if (value === null || value === '') {
    return null;
  }

  const text = String(value);

  if (!/^\d{1,10}(\.\d{1,2})?$/.test(text)) {
    context.addIssue({
      code: 'custom',
      message: 'Qiyməti düzgün daxil et.',
    });

    return z.NEVER;
  }

  return text;
});

const productSchema = z.object({
  name: z.string().trim().min(1).max(160),

  slug: z.string()
    .trim()
    .min(1)
    .max(160)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),

  category: z.string().trim().min(1).max(80),

  short_description: z.string().trim().max(350),
  description: z.string().trim().max(10000),

  price: priceSchema,
  currency: z.enum(['AZN', 'USD', 'EUR']),

  cover_image: z.union([
    z.string().regex(mediaPattern),
    z.literal(''),
    z.null(),
  ]).transform((value) => value || null),

  gallery: z.array(
    z.string().regex(mediaPattern),
  ).max(10).transform((images) => [...new Set(images)]),

  is_published: z.boolean(),
  is_featured: z.boolean(),
  is_demo: z.boolean(),
});

async function validateProduct(request) {
  const body = await readJson(request);
  const result = productSchema.safeParse(body);

  if (!result.success) {
    const issue = result.error.issues[0];

    fail(
      `${issue.path.join('.') || 'Məhsul'}: ${issue.message}`,
    );
  }

  const product = result.data;

  const images = [
    ...new Set(
      [product.cover_image, ...product.gallery]
        .filter(Boolean),
    ),
  ];

  const store = mediaStore();

  for (const image of images) {
    const filename = image.slice('/api/media/'.length);
    const metadata = await store.getMetadata(filename);

    if (metadata === null) {
      fail('Şəkillərdən biri tapılmadı. Yenidən yüklə.');
    }
  }

  return product;
}

function readId(action) {
  const match = /^\/products\/([1-9]\d*)$/.exec(action);

  if (
    !match ||
    !Number.isSafeInteger(Number(match[1])) ||
    Number(match[1]) > 2147483647
  ) {
    return null;
  }

  return Number(match[1]);
}

async function uploadImage(request) {
  const contentType = request.headers.get('content-type');

  if (
    !contentType?.toLowerCase()
      .startsWith('multipart/form-data;')
  ) {
    fail('Şəkli yükləmə düyməsi ilə seç.');
  }

  const bytes = await readLimitedBody(
    request,
    MAX_REQUEST_BYTES,
  );

  let form;

  try {
    form = await new Response(bytes, {
      headers: { 'Content-Type': contentType },
    }).formData();
  } catch {
    fail('Şəkil sorğusu düzgün deyil.');
  }

  const entries = [...form.entries()];

  if (
    entries.length !== 1 ||
    entries[0][0] !== 'image'
  ) {
    fail('Bir sorğuda yalnız bir şəkil yüklə.');
  }

  const file = form.get('image');

  if (
    !file ||
    typeof file === 'string' ||
    typeof file.arrayBuffer !== 'function'
  ) {
    fail('Şəkil seçilməyib.');
  }

  if (!file.size || file.size > MAX_IMAGE_BYTES) {
    fail('Şəklin ölçüsü maksimum 2 MB olmalıdır.', 413);
  }

  if (
    !['image/jpeg', 'image/png', 'image/webp']
      .includes(file.type)
  ) {
    fail('Yalnız JPG, PNG və WebP qəbul edilir.');
  }

  let output;

  try {
    const image = sharp(
      Buffer.from(await file.arrayBuffer()),
      {
        limitInputPixels: 25000000,
        animated: false,
      },
    );

    const metadata = await image.metadata();

    if (
      !['jpeg', 'png', 'webp'].includes(metadata.format)
    ) {
      throw new Error('Unsupported image');
    }

    output = await image
      .rotate()
      .resize({
        width: 2000,
        height: 2000,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    fail(
      'Şəkil oxunmadı. JPG, PNG və ya WebP seç; ' +
      'ölçü maksimum 25 meqapiksel olmalıdır.',
    );
  }

  if (output.byteLength > 3 * 1024 * 1024) {
    fail('Şəkli kiçildib yenidən yüklə.', 413);
  }

  const filename = `${randomUUID()}.webp`;

  const data = output.buffer.slice(
    output.byteOffset,
    output.byteOffset + output.byteLength,
  );

  await mediaStore().set(filename, data, {
    metadata: {
      contentType: 'image/webp',
      createdAt: new Date().toISOString(),
    },
  });

  return json(
    { url: `/api/media/${filename}` },
    201,
  );
}

export default async function handler(request, context) {
  const action = getAction(request);
  const method = request.method;

  if (action === null) {
    return json({ message: 'Marşrut tapılmadı.' }, 404);
  }

  // Сохраняем работающий вход, выход и чтение списка.
  if (
    ['/csrf', '/login', '/logout', '/me'].includes(action) ||
    (action === '/products' && method === 'GET')
  ) {
    return authHandler(request, context);
  }

  try {
    // Проверяем пользователя через существующую авторизацию.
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

    const database = getDatabase();

    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      await verifyMutation(request, database);
    }

    if (action === '/uploads' && method === 'POST') {
      return await uploadImage(request);
    }

    if (action === '/products' && method === 'POST') {
      const p = await validateProduct(request);

      const rows = await database.sql`
        INSERT INTO products (
          name, slug, category,
          short_description, description,
          price, currency, cover_image, gallery,
          is_published, is_featured, is_demo
        )
        VALUES (
          ${p.name}, ${p.slug}, ${p.category},
          ${p.short_description}, ${p.description},
          ${p.price}, ${p.currency}, ${p.cover_image},
          ${JSON.stringify(p.gallery)}::jsonb,
          ${p.is_published}, ${p.is_featured}, ${p.is_demo}
        )
        RETURNING id, slug
      `;

      return json({
        data: rows[0],
        message: 'Məhsul əlavə edildi.',
      }, 201);
    }

    const id = readId(action);

    if (id !== null && method === 'PUT') {
      const p = await validateProduct(request);

      const rows = await database.sql`
        UPDATE products
        SET
          name = ${p.name},
          slug = ${p.slug},
          category = ${p.category},
          short_description = ${p.short_description},
          description = ${p.description},
          price = ${p.price},
          currency = ${p.currency},
          cover_image = ${p.cover_image},
          gallery = ${JSON.stringify(p.gallery)}::jsonb,
          is_published = ${p.is_published},
          is_featured = ${p.is_featured},
          is_demo = ${p.is_demo}
        WHERE id = ${id}
        RETURNING id, slug
      `;

      if (!rows[0]) {
        fail('Məhsul tapılmadı.', 404);
      }

      return json({
        data: rows[0],
        message: 'Məhsul yeniləndi.',
      });
    }

    if (id !== null && method === 'DELETE') {
      const rows = await database.sql`
        DELETE FROM products
        WHERE id = ${id}
        RETURNING id
      `;

      if (!rows[0]) {
        fail('Məhsul tapılmadı.', 404);
      }

      // Фото сохраняем: оно может использоваться в другом месте.
      return json({ message: 'Məhsul silindi.' });
    }

    if (action === '/site' || action.startsWith('/site/')) {
      return json({
        message: 'Sayt redaktoru növbəti mərhələdə qoşulacaq.',
      }, 503);
    }

    return json({ message: 'Marşrut tapılmadı.' }, 404);
  } catch (error) {
    if (error?.code === '23505') {
      return json({
        message: 'Bu slug artıq istifadə olunur. Başqasını seç.',
      }, 409);
    }

    if ([400, 403, 404, 413].includes(error?.status)) {
      return json({ message: error.message }, error.status);
    }

    console.error('Admin catalog error:', {
      name: error?.name,
      code: error?.code,
    });

    return json({
      message: 'Xidmət əlçatan deyil. Bir az sonra yoxla.',
    }, 503);
  }
}