import { pool } from './db.js';

const initialCategories = [
  [null, 'PAINTJOB', 'paintjob', 10],
  [null, 'EXTERNAL TUNING', 'external-tuning', 20],
  [null, 'SHOP', 'shop', 30],

  ['paintjob', 'Ov və Airsoft', 'paintjob-ov-airsoft', 10],
  ['paintjob', 'Elektronika', 'paintjob-elektronika', 20],
  ['paintjob', 'İdman', 'paintjob-idman', 30],

  ['external-tuning', 'CQB', 'tuning-cqb', 10],
  ['external-tuning', 'Field', 'tuning-field', 20],
  ['external-tuning', 'Recon', 'tuning-recon', 30],

  ['shop', 'Airsoft', 'shop-airsoft', 10],
  ['shop', 'Poster', 'shop-poster', 20],
  ['shop', '3D çap', 'shop-3d-cap', 30],

  ['paintjob-ov-airsoft', 'Mono', 'paintjob-mono', 10],
  ['paintjob-ov-airsoft', 'Combo', 'paintjob-combo', 20],
  ['paintjob-ov-airsoft', 'Camo', 'paintjob-camo', 30],

  ['paintjob-elektronika', 'Notebook', 'paintjob-notebook', 10],
  ['paintjob-elektronika', 'Planşet', 'paintjob-planset', 20],
  [
    'paintjob-elektronika',
    'Oyun konsolları',
    'paintjob-oyun-konsollari',
    30,
  ],

  ['paintjob-idman', 'Moto', 'paintjob-moto', 10],
  ['paintjob-idman', 'Velo', 'paintjob-velo', 20],
  ['paintjob-idman', 'Skateboard', 'paintjob-skateboard', 30],
];

export async function initializeCategories() {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    await client.query(
      'SELECT pg_advisory_xact_lock(903001)',
    );

    const check = await client.query(`
      SELECT to_regclass('products') AS table_name
    `);

    if (!check.rows[0].table_name) {
      throw new Error(
        'Products table is missing. ' +
        'Check the local database in server/.env.',
      );
    }

    await client.query(`
      CREATE TABLE IF NOT EXISTS catalog_categories (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

        parent_id INTEGER
          REFERENCES catalog_categories(id)
          ON DELETE RESTRICT,

        name VARCHAR(80) NOT NULL
          CHECK (length(trim(name)) > 0),

        slug VARCHAR(160) NOT NULL UNIQUE
          CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),

        sort_order INTEGER NOT NULL DEFAULT 0
          CHECK (sort_order BETWEEN 0 AND 10000),

        CHECK (parent_id IS DISTINCT FROM id)
      )
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS catalog_categories_parent_idx
      ON catalog_categories(parent_id, sort_order, id)
    `);

    await client.query(`
      ALTER TABLE products
      ADD COLUMN IF NOT EXISTS category_id INTEGER
        REFERENCES catalog_categories(id)
        ON DELETE RESTRICT
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS products_category_idx
      ON products(category_id)
    `);

    for (
      const [parentSlug, name, slug, sortOrder]
      of initialCategories
    ) {
      let parentId = null;

      if (parentSlug !== null) {
        const parent = await client.query(
          `
            SELECT id
            FROM catalog_categories
            WHERE slug = $1
          `,
          [parentSlug],
        );

        if (!parent.rows[0]) {
          throw new Error(
            `Parent category missing: ${parentSlug}`,
          );
        }

        parentId = parent.rows[0].id;
      }

      await client.query(
        `
          INSERT INTO catalog_categories (
            parent_id,
            name,
            slug,
            sort_order
          )
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (slug) DO NOTHING
        `,
        [parentId, name, slug, sortOrder],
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

export async function readCategories() {
  const result = await pool.query(`
    SELECT
      id,
      parent_id,
      name,
      slug,
      sort_order
    FROM catalog_categories
    ORDER BY sort_order, id
  `);

  return result.rows;
}

export function buildCategoryTree(categories) {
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
      nodes
        .get(category.parent_id)
        ?.children.push(node);
    }
  }

  return roots;
}

export function getCategoryPath(categories, categoryId) {
  const categoryMap = new Map(
    categories.map((category) => [
      category.id,
      category,
    ]),
  );

  const path = [];
  const visited = new Set();

  let current = categoryMap.get(categoryId);

  while (current && !visited.has(current.id)) {
    visited.add(current.id);

    path.unshift({
      id: current.id,
      name: current.name,
      slug: current.slug,
    });

    current = categoryMap.get(current.parent_id);
  }

  return path;
}