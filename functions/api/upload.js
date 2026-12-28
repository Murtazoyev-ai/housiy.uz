import { json, verifyToken } from '../_lib/auth.js';

const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

const ALLOWED_MIME_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/webm': 'weba'
};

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

    const mime = String(file.type || '').toLowerCase().split(';')[0].trim();
    const ext = ALLOWED_MIME_EXT[mime];
    if (!ext) {
      return json({ error: 'Unsupported file type' }, 415);
    }

    if (file.size > MAX_FILE_BYTES) {
      return json({ error: 'File too large (max 25 MB)' }, 413);
    }

    const key = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const buffer = await file.arrayBuffer();
    if (buffer.byteLength > MAX_FILE_BYTES) {
      return json({ error: 'File too large (max 25 MB)' }, 413);
    }

    await env.HOUSIY_R2.put(key, buffer, {
      httpMetadata: {
        contentType: mime
      }
    });

    return json({
      ok: true,
      key,
      url: `/api/media/${key}`,
      contentType: mime
    }, 201);
  } catch {
    return json({ error: 'Upload failed' }, 500);
  }
}
