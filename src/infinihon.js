/**
 * ATELIER — acceso con la cuenta de InfiniHon (OAuth 2.1 + PKCE).
 *
 * InfiniHon actúa como proveedor de identidad: no se comparte ni se pide
 * ninguna contraseña, y como el cliente es PÚBLICO no existe client_secret
 * (PKCE es lo que protege el intercambio del código).
 *
 * Flujo: /authorize → pantalla de InfiniHon → /auth/callback?code=… →
 * POST /oauth/token → userinfo.
 */

const INFINIHON_URL = 'https://jcizfmpagprxyhvzuymx.supabase.co';
const INFINIHON_CLIENT_ID = '8bc4a7c5-5578-4c98-88d1-4554ab861836';
const INFINIHON_SCOPES = 'openid email profile';
const REDIRECT_PATH = '/auth/callback';

const SESSION_KEY = 'atelier.infinihon.v1';
const PKCE_KEY = 'atelier.infinihon.pkce.v1';

/** base64url sin padding, tal como exige PKCE (RFC 7636). */
function base64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function randomVerifier() {
  return base64url(crypto.getRandomValues(new Uint8Array(32))); // 43 caracteres
}

async function challengeFor(verifier) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

function redirectUri() {
  return `${location.origin}${REDIRECT_PATH}`;
}

/** 1. Manda al usuario a la pantalla de consentimiento de InfiniHon. */
export async function startInfiniHonLogin({ returnTo = '/auth' } = {}) {
  const verifier = randomVerifier();
  const state = base64url(crypto.getRandomValues(new Uint8Array(16)));
  // El verifier y el state viven solo en esta pestaña hasta volver.
  try {
    sessionStorage.setItem(PKCE_KEY, JSON.stringify({ verifier, state, returnTo, ts: Date.now() }));
  } catch {
    return { ok: false, error: 'El navegador bloqueó el almacenamiento de la sesión.' };
  }
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: INFINIHON_CLIENT_ID,
    redirect_uri: redirectUri(),
    scope: INFINIHON_SCOPES,
    state,
    code_challenge: await challengeFor(verifier),
    code_challenge_method: 'S256',
  });
  location.assign(`${INFINIHON_URL}/auth/v1/oauth/authorize?${params.toString()}`);
  return { ok: true };
}

async function tokenRequest(body) {
  const response = await fetch(`${INFINIHON_URL}/auth/v1/oauth/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.access_token) {
    return {
      ok: false,
      error: data?.error_description || data?.error || `InfiniHon respondió ${response.status}.`,
    };
  }
  return { ok: true, data };
}

/** Perfil desde el endpoint OIDC (fuente de verdad, sobre TLS). */
async function fetchProfile(accessToken) {
  const response = await fetch(`${INFINIHON_URL}/auth/v1/oauth/userinfo`, {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.sub) return { ok: false, error: 'No se pudo leer tu perfil de InfiniHon.' };
  return {
    ok: true,
    profile: {
      id: String(data.sub),
      email: String(data.email || ''),
      name: String(data.name || '').trim() || String(data.email || ''),
      picture: String(data.picture || ''),
      emailVerified: data.email_verified === true,
    },
  };
}

function saveSession(session) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    /* sin persistencia: la sesión vive hasta cerrar la pestaña */
  }
  return session;
}

/** 2. Se llama desde /auth/callback con la query string de vuelta. */
export async function completeInfiniHonLogin(search = location.search) {
  const query = new URLSearchParams(search);
  const error = query.get('error');
  if (error) {
    // El usuario denegó, o la solicitud caducó (10 minutos).
    const denied = error === 'access_denied';
    return {
      ok: false,
      error: denied
        ? 'Cancelaste el acceso con InfiniHon.'
        : query.get('error_description') || 'InfiniHon no pudo completar el acceso.',
    };
  }
  const code = query.get('code');
  if (!code) return { ok: false, error: 'La respuesta de InfiniHon llegó incompleta.' };

  let stored = null;
  try {
    stored = JSON.parse(sessionStorage.getItem(PKCE_KEY) || 'null');
  } catch {
    stored = null;
  }
  sessionStorage.removeItem(PKCE_KEY);
  if (!stored?.verifier) {
    return { ok: false, error: 'Tu navegador perdió el estado del acceso. Intentá de nuevo desde /auth.' };
  }
  // Protección CSRF: el state debe ser el mismo que generamos.
  if (stored.state !== query.get('state')) {
    return { ok: false, error: 'La verificación de seguridad del acceso falló. Intentá de nuevo.' };
  }

  const tokens = await tokenRequest({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri(),
    client_id: INFINIHON_CLIENT_ID,
    code_verifier: stored.verifier,
  });
  if (!tokens.ok) return tokens;

  const profile = await fetchProfile(tokens.data.access_token);
  if (!profile.ok) return profile;

  const session = saveSession({
    accessToken: tokens.data.access_token,
    refreshToken: tokens.data.refresh_token || '',
    expiresAt: Date.now() + (Number(tokens.data.expires_in) || 3600) * 1000,
    idToken: tokens.data.id_token || '',
    profile: profile.profile,
    returnTo: typeof stored.returnTo === 'string' ? stored.returnTo : '/auth',
  });
  return { ok: true, session };
}

export function readInfiniHonSession() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    if (!parsed || typeof parsed.accessToken !== 'string' || !parsed.profile?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearInfiniHonSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* nada que borrar */
  }
}

/** Renueva el access token cuando caduca (1 hora). */
export async function refreshInfiniHonSession() {
  const current = readInfiniHonSession();
  if (!current?.refreshToken) return { ok: false, error: 'No hay sesión de InfiniHon.' };
  const result = await tokenRequest({
    grant_type: 'refresh_token',
    refresh_token: current.refreshToken,
    client_id: INFINIHON_CLIENT_ID,
  });
  if (!result.ok) {
    clearInfiniHonSession();
    return result;
  }
  saveSession({
    ...current,
    accessToken: result.data.access_token,
    // Supabase puede rotar el refresh token: guardar siempre el nuevo si viene.
    refreshToken: result.data.refresh_token || current.refreshToken,
    expiresAt: Date.now() + (Number(result.data.expires_in) || 3600) * 1000,
    idToken: result.data.id_token || current.idToken,
  });
  return { ok: true };
}
