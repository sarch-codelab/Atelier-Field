import { useEffect, useRef } from 'react';

const FALLBACK_MS = 15000;

/**
 * Evita que un botón quede "cargando" para siempre cuando el usuario sale del
 * flujo de InfiniHon sin completarlo (pantalla del proveedor, botón atrás o
 * cambio de pestaña).
 *
 * Libera el botón por tres vías: la página vuelve a mostrarse (bfcache,
 * `pageshow persisted`), la pestaña vuelve a estar visible, o —si la
 * navegación nunca ocurre— vence un temporizador de respaldo.
 *
 * `arm()` se llama al iniciar el redirect; `cancel()` cuando el intento
 * termina en un error y ya se liberó el botón a mano.
 */
export default function useRedirectGuard(release, { timeout = FALLBACK_MS } = {}) {
  const timer = useRef(null);
  const releaseRef = useRef(release);
  releaseRef.current = release;

  const clear = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };

  const arm = () => {
    clear();
    timer.current = setTimeout(() => {
      timer.current = null;
      releaseRef.current?.();
    }, timeout);
  };

  useEffect(() => {
    const onReturn = () => {
      clear();
      releaseRef.current?.();
    };
    const onPageShow = (event) => {
      if (event.persisted) onReturn();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') onReturn();
    };
    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', onVisibility);
      clear();
    };
  }, []);

  return { arm, cancel: clear };
}
