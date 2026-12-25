export async function onRequestGet({ params, env }) {
  if (!env.HOUSIY_R2) {
    return new Response('R2 not bound', { status: 500 });
  }
  const key = params.key;
  if (!key) return new Response('Missing key', { status: 400 });

  const object = await env.HOUSIY_R2.get(key);
  if (!object) return new Response('Not found', { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');

  return new Response(object.body, { headers });
}
