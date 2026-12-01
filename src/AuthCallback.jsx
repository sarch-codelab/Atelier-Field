import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import './auth.css';
import { completeInfiniHonLogin } from './infinihon.js';
import { applySeo } from './seo.js';

/**
 * /auth/callback — vuelta del consentimiento de InfiniHon.
 * No tiene UI propia más allá del estado: canjea el código y vuelve a /auth
 * (o a donde el usuario iba) con la sesión ya guardada.
 */
export default function AuthCallback() {
  const [status, setStatus] = useState('working'); // working | done | error
  const [message, setMessage] = useState('');
  const [target, setTarget] = useState('/auth');

  useEffect(() => {
    applySeo({ title: 'Conectando tu cuenta — Atelier Graphics', path: '/auth/callback', noindex: true });
    let cancelled = false;
    (async () => {
      const result = await completeInfiniHonLogin();
      if (cancelled) return;
      if (!result.ok) {
        setStatus('error');
        setMessage(result.error);
        return;
      }
      setStatus('done');
      setMessage(result.session.profile.email);
      setTarget(result.session.returnTo || '/auth');
      // Reemplaza la entrada del historial: el código ya se consumió y no
      // debe reutilizarse al volver atrás.
      window.setTimeout(() => {
        if (!cancelled) location.replace(result.session.returnTo || '/auth');
      }, 1200);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="auth-page">
      <main className="auth-main">
        <section className="auth-panel">
          <div className="auth-panel-inner">
            <div className="auth-panel-top">
              <img src="/atelier-mark.svg" alt="" />
              <span>ATELIER GRAPHICS</span>
            </div>
            <div className="auth-label">
              <span /> CUENTA INFINIHON
            </div>

            {status === 'working' && (
              <>
                <h2 id="auth-title">
                  Conectando<span>.</span>
                </h2>
                <p className="auth-intro">Estamos verificando tu cuenta de InfiniHon.</p>
              </>
            )}

            {status === 'done' && (
              <>
                <h2 id="auth-title">
                  Listo<span>.</span>
                </h2>
                <p className="auth-intro">
                  Entraste como <strong>{message}</strong>. Te llevamos de vuelta.
                </p>
                <a className="auth-login active" href={target}>
                  Continuar <ArrowRight size={18} />
                </a>
              </>
            )}

            {status === 'error' && (
              <>
                <h2 id="auth-title">
                  No se pudo<span>.</span>
                </h2>
                <p className="auth-intro">{message}</p>
                <a className="auth-login active" href="/auth">
                  <ArrowLeft size={18} /> Volver al acceso
                </a>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
