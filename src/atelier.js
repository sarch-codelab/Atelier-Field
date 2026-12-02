/**
 * ATELIER PHONE — integración con Atelier PC (contrato v1).
 *
 * Este módulo no dibuja nada: mantiene el WebSocket de señalización, responde
 * las ofertas WebRTC de la PC y publica el estado/tally/métricas a la interfaz.
 * La PC es siempre la oferente; el teléfono solo responde y, si cambia de
 * cámara o de red, PIDE una renegociación (`signal/restart`).
 *
 * Contrato completo: docs/atelier-phone.md del repositorio de Atelier.
 *
 * Reglas que no se rompen:
 *  - nada de estados ni métricas inventadas: los estados salen del WebSocket y
 *    del `RTCPeerConnection`, las métricas de `getStats`;
 *  - la sesión (sessionId+token) vive solo en memoria mientras la pestaña esté
 *    abierta, y en `sessionStorage` para sobrevivir una recarga;
 *  - el teléfono nunca crea ofertas.
 */

import { clearAccount, readAccount } from './account.js';
import { readInfiniHonSession } from './infinihon.js';

const PROTOCOL_VERSION = 1;
const MAX_MESSAGE_BYTES = 256 * 1024;
const RESUME_KEY = 'atelier.phone.session.v1';

/** Misma regla que el relay: la sala es un identificador, no una frase. */
function normalizeRoom(value) {
  return typeof value === 'string'
    ? value
        .trim()
        .replace(/[\u0000-\u001f\u007f]/g, '')
        .replace(/[^A-Za-z0-9._-]/g, '')
        .slice(0, 64)
    : '';
}

/** Estados públicos (los mismos que muestra el operador). */
export const LINK_STATES = Object.freeze([
  'esperando',
  'conectando',
  'conectado',
  'reconectando',
  'desconectado',
]);

const STATE_LABEL = Object.freeze({
  esperando: 'Esperando a Atelier',
  conectando: 'Conectando',
  conectado: 'Conectado',
  reconectando: 'Reconectando',
  desconectado: 'Desconectado',
});

/** Errores del contrato que cierran la sesión. */
const TERMINAL_ERRORS = new Set(['bad_code', 'code_used', 'code_expired', 'code_locked', 'resume_failed', 'capacity', 401]);

/* ------------------------------------------------------------------ */
/* QR / enlace profundo                                               */
/* ------------------------------------------------------------------ */

/** base64url → objeto. Devuelve null si el token no es válido. */
export function parsePairingToken(token) {
  if (typeof token !== 'string' || !token.trim()) return null;
  try {
    const normalized = token.trim().replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || parsed.v !== PROTOCOL_VERSION) return null;
    if (typeof parsed.ws !== 'string' || !/^wss?:\/\//i.test(parsed.ws)) return null;
    if (typeof parsed.code !== 'string' || !parsed.code.trim()) return null;
    return {
      v: PROTOCOL_VERSION,
      ws: parsed.ws,
      code: parsed.code.trim(),
      label: typeof parsed.label === 'string' ? parsed.label.slice(0, 80) : '',
      // La sala viene en el QR de Studio. Sin ella, el relay manda al teléfono
      // a la sala pública y el host de la instalación no lo ve.
      room: normalizeRoom(parsed.room),
    };
  } catch {
    return null;
  }
}

/**
 * Lee `#pt=<token>` (o `?pt=`) de la URL. No se acepta un `ws` en el hash sin
 * token firmado: el servicio elige el destino.
 */
export function parsePairingHash(href) {
  try {
    const url = new URL(href);
    const match = `${url.hash}${url.search}`.match(/[#?&]pt=([A-Za-z0-9_-]+)/);
    if (!match) return null;
    return parsePairingToken(match[1]);
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Sesión                                                             */
/* ------------------------------------------------------------------ */

function readStoredSession() {
  try {
    const raw = sessionStorage.getItem(RESUME_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.sessionId !== 'string' || typeof parsed.token !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredSession(session) {
  try {
    if (!session) sessionStorage.removeItem(RESUME_KEY);
    else sessionStorage.setItem(RESUME_KEY, JSON.stringify(session));
  } catch {
    /* modo privado: la sesión vive solo en memoria */
  }
}

/* ------------------------------------------------------------------ */
/* Métricas del teléfono (emisor)                                    */
/* ------------------------------------------------------------------ */

const round = (value, decimals = 0) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

/**
 * Convierte un reporte `getStats` en el objeto `stats` del contrato, con los
 * campos que el navegador realmente informa. Lo que no existe queda afuera.
 */
export function statsFromReport(report, previous = null, now = Date.now(), batteryPercent = null) {
  let outboundVideo = null;
  let outboundAudio = null;
  let remoteVideo = null;
  let codec = null;
  report.forEach((entry) => {
    if (entry.type === 'outbound-rtp' && entry.kind === 'video') outboundVideo = entry;
    if (entry.type === 'outbound-rtp' && entry.kind === 'audio') outboundAudio = entry;
    if (entry.type === 'remote-inbound-rtp' && entry.kind === 'video' && !remoteVideo) remoteVideo = entry;
  });
  const video = outboundVideo;
  const audio = outboundAudio;
  if (!video && !audio) return null;

  if (video?.codecId) {
    const codecStat = report.get(video.codecId);
    const mime = codecStat && typeof codecStat.mimeType === 'string' ? codecStat.mimeType : '';
    if (mime) codec = mime.toLowerCase().includes('h264') ? 'H.264' : mime.split('/')[1]?.toUpperCase() || null;
  }

  const bytes = (video?.bytesSent || 0) + (audio?.bytesSent || 0);
  const packets = (video?.packetsSent || 0) + (audio?.packetsSent || 0);
  const lostReported = typeof remoteVideo?.packetsLost === 'number' ? remoteVideo.packetsLost : null;

  const stats = {
    fps: typeof video?.framesPerSecond === 'number' ? round(video.framesPerSecond, 1) : undefined,
    width: typeof video?.frameWidth === 'number' ? video.frameWidth : undefined,
    height: typeof video?.frameHeight === 'number' ? video.frameHeight : undefined,
    framesSent: typeof video?.framesSent === 'number' ? video.framesSent : undefined,
    framesDropped: typeof video?.framesDropped === 'number' ? video.framesDropped : undefined,
    packetsSent: packets || undefined,
    rttMs: typeof remoteVideo?.roundTripTime === 'number' ? round(remoteVideo.roundTripTime * 1000) : undefined,
    codec: codec || undefined,
  };

  // Bitrate y pérdida se calculan sobre deltas entre muestras; sin muestra
  // anterior no se publica un número inventado.
  if (previous && now > previous.at) {
    const seconds = (now - previous.at) / 1000;
    const deltaBytes = bytes - previous.bytes;
    if (deltaBytes >= 0 && seconds > 0) stats.bitrateKbps = round((deltaBytes * 8) / seconds / 1000);
    if (lostReported != null && previous.lost != null) {
      const deltaLost = lostReported - previous.lost;
      const deltaPackets = packets - previous.packets;
      if (deltaLost >= 0 && deltaPackets > 0) {
        stats.lossPercent = round(Math.min(100, (deltaLost / (deltaLost + deltaPackets)) * 100), 2);
      }
    }
  }
  if (typeof batteryPercent === 'number' && batteryPercent >= 0 && batteryPercent <= 100) {
    stats.batteryPercent = round(batteryPercent);
  }

  const next = { at: now, bytes, packets, lost: lostReported };
  for (const key of Object.keys(stats)) if (stats[key] === undefined) delete stats[key];
  return { stats: Object.keys(stats).length ? stats : null, next };
}

/* ------------------------------------------------------------------ */
/* Controlador                                                        */
/* ------------------------------------------------------------------ */

/**
 * Crea el controlador de conexión. La interfaz se suscribe con `subscribe`.
 *
 * @param {object} options
 * @param {(kind: 'info'|'warn'|'error', text: string) => void} [options.log]
 */
export function createAtelierLink(options = {}) {
  const listeners = new Set();
  const log = typeof options.log === 'function' ? options.log : () => {};
  const now = () => Date.now();

  let ws = null;
  let pc = null;
  let pcId = '';
  let localStream = null;
  let iceServers = [];
  let retry = 0;
  let retryTimer = null;
  let statsTimer = null;
  let lastSample = null;
  let closedByUser = false;
  let helloSent = false;
  /** Vinculación por cuenta: `{token, accountId}`. Si existe, se entra al
   *  relay con `join` antes del hello y no hace falta código. */
  let accountJoin = null;
  /** Sala de la instalación, leída del QR. Se repite en cada hello. */
  let room = '';
  /** Hello pendiente de enviar (después del `join`, o al reconectar). */
  let pendingHello = null;

  /**
   * Sesión de cuenta guardada en el teléfono, si hay.
   *
   * Manda la de InfiniHon: es la misma cuenta que abre Studio y la que el relay
   * puede validar en el servidor. El acceso viejo por correo y contraseña queda
   * como respaldo para instalaciones que todavía lo usan.
   */
  const storedAccountJoin = () => {
    const oidc = readInfiniHonSession();
    if (oidc?.accessToken && oidc.profile?.id) {
      return { token: oidc.accessToken, accountId: oidc.profile.id };
    }
    const stored = readAccount();
    return stored ? { token: stored.token, accountId: stored.account.id } : null;
  };
  let pendingRestart = false;
  let generation = 0;
  let batteryPercent = null;

  let snapshot = {
    phase: 'sin-sesion', // sin-sesion | vinculando | esperando | conectando | conectado | reconectando | desconectado | error
    state: 'desconectado',
    detail: '',
    label: '',
    onAir: false,
    scene: '',
    metrics: null,
    phoneStats: null,
    session: null,
    wsUrl: '',
    secure: false,
    lastError: null,
    iceServers: [],
    connectedAt: 0,
  };

  const emit = (patch = {}) => {
    snapshot = { ...snapshot, ...patch };
    for (const listener of [...listeners]) {
      try {
        listener(snapshot);
      } catch {
        /* la interfaz no debe romper el enlace */
      }
    }
  };

  const setState = (state, detail = '') => {
    if (snapshot.state === state && snapshot.detail === detail) return;
    emit({ state, detail, phase: state });
  };

  const send = (payload) => {
    if (!ws || ws.readyState !== 1) return false;
    try {
      ws.send(JSON.stringify({ v: PROTOCOL_VERSION, ...payload }));
      return true;
    } catch {
      return false;
    }
  };

  const deviceInfo = () => {
    const ua = navigator.userAgent;
    const name = /iPhone/i.test(ua) ? 'iPhone' : /iPad/i.test(ua) ? 'iPad' : /Android/i.test(ua) ? 'Android' : 'Teléfono';
    return { name, platform: navigator.platform || '', app: 'atelier-phone/1.0' };
  };

  /* ---------------------------------------------------------------- */
  /* WebRTC                                                            */
  /* ---------------------------------------------------------------- */

  const stopStats = () => {
    if (statsTimer) clearInterval(statsTimer);
    statsTimer = null;
  };

  const startStats = () => {
    stopStats();
    const tick = async () => {
      if (!pc || pc.connectionState === 'closed') return;
      try {
        const report = await pc.getStats();
        const result = statsFromReport(report, lastSample, now(), batteryPercent);
        if (!result) return;
        lastSample = result.next;
        if (result.stats) {
          send({ type: 'stats', data: result.stats });
          emit({ phoneStats: result.stats });
        }
      } catch {
        /* conexión cerrada mientras se leía */
      }
    };
    void tick();
    statsTimer = setInterval(tick, 2000);
  };

  const closePeer = () => {
    stopStats();
    const old = pc;
    pc = null;
    lastSample = null;
    if (!old) return;
    old.onicecandidate = null;
    old.ontrack = null;
    old.onconnectionstatechange = null;
    old.oniceconnectionstatechange = null;
    try {
      old.close();
    } catch {
      /* ya cerrada */
    }
  };

  /**
   * Sube la calidad del video que viaja a Studio.
   *
   * Sin esto el navegador elige un techo de bitrate conservador y puede bajar
   * la resolución («balanced») ante cualquier pico de CPU o de red: la vista
   * local se ve nítida y en Studio llega borrosa. Se fija un techo alto —el
   * control de congestión sigue bajando si la red no da— y se prioriza
   * conservar la resolución antes que los cuadros.
   */
  const tuneVideoSender = async (sender) => {
    if (!sender || sender.track?.kind !== 'video') return;
    if (sender.track && 'contentHint' in sender.track) sender.track.contentHint = 'motion';

    // Se intenta primero conservar la resolución. Algunos navegadores rechazan
    // `degradationPreference` en `setParameters`; en ese caso se reintenta solo
    // con el techo de bitrate, que es lo que evita el video borroso.
    const apply = async (degradation) => {
      const params = sender.getParameters();
      if (!Array.isArray(params.encodings) || params.encodings.length === 0) {
        params.encodings = [{}];
      }
      if (degradation) params.degradationPreference = degradation;
      for (const encoding of params.encodings) {
        encoding.maxBitrate = 8_000_000;
        encoding.maxFramerate = 30;
      }
      await sender.setParameters(params);
    };

    try {
      await apply('maintain-resolution');
    } catch {
      try {
        await apply(null);
      } catch {
        /* el navegador no permite cambiarlo; la conexión sigue igual */
      }
    }
  };

  /** Sincroniza las pistas del stream actual con los emisores del PC. */
  const syncTracks = async () => {
    if (!pc || !localStream) return;
    for (const track of localStream.getTracks()) {
      let sender = pc.getSenders().find((item) => item.track && item.track.kind === track.kind);
      if (sender) {
        if (sender.track !== track) await sender.replaceTrack(track);
      } else {
        sender = pc.addTrack(track, localStream);
      }
      // Cada vez que cambia la cámara o el micrófono se vuelve a fijar la
      // calidad del video: una pista nueva nace con los valores conservadores
      // del navegador.
      if (track.kind === 'video') await tuneVideoSender(sender);
    }
  };

  /**
   * Pide una renegociación a la PC. Se usa al cambiar de cámara/micrófono, al
   * recuperar permisos o al volver de una suspensión del navegador.
   */
  const requestRestart = (reason) => {
    if (!pcId) {
      pendingRestart = true;
      return false;
    }
    const sentOk = send({ type: 'signal', kind: 'restart', pcId, reason: String(reason || '').slice(0, 120) });
    if (sentOk) setState('conectando', 'renegociando con Atelier');
    return sentOk;
  };

  const answerOffer = async (offer) => {
    // Cada oferta trae un pcId nuevo: la PC rehace la conexión a propósito.
    if (pc && pcId && pcId !== offer.pcId) closePeer();
    pcId = offer.pcId;
    if (!pc) {
      const config = { iceServers: Array.isArray(iceServers) ? iceServers : [], bundlePolicy: 'max-bundle' };
      pc = new RTCPeerConnection(config);
      pc.onicecandidate = (event) => {
        if (event.candidate) send({ type: 'signal', kind: 'candidate', pcId, candidate: event.candidate.toJSON() });
      };
      pc.onconnectionstatechange = () => {
        const state = pc?.connectionState;
        if (state === 'connected') {
          retry = 0;
          emit({ connectedAt: now() });
          setState('conectado', describeConnection());
          startStats();
          // Algunos navegadores solo aceptan el techo de bitrate después de
          // negociar; se vuelve a aplicar sin cortar la conexión.
          for (const sender of pc?.getSenders() || []) void tuneVideoSender(sender);
        } else if (state === 'connecting') {
          setState('conectando', 'negociando con Atelier');
        } else if (state === 'disconnected') {
          setState('reconectando', 'se perdió el enlace de medios');
        } else if (state === 'failed') {
          setState('reconectando', 'el enlace falló; se reintenta');
          requestRestart('ice falló');
        }
      };
      pc.oniceconnectionstatechange = () => {
        if (pc?.iceConnectionState === 'failed') requestRestart('ice falló');
      };
    }
    try {
      await syncTracks();
      await pc.setRemoteDescription({ type: 'offer', sdp: offer.sdp });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      send({ type: 'signal', kind: 'answer', pcId, sdp: answer.sdp });
      setState('conectando', 'respuesta enviada');
    } catch (err) {
      log('error', `No se pudo responder la oferta: ${String(err?.message || err)}`);
      setState('reconectando', 'falló la negociación; se reintenta');
      requestRestart('answer falló');
    }
  };

  const describeConnection = () => {
    if (!pc) return '';
    const settings = pc.getSenders().find((s) => s.track?.kind === 'video')?.track?.getSettings?.() || {};
    const parts = [];
    if (settings.width && settings.height) parts.push(`${settings.width}×${settings.height}`);
    if (settings.frameRate) parts.push(`${Math.round(settings.frameRate)} fps`);
    // La ruta real (directa o por TURN) la informa `getStats` en
    // `candidate-pair`; no se inventa «p2p» cuando no se sabe.
    return parts.join(' · ');
  };

  /* ---------------------------------------------------------------- */
  /* WebSocket                                                         */
  /* ---------------------------------------------------------------- */

  const scheduleReconnect = () => {
    if (closedByUser) return;
    clearTimeout(retryTimer);
    retry += 1;
    const delay = Math.min(15000, 1500 * 2 ** Math.max(0, retry - 1));
    setState('reconectando', `señalización caída; reintento en ${Math.round(delay / 1000)} s`);
    retryTimer = setTimeout(() => {
      const session = snapshot.session;
      if (session) {
        connect({
          type: 'hello',
          resume: `${session.sessionId}.${session.token}`,
          room: room || undefined,
          device: deviceInfo(),
        });
        return;
      }
      // Sin sesión pero con cuenta (por ejemplo, la PC se reinició): se vuelve
      // a entrar a la sala y Studio otorga una sesión nueva.
      if (!accountJoin) accountJoin = storedAccountJoin();
      if (accountJoin) connect({ type: 'hello', account: accountJoin.accountId, device: deviceInfo() });
    }, delay);
  };

  const handleMessage = async (message) => {
    if (!message || message.v !== PROTOCOL_VERSION) return;
    switch (message.type) {
      case 'welcome': {
        retry = 0;
        const session = {
          sessionId: message.sessionId,
          token: message.token,
          linkId: message.linkId,
          // La URL se guarda con la sesión: sin ella, recargar la pestaña
          // dejaba la sesión «reanudable» pero sin destino donde reconectar.
          wsUrl: snapshot.wsUrl,
          // La sala también: el resume tiene que volver a la misma, no a la
          // pública, justo cuando la red se cae.
          room,
        };
        writeStoredSession(session);
        iceServers = Array.isArray(message.iceServers) ? message.iceServers : [];
        emit({
          session,
          label: message.label || '',
          secure: !!message.secure,
          iceServers,
          phase: 'esperando',
        });
        setState('esperando', 'vinculado; esperando la oferta de Atelier');
        if (pendingRestart) {
          pendingRestart = false;
          requestRestart('reconexión del teléfono');
        }
        break;
      }
      case 'joined': {
        // El relay ya autenticó la cuenta: ahora Studio recibe el hello (por
        // cuenta o la reanudación de sesión) y otorga el enlace.
        const hello = pendingHello && pendingHello.type === 'hello'
          ? pendingHello
          : { type: 'hello', account: accountJoin?.accountId, device: deviceInfo() };
        send(hello);
        setState('esperando', 'cuenta verificada; esperando a Atelier');
        break;
      }
      case 'host-gone':
        // El relay avisa que el Studio se fue. Se cierra el socket para que la
        // reconexión vuelva a entrar a la sala cuando Studio regrese.
        closePeer();
        setState('reconectando', 'Atelier Studio cerró la conexión; se reintenta');
        try {
          ws?.close(1000, 'host-gone');
        } catch {
          /* ya cerrado */
        }
        break;
      case 'offer':
        await answerOffer(message);
        break;
      case 'candidate':
        if (pc && message.pcId === pcId && message.candidate) {
          try {
            await pc.addIceCandidate(message.candidate);
          } catch {
            /* candidato tardío de una negociación anterior */
          }
        }
        break;
      case 'pgm':
        emit({ onAir: message.onAir === true, scene: message.onAir === true ? message.scene || '' : '' });
        break;
      case 'restart':
        // La PC pide renegociar: se responde con signal/restart para que oferte.
        requestRestart(message.reason || 'pedido de Atelier');
        break;
      case 'close':
        closePeer();
        writeStoredSession(null);
        emit({ session: null, onAir: false, scene: '', lastError: { code: 'closed', message: message.reason || 'ATELIER cerró la sesión' } });
        setState('desconectado', message.reason || 'ATELIER cerró la sesión');
        closedByUser = true;
        try {
          ws?.close(1000, 'close');
        } catch {
          /* ya cerrado */
        }
        break;
      case 'error': {
        const terminal = TERMINAL_ERRORS.has(message.code);
        emit({ lastError: { code: message.code, message: message.message || 'Error de Atelier' } });
        log('warn', `Atelier: ${message.message || message.code}`);
        if (terminal) {
          writeStoredSession(null);
          // El servicio rechazó la cuenta (token revocado o vencido): se borra
          // la sesión local para que no reintente con una credencial muerta.
          if (Number(message.code) === 401) {
            clearAccount();
            accountJoin = null;
          }
          closePeer();
          emit({ session: null, onAir: false });
          setState('desconectado', message.message || message.code);
          closedByUser = true;
          try {
            ws?.close(1000, message.code);
          } catch {
            /* ya cerrado */
          }
        }
        break;
      }
      case 'pong':
        break;
      default:
        break;
    }
  };

  const connect = (hello) => {
    clearTimeout(retryTimer);
    helloSent = false;
    pendingHello = hello;
    setState('vinculando', 'conectando con Atelier');
    let socket;
    try {
      socket = new WebSocket(snapshot.wsUrl);
    } catch {
      scheduleReconnect();
      return;
    }
    ws = socket;
    socket.onopen = () => {
      retry = 0;
      helloSent = true;
      // Con cuenta: primero el relay autentica el token y abre el canal de la
      // sala privada; recién después se presenta el hello a Studio.
      if (accountJoin) {
        socket.send(
          JSON.stringify({ v: PROTOCOL_VERSION, type: 'join', token: accountJoin.token }),
        );
        return;
      }
      socket.send(JSON.stringify({ v: PROTOCOL_VERSION, ...hello }));
    };
    socket.onmessage = (event) => {
      if (typeof event.data !== 'string' || event.data.length > MAX_MESSAGE_BYTES) return;
      let parsed;
      try {
        parsed = JSON.parse(event.data);
      } catch {
        return;
      }
      void handleMessage(parsed);
    };
    socket.onclose = (event) => {
      if (closedByUser) return;
      ws = null;
      if (!helloSent) {
        // El handshake no llegó: el código venció o el servicio rechazó.
        setState('desconectado', event.reason || 'no se pudo vincular');
        return;
      }
      scheduleReconnect();
    };
    socket.onerror = () => {
      /* onclose decide el reintento */
    };
  };

  /* ---------------------------------------------------------------- */
  /* API pública                                                       */
  /* ---------------------------------------------------------------- */

  return {
    /** Suscripción a los cambios de estado. Devuelve la función para quitarse. */
    subscribe(listener) {
      listeners.add(listener);
      listener(snapshot);
      return () => listeners.delete(listener);
    },

    snapshot: () => snapshot,

    /** Hay una sesión guardada que puede reanudarse. */
    hasStoredSession: () => !!readStoredSession(),

    /** Aplica el token del QR (o abre la pantalla de código a mano). */
    usePairing(pairing) {
      if (!pairing || !pairing.ws || !pairing.code) return false;
      accountJoin = null;
      room = normalizeRoom(pairing.room);
      closedByUser = false;
      writeStoredSession(null);
      emit({ wsUrl: pairing.ws, label: pairing.label || '', lastError: null });
      return true;
    },

    /** Se vincula con un código escrito a mano y la URL del servicio. */
    pairWithCode(code, wsUrl) {
      const clean = String(code || '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
      if (clean.length !== 8) return false;
      if (!/^wss?:\/\//i.test(String(wsUrl || ''))) return false;
      closedByUser = false;
      room = '';
      writeStoredSession(null);
      emit({ wsUrl: String(wsUrl), lastError: null });
      connect({ type: 'hello', code: clean, device: deviceInfo() });
      return true;
    },

    /** Reanuda la sesión de `sessionStorage` (recarga de la pestaña). */
    resume() {
      const session = readStoredSession();
      if (!session) return false;
      closedByUser = false;
      // Al recargar la pestaña hay que volver a entrar a la sala de la cuenta
      // antes de reanudar: el relay no recuerda el socket anterior.
      accountJoin = storedAccountJoin();
      room = normalizeRoom(session.room);
      emit({ session, wsUrl: snapshot.wsUrl || session.wsUrl || '', lastError: null });
      if (!snapshot.wsUrl) return false;
      connect({
        type: 'hello',
        resume: `${session.sessionId}.${session.token}`,
        room: room || undefined,
        device: deviceInfo(),
      });
      return true;
    },

    /** Vincula con el token del QR. */
    connectWith(pairing) {
      if (!this.usePairing(pairing)) return false;
      connect({ type: 'hello', code: pairing.code, room: room || undefined, device: deviceInfo() });
      return true;
    },

    /**
     * Conexión por cuenta: el relay verifica el token y abre la sala privada
     * del estudio; después el hello lleva el id de la cuenta. Es el camino
     * fuera de la red sin códigos ni direcciones escritas a mano.
     */
    connectAccount({ ws, token, accountId, label = '' }) {
      if (!/^wss?:\/\//i.test(String(ws || ''))) return false;
      // El `sub` de InfiniHon es un UUID: se aceptan guiones además de hex.
      if (!token || !/^[A-Za-z0-9_-]{6,64}$/.test(String(accountId || ''))) return false;
      closedByUser = false;
      writeStoredSession(null);
      room = '';
      accountJoin = { token: String(token), accountId: String(accountId) };
      emit({ wsUrl: String(ws), label: String(label || ''), lastError: null });
      connect({ type: 'hello', account: accountId, device: deviceInfo() });
      return true;
    },

    /**
     * Publica el stream local. Llamarlo cada vez que cambie la cámara o el
     * micrófono: reemplaza pistas sin renegociar si el PC ya respondió, y pide
     * una renegociación si hace falta (alta, baja o cambio de dispositivo).
     */
    async setStream(stream) {
      const hadStream = !!localStream;
      localStream = stream || null;
      if (!pc) {
        if (stream && snapshot.session) setState('esperando', 'cámara lista; esperando oferta');
        return;
      }
      const before = pc.getSenders().filter((sender) => sender.track).length;
      await syncTracks();
      const after = pc.getSenders().filter((sender) => sender.track).length;
      if (!hadStream && stream) {
        // Primera cámara después de vincular: la PC ofertó sin pistas.
        requestRestart('cámara activada');
      } else if (after !== before) {
        requestRestart('cambio de dispositivo');
      } else if (stream) {
        // Mismo número de pistas: replaceTrack ya cambió la fuente.
        setState(snapshot.state === 'conectado' ? 'conectado' : snapshot.state, describeConnection());
      }
    },

    /** Pide renegociar (cambio de cámara, permisos, red recuperada). */
    requestRestart,

    /** Estado del enlace de medios para la interfaz. */
    connectionState: () => (pc ? pc.connectionState : 'closed'),

    /** El usuario corta desde el teléfono. */
    disconnect(reason = 'el operador del teléfono cortó') {
      closedByUser = true;
      accountJoin = null;
      clearTimeout(retryTimer);
      send({ type: 'bye', reason });
      closePeer();
      writeStoredSession(null);
      try {
        ws?.close(1000, 'bye');
      } catch {
        /* ya cerrado */
      }
      ws = null;
      pcId = '';
      helloSent = false;
      emit({ session: null, onAir: false, scene: '', phoneStats: null, metrics: null });
      setState('desconectado', reason);
    },

    /** Mientras la pestaña está oculta o el teléfono se suspende. */
    suspend() {
      if (!pc) return;
      setState('reconectando', 'la pestaña pasó a segundo plano');
    },

    /** Al volver la pestaña: se consulta el estado real y se renegocia si hace falta. */
    async resumeFromSuspend() {
      if (!pc) return;
      if (pc.connectionState === 'connected') {
        setState('conectado', describeConnection());
        return;
      }
      requestRestart('el teléfono volvió a primer plano');
    },

    /** El navegador recuperó la red. */
    onNetworkBack() {
      if (!ws || ws.readyState > 1) scheduleReconnect();
      if (pc && pc.connectionState !== 'connected') requestRestart('red recuperada');
    },

    /** Batería (si el navegador la expone) para las métricas del teléfono. */
    setBattery(percent) {
      batteryPercent = typeof percent === 'number' ? percent : null;
    },

    labels: STATE_LABEL,
  };
}
