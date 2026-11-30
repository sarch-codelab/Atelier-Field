import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Sparkles, X } from 'lucide-react';
import './tour.css';

const steps = [
  { target: '[data-tour="camera"]', title: 'Tu cámara, tu historia.', text: 'Aquí verás tu imagen. Activa la cámara cuando estés listo y concede los permisos que solicite el navegador.' },
  { target: '[data-tour="controls"]', title: 'Encuentra tu toma.', text: 'Cambia de cámara, activa la cuadrícula y elige la orientación. Algunos controles dependen de tu teléfono y navegador.' },
  { target: '[data-tour="connection"]', title: 'Conecta con tu estudio.', text: 'Aquí puedes vincular Field con una versión compatible de Atelier Studio y consultar el estado de la conexión.' },
  { target: '[data-tour="audio"]', title: 'Revisa tu audio.', text: 'Activa el micrófono y comprueba su nivel local. También puedes elegir una entrada de audio cuando esté disponible.' },
];

export const TOUR_KEY = 'atelier.field.tour.v1';
export function shouldShowTour(hasPairing, hasSession) {
  if (hasPairing || hasSession) return false;
  try { return localStorage.getItem(TOUR_KEY) !== 'done'; } catch { return true; }
}
export function rememberTour() {
  try { localStorage.setItem(TOUR_KEY, 'done'); } catch { /* El recorrido seguirá disponible desde Ayuda. */ }
}

export default function FieldTour({ onClose }) {
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState(null);
  const dialog = useRef(null);
  const oldFocus = useRef(document.activeElement);
  const item = steps[step];

  useEffect(() => {
    const previous = oldFocus.current;
    dialog.current?.focus();
    return () => previous?.focus?.();
  }, []);
  useLayoutEffect(() => {
    const target = document.querySelector(item.target);
    if (!target) { setRect(null); return; }
    const position = () => {
      const r = target.getBoundingClientRect();
      const left = Math.max(4, r.left - 5), top = Math.max(4, r.top - 5);
      const right = Math.min(window.innerWidth - 4, r.right + 5), bottom = Math.min(window.innerHeight - 4, r.bottom + 5);
      setRect(right > left && bottom > top ? { left, top, width: right - left, height: bottom - top } : null);
    };
    // Reserve room for the fixed card below the highlighted element.
    const y = window.scrollY + target.getBoundingClientRect().top - 30;
    window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
    position();
    window.addEventListener('scroll', position, { passive: true });
    window.addEventListener('resize', position);
    return () => { window.removeEventListener('scroll', position); window.removeEventListener('resize', position); };
  }, [item]);
  const keyDown = e => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    if (e.key !== 'Tab') return;
    const buttons = [...dialog.current.querySelectorAll('button:not([disabled])')];
    if (!buttons.length) return;
    if (e.shiftKey && (document.activeElement === buttons[0] || document.activeElement === dialog.current)) { e.preventDefault(); buttons[buttons.length - 1].focus(); }
    else if (!e.shiftKey && (document.activeElement === buttons[buttons.length - 1] || document.activeElement === dialog.current)) { e.preventDefault(); buttons[0].focus(); }
  };
  return <div className={'tour-layer' + (rect ? ' has-highlight' : '')} onKeyDown={keyDown}>
    <div className="tour-shade" aria-hidden="true"/>
    {rect && <div className="tour-highlight" style={rect} aria-hidden="true"/>}
    <section className="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-description" tabIndex={-1} ref={dialog}>
      <div className="tour-card-top"><span><Sparkles size={14}/> CONOCE ATELIER FIELD</span><button type="button" className="tour-close" onClick={onClose} aria-label="Cerrar recorrido"><X size={18}/></button></div>
      <div className="tour-progress"><span>PASO {step + 1} DE {steps.length}</span><div aria-hidden="true">{steps.map((_, i) => <i key={i} className={i <= step ? 'active' : ''}/>)}</div></div>
      <h2 id="tour-title">{item.title}</h2><p id="tour-description">{item.text}</p>
      <div className="tour-actions"><button type="button" className="tour-skip" onClick={onClose}>Saltar recorrido</button><div>{step > 0 && <button type="button" className="tour-prev" onClick={() => setStep(step - 1)} aria-label="Paso anterior"><ArrowLeft size={17}/></button>}<button type="button" className="tour-next" onClick={() => step === steps.length - 1 ? onClose() : setStep(step + 1)}>{step === steps.length - 1 ? 'Empezar' : 'Continuar'} <ArrowRight size={16}/></button></div></div>
    </section>
  </div>;
}
