import 'dotenv/config';
import express from 'express';

import { pool } from './db.js';
import adminRouter from './admin.js';
import { mediaRouter } from './admin-catalog.js';

import {
  publicSiteRouter,
  ensureSiteContent,
} from './site-content.js';

const app = express();

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '127.0.0.1';

app.disable('x-powered-by');

app.use(express.json({ limit: '128kb' }));

app.use('/api/media', mediaRouter);
app.use('/api/site', publicSiteRouter);
app.use('/api/admin', adminRouter);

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

app.get('/api/health', async (req, res) => {
  await pool.query('SELECT 1');

  res.json({
    status: 'ok',
    database: 'connected',
    message: 'PHOENIX FORGE API işləyir',
  });
});

app.get('/api/products', async (req, res) => {
  const pagination = getPagination(req.query);

  if (!pagination) {
    return res.status(400).json({
      message: 'Səhifə və limit düzgün deyil.',
    });
  }

  const { page, limit, offset } = pagination;

  const result = await pool.query(
    `
      SELECT
        id, slug, name, category,
        short_description, price, currency,
        cover_image, is_featured, is_demo
      FROM products
      WHERE is_published = TRUE
      ORDER BY created_at DESC, id DESC
      LIMIT $1 OFFSET $2
    `,
    [limit, offset],
  );

  const count = await pool.query(`
    SELECT COUNT(*)::integer AS total
    FROM products
    WHERE is_published = TRUE
  `);

  const total = count.rows[0].total;

  res.json({
    data: result.rows,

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
    !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)
  ) {
    return res.status(400).json({
      message: 'Məhsul ünvanı düzgün deyil.',
    });
  }

  const result = await pool.query(
    `
      SELECT
        id, slug, name, category,
        short_description, description,
        price, currency, cover_image, gallery,
        is_featured, is_demo,
        created_at, updated_at
      FROM products
      WHERE slug = $1 AND is_published = TRUE
      LIMIT 1
    `,
    [slug],
  );

  if (!result.rows[0]) {
    return res.status(404).json({
      message: 'Məhsul tapılmadı.',
    });
  }

  res.json({ data: result.rows[0] });
});

app.use((req, res) => {
  res.status(404).json({
    message: 'Marşrut tapılmadı.',
  });
});

app.use((error, req, res, next) => {
  console.error('API error:', error);

  if (res.headersSent) {
    return next(error);
  }

  if (
    error.type === 'entity.parse.failed' ||
    error.type === 'entity.too.large'
  ) {
    return res.status(error.status || 400).json({
      message: 'Sorğunun formatı və ya ölçüsü düzgün deyil.',
    });
  }

  res.status(500).json({
    message: 'Server xətası. Bir az sonra yenidən yoxla.',
  });
});

async function startServer() {
  try {
    await pool.query('SELECT 1');
    await ensureSiteContent();

    const server = app.listen(port, host, () => {
      console.log(`API: http://${host}:${port}`);
      console.log('PostgreSQL connected.');
      console.log('Site editor ready.');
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
    console.error('Server startup failed:', error);
    process.exitCode = 1;
    await pool.end();
  }
}

await startServer();