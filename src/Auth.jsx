import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, LockKeyhole, Sparkles } from 'lucide-react';
import './auth.css';
import { apiBase, clearAccount, login as accountLogin, readAccount } from './account.js';
import { clearInfiniHonSession, readInfiniHonSession, startInfiniHonLogin } from './infinihon.js';
import useRedirectGuard from './useRedirectGuard.js';
import { applySeo } from './seo.js';

/**
 * Una sola cuenta para Atelier Studio y Atelier Field.
 *
 * La cuenta vive en el servicio de Atelier (el mismo relay que conecta el
 * estudio con el teléfono). Al iniciar sesión acá, Field ya puede entrar al
 * estudio desde cualquier red sin escribir códigos.
 */
export default function Auth() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // El servicio viene del build (VITE_ATELIER_API) o de la última dirección
  // usada en este dispositivo: no se pide en el formulario.
  const apiUrl = apiBase();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [session, setSession] = useState(() => readAccount());
  const [infinihonSession, setInfinihonSession] = useState(() => readInfiniHonSession());
  const [infinihonBusy, setInfiniHonBusy] = useState(false);
  const [infinihonNotice, setInfiniHonNotice] = useState('');
  // Si el acceso con InfiniHon se cancela (o la navegación no llega a ocurrir),
  // el botón se libera solo y se avisa: nunca queda "Redirigiendo…" para siempre.
  const infinihonPending = useRef(false);
  const releaseInfiniHon = useCallback(() => {
    setInfiniHonBusy(false);
    if (!infinihonPending.current) return;
    infinihonPending.current = false;
    setInfiniHonNotice('No se completó el acceso con InfiniHon. Podés intentarlo de nuevo.');
  }, []);
  const infinihonRedirect = useRedirectGuard(releaseInfiniHon);

  useEffect(() => {
    applySeo({
      title: 'Tu cuenta — Atelier Graphics',
      description: 'Entrá a tu cuenta de Atelier Graphics con InfiniHon o con tu correo, y conectá Field con Studio.',
      path: '/auth',
      noindex: true,
    });
    const queryError = new URLSearchParams(location.search).get('error');
    if (queryError) setError(queryError);
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await accountLogin({ email, password, apiUrl });
      if (!result.ok) {
        setError(result.error || 'No se pudo completar el acceso.');
        return;
      }
      setPassword('');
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
        <section className="auth-panel" aria-labelledby="auth-title">
          <div className="auth-panel-inner">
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
                <a className="auth-preview-link" href="/dashboard">
                  Ver el panel del estudio <ArrowUpRight size={12} />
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
                      setInfiniHonNotice('');
                      infinihonPending.current = true;
                      setInfiniHonBusy(true);
                      infinihonRedirect.arm();
                      const result = await startInfiniHonLogin({ returnTo: '/auth' });
                      if (!result.ok) {
                        infinihonPending.current = false;
                        infinihonRedirect.cancel();
                        setInfiniHonBusy(false);
                        setError(result.error);
                      }
                    }}
                  >
                    <span className="auth-login-label">
                      <span className="auth-infinihon-mark" aria-hidden="true" />
                      {infinihonBusy ? 'Redirigiendo a InfiniHon…' : 'Continuar con InfiniHon'}
                    </span>
                    <ArrowRight size={18} />
                  </button>
                )}
                {infinihonNotice && !infinihonBusy && (
                  <p className="auth-infinihon-notice" role="status">
                    {infinihonNotice}
                  </p>
                )}
                <p className="auth-note auth-note-center">
                  o entrá con tu correo
                </p>
                <form className="auth-form" onSubmit={submit}>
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
                      autoComplete="current-password"
                      minLength={8}
                      required
                    />
                  </label>
                  {error && (
                    <div className="auth-error" role="alert">
                      {error}
                    </div>
                  )}
                  <button className="auth-login active" type="submit" disabled={busy}>
                    {busy ? 'Conectando…' : 'Entrar a Atelier'}
                    <ArrowRight size={18} />
                  </button>
                </form>
                <p className="auth-note">
                  ¿Todavía no tenés cuenta? Se crea en{' '}
                  <a
                    className="auth-create"
                    href="https://infinihon.vercel.app/auth/register"
                    target="_blank"
                    rel="noreferrer"
                  >
                    InfiniHon <ArrowUpRight size={11} />
                  </a>
                  . Si todavía no probaste Field, podés abrirlo sin cuenta y vincular con QR.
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
