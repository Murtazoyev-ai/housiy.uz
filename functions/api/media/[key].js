const SAFE_MEDIA_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'audio/mpeg',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/webm'
]);

export async function onRequestGet({ params, env }) {
  if (!env.HOUSIY_R2) {
    return new Response('R2 not bound', { status: 500 });
  }
  const key = String(params.key || '');
  if (!key || !/^[a-zA-Z0-9._-]+$/.test(key) || key.includes('..')) {
    return new Response('Invalid key', { status: 400 });
  }

  const object = await env.HOUSIY_R2.get(key);
  if (!object) return new Response('Not found', { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);

  const rawType = (headers.get('content-type') || '').toLowerCase().split(';')[0].trim();
  if (!SAFE_MEDIA_TYPES.has(rawType)) {
    headers.set('Content-Type', 'application/octet-stream');
    headers.set('Content-Disposition', `attachment; filename="${key}"`);
  }

  headers.set('etag', object.httpEtag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Content-Security-Policy', "default-src 'none'; sandbox");
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');

  return new Response(object.body, { headers });
}
