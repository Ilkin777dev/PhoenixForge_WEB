import express from 'express';
import { z } from 'zod';

import { pool } from './db.js';

import {
  createStore,
  initialHome,
  pageKey,
  setupSql,
} from '../../shared/content-store.mjs';

export const publicSiteRouter = express.Router();
export const siteEditorRouter = express.Router();

const store = createStore(
  async (sql, params) => {
    const result = await pool.query(sql, params);
    return result.rows;
  },
  z,
);

export async function ensureSiteContent() {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    await client.query(`
      CREATE TABLE IF NOT EXISTS site_content (
        id INTEGER PRIMARY KEY CHECK(id = 1),
        draft JSONB NOT NULL,
        published JSONB NOT NULL,
        revision INTEGER NOT NULL DEFAULT 0,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS site_publications (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        document JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const inserted = await client.query(
      `
        INSERT INTO site_content(id, draft, published)
        VALUES(1, $1::jsonb, $1::jsonb)
        ON CONFLICT(id) DO NOTHING
        RETURNING id
      `,
      [JSON.stringify(initialHome)],
    );

    if (inserted.rows.length) {
      await client.query(
        `
          INSERT INTO site_publications(document)
          VALUES($1::jsonb)
        `,
        [JSON.stringify(initialHome)],
      );
    }

    await client.query(setupSql);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

publicSiteRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// Существующий адрес главной страницы.
publicSiteRouter.get('/', async (req, res) => {
  res.json(await store.published('home'));
});

// Публичный доступ только к опубликованной версии.
publicSiteRouter.get('/pages/:page', async (req, res) => {
  res.json(
    await store.published(pageKey(req.params.page)),
  );
});

// Авторизация и CSRF уже подключены в admin.js.
siteEditorRouter.get('/', async (req, res) => {
  res.json(
    await store.state(pageKey(req.query.page)),
  );
});

siteEditorRouter.put('/draft', async (req, res) => {
  res.json(
    await store.save(
      pageKey(req.query.page),
      req.body,
    ),
  );
});

siteEditorRouter.post('/publish', async (req, res) => {
  res.json(
    await store.publish(
      pageKey(req.query.page),
      req.body,
    ),
  );
});

siteEditorRouter.post('/restore/:id', async (req, res) => {
  res.json(
    await store.restore(
      pageKey(req.query.page),
      req.params.id,
      req.body,
    ),
  );
});

function errors(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if ([400, 404, 409, 503].includes(error?.status)) {
    return res.status(error.status).json({
      message: error.message,
    });
  }

  next(error);
}

publicSiteRouter.use(errors);
siteEditorRouter.use(errors);