import React, { useEffect } from 'react';
import { applySeo } from './seo.js';

export default function NotFound() {
  useEffect(() => {
    applySeo({ title: 'Página no encontrada — Atelier Graphics', path: '/', noindex: true });
  }, []);
  return <div className="not-found">
    <header className="not-found-header"><a className="not-found-brand" href="/" aria-label="Atelier Graphics, inicio"><img src="/atelier-primary.png" alt="Atelier"/><span>GRAPHICS</span></a><a className="not-found-back" href="/">← Volver al inicio</a></header>
    <main className="not-found-main"><div><div className="not-found-kicker">ERROR 404 / PÁGINA NO ENCONTRADA</div><h1>Esta historia<br/>tomó otro rumbo<span>.</span></h1><p>No encontramos la página que buscas. Puede que la dirección haya cambiado o que ya no exista.</p><div className="not-found-actions"><a className="not-found-primary" href="/">Volver al inicio <span aria-hidden="true">↗</span></a><a className="not-found-secondary" href="/field">Abrir Atelier Field <span aria-hidden="true">↗</span></a></div></div><div className="not-found-art" aria-hidden="true"><img src="/atelier-architecture.png" alt=""/><span>ATELIER GRAPHICS / FUERA DE CUADRO</span><strong>404</strong></div></main>
    <footer className="not-found-footer"><span>ATELIER GRAPHICS / HECHO PARA CONTAR HISTORIAS</span><span>UN PROYECTO DE <a href="https://infinihon.vercel.app/" target="_blank" rel="noreferrer">INFINIHON CORP.</a></span></footer>
  </div>;
}
