import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, LockKeyhole, Sparkles } from 'lucide-react';
import './auth.css';
import { apiBase, clearAccount, login as accountLogin, readAccount, register as accountRegister } from './account.js';
import { clearInfiniHonSession, readInfiniHonSession, startInfiniHonLogin } from './infinihon.js';

/**
 * Una sola cuenta para Atelier Studio y Atelier Field.
 *
 * La cuenta vive en el servicio de Atelier (el mismo relay que conecta el
 * estudio con el teléfono). Al iniciar sesión acá, Field ya puede entrar al
 * estudio desde cualquier red sin escribir códigos.
 */
export default function Auth() {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [apiUrl, setApiUrl] = useState(apiBase());
  // Si el build ya trae VITE_ATELIER_API, el operador no ve la dirección.
  const [editService, setEditService] = useState(() => !apiBase());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [session, setSession] = useState(() => readAccount());
  const [infinihonSession, setInfinihonSession] = useState(() => readInfiniHonSession());
  const [infinihonBusy, setInfiniHonBusy] = useState(false);

  useEffect(() => {
    document.title = 'Tu cuenta — Atelier Graphics';
    const queryError = new URLSearchParams(location.search).get('error');
    if (queryError) setError(queryError);
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (mode === 'register' && password !== confirm) {
      setError('Las dos contraseñas no coinciden.');
      return;
    }
    setBusy(true);
    try {
      const result =
        mode === 'register'
          ? await accountRegister({ email, password, name, apiUrl })
          : await accountLogin({ email, password, apiUrl });
      if (!result.ok) {
        setError(result.error || 'No se pudo completar el acceso.');
        return;
      }
      setPassword('');
      setConfirm('');
      setSession(result.session);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <header className="auth-header">
        <a href="/" className="auth-brand" aria-label="Atelier Graphics, inicio">
          <img src="/atelier-primary.png" alt="Atelier" />
          <span>GRAPHICS</span>
        </a>
        <a href="/" className="auth-back">
          <ArrowLeft size={15} /> Volver al inicio
        </a>
      </header>
      <main className="auth-main">
        <section className="auth-story" aria-label="Atelier Graphics">
          <div className="auth-label">
            <span /> TU ESPACIO PARA CREAR
          </div>
          <h1>
            Una cuenta.
            <br />
            <em>Muchas historias.</em>
            <Sparkles className="auth-heading-spark" size={24} aria-hidden="true" />
          </h1>
          <p>
            La misma cuenta en Atelier Studio y en Atelier Field. El estudio y el teléfono se encuentran solos, desde
            cualquier red.
          </p>
          <div className="auth-visual">
            <div className="auth-visual-top">
              <span>ATELIER GRAPHICS</span>
              <Sparkles size={18} />
            </div>
            <img src="/atelier-architecture.png" alt="Composición de arquitectura geométrica" />
            <div className="auth-visual-bottom">
              <span>CREA / CONECTA / CUENTA</span>
              <span>01 — 02</span>
            </div>
          </div>
        </section>
        <section className="auth-panel" aria-labelledby="auth-title">
          <div className="auth-panel-inner">
            <div className="auth-panel-top">
              <img src="/atelier-mark.svg" alt="" />
              <span>ATELIER GRAPHICS</span>
            </div>
            <div className="auth-label">
              <span /> {session ? 'SESIÓN INICIADA' : 'BIENVENIDO A ATELIER'}
            </div>

            {session ? (
              <>
                <h2 id="auth-title">
                  Todo listo
                  <span>.</span>
                </h2>
                <p className="auth-intro">
                  Estás como <strong>{session.account.email}</strong>. Abrí Field y conectá tu cámara: tu Studio
                  aparece si está abierto con esta misma cuenta.
                </p>
                <div className="auth-session">
                  <div>
                    <span>CUENTA</span>
                    <strong>{session.account.name || session.account.email}</strong>
                  </div>
                  <div>
                    <span>ESTUDIO</span>
                    <strong>{session.account.id}</strong>
                  </div>
                  {infinihonSession && (
                    <div>
                      <span>INFINIHON</span>
                      <strong>{infinihonSession.profile.email}</strong>
                    </div>
                  )}
                </div>
                <a className="auth-login active" href="/field">
                  Abrir Atelier Field <ArrowRight size={18} />
                </a>
                <button
                  className="auth-switch"
                  type="button"
                  onClick={() => {
                    clearAccount();
                    setSession(null);
                    setMode('login');
                  }}
                >
                  Usar otra cuenta
                </button>
                {infinihonSession && (
                  <button
                    className="auth-switch"
                    type="button"
                    style={{ marginLeft: 16 }}
                    onClick={() => {
                      clearInfiniHonSession();
                      setInfinihonSession(null);
                    }}
                  >
                    Desconectar InfiniHon
                  </button>
                )}
              </>
            ) : (
              <>
                <h2 id="auth-title">
                  Tu historia
                  <br />
                  comienza aquí<span>.</span>
                </h2>
                <p className="auth-intro">
                  Creá tu cuenta o entrá en la que ya usás en Studio. No necesitás instalar nada más.
                </p>
                {infinihonSession ? (
                  <div className="auth-session" style={{ marginBottom: 16 }}>
                    <div>
                      <span>INFINIHON</span>
                      <strong>{infinihonSession.profile.email}</strong>
                    </div>
                    <button
                      className="auth-switch"
                      type="button"
                      style={{ marginTop: 6 }}
                      onClick={() => {
                        clearInfiniHonSession();
                        setInfinihonSession(null);
                      }}
                    >
                      Desconectar InfiniHon
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="auth-login active"
                    disabled={infinihonBusy}
                    onClick={async () => {
                      setError('');
                      setInfiniHonBusy(true);
                      const result = await startInfiniHonLogin({ returnTo: '/auth' });
                      if (!result.ok) {
                        setInfiniHonBusy(false);
                        setError(result.error);
                      }
                    }}
                  >
                    {infinihonBusy ? 'Redirigiendo a InfiniHon…' : 'Continuar con InfiniHon'}
                    <ArrowRight size={18} />
                  </button>
                )}
                <p className="auth-note" style={{ textAlign: 'center', margin: '14px 0 18px' }}>
                  o continúa con tu correo
                </p>
                <div className="auth-mode" role="tablist" aria-label="Acceso o registro">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'login'}
                    className={mode === 'login' ? 'chosen' : ''}
                    onClick={() => setMode('login')}
                  >
                    Entrar
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'register'}
                    className={mode === 'register' ? 'chosen' : ''}
                    onClick={() => setMode('register')}
                  >
                    Crear cuenta
                  </button>
                </div>
                <form className="auth-form" onSubmit={submit}>
                  {mode === 'register' && (
                    <label>
                      <span>NOMBRE DEL ESTUDIO</span>
                      <input
                        type="text"
                        value={name}
                        maxLength={60}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Canal 8, móvil de exteriores…"
                      />
                    </label>
                  )}
                  <label>
                    <span>CORREO</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      placeholder="tu@correo.com"
                      required
                    />
                  </label>
                  <label>
                    <span>CONTRASEÑA</span>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                      minLength={8}
                      required
                    />
                  </label>
                  {mode === 'register' && (
                    <label>
                      <span>REPETIR CONTRASEÑA</span>
                      <input
                        type="password"
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                        autoComplete="new-password"
                        minLength={8}
                        required
                      />
                    </label>
                  )}
                  {editService ? (
                    <label>
                      <span>SERVICIO DE ATELIER</span>
                      <input
                        type="url"
                        value={apiUrl}
                        onChange={(e) => setApiUrl(e.target.value)}
                        placeholder="https://relay.midominio.com"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                      />
                    </label>
                  ) : (
                    <>
                      <p className="auth-note">
                        Servicio configurado: <strong>{apiUrl.replace(/^https?:\/\//, '')}</strong>
                      </p>
                      <button className="auth-switch" type="button" onClick={() => setEditService(true)}>
                        Cambiar servicio
                      </button>
                    </>
                  )}
                  {error && (
                    <div className="auth-error" role="alert">
                      {error}
                    </div>
                  )}
                  <button className="auth-login active" type="submit" disabled={busy}>
                    {busy ? 'Conectando…' : mode === 'register' ? 'Crear mi cuenta' : 'Entrar a Atelier'}
                    <ArrowRight size={18} />
                  </button>
                </form>
                <p className="auth-note">
                  {mode === 'register'
                    ? 'La cuenta es la misma para Studio y Field. Guardá la contraseña: protege el acceso a tu estudio.'
                    : 'Si todavía no probaste Field, podés abrirlo sin cuenta y vincular con QR.'}
                </p>
              </>
            )}

            <div className="auth-divider" />
            <div className="auth-explore">
              <div>
                <strong>¿Estás probando Atelier Field?</strong>
                <p>Podés abrir la cámara y usar el código del QR sin iniciar sesión.</p>
              </div>
              <a href="/field">
                Abrir Field <ArrowUpRight size={16} />
              </a>
            </div>
            <div className="auth-secure">
              <LockKeyhole size={15} />
              <span>La contraseña viaja solo al servicio de tu estudio y nunca se guarda en este dispositivo.</span>
            </div>
          </div>
        </section>
      </main>
      <footer className="auth-footer">
        <span>
          ATELIER GRAPHICS <i> / </i> HECHO PARA CONTAR HISTORIAS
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
