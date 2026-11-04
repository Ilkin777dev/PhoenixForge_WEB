export const pages = [
  {
    key: 'home',
    name: 'Ana səhifə',
    path: '/',
  },
  {
    key: 'about',
    name: 'Haqqımızda',
    path: '/about',
  },
  {
    key: 'contact',
    name: 'Əlaqə',
    path: '/contact',
  },
  {
    key: 'catalog',
    name: 'Kataloq',
    path: '/catalog',
  },
  {
    key: 'completed-works',
    name: 'Təhvil verilmiş işlər',
    path: '/completed-works',
  },
  {
    key: 'studio',
    name: '3D studiya',
    path: '/studio',
  },
];

export function fail(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

export function pageKey(value = 'home') {
  if (
    typeof value !== 'string' ||
    !pages.some((page) => page.key === value)
  ) {
    fail('Səhifə tapılmadı.', 404);
  }

  return value;
}

function block(id, type, values = {}) {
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
    ...values,
  };
}

// Используется только при создании пустой базы.
// Существующий контент главной не перезаписывается.
export const initialHome = {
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

      text:
        'Kataloqa son əlavə olunan dizaynları kəşf et.',

      buttonText: 'Bütün məhsullar ↗',
      buttonUrl: '/catalog',
    }),

    block('about', 'text', {
      eyebrow: 'PHOENIX FORGE / OUR APPROACH',

      title: 'Görünüşü sən müəyyən et.',

      text:
        'Hazır dizayn konseptlərini kəşf et və ya 3D studiyada ' +
        'öz rəng palitranı yarat. Fərdi işin detalları və qiyməti ' +
        'brendlə ayrıca razılaşdırılır.',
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
          text:
            'Kamuflyajın üç rəngini seç və modeli fırlat.',
        },
        {
          title: 'Detalları razılaşdır',
          text:
            'Tətbiq imkanını və qiyməti brendlə müzakirə et.',
        },
      ],
    }),

    block('contact', 'banner', {
      eyebrow: 'PHNX / LET’S CREATE',

      title: 'Öz ideyan var?',

      text:
        'Rəngləri və istədiyin görünüşü bizimlə paylaş.',

      buttonText: 'Instagram-da yaz ↗',
      buttonUrl: 'https://www.instagram.com/phnx.forge/',
    }),
  ],
};

export const setupSql = `
  CREATE TABLE IF NOT EXISTS site_pages (
    slug VARCHAR(40) PRIMARY KEY
      CHECK (
        slug IN (
          'about',
          'contact',
          'catalog',
          'completed-works',
          'studio'
        )
      ),

    draft JSONB NOT NULL,
    published JSONB,
    revision INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS site_page_publications (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    page_slug VARCHAR(40) NOT NULL
      REFERENCES site_pages(slug)
      ON DELETE RESTRICT,

    document JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE INDEX IF NOT EXISTS site_page_publications_page_idx
    ON site_page_publications(page_slug, id DESC);

  INSERT INTO site_pages(slug, draft)
  SELECT
    slug,
    jsonb_build_object(
      'socials', '[]'::jsonb,
      'blocks', jsonb_build_array(
        jsonb_build_object(
          'id', 'intro',
          'type', 'text',
          'visible', true,
          'eyebrow', 'PHOENIX FORGE',
          'title', title,
          'text', '',
          'image', '',
          'buttonText', '',
          'buttonUrl', '',
          'secondText', '',
          'secondUrl', '',
          'limit', 6,
          'items', '[]'::jsonb
        )
      )
    )
  FROM (
    VALUES
      ('about', 'Haqqımızda'),
      ('contact', 'Əlaqə'),
      ('catalog', 'Kataloq'),
      ('completed-works', 'Təhvil verilmiş işlər'),
      ('studio', '3D studiya')
  ) AS p(slug, title)
  ON CONFLICT(slug) DO NOTHING;
`;

function safeLink(value) {
  if (value === '') {
    return true;
  }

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

export function createStore(query, z) {
  const link = z
    .string()
    .max(1000)
    .refine(safeLink, {
      message: 'Keçid düzgün deyil.',
    });

  const image = z
    .string()
    .max(500)
    .refine(
      (value) =>
        value === '' ||
        /^\/brand\/[a-zA-Z0-9_.-]+\.(png|jpg|jpeg|webp)$/i.test(
          value,
        ) ||
        /^\/api\/media\/[a-f0-9-]+\.webp$/.test(value),
      {
        message: 'Şəkil ünvanı düzgün deyil.',
      },
    );

  // Карточки, шаги, направления и партнёры.
  const item = z
    .object({
      title: z.string().max(120),
      text: z.string().max(600),
      image: image.optional(),
      url: link.optional(),
    })
    .strict();

  const section = z
    .object({
      id: z
        .string()
        .regex(/^[a-zA-Z0-9-]{1,80}$/),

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

      image,

      buttonText: z.string().max(80),
      buttonUrl: link,

      secondText: z.string().max(80),
      secondUrl: link,

      limit: z.number().int().min(1).max(12),

      items: z.array(item).max(6),

      // Дополнительные поля страницы Haqqımızda.
      imageAlt: z.string().max(200).optional(),
      caption: z.string().max(150).optional(),

      tags: z
        .array(z.string().max(60))
        .max(6)
        .optional(),

      thirdText: z.string().max(80).optional(),
      thirdUrl: link.optional(),
    })
    .strict()
    .refine(
      (value) =>
        (!value.buttonText || Boolean(value.buttonUrl)) &&
        (!value.secondText || Boolean(value.secondUrl)) &&
        (!value.thirdText || Boolean(value.thirdUrl)),
      {
        message: 'Düymə üçün keçid daxil et.',
      },
    );

  const documentSchema = z
    .object({
      socials: z
        .array(
          z
            .object({
              label: z.string().trim().min(1).max(40),

              url: link.refine(
                (value) => value !== '',
                {
                  message: 'Sosial şəbəkə keçidini daxil et.',
                },
              ),
            })
            .strict(),
        )
        .max(12),

      blocks: z.array(section).min(1).max(12),
    })
    .strict()
    .refine(
      (value) =>
        new Set(
          value.blocks.map((entry) => entry.id),
        ).size === value.blocks.length,
      {
        message: 'Blok identifikatorları təkrarlanır.',
      },
    );

  const revisionSchema = z
    .number()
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

  function context(page) {
    pageKey(page);

    const home = page === 'home';

    // Имена таблиц выбираются только из этого списка.
    return {
      home,

      key: home ? 1 : page,

      table: home
        ? 'site_content'
        : 'site_pages',

      column: home
        ? 'id'
        : 'slug',

      history: home
        ? 'site_publications'
        : 'site_page_publications',
    };
  }

  async function history(c) {
    return query(
      `
        SELECT id, created_at
        FROM ${c.history}
        ${c.home ? '' : 'WHERE page_slug = $1'}
        ORDER BY id DESC
        LIMIT 20
      `,
      c.home ? [] : [c.key],
    );
  }

  async function state(page, row) {
    const c = context(page);

    if (!row) {
      const rows = await query(
        `
          SELECT draft, revision, updated_at
          FROM ${c.table}
          WHERE ${c.column} = $1
        `,
        [c.key],
      );

      row = rows[0];
    }

    if (!row) {
      fail(
        'Səhifə hazırlanmayıb. Miqrasiyanı yoxla.',
        503,
      );
    }

    return {
      page,
      pages,
      draft: row.draft,
      revision: row.revision,
      updated_at: row.updated_at,
      history: await history(c),
    };
  }

  async function changed(page, rows) {
    if (!rows[0]) {
      await state(page);

      fail(
        'Səhifə başqa yerdə dəyişdirilib. Yenidən yüklə.',
        409,
      );
    }

    return state(page, rows[0]);
  }

  return {
    state,

    async published(page) {
      const c = context(page);

      const rows = await query(
        `
          SELECT published
          FROM ${c.table}
          WHERE ${c.column} = $1
        `,
        [c.key],
      );

      if (!rows[0]?.published) {
        fail(
          'Səhifə hələ dərc edilməyib.',
          404,
        );
      }

      return {
        page,
        document: rows[0].published,
      };
    },

    async save(page, body) {
      const c = context(page);

      const revision = parse(
        revisionSchema,
        body?.expectedRevision,
      );

      const document = parse(
        documentSchema,
        body?.document,
      );

      if (!c.home && document.socials.length) {
        fail(
          'Ümumi sosial keçidləri Ana səhifədə dəyiş.',
        );
      }

      const rows = await query(
        `
          UPDATE ${c.table}
          SET
            draft = $1::jsonb,
            revision = revision + 1,
            updated_at = NOW()
          WHERE ${c.column} = $2
            AND revision = $3
          RETURNING draft, revision, updated_at
        `,
        [
          JSON.stringify(document),
          c.key,
          revision,
        ],
      );

      return changed(page, rows);
    },

    async publish(page, body) {
      const c = context(page);

      const revision = parse(
        revisionSchema,
        body?.expectedRevision,
      );

      const current = await state(page);

      parse(documentSchema, current.draft);

      // Публикация и история записываются атомарно.
      const rows = await query(
        `
          WITH changed AS (
            UPDATE ${c.table}
            SET
              published = draft,
              revision = revision + 1,
              updated_at = NOW()
            WHERE ${c.column} = $1
              AND revision = $2
            RETURNING
              draft,
              published,
              revision,
              updated_at
          ),
          saved AS (
            INSERT INTO ${c.history}(
              ${c.home ? 'document' : 'page_slug, document'}
            )
            SELECT
              ${c.home ? 'published' : '$3, published'}
            FROM changed
            RETURNING id
          )
          SELECT draft, revision, updated_at
          FROM changed
          WHERE EXISTS(
            SELECT 1 FROM saved
          )
        `,
        c.home
          ? [c.key, revision]
          : [c.key, revision, page],
      );

      return changed(page, rows);
    },

    async restore(page, id, body) {
      const c = context(page);

      const revision = parse(
        revisionSchema,
        body?.expectedRevision,
      );

      if (
        !/^[1-9]\d*$/.test(String(id)) ||
        !Number.isSafeInteger(Number(id)) ||
        Number(id) > 2147483647
      ) {
        fail('Versiya düzgün deyil.');
      }

      const versions = await query(
        `
          SELECT document
          FROM ${c.history}
          WHERE id = $1
          ${c.home ? '' : 'AND page_slug = $2'}
        `,
        c.home
          ? [Number(id)]
          : [Number(id), page],
      );

      if (!versions[0]) {
        fail(
          'Bu səhifə üçün versiya tapılmadı.',
          404,
        );
      }

      const document = parse(
        documentSchema,
        versions[0].document,
      );

      const rows = await query(
        `
          UPDATE ${c.table}
          SET
            draft = $1::jsonb,
            revision = revision + 1,
            updated_at = NOW()
          WHERE ${c.column} = $2
            AND revision = $3
          RETURNING draft, revision, updated_at
        `,
        [
          JSON.stringify(document),
          c.key,
          revision,
        ],
      );

      return changed(page, rows);
    },
  };
}