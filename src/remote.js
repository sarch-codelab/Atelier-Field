/**
 * ATELIER FIELD — control remoto del estudio por cuenta.
 *
 * Es el otro camino del mismo túnel: con la cuenta abierta, el teléfono entra
 * a la sala de control de la PC (`kind: 'remote'`) y manda comandos cortos
 * —grabar, escena, tanda— sin códigos ni estar en la misma red.
 *
 * Lo que este módulo NO hace: decidir qué se puede ejecutar. La lista blanca
 * vive en la PC; acá solo se envían los comandos de la interfaz y se pinta el
 * estado que la PC reporta. Nada se inventa: si no llega estado, se muestra
 * «—».
 */

const PROTOCOL_VERSION = 1;
const MAX_FRAME_CHARS = 64 * 1024;

/**
 * @param {object} options
 * @param {string} options.wsUrl `wss://…/relay`
 * @param {string} options.token access token de la cuenta (InfiniHon)
 * @param {(text:string) => void} [options.onError]
 */
export function createRemoteControl({ wsUrl = '', token = '', onError = () => {} } = {}) {
  let socket = null;
  let closed = false;
  let retry = 0;
  let timer = null;
  let status = 'desconectado';
  let state = {};
  const listeners = new Set();

  const emit = () => {
    const snapshot = { status, state };
    for (const listener of [...listeners]) {
      try {
        listener(snapshot);
      } catch {
        /* la interfaz no debe romper el enlace */
      }
    }
  };

  const setStatus = (next) => {
    if (status === next) return;
    status = next;
    emit();
  };

  const send = (payload) => {
    if (!socket || socket.readyState !== 1) return false;
    try {
      socket.send(JSON.stringify({ v: PROTOCOL_VERSION, ...payload }));
      return true;
    } catch {
      return false;
    }
  };

  const schedule = () => {
    if (closed) return;
    retry += 1;
    const delay = Math.min(15000, 1500 * 2 ** Math.max(0, retry - 1));
    clearTimeout(timer);
    timer = setTimeout(connect, delay);
  };

  function connect() {
    if (closed) return;
    setStatus('conectando');
    let next;
    try {
      next = new WebSocket(wsUrl);
    } catch {
      schedule();
      return;
    }
    socket = next;

    next.onopen = () => {
      retry = 0;
      // La cuenta es la credencial: el relay resuelve la sala de control.
      next.send(JSON.stringify({ v: PROTOCOL_VERSION, type: 'join', token, kind: 'remote' }));
    };

    next.onmessage = (event) => {
      if (typeof event.data !== 'string' || event.data.length > MAX_FRAME_CHARS) return;
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!message || typeof message !== 'object') return;

      if (message.type === 'joined') {
        setStatus('conectado');
        send({ api: 'state' });
        return;
      }
      if (message.type === 'remote-state') {
        state = message.state && typeof message.state === 'object' ? message.state : {};
        emit();
        return;
      }
      if (message.type === 'remote-error') {
        onError(message.error || 'El estudio no pudo ejecutar el comando.');
        return;
      }
      if (message.type === 'error') {
        // `remote_offline` es informativo: la PC está, pero el control no está encendido.
        setStatus(message.code === 'remote_offline' ? 'apagado' : 'error');
        onError(message.message || 'Sin control remoto del estudio.');
        return;
      }
      if (message.type === 'host-gone') {
        setStatus('reconectando');
        try {
          next.close();
        } catch {
          /* ya cerrado */
        }
      }
    };

    next.onclose = () => {
      socket = null;
      if (closed) return;
      setStatus('reconectando');
      schedule();
    };
    next.onerror = () => {
      /* onclose decide el reintento */
    };
  }

  connect();

  return {
    /** Suscripción al estado. Devuelve la función para quitarse. */
    subscribe(listener) {
      listeners.add(listener);
      listener({ status, state });
      return () => listeners.delete(listener);
    },
    snapshot: () => ({ status, state }),
    /** Envía un comando; la PC decide si lo acepta. */
    command(...cmd) {
      return send({ api: 'cmd', cmd });
    },
    refresh() {
      return send({ api: 'state' });
    },
    close() {
      closed = true;
      clearTimeout(timer);
      try {
        socket?.close();
      } catch {
        /* ya cerrado */
      }
      socket = null;
    },
  };
}
