import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Camera,
  Clapperboard,
  Globe,
  LogOut,
  Monitor,
  Radio,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import './dashboard.css';
import { apiBase, clearAccount, readAccount, studioInfo } from './account.js';
import { clearInfiniHonSession, readInfiniHonSession, startInfiniHonLogin } from './infinihon.js';

/**
 * Panel del estudio.
 *
 * No inventa datos: todo lo que muestra sale de `studioInfo()` —la misma
 * consulta que usa Field para entrar sin escribir códigos— y de la cuenta
 * guardada en este dispositivo. Si el servicio no está configurado, o el
 * Studio está apagado, se dice tal cual.
 */
const REFRESH_MS = 25000;

function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return '—';
  }
}

function clockOf(time) {
  if (!time) return '—';
  return new Date(time).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export default function Dashboard() {
  const [session, setSession] = useState(() => readAccount());
  const [infinihonSession, setInfinihonSession] = useState(() => readInfiniHonSession());
  const [infinihonBusy, setInfiniHonBusy] = useState(false);
  const [status, setStatus] = useState({ state: 'idle', data: null, error: '', at: 0 });
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Panel del estudio — Atelier Graphics';
  }, []);

  const refresh = useCallback(async () => {
    if (!session?.token) return;
    setStatus((prev) => ({ ...prev, state: prev.data ? prev.state : 'loading' }));
    const result = await studioInfo(session);
    if (!result.ok) {
      setStatus({ state: 'error', data: null, error: result.error || 'No se pudo consultar el servicio.', at: Date.now() });
      return;
    }
    setStatus({
      state: 'ok',
      data: { online: result.online, ws: result.ws, room: result.room, phones: result.phones },
      error: '',
      at: Date.now(),
    });
  }, [session]);

  useEffect(() => {
    if (!session?.token) return undefined;
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [session?.token, refresh]);

  const signOut = () => {
    clearAccount();
    setSession(null);
    setStatus({ state: 'idle', data: null, error: '', at: 0 });
  };

  const onAir = status.state === 'ok' && status.data?.online;
  const signal = status.state === 'ok' ? hostOf(status.data.ws) : '—';

  return (
    <div className="dash-page">
      <header className="dash-header">
        <a href="/" className="dash-brand" aria-label="Atelier Graphics, inicio">
          <img src="/atelier-primary.png" alt="Atelier" />
          <span>GRAPHICS</span>
        </a>
        <nav className="dash-nav" aria-label="Navegación del panel">
          <a href="/field">Field</a>
          <a href="/studio">Studio</a>
          <a href="/auth">Cuenta</a>
        </nav>
        <a href="/" className="dash-back">
          <ArrowLeft size={15} /> Inicio
        </a>
      </header>

      <main className="dash-main">
        <div className="dash-heading">
          <div className="dash-kicker">
            <span /> PANEL DEL ESTUDIO
          </div>
          <h1>
            Tu estudio,
            <br />
            <em>en vivo.</em>
          </h1>
          <p>
            El estado real de la conexión entre tu PC y el teléfono. Sin códigos inventados: si el Studio está apagado,
            acá dice que está apagado.
          </p>
        </div>

        {!session ? (
          <section className="dash-card dash-empty" aria-labelledby="dash-empty-title">
            <div className="dash-card-top">
              <span>CUENTA</span>
              <ShieldCheck size={17} />
            </div>
            <h2 id="dash-empty-title">
              Falta tu cuenta<span>.</span>
            </h2>
            <p>
              El panel muestra la sala y las conexiones de tu estudio, y eso vive en tu cuenta de Atelier. Entrá con la
              misma que usás en Studio.
            </p>
            <div className="dash-actions">
              <a className="dash-button primary" href="/auth">
                Entrar a Atelier <ArrowRight size={17} />
              </a>
              <a className="dash-button" href="/field">
                Abrir Field <ArrowUpRight size={15} />
              </a>
            </div>
          </section>
        ) : (
          <div className="dash-grid">
            <section className={`dash-card dash-status${onAir ? ' online' : ''}`} aria-labelledby="dash-status-title">
              <div className="dash-card-top">
                <span>ESTADO DEL ESTUDIO</span>
                <button className="dash-refresh" type="button" onClick={refresh} aria-label="Actualizar estado">
                  <RefreshCw size={15} className={status.state === 'loading' ? 'spinning' : ''} />
                </button>
              </div>
              <div className="dash-status-line">
                <i className={`dash-dot ${onAir ? 'online' : status.state === 'ok' ? 'offline' : 'idle'}`} />
                <h2 id="dash-status-title">
                  {status.state === 'idle' || status.state === 'loading'
                    ? 'Consultando…'
                    : status.state === 'error'
                      ? 'Sin respuesta'
                      : onAir
                        ? 'Studio en línea'
                        : 'Studio fuera de línea'}
                </h2>
              </div>
              <p className="dash-status-note">
                {status.state === 'error'
                  ? status.error
                  : status.state === 'ok' && !onAir
                    ? 'La cuenta existe, pero ninguna PC está abierta con Studio ahora mismo.'
                    : 'La PC y este teléfono comparten la misma cuenta de Atelier.'}
              </p>
              <dl className="dash-metrics">
                <div>
                  <dt>SALA</dt>
                  <dd>{status.data?.room || '—'}</dd>
                </div>
                <div>
                  <dt>TELÉFONOS</dt>
                  <dd>{status.state === 'ok' ? String(status.data.phones) : '—'}</dd>
                </div>
                <div>
                  <dt>SEÑAL</dt>
                  <dd>{signal}</dd>
                </div>
                <div>
                  <dt>CONSULTA</dt>
                  <dd>{clockOf(status.at)}</dd>
                </div>
              </dl>
            </section>

            <section className="dash-card" aria-labelledby="dash-account-title">
              <div className="dash-card-top">
                <span>CUENTA</span>
                <ShieldCheck size={17} />
              </div>
              <h3 id="dash-account-title">{session.account.name || 'Tu estudio'}</h3>
              <dl className="dash-rows">
                <div>
                  <dt>CORREO</dt>
                  <dd>{session.account.email}</dd>
                </div>
                <div>
                  <dt>ID</dt>
                  <dd>{session.account.id}</dd>
                </div>
                <div>
                  <dt>SERVICIO</dt>
                  <dd>{hostOf(session.apiUrl || apiBase())}</dd>
                </div>
              </dl>
              <button className="dash-link" type="button" onClick={signOut}>
                <LogOut size={14} /> Cerrar sesión
              </button>
            </section>

            <section className="dash-card" aria-labelledby="dash-infinihon-title">
              <div className="dash-card-top">
                <span>INFINIHON</span>
                <Globe size={17} />
              </div>
              {infinihonSession ? (
                <>
                  <h3 id="dash-infinihon-title">Conectado</h3>
                  <p className="dash-copy">{infinihonSession.profile.email}</p>
                  <button
                    className="dash-link"
                    type="button"
                    onClick={() => {
                      clearInfiniHonSession();
                      setInfinihonSession(null);
                    }}
                  >
                    Desconectar InfiniHon
                  </button>
                </>
              ) : (
                <>
                  <h3 id="dash-infinihon-title">Sin conectar</h3>
                  <p className="dash-copy">La cuenta de InfiniHon abre el camino a Atelier sin otra contraseña.</p>
                  <button
                    className="dash-button primary small"
                    type="button"
                    disabled={infinihonBusy}
                    onClick={async () => {
                      setError('');
                      setInfiniHonBusy(true);
                      const result = await startInfiniHonLogin({ returnTo: '/dashboard' });
                      if (!result.ok) {
                        setInfiniHonBusy(false);
                        setError(result.error);
                      }
                    }}
                  >
                    <span className="dash-infinihon-label">
                      <span className="dash-infinihon-mark" aria-hidden="true" />
                      {infinihonBusy ? 'Redirigiendo…' : 'Conectar InfiniHon'}
                    </span>
                    <ArrowRight size={15} />
                  </button>
                </>
              )}
            </section>

            <section className="dash-card dash-guide" aria-labelledby="dash-guide-title">
              <div className="dash-card-top">
                <span>CÓMO CONECTAR FIELD</span>
                <Radio size={17} />
              </div>
              <h3 id="dash-guide-title">Tres pasos, sin cables</h3>
              <ol className="dash-steps">
                <li>
                  <span>01</span>
                  <Monitor size={18} />
                  <div>
                    <strong>Abrí Studio en la PC</strong>
                    <small>Con esta misma cuenta. Ahí se genera el QR y la sala del estudio.</small>
                  </div>
                </li>
                <li>
                  <span>02</span>
                  <Smartphone size={18} />
                  <div>
                    <strong>Abrí Field en el teléfono</strong>
                    <small>Escaneá el QR que muestra Studio, o escribí el código.</small>
                  </div>
                </li>
                <li>
                  <span>03</span>
                  <Camera size={18} />
                  <div>
                    <strong>Verificá la señal</strong>
                    <small>La tarjeta de estado de arriba se actualiza sola cada {REFRESH_MS / 1000} segundos.</small>
                  </div>
                </li>
              </ol>
              <div className="dash-actions">
                <a className="dash-button primary" href="/field">
                  Abrir Field <ArrowUpRight size={15} />
                </a>
                <a className="dash-button" href="/studio">
                  <Clapperboard size={15} /> Ver Studio
                </a>
              </div>
            </section>
          </div>
        )}

        {error && (
          <div className="dash-error" role="alert">
            {error}
          </div>
        )}
      </main>

      <footer className="dash-footer">
        <span>
          ATELIER GRAPHICS <i> / </i> PANEL DEL ESTUDIO
        </span>
        <span>
          UN PROYECTO DE{' '}
          <a href="https://infinihon.vercel.app/" target="_blank" rel="noreferrer">
            INFINIHON CORP. <ArrowUpRight size={12} />
          </a>
        </span>
      </footer>
    </div>
  );
}
