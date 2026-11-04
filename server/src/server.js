import 'dotenv/config';
import express from 'express';

import { pool } from './db.js';

import adminRouter from './admin.js';
import contactRouter from './contact.js';

import { mediaRouter } from './admin-catalog.js';

import {
  publicSiteRouter,
  ensureSiteContent,
} from './site-content.js';

import {
  readCategories,
  buildCategoryTree,
  getCategoryPath,
} from './catalog-categories.js';

import {
  publicWorksRouter,
  ensureCompletedWorks,
} from './completed-works.js';

const app = express();

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '127.0.0.1';

const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;

app.disable('x-powered-by');

app.use(express.json({ limit: '128kb' }));

app.use('/api', (req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Cache-Control', 'no-store');

  next();
});

app.use('/api/media', mediaRouter);
app.use('/api/site', publicSiteRouter);
app.use('/api/completed-works', publicWorksRouter);
app.use('/api/admin', adminRouter);
app.use('/api/contact', contactRouter);

function getPagination(query) {
  const pageValue = query.page ?? '1';
  const limitValue = query.limit ?? '12';

  if (
    typeof pageValue !== 'string' ||
    typeof limitValue !== 'string' ||
    !/^[1-9]\d*$/.test(pageValue) ||
    !/^[1-9]\d*$/.test(limitValue)
  ) {
    return null;
  }

  const page = Number(pageValue);
  const limit = Number(limitValue);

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

app.get('/api/health', async (req, res) => {
  await pool.query('SELECT 1');

  res.json({
    status: 'ok',
    database: 'connected',
    message: 'PHOENIX FORGE API işləyir',
  });
});

app.get('/api/categories', async (req, res) => {
  const categories = await readCategories();

  res.json({
    data: categories,
    tree: buildCategoryTree(categories),
  });
});

app.get('/api/products', async (req, res) => {
  const pagination = getPagination(req.query);

  if (!pagination) {
    return res.status(400).json({
      message: 'Səhifə və limit düzgün deyil.',
    });
  }

  const categorySlug = req.query.category ?? null;

  if (
    categorySlug !== null &&
    (
      typeof categorySlug !== 'string' ||
      categorySlug.length > 160 ||
      !slugPattern.test(categorySlug)
    )
  ) {
    return res.status(400).json({
      message: 'Kateqoriya ünvanı düzgün deyil.',
    });
  }

  let category = null;

  if (categorySlug !== null) {
    const categoryResult = await pool.query(
      `
        SELECT id, parent_id, name, slug
        FROM catalog_categories
        WHERE slug = $1
      `,
      [categorySlug],
    );

    if (!categoryResult.rows[0]) {
      return res.status(404).json({
        message: 'Kateqoriya tapılmadı.',
      });
    }

    category = categoryResult.rows[0];
  }

  const { page, limit, offset } = pagination;

  const result = await pool.query(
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

  const count = await pool.query(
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

  const total = Number(count.rows[0].total);

  res.json({
    data: result.rows,
    category,

    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

app.get('/api/products/:slug', async (req, res) => {
  const { slug } = req.params;

  if (
    slug.length > 160 ||
    !slugPattern.test(slug)
  ) {
    return res.status(400).json({
      message: 'Məhsul ünvanı düzgün deyil.',
    });
  }

  const result = await pool.query(
    `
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

      WHERE p.slug = $1
        AND p.is_published = TRUE

      LIMIT 1
    `,
    [slug],
  );

  if (!result.rows[0]) {
    return res.status(404).json({
      message: 'Məhsul tapılmadı.',
    });
  }

  const product = result.rows[0];
  const categories = await readCategories();

  res.json({
    data: {
      ...product,

      category_path: getCategoryPath(
        categories,
        product.category_id,
      ),
    },
  });
});

app.use((req, res) => {
  res.status(404).json({
    message: 'Marşrut tapılmadı.',
  });
});

app.use((error, req, res, next) => {
  console.error('API error:', {
    name: error?.name,
    code: error?.code,
    message: error?.message,
  });

  if (res.headersSent) {
    return next(error);
  }

  if (
    error.type === 'entity.parse.failed' ||
    error.type === 'entity.too.large'
  ) {
    return res.status(error.status || 400).json({
      message:
        'Sorğunun formatı və ya ölçüsü düzgün deyil.',
    });
  }

  res.status(500).json({
    message:
      'Server xətası. Bir az sonra yenidən yoxla.',
  });
});

async function startServer() {
  try {
    await pool.query('SELECT 1');

    await pool.query(`
      SELECT category_id
      FROM products
      LIMIT 0
    `);

    await readCategories();
    await ensureSiteContent();
    await ensureCompletedWorks();

    const server = app.listen(port, host, () => {
      console.log(`API: http://${host}:${port}`);
      console.log('PostgreSQL connected.');
      console.log('Catalog categories ready.');
      console.log('Site editor ready.');
      console.log('Completed works ready.');
    });

    server.on('error', (error) => {
      console.error('HTTP server error:', error);

      process.exitCode = 1;
      pool.end().catch(console.error);
    });

    let shuttingDown = false;

    function shutdown() {
      if (shuttingDown) return;

      shuttingDown = true;

      server.close(() => {
        pool.end().catch(console.error);
      });
    }

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    console.error(
      'Server startup failed:',
      error.message,
    );

    process.exitCode = 1;

    await pool.end();
  }
}

await startServer();