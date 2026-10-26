import { getDatabase } from '@netlify/database';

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

function getPath(url) {
  let pathname = url.pathname;

  // Поддерживаем как исходный /api/...,
  // так и внутренний адрес Netlify Function.
  const functionPrefix = '/.netlify/functions/api';

  if (
    pathname === functionPrefix ||
    pathname.startsWith(`${functionPrefix}/`)
  ) {
    pathname = `/api${pathname.slice(functionPrefix.length)}`;
  }

  return pathname.replace(/\/+$/, '') || '/';
}

function paginationFrom(url) {
  const rawPage = url.searchParams.get('page') ?? '1';
  const rawLimit = url.searchParams.get('limit') ?? '12';

  if (
    !/^[1-9]\d*$/.test(rawPage) ||
    !/^[1-9]\d*$/.test(rawLimit)
  ) {
    return null;
  }

  const page = Number(rawPage);
  const limit = Number(rawLimit);

  if (
    !Number.isSafeInteger(page) ||
    !Number.isSafeInteger(limit) ||
    page > 100000 ||
    limit > 48
  ) {
    return null;
  }

  return {
    page,
    limit,
    offset: (page - 1) * limit,
  };
}

export default async function handler(request) {
  const url = new URL(request.url);
  const pathname = getPath(url);

  // Административный API подключим отдельным этапом.
  // До этого изменения данных через него недоступны.
  if (
    pathname === '/api/admin' ||
    pathname.startsWith('/api/admin/')
  ) {
    return json(
      {
        message:
          'Administrator xidməti hələ qoşulmayıb.',
      },
      503,
    );
  }

  if (request.method !== 'GET') {
    return json(
      {
        message: 'Bu metod dəstəklənmir.',
      },
      405,
      {
        Allow: 'GET',
      },
    );
  }

  try {
    const database = getDatabase();

    if (pathname === '/api/health') {
      await database.sql`SELECT 1 AS connection_test`;

      return json({
        status: 'ok',
        database: 'connected',
        message: 'PHOENIX FORGE API işləyir',
      });
    }

    if (pathname === '/api/site') {
      const rows = await database.sql`
        SELECT published
        FROM site_content
        WHERE id = 1
      `;

      if (!rows[0]) {
        return json(
          {
            message: 'Səhifənin məzmunu hazırlanmayıb.',
          },
          503,
        );
      }

      return json({
        document: rows[0].published,
      });
    }

    if (pathname === '/api/products') {
      const pagination = paginationFrom(url);

      if (!pagination) {
        return json(
          {
            message: 'Səhifə və limit düzgün deyil.',
          },
          400,
        );
      }

      const { page, limit, offset } = pagination;

      const products = await database.sql`
        SELECT
          id,
          slug,
          name,
          category,
          short_description,
          price,
          currency,
          cover_image,
          is_featured,
          is_demo
        FROM products
        WHERE is_published = TRUE
        ORDER BY created_at DESC, id DESC
        LIMIT ${limit}
        OFFSET ${offset}
      `;

      const count = await database.sql`
        SELECT COUNT(*)::integer AS total
        FROM products
        WHERE is_published = TRUE
      `;

      const total = Number(count[0].total);

      return json({
        data: products,

        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    }

    if (pathname.startsWith('/api/products/')) {
      let slug;

      try {
        slug = decodeURIComponent(
          pathname.slice('/api/products/'.length),
        );
      } catch {
        return json(
          { message: 'Məhsul ünvanı düzgün deyil.' },
          400,
        );
      }

      if (
        slug.length > 160 ||
        !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)
      ) {
        return json(
          {
            message: 'Məhsul ünvanı düzgün deyil.',
          },
          400,
        );
      }

      const products = await database.sql`
        SELECT
          id,
          slug,
          name,
          category,
          short_description,
          description,
          price,
          currency,
          cover_image,
          gallery,
          is_featured,
          is_demo,
          created_at,
          updated_at
        FROM products
        WHERE slug = ${slug}
          AND is_published = TRUE
        LIMIT 1
      `;

      if (!products[0]) {
        return json(
          {
            message: 'Məhsul tapılmadı.',
          },
          404,
        );
      }

      return json({
        data: products[0],
      });
    }

    return json(
      {
        message: 'Marşrut tapılmadı.',
      },
      404,
    );
  } catch (error) {
    console.error('Public API error:', error);

    return json(
      {
        message:
          'Məlumat xidməti əlçatan deyil. Bir az sonra yoxla.',
      },
      503,
    );
  }
}