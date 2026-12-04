/**
 * ATELIER FIELD — cuenta y conexión con Studio.
 *
 * Una sola cuenta para las dos puntas: Studio inicia sesión en la PC y Field
 * en el teléfono. El servicio de cuentas (el mismo relay de señalización)
 * devuelve la sala privada del estudio y la URL `wss://` a la que hay que
 * entrar, así no hace falta escribir códigos ni direcciones en campo.
 *
 * La sesión de InfiniHon vive en su propio módulo (`infinihon.js`). Acá queda
 * la dirección del servicio y la forma que consumen las pantallas. Field nunca
 * pide ni guarda contraseñas.
 */

/**
 * Servicio público de Atelier (el mismo relay que trae el Studio embebido).
 *
 * Sin esto el sitio publicado dependía de `VITE_ATELIER_API` y, si la variable
 * no estaba cargada al compilar, cualquier acceso terminaba en «Falta la
 * dirección del servicio» sin haber hablado con nadie. La variable sigue
 * teniendo prioridad cuando está definida.
 */
const DEFAULT_API_URL = 'https://atelier-relay.onrender.com';

/**
 * Normaliza la dirección del servicio. Una conexión remota sin TLS queda
 * descartada (solo se tolera loopback en dev).
 */
export function cleanApiUrl(value) {
  const clean = String(value || '')
    .trim()
    .replace(/\/+$/, '');
  if (/^https:\/\/[^\s/]+/i.test(clean)) return clean;
  if (/^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?(\/.*)?$/i.test(clean)) return clean;
  return '';
}

/** Base del servicio: `VITE_ATELIER_API` si está cargada al compilar. */
export function apiBase() {
  const fromEnv = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_ATELIER_API : '';
  return cleanApiUrl(fromEnv) || DEFAULT_API_URL;
}

/**
 * Sesión que usan las pantallas, armada a partir de la cuenta de InfiniHon:
 * `{ token, account:{id,email,name}, apiUrl }` o null. La sala la resuelve el
 * relay con el token, así que la dirección sale del build.
 */
export function sessionFromInfiniHon(oidc) {
  if (!oidc?.accessToken || !oidc.profile?.id) return null;
  return {
    token: oidc.accessToken,
    account: {
      id: String(oidc.profile.id),
      email: String(oidc.profile.email || ''),
      name: String(oidc.profile.name || ''),
    },
    apiUrl: apiBase(),
  };
}

/**
 * Pregunta al relay, con el access token de la cuenta, dónde entrar.
 *
 * Es el camino sin QR: el relay valida el token en el servidor y responde la
 * sala del Studio de esa cuenta. `online: false` no es un error: la PC está
 * apagada o sin sesión.
 */
export async function studioFromRelay({ token, apiUrl } = {}) {
  const base = cleanApiUrl(apiUrl) || apiBase();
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
