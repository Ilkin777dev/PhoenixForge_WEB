import 'dotenv/config';

import { pool } from './db.js';

import {
  initializeCategories,
  readCategories,
} from './catalog-categories.js';

try {
  const database = await pool.query(`
    SELECT current_database() AS name
  `);

  console.log(
    `Database: ${database.rows[0].name}`,
  );

  await initializeCategories();

  const categories = await readCategories();

  console.log(
    `Categories ready: ${categories.length}`,
  );

  console.log(
    'Existing products were preserved.',
  );
} catch (error) {
  console.error(
    'Category setup failed:',
    error.message,
  );

  process.exitCode = 1;
} finally {
  await pool.end();
}