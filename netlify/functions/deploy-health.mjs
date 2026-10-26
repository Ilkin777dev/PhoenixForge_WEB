export default async function handler() {
  return new Response(
    JSON.stringify({
      status: 'ok',
      service: 'PHOENIX FORGE',
      functions: 'working',
    }),
    {
      status: 200,

      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    },
  );
}