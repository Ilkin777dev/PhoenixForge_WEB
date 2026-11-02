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
  const prefix = '/.netlify/functions/api';
  let pathname = url.pathname;

  if (
    pathname === prefix ||
    pathname.startsWith(`${prefix}/`)
  ) {
    pathname = `/api${pathname.slice(prefix.length)}`;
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

function buildTree(categories) {
  const nodes = new Map(
    categories.map((category) => [
      category.id,
      {
        ...category,
        children: [],
      },
    ]),
  );

  const roots = [];

  for (const category of categories) {
    const node = nodes.get(category.id);

    if (category.parent_id === null) {
      roots.push(node);
    } else {
      nodes.get(category.parent_id)?.children.push(node);
    }
  }

  return roots;
}

const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const branchSql = `
  WITH RECURSIVE branch AS (
    SELECT id
    FROM catalog_categories
    WHERE slug = $1

    UNION

    SELECT c.id
    FROM catalog_categories c
    JOIN branch b ON c.parent_id = b.id
  )
`;

export default async function handler(request) {
  const url = new URL(request.url);
  const pathname = getPath(url);

  if (pathname === '/api/contact') {
    if (request.method !== 'POST') {
      return json(
        { message: 'Bu metod dəstəklənmir.' },
        405,
        { Allow: 'POST' },
      );
    }

    return json(
      {
        message:
          'Əlaqə forması hələ aktiv deyil. Instagram-da bizə yaz.',
      },
      503,
    );
  }

  if (
    pathname === '/api/admin' ||
    pathname.startsWith('/api/admin/')
  ) {
    return json(
      {
        message: 'Administrator API yönləndirilməsini yoxla.',
      },
      503,
    );
  }

  if (request.method !== 'GET') {
    return json(
      { message: 'Bu metod dəstəklənmir.' },
      405,
      { Allow: 'GET' },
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

    if (pathname === '/api/categories') {
      const categories = await database.sql`
        SELECT
          id,
          parent_id,
          name,
          slug,
          sort_order
        FROM catalog_categories
        ORDER BY sort_order, id
      `;

      return json({
        data: categories,
        tree: buildTree(categories),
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

      const categorySlug = url.searchParams.get('category');

      if (
        categorySlug !== null &&
        (
          categorySlug.length > 160 ||
          !slugPattern.test(categorySlug)
        )
      ) {
        return json(
          {
            message: 'Kateqoriya ünvanı düzgün deyil.',
          },
          400,
        );
      }

      let category = null;

      if (categorySlug !== null) {
        const rows = await database.sql`
          SELECT id, parent_id, name, slug
          FROM catalog_categories
          WHERE slug = ${categorySlug}
        `;

        if (!rows[0]) {
          return json(
            {
              message: 'Kateqoriya tapılmadı.',
            },
            404,
          );
        }

        category = rows[0];
      }

      const { page, limit, offset } = pagination;

      const products = await database.sql.unsafe(
        `
          ${branchSql}

          SELECT
            p.id,
            p.slug,
            p.name,
            p.category,
            p.category_id,
            c.name AS category_name,
            p.short_description,
            p.price,
            p.currency,
            p.cover_image,
            p.is_featured,
            p.is_demo
          FROM products p
          LEFT JOIN catalog_categories c
            ON c.id = p.category_id
          WHERE p.is_published = TRUE
            AND (
              $1::text IS NULL
              OR p.category_id IN (
                SELECT id FROM branch
              )
            )
          ORDER BY p.created_at DESC, p.id DESC
          LIMIT $2 OFFSET $3
        `,
        [categorySlug, limit, offset],
      );

      const count = await database.sql.unsafe(
        `
          ${branchSql}

          SELECT COUNT(*)::integer AS total
          FROM products p
          WHERE p.is_published = TRUE
            AND (
              $1::text IS NULL
              OR p.category_id IN (
                SELECT id FROM branch
              )
            )
        `,
        [categorySlug],
      );

      const total = Number(count[0].total);

      return json({
        data: products,
        category,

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
          {
            message: 'Məhsul ünvanı düzgün deyil.',
          },
          400,
        );
      }

      if (
        slug.length > 160 ||
        !slugPattern.test(slug)
      ) {
        return json(
          {
            message: 'Məhsul ünvanı düzgün deyil.',
          },
          400,
        );
      }

      const rows = await database.sql`
        SELECT
          p.id,
          p.slug,
          p.name,
          p.category,
          p.category_id,
          c.name AS category_name,
          p.short_description,
          p.description,
          p.price,
          p.currency,
          p.cover_image,
          p.gallery,
          p.is_featured,
          p.is_demo,
          p.created_at,
          p.updated_at
        FROM products p
        LEFT JOIN catalog_categories c
          ON c.id = p.category_id
        WHERE p.slug = ${slug}
          AND p.is_published = TRUE
        LIMIT 1
      `;

      if (!rows[0]) {
        return json(
          {
            message: 'Məhsul tapılmadı.',
          },
          404,
        );
      }

      const product = rows[0];

      const categories = await database.sql`
        SELECT id, parent_id, name, slug
        FROM catalog_categories
      `;

      const byId = new Map(
        categories.map((category) => [
          category.id,
          category,
        ]),
      );

      const categoryPath = [];
      const visited = new Set();

      let current = byId.get(product.category_id);

      while (current && !visited.has(current.id)) {
        visited.add(current.id);

        categoryPath.unshift({
          id: current.id,
          name: current.name,
          slug: current.slug,
        });

        current = byId.get(current.parent_id);
      }

      return json({
        data: {
          ...product,
          category_path: categoryPath,
        },
      });
    }

    return json(
      {
        message: 'Marşrut tapılmadı.',
      },
      404,
    );
  } catch (error) {
    console.error('Public API error:', {
      name: error?.name,
      code: error?.code,
    });

    return json(
      {
        message:
          'Məlumat xidməti əlçatan deyil. Bir az sonra yoxla.',
      },
      503,
    );
  }
}