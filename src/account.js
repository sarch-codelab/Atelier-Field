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
 * Servicio público de Atelier (el mismo relay que trae el Studio embebido).
 *
 * Sin esto el sitio publicado dependía de `VITE_ATELIER_API` y, si la variable
 * no estaba cargada al compilar, cualquier acceso terminaba en «Falta la
 * dirección del servicio» sin haber hablado con nadie. `VITE_ATELIER_API` y la
 * dirección guardada (por ejemplo la de un QR) siguen teniendo prioridad.
 */
const DEFAULT_API_URL = 'https://atelier-relay.onrender.com';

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
  return cleanApiUrl(fromEnv || stored || DEFAULT_API_URL);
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

/** Guarda la dirección del servicio para no volver a escribirla. */
export function saveApiUrl(value) {
  const clean = cleanApiUrl(value);
  if (!clean) return false;
  try {
    localStorage.setItem(API_KEY, clean);
  } catch {
    /* sin persistencia: se usa la del entorno */
  }
  return true;
}

/**
 * Pregunta al relay, con el access token de la cuenta, dónde entrar.
 *
 * Es el camino sin QR: el relay valida el token en el servidor y responde la
 * sala del Studio de esa cuenta. `online: false` no es un error: la PC está
 * apagada o sin sesión.
 */
export async function studioFromRelay({ token, apiUrl, relayUrl } = {}) {
  const base = cleanApiUrl(relayUrl) || cleanApiUrl(apiUrl) || apiBase();
  if (!base) {
    return {
      ok: false,
      error:
        'Este sitio no tiene configurada la dirección del servicio de Atelier. Conectate con el código del QR que muestra Studio.',
    };
  }
  if (!token) return { ok: false, error: 'Iniciá sesión con tu cuenta de Atelier.' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let response;
  try {
    response = await fetch(`${base}/studios`, {
      method: 'GET',
      headers: { authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
  } catch (error) {
    return {
      ok: false,
      error:
        error?.name === 'AbortError'
          ? 'El servicio de Atelier no respondió a tiempo.'
          : 'No se pudo conectar con el servicio de Atelier. Revisá la dirección y tu red.',
    };
  } finally {
    clearTimeout(timer);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || data.ok === false) {
    // El relay contesta esto cuando no tiene emisor de cuentas configurado:
    // no es un problema del teléfono y conviene decirlo con nombre y apellido.
    const accountsOff = response.status === 404 && /cuentas no configuradas/i.test(String(data?.error || ''));
    return {
      ok: false,
      error: accountsOff
        ? 'El servicio de Atelier todavía no tiene activada la conexión por cuenta de InfiniHon.'
        : response.status === 401
          ? 'Tu sesión venció. Volvé a entrar con tu cuenta de InfiniHon.'
          : data?.error || `El servicio respondió ${response.status}.`,
    };
  }
  return {
    ok: true,
    online: data.online === true,
    remoteOnline: data.remoteOnline === true,
    ws: String(data.ws || ''),
    room: String(data.room || ''),
    phones: Number(data.phones) || 0,
    account: data.account || null,
  };
}

/** ¿El WebSocket del servicio es seguro? (una página HTTPS no abre ws://). */
export function isSecureSignal(wsUrl) {
  return /^wss:\/\//i.test(String(wsUrl || ''));
}
