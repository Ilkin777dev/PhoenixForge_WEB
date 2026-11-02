import 'dotenv/config';

import { isDeepStrictEqual } from 'node:util';

import { pool } from './db.js';

const aboutBlock = {
  id: 'about',
  type: 'text',
  visible: true,

  eyebrow: 'PHOENIX FORGE / CUSTOM DESIGN',

  title: 'Haqqımızda.',

  text:
    'PHOENIX FORGE — fərdi dizayn və görünüş üzərində ' +
    'işləyən brenddir. Airsoft avadanlıqları, elektronika ' +
    'və idman əşyaları üçün rəng, naxış və xarakterini ' +
    'ifadə edən detallar yaradırıq. Hazır işlərimizi ' +
    'kəşf et və ya öz ideyanı bizimlə paylaş.',

  image: '/brand/about-background.jpg',

  buttonText: 'Haqqımızda daha ətraflı ↗',
  buttonUrl: '/about',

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

  const targets = document.blocks.filter(
    (block) =>
      ['about', 'process'].includes(block.id),
  );

  if (!targets.length) {
    throw new Error(
      'Blocks about/process were not found. ' +
      'No changes were saved.',
    );
  }

  const unexpectedType = targets.some(
    (block) =>
      (
        block.id === 'about' &&
        block.type !== 'text'
      ) ||
      (
        block.id === 'process' &&
        block.type !== 'steps'
      ),
  );

  if (unexpectedType) {
    throw new Error(
      'Block types differ from the expected structure. ' +
      'No changes were saved.',
    );
  }

  const blocks = [];
  let inserted = false;

  for (const block of document.blocks) {
    if (
      ['about', 'process'].includes(block.id)
    ) {
      if (!inserted) {
        blocks.push({ ...aboutBlock });
        inserted = true;
      }
    } else {
      blocks.push(block);
    }
  }

  return {
    ...document,
    blocks,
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
      'Home about section is already up to date.',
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
      'Home about section updated.',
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