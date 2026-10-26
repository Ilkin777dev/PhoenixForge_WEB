import { getStore } from '@netlify/blobs';

const filenamePattern =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.webp$/;

function message(text, status) {
  return new Response(JSON.stringify({ message: text }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export default async function handler(request) {
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response(null, {
      status: 405,
      headers: { Allow: 'GET, HEAD' },
    });
  }

  const pathname = new URL(request.url).pathname;

  let filename = null;

  for (const prefix of [
    '/api/media/',
    '/.netlify/functions/media/',
  ]) {
    if (pathname.startsWith(prefix)) {
      filename = pathname.slice(prefix.length);
      break;
    }
  }

  if (!filename || !filenamePattern.test(filename)) {
    return message('Şəkil tapılmadı.', 404);
  }

  try {
    const store = getStore({
      name: 'phoenix-forge-media',
      consistency: 'strong',
    });

    const data = await store.get(filename, {
      type: 'arrayBuffer',
    });

    if (data === null) {
      return message('Şəkil tapılmadı.', 404);
    }

    return new Response(
      request.method === 'HEAD' ? null : data,
      {
        headers: {
          'Content-Type': 'image/webp',
          'Content-Length': String(data.byteLength),
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
        },
      },
    );
  } catch (error) {
    console.error('Media error:', {
      name: error?.name,
      code: error?.code,
    });

    return message('Şəkil xidməti əlçatan deyil.', 503);
  }
}