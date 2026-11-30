import React, { useEffect } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, LockKeyhole, Sparkles } from 'lucide-react';
import './auth.css';
import AuthLoading from './AuthLoading.jsx';

export default function Auth() {
  useEffect(() => { document.title = 'Tu cuenta — Atelier Graphics'; }, []);
  if (new URLSearchParams(window.location.search).get('preview') === 'loading') return <AuthLoading preview/>;
  return <div className="auth-page">
    <header className="auth-header">
      <a href="/" className="auth-brand" aria-label="Atelier Graphics, inicio"><img src="/atelier-primary.png" alt="Atelier"/><span>GRAPHICS</span></a>
      <a href="/" className="auth-back"><ArrowLeft size={15}/> Volver al inicio</a>
    </header>
    <main className="auth-main">
      <section className="auth-story" aria-label="Atelier Graphics">
        <div className="auth-label"><span/> TU ESPACIO PARA CREAR</div>
        <h1>Una cuenta.<br/><em>Muchas historias.</em><Sparkles className="auth-heading-spark" size={24} aria-hidden="true"/></h1>
        <p>El ecosistema Atelier, conectado a tu cuenta InfiniHon. Todo empieza con una buena historia.</p>
        <div className="auth-visual"><div className="auth-visual-top"><span>ATELIER GRAPHICS</span><Sparkles size={18}/></div><img src="/atelier-architecture.png" alt="Composición de arquitectura geométrica"/><div className="auth-visual-bottom"><span>CREA / CONECTA / CUENTA</span><span>01 — 02</span></div></div>
      </section>
      <section className="auth-panel" aria-labelledby="auth-title">
        <div className="auth-panel-inner">
          <div className="auth-panel-top"><img src="/atelier-mark.svg" alt=""/><span>ATELIER GRAPHICS</span></div>
          <div className="auth-label"><span/> BIENVENIDO A ATELIER</div>
          <h2 id="auth-title">Tu historia<br/>comienza aquí<span>.</span></h2>
          <p className="auth-intro">Una cuenta InfiniHon será tu acceso al ecosistema Atelier.</p>
          <div className="auth-coming" role="status"><span className="auth-coming-dot"/> INICIO DE SESIÓN EN PREPARACIÓN</div>
          <button className="auth-login" type="button" disabled>Continuar con InfiniHon <ArrowRight size={18}/></button>
          <p className="auth-note">Estamos preparando el acceso con cuenta InfiniHon. Por ahora no es posible iniciar sesión ni crear una cuenta desde aquí.</p><a className="auth-preview-link" href="/auth?preview=loading">Ver pantalla de carga <ArrowUpRight size={13}/></a>
          <div className="auth-divider"/>
          <div className="auth-explore"><div><strong>¿Estás probando Atelier Field?</strong><p>Puedes seguir usándolo sin iniciar sesión.</p></div><a href="/field">Abrir Field <ArrowUpRight size={16}/></a></div>
          <div className="auth-secure"><LockKeyhole size={15}/><span>El acceso con cuentas estará disponible próximamente.</span></div>
        </div>
      </section>
    </main>
    <footer className="auth-footer"><span>ATELIER GRAPHICS <i> / </i> HECHO PARA CONTAR HISTORIAS</span><span>UN PROYECTO DE <a href="https://infinihon.vercel.app/" target="_blank" rel="noreferrer">INFINIHON CORP. <ArrowUpRight size={12}/></a></span></footer>
  </div>;
}
