import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  ChevronRight,
  Clapperboard,
  Globe,
  LayoutDashboard,
  LogOut,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Signal,
  Smartphone,
  TriangleAlert,
  UserRound,
} from 'lucide-react';
import './dashboard.css';
import { apiBase, isSecureSignal, sessionFromInfiniHon, studioFromRelay } from './account.js';
import { clearInfiniHonSession, readInfiniHonSession, startInfiniHonLogin } from './infinihon.js';
import useRedirectGuard from './useRedirectGuard.js';
import { applySeo } from './seo.js';

/**
 * PANEL DEL ESTUDIO — consola de producto.
 *
 * Todo lo que se ve acá se mide: cada consulta a `GET /studios` del relay deja una
 * muestra con hora, estado, teléfonos y latencia. El gráfico, la tabla de
 * registro y la disponibilidad salen de esas muestras reales de la sesión
 * abierta. Cuando no hay datos, el panel lo dice; no rellena con números de
 * ejemplo.
 */
const REFRESH_MS = 25000;
const MAX_SAMPLES = 60;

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

function sinceOf(time, now) {
  if (!time) return 'sin consultas';
  const seconds = Math.max(0, Math.round((now - time) / 1000));
  if (seconds < 60) return `hace ${seconds} s`;
  const minutes = Math.round(seconds / 60);
  return `hace ${minutes} min`;
}

function initialsOf(session) {
  const source = session?.account?.name || session?.account?.email || 'A';
  const parts = String(source).replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean);
  return (parts[0]?.[0] || 'A').toUpperCase() + (parts[1]?.[0] || '').toUpperCase();
}

/* Gráfico de área: teléfonos vinculados a lo largo de la sesión. */
function PhonesChart({ samples }) {
  const width = 640;
  const height = 190;
  const padX = 26;
  const baseY = height - 30;
  const topY = 18;
  const points = samples.slice(-30);

  if (points.length < 2) {
    return (
      <div className="dash-chart-empty">
        <Signal size={20} />
        <p>
          Recolectando datos… El gráfico se dibuja con las consultas reales de esta sesión: dejá el panel abierto un
          momento.
        </p>
      </div>
    );
  }

  const max = Math.max(1, ...points.map((p) => p.phones));
  const step = (width - padX * 2) / (points.length - 1);
  const xOf = (index) => padX + index * step;
  const yOf = (value) => baseY - (value / max) * (baseY - topY);
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(p.phones).toFixed(1)}`).join(' ');
  const area = `${line} L${xOf(points.length - 1).toFixed(1)},${baseY} L${padX},${baseY} Z`;
  const ticks = [0, 0.5, 1];

  return (
    <svg className="dash-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Teléfonos vinculados durante la sesión">
      <defs>
        <linearGradient id="dash-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c9f47d" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#c9f47d" stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((tick) => (
        <line
          key={tick}
          x1={padX}
          x2={width - padX}
          y1={baseY - tick * (baseY - topY)}
          y2={baseY - tick * (baseY - topY)}
          className="dash-chart-grid"
        />
      ))}
      <text x={4} y={baseY - 0.5 * (baseY - topY) + 4} className="dash-chart-label">
        {Math.ceil(max / 2)}
      </text>
      <text x={4} y={baseY + 4} className="dash-chart-label">
        0
      </text>
      <path d={area} fill="url(#dash-area)" />
      <path d={line} className="dash-chart-line" />
      {points.map((p, i) => (
        <circle
          key={p.at}
          cx={xOf(i)}
          cy={yOf(p.phones)}
          r={i === points.length - 1 ? 3.6 : 2.2}
          className={i === points.length - 1 ? 'dash-chart-dot current' : 'dash-chart-dot'}
        />
      ))}
      <text x={padX} y={height - 8} className="dash-chart-label">
        {clockOf(points[0].at)}
      </text>
      <text x={width - padX} y={height - 8} className="dash-chart-label" textAnchor="end">
        {clockOf(points[points.length - 1].at)}
      </text>
    </svg>
  );
}

export default function Dashboard() {
  const [infinihonSession, setInfinihonSession] = useState(() => readInfiniHonSession());
  // La cuenta es la de InfiniHon: de ahí sale la sesión que dibuja el panel.
  const session = useMemo(() => sessionFromInfiniHon(infinihonSession), [infinihonSession]);
  const [infinihonBusy, setInfiniHonBusy] = useState(false);
  const [infinihonNotice, setInfiniHonNotice] = useState('');
  const infinihonPending = useRef(false);
  const releaseInfiniHon = useCallback(() => {
    setInfiniHonBusy(false);
    if (!infinihonPending.current) return;
    infinihonPending.current = false;
    setInfiniHonNotice('No se completó el acceso con InfiniHon. Podés intentarlo de nuevo.');
  }, []);
  const infinihonRedirect = useRedirectGuard(releaseInfiniHon);
  const [samples, setSamples] = useState([]);
  const [pending, setPending] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState('');
  const inFlight = useRef(false);

  useEffect(() => {
    applySeo({
      title: 'Panel del estudio — Atelier Graphics',
      description: 'Estado del estudio, teléfonos vinculados y señal de Atelier Field.',
      path: '/dashboard',
      noindex: true,
    });
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);

  const refresh = useCallback(async () => {
    if (!session?.token || inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    const startedAt = performance.now();
    const result = await studioFromRelay({ token: session.token, apiUrl: session.apiUrl });
    const latency = Math.round(performance.now() - startedAt);
    const sample = {
      at: Date.now(),
      ok: result.ok === true,
      online: result.ok === true && result.online === true,
      phones: result.ok === true ? result.phones : 0,
      room: result.ok === true ? result.room : '',
      ws: result.ok === true ? result.ws : '',
      latency,
      error: result.ok ? '' : result.error || 'Sin respuesta del servicio.',
    };
    setSamples((prev) => [...prev, sample].slice(-MAX_SAMPLES));
    setNow(sample.at);
    setPending(false);
    inFlight.current = false;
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

  const last = samples.length ? samples[samples.length - 1] : null;
  const connected = samples.filter((s) => s.ok);
  const availability = connected.length ? Math.round((connected.filter((s) => s.online).length / connected.length) * 100) : null;
  const serviceUrl = session?.apiUrl || apiBase();
  const secure = isSecureSignal(last?.ws);

  const checks = useMemo(
    () => [
      {
        label: 'Cuenta con sesión',
        detail: session?.account?.email || 'Sin cuenta',
        ok: Boolean(session?.token),
      },
      {
        label: 'Servicio configurado',
        detail: serviceUrl ? hostOf(serviceUrl) : 'Falta VITE_ATELIER_API',
        ok: Boolean(serviceUrl),
      },
      {
        label: 'Studio en línea',
        detail: last ? (last.online ? 'Respondiendo ahora' : 'Ninguna PC abierta') : 'Sin consultar',
        ok: Boolean(last?.online),
      },
      {
        label: 'Señal segura (wss)',
        detail: last?.ws ? hostOf(last.ws) : 'Aún sin datos',
        ok: secure,
      },
      {
        label: 'Teléfonos vinculados',
        detail: last ? `${last.phones} en la sala` : 'Sin consultar',
        ok: Boolean(last?.phones),
      },
    ],
    [last, secure, serviceUrl, session],
  );

  const failedChecks = checks.filter((check) => !check.ok).length;
  const signOut = () => {
    clearInfiniHonSession();
    setInfiniHonSession(null);
    setSamples([]);
  };

  return (
    <div className="dash">
      <aside className="dash-side">
        <a className="dash-brand" href="/" aria-label="Atelier Graphics, inicio">
          <img src="/atelier-primary.png" alt="Atelier" />
          <span>GRAPHICS</span>
        </a>

        <nav className="dash-menu" aria-label="Secciones del panel">
          <p>PRINCIPAL</p>
          <a href="/dashboard" className="active" aria-current="page">
            <LayoutDashboard size={16} /> Panel del estudio
          </a>
          <a href="/field">
            <Camera size={16} /> Atelier Field
          </a>
          <a href="/studio">
            <Clapperboard size={16} /> Atelier Studio
          </a>
          <p>CUENTA</p>
          <a href="/auth">
            <UserRound size={16} /> Acceso y cuenta
          </a>
          <a href="https://infinihon.vercel.app/" target="_blank" rel="noreferrer">
            <Globe size={16} /> InfiniHon Corp. <ArrowUpRight size={12} />
          </a>
        </nav>

        <div className="dash-side-foot">
          <div className="dash-service">
            <span className={`dash-dot ${last?.online ? 'online' : last?.ok ? 'offline' : 'idle'}`} />
            <div>
              <strong>{last?.online ? 'Servicio en línea' : last?.ok ? 'Studio apagado' : 'Sin datos'}</strong>
              <small>{serviceUrl ? hostOf(serviceUrl) : 'sin servicio configurado'}</small>
            </div>
          </div>
          <button className="dash-signout" type="button" onClick={signOut} disabled={!session}>
            <LogOut size={14} /> Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="dash-body">
        <header className="dash-top">
          <div className="dash-crumbs">
            <span>ATELIER</span>
            <ChevronRight size={13} />
            <strong>Panel del estudio</strong>
          </div>
          <div className="dash-top-actions">
            <span className={`dash-live ${pending ? 'pending' : last?.online ? 'on' : ''}`}>
              <i />
              {pending ? 'Consultando' : last?.online ? 'En vivo' : 'En espera'}
            </span>
            <button className="dash-icon-button" type="button" onClick={refresh} disabled={!session || pending} aria-label="Actualizar estado">
              <RefreshCw size={15} className={pending ? 'spinning' : ''} />
            </button>
            <span className="dash-updated">{last ? `Actualizado ${sinceOf(last.at, now)}` : 'Sin consultas'}</span>
            <span className="dash-avatar" title={session?.account?.email || 'Sin sesión'}>
              {initialsOf(session)}
            </span>
          </div>
        </header>

        <nav className="dash-mobile-nav" aria-label="Secciones del panel">
          <a href="/dashboard" className="active" aria-current="page">
            Panel
          </a>
          <a href="/field">Field</a>
          <a href="/studio">Studio</a>
          <a href="/auth">Cuenta</a>
        </nav>

        <main className="dash-content">
          <div className="dash-title">
            <div>
              <h1>Panel del estudio</h1>
              <p>
                {session
                  ? `${session.account.name || session.account.email} · sala ${last?.room || 'sin datos'}`
                  : 'Iniciá sesión para ver la sala y las conexiones de tu estudio.'}
              </p>
            </div>
            <div className="dash-title-actions">
              <a className="dash-button primary" href="/field">
                Abrir Field <ArrowUpRight size={15} />
              </a>
            </div>
          </div>

          {!session ? (
            <section className="dash-card dash-empty">
              <span className="dash-empty-icon">
                <ShieldCheck size={22} />
              </span>
              <h2>Este panel vive en tu cuenta</h2>
              <p>
                La sala, los teléfonos vinculados y la señal son datos privados de tu estudio. Entrá con la misma cuenta
                que usás en Atelier Studio y volvé acá.
              </p>
              <a className="dash-button primary" href="/auth">
                Entrar a Atelier <ArrowUpRight size={15} />
              </a>
            </section>
          ) : (
            <>
              <div className="dash-kpis">
                <article className="dash-kpi">
                  <header>
                    <span>ESTADO DEL STUDIO</span>
                    <Monitor size={15} />
                  </header>
                  <strong className={last?.online ? 'ok' : last?.ok ? 'bad' : ''}>
                    {last ? (last.online ? 'En línea' : 'Apagado') : '—'}
                  </strong>
                  <small>{last ? (last.online ? 'Recibiendo señal' : 'Sin PC abierta con Studio') : 'Esperando la primera consulta'}</small>
                </article>
                <article className="dash-kpi">
                  <header>
                    <span>TELÉFONOS</span>
                    <Smartphone size={15} />
                  </header>
                  <strong>{last ? last.phones : '—'}</strong>
                  <small>vinculados a la sala</small>
                </article>
                <article className="dash-kpi">
                  <header>
                    <span>LATENCIA</span>
                    <Signal size={15} />
                  </header>
                  <strong>{last ? `${last.latency} ms` : '—'}</strong>
                  <small>consulta al servicio</small>
                </article>
                <article className="dash-kpi">
                  <header>
                    <span>DISPONIBILIDAD</span>
                    <ShieldCheck size={15} />
                  </header>
                  <strong>{availability === null ? '—' : `${availability}%`}</strong>
                  <small>{connected.length ? `${connected.length} consultas en esta sesión` : 'sin muestras aún'}</small>
                </article>
              </div>

              {last && !last.ok && (
                <div className="dash-alert" role="alert">
                  <TriangleAlert size={16} />
                  <div>
                    <strong>El servicio no respondió.</strong>
                    <p>{last.error}</p>
                  </div>
                </div>
              )}

              <div className="dash-columns">
                <div className="dash-column-main">
                  <section className="dash-card">
                    <header className="dash-card-head">
                      <div>
                        <h2>Teléfonos vinculados</h2>
                        <p>Muestras de esta sesión · cada {REFRESH_MS / 1000} s</p>
                      </div>
                      <span className={`dash-chip ${last?.online ? 'on' : ''}`}>{last?.online ? 'EN VIVO' : 'EN ESPERA'}</span>
                    </header>
                    <PhonesChart samples={samples} />
                  </section>

                  <section className="dash-card">
                    <header className="dash-card-head">
                      <div>
                        <h2>Registro de consultas</h2>
                        <p>Lo último que respondió el servicio</p>
                      </div>
                      <button className="dash-link" type="button" onClick={refresh} disabled={pending}>
                        <RefreshCw size={13} /> Consultar ahora
                      </button>
                    </header>
                    <div className="dash-table-wrap">
                      <table className="dash-table">
                        <thead>
                          <tr>
                            <th scope="col">HORA</th>
                            <th scope="col">RESULTADO</th>
                            <th scope="col">SALA</th>
                            <th scope="col" className="num">
                              TELÉFONOS
                            </th>
                            <th scope="col" className="num">
                              LATENCIA
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {samples.length === 0 && (
                            <tr>
                              <td colSpan={5} className="dash-table-empty">
                                Todavía no hay consultas. Se registran solas cada {REFRESH_MS / 1000} segundos.
                              </td>
                            </tr>
                          )}
                          {[...samples]
                            .reverse()
                            .slice(0, 8)
                            .map((sample) => (
                              <tr key={sample.at}>
                                <td className="mono">{clockOf(sample.at)}</td>
                                <td>
                                  <span className={`dash-tag ${sample.online ? 'on' : sample.ok ? 'off' : 'error'}`}>
                                    {sample.online ? 'En línea' : sample.ok ? 'Apagado' : 'Error'}
                                  </span>
                                </td>
                                <td className="mono">{sample.room || '—'}</td>
                                <td className="num">{sample.ok ? sample.phones : '—'}</td>
                                <td className="num">{sample.latency} ms</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>

                <div className="dash-column-side">
                  <section className="dash-card">
                    <header className="dash-card-head">
                      <div>
                        <h2>Diagnóstico</h2>
                        <p>{failedChecks === 0 ? 'Todo en orden' : `${failedChecks} punto${failedChecks > 1 ? 's' : ''} por revisar`}</p>
                      </div>
                      <span className={`dash-chip ${failedChecks === 0 ? 'on' : 'warn'}`}>{failedChecks === 0 ? 'OK' : 'REVISAR'}</span>
                    </header>
                    <ul className="dash-checks">
                      {checks.map((check) => (
                        <li key={check.label} className={check.ok ? 'ok' : 'warn'}>
                          <i>{check.ok ? '✓' : '!'}</i>
                          <div>
                            <strong>{check.label}</strong>
                            <small>{check.detail}</small>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>

                  <section className="dash-card">
                    <header className="dash-card-head">
                      <div>
                        <h2>Cuenta</h2>
                        <p>{session.account.id}</p>
                      </div>
                      <UserRound size={15} />
                    </header>
                    <dl className="dash-facts">
                      <div>
                        <dt>ESTUDIO</dt>
                        <dd>{session.account.name || 'Sin nombre'}</dd>
                      </div>
                      <div>
                        <dt>CORREO</dt>
                        <dd>{session.account.email}</dd>
                      </div>
                      <div>
                        <dt>SERVICIO</dt>
                        <dd>{hostOf(serviceUrl)}</dd>
                      </div>
                      <div>
                        <dt>INFINIHON</dt>
                        <dd>{infinihonSession ? infinihonSession.profile.email : 'Sin conectar'}</dd>
                      </div>
                    </dl>
                    {infinihonSession ? (
                      <button
                        className="dash-link danger"
                        type="button"
                        onClick={() => {
                          clearInfiniHonSession();
                          setInfinihonSession(null);
                        }}
                      >
                        Desconectar InfiniHon
                      </button>
                    ) : (
                      <button
                        className="dash-button"
                        type="button"
                        disabled={infinihonBusy}
                        onClick={async () => {
                          setError('');
                          setInfiniHonNotice('');
                          infinihonPending.current = true;
                          setInfiniHonBusy(true);
                          infinihonRedirect.arm();
                          const result = await startInfiniHonLogin({ returnTo: '/dashboard' });
                          if (!result.ok) {
                            infinihonPending.current = false;
                            infinihonRedirect.cancel();
                            setInfiniHonBusy(false);
                            setError(result.error);
                          }
                        }}
                      >
                        <span className="dash-infinihon-label">
                          <span className="dash-infinihon-mark" aria-hidden="true" />
                          {infinihonBusy ? 'Redirigiendo…' : 'Conectar InfiniHon'}
                        </span>
                      </button>
                    )}
                    {infinihonNotice && !infinihonBusy && (
                      <p className="dash-notice" role="status">
                        {infinihonNotice}
                      </p>
                    )}
                  </section>

                  <section className="dash-card">
                    <header className="dash-card-head">
                      <div>
                        <h2>Para conectar Field</h2>
                        <p>Sin cables, misma cuenta</p>
                      </div>
                      <Camera size={15} />
                    </header>
                    <ol className="dash-steps">
                      <li>
                        <span>01</span>
                        <p>Abrí Studio en la PC con esta cuenta y generá el QR.</p>
                      </li>
                      <li>
                        <span>02</span>
                        <p>En el teléfono, abrí Field y escaneá ese QR.</p>
                      </li>
                      <li>
                        <span>03</span>
                        <p>Volvé acá: el estado y los teléfonos se actualizan solos.</p>
                      </li>
                    </ol>
                    <a className="dash-button" href="/studio">
                      Ver Atelier Studio <ArrowUpRight size={15} />
                    </a>
                  </section>
                </div>
              </div>
            </>
          )}

          {error && (
            <div className="dash-alert error" role="alert">
              <TriangleAlert size={16} />
              <div>
                <strong>No se pudo conectar InfiniHon.</strong>
                <p>{error}</p>
              </div>
            </div>
          )}
        </main>

        <footer className="dash-footer">
          <span>ATELIER GRAPHICS · PANEL DEL ESTUDIO</span>
          <span>
            UN PROYECTO DE{' '}
            <a href="https://infinihon.vercel.app/" target="_blank" rel="noreferrer">
              INFINIHON CORP. <ArrowUpRight size={11} />
            </a>
          </span>
        </footer>
      </div>
    </div>
  );
}
