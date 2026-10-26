import { getDatabase } from '@netlify/database';

export default async function handler() {
  try {
    const database = getDatabase();

    const rows = await database.sql`
      SELECT 1 AS connection_test
    `;

    if (Number(rows[0]?.connection_test) !== 1) {
      throw new Error('Unexpected database response.');
    }

    return new Response(
      JSON.stringify({
        status: 'ok',
        database: 'connected',
      }),
      {
        status: 200,

        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      },
    );
  } catch (error) {
    console.error('Database connection check failed:', error);

    return new Response(
      JSON.stringify({
        status: 'error',
        message: 'Database connection failed.',
      }),
      {
        status: 503,

        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      },
    );
  }
}