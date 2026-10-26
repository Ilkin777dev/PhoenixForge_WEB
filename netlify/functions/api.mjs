export default async function handler() {
  return new Response(
    JSON.stringify({
      message:
        'Məlumat xidməti hazırlanır. Bir az sonra yenidən yoxla.',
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