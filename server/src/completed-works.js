import express from 'express';
import { z } from 'zod';

import { pool } from './db.js';

export const publicWorksRouter = express.Router();
export const adminWorksRouter = express.Router();

export async function ensureCompletedWorks() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS completed_works (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

      title VARCHAR(160) NOT NULL
        CHECK (length(trim(title)) > 0),

      description TEXT NOT NULL DEFAULT ''
        CHECK (length(description) <= 2000),

      images JSONB NOT NULL CHECK (
        jsonb_typeof(images) = 'array'
        AND jsonb_array_length(images) BETWEEN 1 AND 10
      ),

      is_published BOOLEAN NOT NULL DEFAULT FALSE,

      sort_order INTEGER NOT NULL DEFAULT 0
        CHECK (sort_order BETWEEN 0 AND 10000),

      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS completed_works_order_idx
      ON completed_works(is_published, sort_order, id DESC);
  `);
}

function fail(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

const mediaPattern =
  /^\/api\/media\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.webp$/;

const workSchema = z.object({
  title: z.string().trim().min(1).max(160),

  description: z.string().trim().max(2000),

  images: z.array(
    z.string().regex(mediaPattern),
  ).min(1).max(10).refine(
    (images) => new Set(images).size === images.length,
    {
      message: 'Şəkillər təkrarlana bilməz.',
    },
  ),

  is_published: z.boolean(),

  sort_order: z.number().int().min(0).max(10000),
}).strict();

function readWork(body) {
  const result = workSchema.safeParse(body);

  if (!result.success) {
    const issue = result.error.issues[0];

    fail(
      `${issue.path.join('.') || 'İş'}: ${issue.message}`,
    );
  }

  return result.data;
}

function readId(value) {
  if (!/^[1-9]\d*$/.test(value)) {
    fail('İşin nömrəsi düzgün deyil.');
  }

  const id = Number(value);

  if (
    !Number.isSafeInteger(id) ||
    id > 2147483647
  ) {
    fail('İşin nömrəsi düzgün deyil.');
  }

  return id;
}

// Публичный список: только опубликованные работы.
publicWorksRouter.get('/', async (req, res) => {
  const result = await pool.query(`
    SELECT id, title, description, images
    FROM completed_works
    WHERE is_published = TRUE
    ORDER BY sort_order ASC, id DESC
  `);

  res.json({
    data: result.rows,
  });
});

// Основную авторизацию и CSRF проверяет admin.js.
adminWorksRouter.use((req, res, next) => {
  if (!req.admin) {
    return res.status(401).json({
      message: 'Administrator girişi tələb olunur.',
    });
  }

  next();
});

adminWorksRouter.get('/', async (req, res) => {
  const result = await pool.query(`
    SELECT *
    FROM completed_works
    ORDER BY sort_order ASC, id DESC
  `);

  res.json({
    data: result.rows,
  });
});

adminWorksRouter.post('/', async (req, res) => {
  const work = readWork(req.body);

  const result = await pool.query(
    `
      INSERT INTO completed_works (
        title,
        description,
        images,
        is_published,
        sort_order
      )
      VALUES ($1, $2, $3::jsonb, $4, $5)
      RETURNING *
    `,
    [
      work.title,
      work.description,
      JSON.stringify(work.images),
      work.is_published,
      work.sort_order,
    ],
  );

  res.status(201).json({
    data: result.rows[0],
    message: 'İş saxlanıldı.',
  });
});

adminWorksRouter.put('/:id', async (req, res) => {
  const id = readId(req.params.id);
  const work = readWork(req.body);

  const result = await pool.query(
    `
      UPDATE completed_works
      SET
        title = $1,
        description = $2,
        images = $3::jsonb,
        is_published = $4,
        sort_order = $5,
        updated_at = NOW()
      WHERE id = $6
      RETURNING *
    `,
    [
      work.title,
      work.description,
      JSON.stringify(work.images),
      work.is_published,
      work.sort_order,
      id,
    ],
  );

  if (!result.rows[0]) {
    fail('İş tapılmadı.', 404);
  }

  res.json({
    data: result.rows[0],
    message: 'İş saxlanıldı.',
  });
});

adminWorksRouter.delete('/:id', async (req, res) => {
  const id = readId(req.params.id);

  const result = await pool.query(
    `
      DELETE FROM completed_works
      WHERE id = $1
      RETURNING id
    `,
    [id],
  );

  if (!result.rows[0]) {
    fail('İş tapılmadı.', 404);
  }

  res.json({
    message: 'İş silindi.',
  });
});

adminWorksRouter.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if ([400, 404].includes(error?.status)) {
    return res.status(error.status).json({
      message: error.message,
    });
  }

  next(error);
});