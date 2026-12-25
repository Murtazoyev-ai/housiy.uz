import { json, verifyToken } from '../_lib/auth.js';

export async function onRequestPost({ request, env }) {
  if (!(await verifyToken(request, env))) {
    return json({ error: 'Unauthorized' }, 401);
  }
  if (!env.HOUSIY_R2) {
    return json({ error: 'R2 bucket not bound' }, 500);
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!file || typeof file === 'string') {
      return json({ error: 'No file provided' }, 400);
    }

    const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
    const key = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    await env.HOUSIY_R2.put(key, await file.arrayBuffer(), {
      httpMetadata: {
        contentType: file.type || 'application/octet-stream'
      }
    });

    return json({
      ok: true,
      key,
      url: `/api/media/${key}`,
      contentType: file.type
    }, 201);
  } catch (err) {
    return json({ error: 'Upload failed' }, 500);
  }
}
