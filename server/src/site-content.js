import express from 'express';
import { z } from 'zod';

import { pool } from './db.js';

export const publicSiteRouter = express.Router();
export const siteEditorRouter = express.Router();

function safeLink(value) {
  if (value === '') {
    return true;
  }

  if (
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.includes('\\') &&
    !/\s/.test(value)
  ) {
    return true;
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

const revisionSchema = z.number().int().min(0).max(2147483646);

function block(id, type, overrides = {}) {
  return {
    id,
    type,
    visible: true,
    eyebrow: '',
    title: '',
    text: '',
    image: '',
    buttonText: '',
    buttonUrl: '',
    secondText: '',
    secondUrl: '',
    limit: 6,
    items: [],
    ...overrides,
  };
}

const initialDocument = {
  socials: [
    {
      label: 'Instagram',
      url: 'https://www.instagram.com/phnx.forge/',
    },
  ],

  blocks: [
    block('hero', 'hero', {
      eyebrow: 'PHOENIX FORGE / CUSTOM AIRSOFT',
      title: 'Adi deyil.\nÖzünəməxsus.',
      text:
        'Airsoft üçün fərdi görünüş. Rənglər, naxışlar və ' +
        'sənin xarakterini ifadə edən detallar.',
      image: '/brand/hero-woodland.png',
      buttonText: 'Kataloqa bax ↗',
      buttonUrl: '/catalog',
      secondText: 'Öz dizaynını yarat',
      secondUrl: '/studio',
    }),

    block('collection', 'products', {
      eyebrow: 'PHNX / LATEST COLLECTION',
      title: 'Yeni görünüşlər.\nFərqli xarakterlər.',
      text: 'Kataloqa son əlavə olunan dizaynları kəşf et.',
      buttonText: 'Bütün məhsullar ↗',
      buttonUrl: '/catalog',
    }),

    block('about', 'text', {
      eyebrow: 'PHOENIX FORGE / OUR APPROACH',
      title: 'Görünüşü sən müəyyən et.',
      text:
        'Hazır dizayn konseptlərini kəşf et və ya 3D studiyada ' +
        'öz rəng palitranı yarat. Fərdi işin detalları və ' +
        'qiyməti brendlə ayrıca razılaşdırılır.',
    }),

    block('process', 'steps', {
      eyebrow: 'NECƏ İŞLƏYİR?',
      title: 'İdeyadan fərdi görünüşə.',
      items: [
        {
          title: 'İlhamını seç',
          text: 'Kataloqdakı dizaynları nəzərdən keçir.',
        },
        {
          title: '3D-də sına',
          text: 'Kamuflyajın üç rəngini seç və modeli fırlat.',
        },
        {
          title: 'Detalları razılaşdır',
          text: 'Tətbiq imkanını və qiyməti brendlə müzakirə et.',
        },
      ],
    }),

    block('contact', 'banner', {
      eyebrow: 'PHNX / LET’S CREATE',
      title: 'Öz ideyan var?',
      text: 'Rəngləri və istədiyin görünüşü bizimlə paylaş.',
      buttonText: 'Instagram-da yaz ↗',
      buttonUrl: 'https://www.instagram.com/phnx.forge/',
    }),
  ],
};

function httpError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export async function ensureSiteContent() {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    await client.query(`
      CREATE TABLE IF NOT EXISTS site_content (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        draft JSONB NOT NULL,
        published JSONB NOT NULL,
        revision INTEGER NOT NULL DEFAULT 0,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS site_publications (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        document JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const inserted = await client.query(
      `
        INSERT INTO site_content (id, draft, published)
        VALUES (1, $1::jsonb, $1::jsonb)
        ON CONFLICT (id) DO NOTHING
        RETURNING id
      `,
      [JSON.stringify(initialDocument)],
    );

    if (inserted.rows.length > 0) {
      await client.query(
        `
          INSERT INTO site_publications (document)
          VALUES ($1::jsonb)
        `,
        [JSON.stringify(initialDocument)],
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function editorState(client = pool) {
  const content = await client.query(`
    SELECT draft, revision, updated_at
    FROM site_content
    WHERE id = 1
  `);

  const history = await client.query(`
    SELECT id, created_at
    FROM site_publications
    ORDER BY id DESC
    LIMIT 20
  `);

  return {
    ...content.rows[0],
    history: history.rows,
  };
}

async function changeContent(expectedRevision, action) {
  const parsed = revisionSchema.safeParse(expectedRevision);

  if (!parsed.success) {
    throw httpError('Səhifənin versiyası düzgün deyil.');
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const result = await client.query(`
      SELECT draft, published, revision
      FROM site_content
      WHERE id = 1
      FOR UPDATE
    `);

    const current = result.rows[0];

    if (current.revision !== expectedRevision) {
      throw httpError(
        'Səhifə başqa yerdə dəyişdirilib. ' +
        'Yenidən yüklə və dəyişiklikləri yoxla.',
        409,
      );
    }

    await action(client, current);

    const state = await editorState(client);

    await client.query('COMMIT');

    return state;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

publicSiteRouter.get('/', async (req, res) => {
  const result = await pool.query(`
    SELECT published
    FROM site_content
    WHERE id = 1
  `);

  res.set('Cache-Control', 'no-store');

  res.json({
    document: result.rows[0].published,
  });
});

siteEditorRouter.get('/', async (req, res) => {
  res.json(await editorState());
});

siteEditorRouter.put('/draft', async (req, res) => {
  const parsed = documentSchema.safeParse(req.body?.document);

  if (!parsed.success) {
    const issue = parsed.error.issues[0];

    throw httpError(
      `${issue.path.join('.') || 'Səhifə'}: ${issue.message}`,
    );
  }

  const state = await changeContent(
    req.body.expectedRevision,
    async (client) => {
      await client.query(
        `
          UPDATE site_content
          SET draft = $1::jsonb,
              revision = revision + 1,
              updated_at = NOW()
          WHERE id = 1
        `,
        [JSON.stringify(parsed.data)],
      );
    },
  );

  res.json(state);
});

siteEditorRouter.post('/publish', async (req, res) => {
  const state = await changeContent(
    req.body?.expectedRevision,
    async (client, current) => {
      await client.query(`
        UPDATE site_content
        SET published = draft,
            revision = revision + 1,
            updated_at = NOW()
        WHERE id = 1
      `);

      await client.query(
        `
          INSERT INTO site_publications (document)
          VALUES ($1::jsonb)
        `,
        [JSON.stringify(current.draft)],
      );
    },
  );

  res.json(state);
});

siteEditorRouter.post('/restore/:id', async (req, res) => {
  if (
    !/^[1-9]\d*$/.test(req.params.id) ||
    Number(req.params.id) > 2147483647
  ) {
    throw httpError('Versiya düzgün deyil.');
  }

  const state = await changeContent(
    req.body?.expectedRevision,
    async (client) => {
      const publication = await client.query(
        'SELECT document FROM site_publications WHERE id = $1',
        [req.params.id],
      );

      if (publication.rows.length === 0) {
        throw httpError('Versiya tapılmadı.', 404);
      }

      await client.query(
        `
          UPDATE site_content
          SET draft = $1::jsonb,
              revision = revision + 1,
              updated_at = NOW()
          WHERE id = 1
        `,
        [JSON.stringify(publication.rows[0].document)],
      );
    },
  );

  res.json(state);
});

siteEditorRouter.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if ([400, 404, 409].includes(error.status)) {
    return res.status(error.status).json({
      message: error.message,
    });
  }

  next(error);
});