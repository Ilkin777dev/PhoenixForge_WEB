import 'dotenv/config';

import { isDeepStrictEqual } from 'node:util';

import { pool } from './db.js';

const contactBlock = {
  id: 'contact',
  type: 'banner',
  visible: true,

  eyebrow: 'PHNX / LET’S CREATE',

  title: 'Fərdi dizayn istəyirsən?',

  text:
    'İdeyanı birlikdə həyata keçirək. ' +
    'Formanı doldur və ya Instagram-da bizə yaz. ' +
    'İstədiyin görünüşü, rəngləri və detalları paylaş — ' +
    'müraciətinə cavab verək.',

  image: '/brand/contact-background.jpg',

  buttonText: 'Instagram-da yaz ↗',
  buttonUrl: 'https://www.instagram.com/phnx.forge/',

  secondText: '',
  secondUrl: '',

  limit: 6,
  items: [],
};

function replaceSections(document) {
  if (
    !document ||
    !Array.isArray(document.blocks)
  ) {
    throw new Error('Site document is invalid.');
  }

  const contact = document.blocks.find(
    (block) => block.id === 'contact',
  );

  if (!contact || contact.type !== 'banner') {
    throw new Error(
      'Contact banner was not found. ' +
      'No changes were saved.',
    );
  }

  return {
    ...document,

    blocks: document.blocks.map((block) =>
      block.id === 'contact'
        ? {
            ...block,
            ...contactBlock,
          }
        : block,
    ),
  };
}

let client;

try {
  client = await pool.connect();

  const database = await client.query(`
    SELECT current_database() AS name
  `);

  console.log(
    `Database: ${database.rows[0].name}`,
  );

  await client.query('BEGIN');

  const result = await client.query(`
    SELECT draft, published
    FROM site_content
    WHERE id = 1
    FOR UPDATE
  `);

  const current = result.rows[0];

  if (!current) {
    throw new Error(
      'Site content was not found. ' +
      'Start the local server first.',
    );
  }

  const draft = replaceSections(current.draft);

  const published = replaceSections(
    current.published,
  );

  const alreadyUpdated =
    isDeepStrictEqual(draft, current.draft) &&
    isDeepStrictEqual(
      published,
      current.published,
    );

  if (alreadyUpdated) {
    await client.query('COMMIT');

    console.log(
      'Home contact section is already up to date.',
    );
  } else {
    const backup = await client.query(
      `
        INSERT INTO site_publications (document)
        VALUES ($1::jsonb)
        RETURNING id
      `,
      [JSON.stringify(current.published)],
    );

    await client.query(
      `
        UPDATE site_content
        SET
          draft = $1::jsonb,
          published = $2::jsonb,
          revision = revision + 1,
          updated_at = NOW()
        WHERE id = 1
      `,
      [
        JSON.stringify(draft),
        JSON.stringify(published),
      ],
    );

    await client.query(
      `
        INSERT INTO site_publications (document)
        VALUES ($1::jsonb)
      `,
      [JSON.stringify(published)],
    );

    await client.query('COMMIT');

    console.log(
      'Previous published page saved in history: ' +
      backup.rows[0].id,
    );

    console.log(
      'Home contact section updated.',
    );
  }
} catch (error) {
  if (client) {
    await client
      .query('ROLLBACK')
      .catch(() => {});
  }

  console.error(
    'Home update failed:',
    error.message,
  );

  process.exitCode = 1;
} finally {
  client?.release();

  await pool.end();
}