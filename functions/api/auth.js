import {
  buildAuthCookie,
  buildClearAuthCookie,
  checkRateLimit,
  json,
  sha256Bytes,
  signToken,
  timingSafeEqualBytes,
  verifyToken
} from '../_lib/auth.js';

export async function onRequestGet({ request, env }) {
  const authenticated = await verifyToken(request, env);
  return json({ authenticated });
}

export async function onRequestPost({ request, env }) {
  if (!checkRateLimit(request, 'auth', 5, 60 * 1000)) {
    return json({ ok: false, error: 'Too many login attempts. Please wait a minute.' }, 429);
  }
  if (!env.ADMIN_PASSWORD || !env.AUTH_SECRET) {
    return json({ ok: false, error: 'Server authentication is not configured' }, 500);
  }

  try {
    const body = await request.json();
    if (!body?.password || typeof body.password !== 'string') {
      return json({ ok: false, error: 'Invalid password' }, 401);
    }

    const [givenHash, expectedHash] = await Promise.all([
      sha256Bytes(body.password),
      sha256Bytes(env.ADMIN_PASSWORD)
    ]);

    if (!timingSafeEqualBytes(givenHash, expectedHash)) {
      return json({ ok: false, error: 'Invalid password' }, 401);
    }

    const token = await signToken(env);
    return json(
      { ok: true },
      200,
      { 'Set-Cookie': buildAuthCookie(token) }
    );
  } catch {
    return json({ ok: false, error: 'Bad request' }, 400);
  }
}

export async function onRequestDelete() {
  return json(
    { ok: true },
    200,
    { 'Set-Cookie': buildClearAuthCookie() }
  );
}
