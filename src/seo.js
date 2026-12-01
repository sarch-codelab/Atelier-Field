/**
 * Metadatos por ruta.
 *
 * El HTML servido es el mismo para todas las rutas, así que el título, la
 * descripción, la URL canónica y el `robots` se ajustan al cambiar de página.
 * Los buscadores modernos ejecutan JavaScript, y esto evita que /auth o
 * /dashboard se indexen con la portada.
 *
 * Lo que NO se toca acá: las etiquetas de `index.html`, que son las que ven
 * los rastreadores que no ejecutan JS y las previsualizaciones de enlaces.
 */
export const SITE_URL = 'https://atelier-graphics.vercel.app';
const ROBOTS_INDEX = 'index, follow, max-image-preview:large, max-snippet:-1';
const ROBOTS_NOINDEX = 'noindex, nofollow';

function upsertMeta(selector, attrs) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement('meta');
    document.head.appendChild(element);
  }
  Object.entries(attrs).forEach(([key, value]) => element.setAttribute(key, value));
}

export function applySeo({ title, description, path = '/', noindex = false, type = 'website' } = {}) {
  if (typeof document === 'undefined') return;
  if (title) document.title = title;

  const url = `${SITE_URL}${path}`;

  if (description) {
    upsertMeta('meta[name="description"]', { name: 'description', content: description });
    upsertMeta('meta[property="og:description"]', { property: 'og:description', content: description });
    upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: description });
  }
  if (title) {
    upsertMeta('meta[property="og:title"]', { property: 'og:title', content: title });
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: title });
  }

  upsertMeta('meta[name="robots"]', { name: 'robots', content: noindex ? ROBOTS_NOINDEX : ROBOTS_INDEX });
  upsertMeta('meta[property="og:type"]', { property: 'og:type', content: type });

  let canonical = document.head.querySelector('link[rel="canonical"]');
  if (noindex) {
    // Una página privada no declara canónica: así no compite con la portada.
    canonical?.remove();
    return;
  }
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', url);
  upsertMeta('meta[property="og:url"]', { property: 'og:url', content: url });
}
