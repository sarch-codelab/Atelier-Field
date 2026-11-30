import React from 'react';
import './auth-loading.css';

// Presentational only: the eventual auth flow controls when this is mounted.
export default function AuthLoading({ preview = false }) {
  return <main className="auth-loading">
    <a className="auth-loading-brand" href="/" aria-label="Atelier Graphics, inicio"><img src="/atelier-primary.png" alt="Atelier"/><span>GRAPHICS</span></a>
    <div className="auth-loading-center" role="status" aria-live="polite">
      <div className="auth-loading-glow"><span className="auth-loading-orbit" aria-hidden="true"/><img className="auth-loading-spinner" src="/obs-loading-green.png" alt=""/></div>
      <div className="auth-loading-label">ATELIER GRAPHICS <span>/</span> TU ESPACIO PARA CREAR</div>
      <h1>Preparando todo<span>.</span></h1>
      <p>{preview ? 'Vista previa de la pantalla de carga. El inicio de sesión aún está en preparación.' : 'Un momento, estamos preparando tu espacio.'}</p>
      {preview && <a className="auth-loading-back" href="/auth">Volver al acceso</a>}
    </div>
    <footer className="auth-loading-footer"><span>HECHO PARA CONTAR HISTORIAS</span><span>UN PROYECTO DE <a href="https://infinihon.vercel.app/" target="_blank" rel="noreferrer">INFINIHON CORP.</a></span></footer>
  </main>;
}
