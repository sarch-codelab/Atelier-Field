/**
 * ATELIER FIELD — cuenta y conexión con Studio.
 *
 * Una sola cuenta para las dos puntas: Studio inicia sesión en la PC y Field
 * en el teléfono. El servicio de cuentas (el mismo relay de señalización)
 * devuelve la sala privada del estudio y la URL `wss://` a la que hay que
 * entrar, así no hace falta escribir códigos ni direcciones en campo.
 *
 * Lo que se guarda en el teléfono es solo `{token, account, apiUrl}` en
 * `localStorage`: el token se puede revocar desde la cuenta y no da acceso a
 * otras cuentas. Nada de contraseñas.
 */

const SESSION_KEY = 'atelier.account.v1';
const API_KEY = 'atelier.api.v1';

/**
 * Normaliza la dirección del servicio. La contraseña viaja en el cuerpo: una
 * conexión remota sin TLS queda descartada (solo se tolera loopback en dev).
 */
export function cleanApiUrl(value) {
  const clean = String(value || '')
    .trim()
    .replace(/\/+$/, '');
  if (/^https:\/\/[^\s/]+/i.test(clean)) return clean;
  if (/^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?(\/.*)?$/i.test(clean)) return clean;
  return '';
}

/** Base del servicio: `VITE_ATELIER_API` o la última dirección usada. */
export function apiBase() {
  const fromEnv = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_ATELIER_API : '';
  const stored = readRaw(API_KEY) || '';
  return cleanApiUrl(fromEnv || stored || '');
}

function readRaw(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Sesión guardada: `{ token, account:{id,email,name}, apiUrl }` o null. */
export function readAccount() {
  try {
    const raw = readRaw(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.token !== 'string' || !parsed.account?.id) return null;
    return {
      token: parsed.token,
      account: {
        id: String(parsed.account.id),
        email: String(parsed.account.email || ''),
        name: String(parsed.account.name || ''),
      },
      apiUrl: String(parsed.apiUrl || apiBase()),
    };
  } catch {
    return null;
  }
}

function saveAccount(session) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    if (session.apiUrl) localStorage.setItem(API_KEY, session.apiUrl);
  } catch {
    /* sin persistencia: la sesión vive hasta cerrar la pestaña */
  }
  return session;
}

export function clearAccount() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* nada que borrar */
  }
}

async function request(pathname, { method = 'POST', body, token, apiUrl } = {}) {
  const base = cleanApiUrl(apiUrl) || apiBase();
  if (!base) {
    return {
      ok: false,
      error: 'Falta la dirección del servicio de Atelier o no usa HTTPS (https://…).',
    };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let response;
  try {
    response = await fetch(`${base}${pathname}`, {
      method,
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (error) {
    const aborted = error?.name === 'AbortError';
    return {
      ok: false,
      error: aborted
        ? 'El servicio de Atelier no respondió a tiempo.'
        : 'No se pudo conectar con el servicio de Atelier. Revisá la dirección y tu red.',
    };
  } finally {
    clearTimeout(timer);
  }
  let data = null;
  try {
    data = await response.json();
  } catch {
    /* respuesta sin JSON */
  }
  if (!response.ok || !data || data.ok === false) {
    return { ok: false, error: data?.error || `El servicio respondió ${response.status}.` };
  }
  return { ok: true, data };
}

export async function login({ email, password, apiUrl }) {
  const result = await request('/api/accounts/login', {
    body: { email: String(email || '').trim(), password: String(password || '') },
    apiUrl,
  });
  if (!result.ok) return result;
  const session = saveAccount({
    token: result.data.token,
    account: result.data.account,
    apiUrl: cleanApiUrl(apiUrl) || apiBase(),
  });
  return { ok: true, session };
}

export async function register({ email, password, name, apiUrl }) {
  const result = await request('/api/accounts/register', {
    body: {
      email: String(email || '').trim(),
      password: String(password || ''),
      name: String(name || '').trim(),
    },
    apiUrl,
  });
  if (!result.ok) return result;
  const session = saveAccount({
    token: result.data.token,
    account: result.data.account,
    apiUrl: cleanApiUrl(apiUrl) || apiBase(),
  });
  return { ok: true, session };
}

/**
 * Pregunta al servicio si el Studio de esta cuenta está conectado y dónde
 * entrar. `online: false` no es un error: la PC está apagada o sin cuenta.
 */
export async function studioInfo(session = readAccount()) {
  if (!session?.token) return { ok: false, error: 'Iniciá sesión con tu cuenta de Atelier.' };
  const result = await request('/api/studio', {
    method: 'GET',
    token: session.token,
    apiUrl: session.apiUrl,
  });
  if (!result.ok) return result;
  return {
    ok: true,
    online: result.data.online === true,
    ws: String(result.data.ws || ''),
    room: String(result.data.room || ''),
    phones: Number(result.data.phones) || 0,
    account: result.data.account || session.account,
  };
}

/** ¿El WebSocket del servicio es seguro? (una página HTTPS no abre ws://). */
export function isSecureSignal(wsUrl) {
  return /^wss:\/\//i.test(String(wsUrl || ''));
}
