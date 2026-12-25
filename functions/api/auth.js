import { json, signToken, verifyToken } from '../_lib/auth.js';

export async function onRequestGet({ request, env }) {
  const authenticated = await verifyToken(request, env);
  return json({ authenticated });
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const expected = env.ADMIN_PASSWORD || 'Housiy#Gallery26';
    if (!body?.password || body.password !== expected) {
      return json({ ok: false, error: 'Invalid password' }, 401);
    }
    const token = await signToken(env);
    return json({ ok: true, token });
  } catch {
    return json({ ok: false, error: 'Bad request' }, 400);
  }
}
