import { readFile } from 'node:fs/promises';

import { pool } from './db.js';

const demoProducts = [
  {
    slug: 'woodland-signal',
    name: 'Woodland Signal',
    shortDescription:
      'Zeytun, qum və tünd tonlarda konsept dizayn.',
    description:
      'Kataloqu yoxlamaq üçün nümayiş məhsuludur. ' +
      'Meşə palitrası və diaqonal naxışlardan ilhamlanmış ' +
      'airsoft görünüş konsepti.',
  },
  {
    slug: 'desert-trace',
    name: 'Desert Trace',
    shortDescription:
      'Qum və torpaq çalarlarında konsept dizayn.',
    description:
      'Kataloqu yoxlamaq üçün nümayiş məhsuludur. ' +
      'İsti qum, torpaq və qəhvəyi tonların ' +
      'birləşməsindən hazırlanmış görünüş konsepti.',
  },
  {
    slug: 'urban-ash',
    name: 'Urban Ash',
    shortDescription:
      'Boz və qrafit çalarlarında konsept dizayn.',
    description:
      'Kataloqu yoxlamaq üçün nümayiş məhsuludur. ' +
      'Soyuq boz və qrafit tonlarında hazırlanmış ' +
      'airsoft görünüş konsepti.',
  },
];

async function setupDatabase() {
  try {
    const schemaUrl = new URL('./schema.sql', import.meta.url);

    const schema = await readFile(schemaUrl, 'utf8');

    await pool.query(schema);

    for (const product of demoProducts) {
      await pool.query(
        `
          INSERT INTO products (
            slug,
            name,
            category,
            short_description,
            description,
            is_published,
            is_featured,
            is_demo
          )
          VALUES (
            $1,
            $2,
            $3,
            $4,
            $5,
            TRUE,
            TRUE,
            TRUE
          )
          ON CONFLICT (slug) DO NOTHING
        `,
        [
          product.slug,
          product.name,
          'custom-design',
          product.shortDescription,
          product.description,
        ],
      );
    }

    console.log('Database setup completed.');
    console.log('Demo products are ready.');
  } catch (error) {
    console.error('Database setup failed:', error);

    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

await setupDatabase();