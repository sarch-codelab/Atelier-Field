<div align="center">
  <img src="public/atelier-primary.png" alt="Atelier" width="260" />
  <p><strong>ATELIER FIELD</strong><br />Tu cámara está donde sucede la historia.</p>
  <p>Una herramienta web para reporteros, creada para conectar el campo con el estudio.</p>
  <p>
    <a href="https://atelier-graphics.vercel.app/field"><strong>Abrir Atelier Field</strong></a> ·
    <a href="https://atelier-graphics.vercel.app/">Explorar Atelier Graphics</a> ·
    <a href="https://github.com/sarch-codelab/Atelier">Conocer Atelier Studio</a>
  </p>
  <p>Un proyecto de <a href="https://infinihon.vercel.app/">InfiniHon Corp.</a></p>
</div>

---

<div align="center">
  <a href="https://atelier-graphics.vercel.app/"><img src="docs/images/atelier-graphics-home.png" alt="Página principal de Atelier Graphics" width="900" /></a>
</div>

## De la calle al estudio

**Atelier Field** es la aplicación web móvil del ecosistema **Atelier Graphics**. Está pensada para que un reportero prepare la cámara y el micrófono de su teléfono y los vincule con **Atelier Studio**, la aplicación de producción en computadora.

No necesita una instalación nativa: se abre desde el navegador y puede añadirse a la pantalla de inicio en dispositivos compatibles.

> **Estado del proyecto:** Field y Studio comparten el protocolo de señalización v1 y una **cuenta de Atelier**. Con la misma cuenta en las dos puntas, el teléfono entra al estudio desde cualquier red (4G, otra WiFi) a través del relay, sin códigos. El despliegue del relay y de TURN se hace una vez en un VPS (ver [`docs/cuentas-y-remoto.md`](https://github.com/sarch-codelab/Atelier-Studio/blob/main/docs/cuentas-y-remoto.md)). La validación con teléfonos reales en 4G y el funcionamiento prolongado siguen siendo pruebas de campo pendientes.

## Lo que encontrarás

- **Cámara y micrófono reales**, con permisos del navegador y selección de entrada de audio cuando el dispositivo lo permite.
- **Vista previa adaptable**, orientación horizontal o vertical, cuadrícula y modo ampliado con salida visible.
- **Controles según las capacidades del dispositivo:** cambio de cámara, zoom, linterna y ajustes manuales cuando están disponibles.
- **Vinculación con Studio** por cuenta (sin códigos) o, para invitados, mediante QR/código y dirección de señalización.
- **Estado de conexión, tally y estadísticas** obtenidas de la sesión WebRTC cuando están disponibles; sin inventar métricas que el navegador no proporcione.
- **Recuperación de sesión y reconexión**, sujetas al estado del navegador, la red y Studio.
- **Acceso desde la pantalla de inicio** mediante el manifiesto web en navegadores compatibles.

La imagen que aparece antes de activar la cámara es una pieza de identidad visual, **no una señal en vivo**.

## Empieza aquí

### Para usar Field

1. Abre [Atelier Field](https://atelier-graphics.vercel.app/field) desde un teléfono con navegador compatible.
2. Activa la cámara y concede los permisos de cámara y micrófono que necesites.
3. Inicia sesión con tu cuenta de Atelier en [/auth](https://atelier-graphics.vercel.app/auth) (la misma que usa Studio) y pulsa **Conectar con mi cuenta**.
4. Comprueba el estado de conexión y la imagen en Studio antes de salir al aire.

> Sin cuenta también se puede vincular con el QR o el código de 8 caracteres que muestra Studio. Ese camino sigue funcionando igual que antes.

### Añadir a la pantalla de inicio

En un navegador compatible, usa **Instalar aplicación** o **Añadir a pantalla de inicio**. En iPhone, abre la web en Safari y selecciona **Compartir → Añadir a pantalla de inicio**. La disponibilidad y el comportamiento dependen del sistema y el navegador.

## Compatibilidad y límites reales

- **Contexto seguro:** la cámara y el micrófono requieren HTTPS o un contexto local de desarrollo reconocido como seguro. Una IP de red local servida por HTTP no garantiza acceso a cámara, especialmente en iOS.
- **Señalización:** una página HTTPS puede bloquear conexiones `ws://` inseguras. Para uso remoto se necesita señalización **WSS** accesible y, cuando la red lo requiera, **TURN** correctamente configurado.
- **iPhone y iPad:** Field permite alternar entre cámaras. No se garantiza la captura simultánea de cámaras frontal y trasera desde Safari; el recuadro frontal simultáneo depende del dispositivo y navegador.
- **Controles y pantalla activa:** zoom, linterna, enfoque, pantalla completa y wake lock dependen del dispositivo y navegador. Mantener la pantalla activa no garantiza operación continua si el sistema suspende la aplicación o bloquea el teléfono.
- **Pruebas pendientes:** transmisión real con teléfono en 4G, Safari en iPhone, infraestructura WSS/TURN desplegada y funcionamiento prolongado. Las pruebas sintéticas no sustituyen las pruebas de campo.

## Desarrollo local

### Requisitos

- Node.js y npm compatibles con Vite 6.
- Un navegador moderno. Para probar la cámara desde otro dispositivo, sirve la aplicación mediante HTTPS; `localhost` en la computadora no es el teléfono.

```bash
# Instalar las dependencias fijadas en el lockfile
npm ci

# Iniciar el servidor de desarrollo
npm run dev
```

Abre la dirección que muestre Vite. La portada del ecosistema está en `/` y Field en `/field`.

```bash
# Generar el sitio de producción en dist/
npm run build

# Previsualizar la compilación local
npm run preview
```

`npm run build` verifica que el proyecto compile, pero **no sustituye** las pruebas de cámara, micrófono o conexión entre dispositivos reales.

## Arquitectura

```text
Teléfono · Atelier Field              Computadora · Atelier Studio
┌──────────────────────────┐          ┌──────────────────────────┐
│ Cámara y micrófono       │          │ Producción y recepción   │
│ React + navegador        │          │ de la señal              │
└────────────┬─────────────┘          └────────────┬─────────────┘
             │       señalización compatible       │
             └──────────── WSS / WS ──────────────┘
             │                                     │
             └───────────── WebRTC ────────────────┘
                    directo o mediante TURN
```

Studio inicia la negociación WebRTC y Field responde a sus ofertas. La señalización intercambia mensajes de conexión; el audio y el video viajan mediante WebRTC. Cuando se usa TURN, este retransmite paquetes multimedia cifrados. La disponibilidad de cada ruta depende de la infraestructura y de la red.

### Estructura del repositorio

```text
src/
├── main.jsx       Interfaz de Field y selección de ruta
├── atelier.js     Cliente de señalización, WebRTC y estadísticas
├── style.css      Estilos de Field
├── Landing.jsx    Portada del ecosistema Atelier Graphics
├── landing.css    Estilos de la portada
├── Auth.jsx       Vista previa del acceso con InfiniHon
├── FieldTour.jsx  Recorrido guiado opcional de Field
└── NotFound.jsx   Vista de página no encontrada
public/            Marca, imágenes, iconos y manifiesto web
vercel.json        Reglas de rutas para Vercel
```

El identificador técnico histórico `atelier-phone` puede aparecer en el código o en el protocolo; el nombre del producto es **Atelier Field**.

## Cuenta de Atelier

`/auth` inicia sesión contra el **servicio de Atelier** que despliegue el canal (el mismo relay de señalización). La cuenta es compartida con Atelier Studio: al iniciar sesión en las dos puntas, el estudio y el teléfono se encuentran en una sala privada y Field se conecta sin códigos.

La dirección del servicio se configura con `VITE_ATELIER_API` al compilar (o queda la última usada en el dispositivo; si no hay ninguna, se usa el relay público `https://atelier-relay.onrender.com`, el mismo que trae Studio). No se pide ni en `/auth` ni en el bloque de cuenta de Field. Este sitio no da de alta cuentas: se crean en [InfiniHon](https://infinihon.vercel.app/auth/register) y desde ahí se vuelve a iniciar sesión acá. Es el único acceso: `/auth` no tiene formulario de correo y contraseña porque no hay servicio de Atelier que valide esa contraseña. La credencial se escribe en InfiniHon y ATELIER no la recibe; el token de sesión sí queda en `localStorage` para no volver a pasar por el consentimiento en cada visita.

## Panel del estudio

`/dashboard` muestra el estado real del estudio con la cuenta iniciada: si el Studio está en línea, la sala, cuántos teléfonos están vinculados y la señal `wss://`. Todo sale de `GET /api/studio` (la misma consulta que usa Field), se refresca cada 25 segundos y al volver a la pestaña. Sin sesión, la página invita a entrar; si el servicio no responde, lo dice en vez de mostrar datos de ejemplo.

## Salir al público (buscadores)

El sitio se publica en **https://atelier-graphics.vercel.app** desde la rama `main` de este repositorio. Lo que ya está preparado:

- `index.html` trae título, descripción, canónica, Open Graph, Twitter Card, `theme-color` y datos estructurados (`Organization`, `WebSite`, `SoftwareApplication`).
- `public/robots.txt` permite todo el sitio y deja fuera las rutas privadas: `/auth`, `/auth/callback`, `/dashboard` y `/field`.
- `public/sitemap.xml` lista solo las páginas públicas: `/` y `/studio`.
- `src/seo.js` ajusta título, descripción, canónica y `robots` al navegar, y marca `noindex` en cuenta, panel, Field y 404.
- `public/og-image.jpg` (1200×630) es la imagen de las previsualizaciones al compartir el enlace.

Pasos que dependen de la cuenta de Google (no se pueden automatizar desde el repositorio):

1. Entrar a [Google Search Console](https://search.google.com/search-console) y agregar la propiedad `atelier-graphics.vercel.app` (o el dominio propio si se configura).
2. Verificarla con **Prefijo de la URL** y el método de **archivo HTML**: el archivo de Google ya vive en `public/` (hoy `public/google7a53ed708e5b5174.html`). Si se regenera, se copia el archivo nuevo con su nombre exacto a `public/` y se guarda el anterior o se borra.
3. Enviar `https://atelier-graphics.vercel.app/sitemap.xml` desde el panel de Sitemaps.
4. Pedir la indexación de `/` y `/studio` con «Inspeccionar URL» → «Solicitar indexación».
5. Repetir el envío en [Bing Webmaster Tools](https://www.bing.com/webmasters) si interesa Bing y DuckDuckGo.

Si el sitio cambia de dominio, hay que actualizar las cuatro referencias: `canonical` y `og:url` en `index.html`, `Sitemap:` en `robots.txt`, los `loc` de `sitemap.xml` y `SITE_URL` en `src/seo.js`.

## Descarga de Atelier Studio

La página `/studio` ofrece el instalador de Windows que se publica como release en [`sarch-codelab/Atelier-Studio`](https://github.com/sarch-codelab/Atelier-Studio/releases). El enlace se arma con las constantes del principio de `src/Studio.jsx`:

```js
const VERSION = '1.3.0';
const SIZE = '132,8 MB';
const SHA256 = '30035AB1…';
```

Cuando salga una versión nueva hay que actualizar tres cosas, en el mismo commit:

1. `VERSION`, `SIZE` y `SHA256` en `src/Studio.jsx` (el SHA-256 viene en la nota del release).
2. El nodo `SoftwareApplication` de Atelier Studio en `index.html`: `softwareVersion`, `downloadUrl` y `fileSize` (en bytes, tal como lo informa la API de GitHub).
3. Nada más: la URL del `downloadUrl` y la de la nota de la versión se derivan de `VERSION`.

Si el release tarda en propagarse, el botón responderá 404 hasta que GitHub lo publique; conviene subir el sitio después de publicar el release.

## Parte de Atelier Graphics

- **Atelier Studio:** producción y recepción desde la computadora. [Descargar](https://atelier-graphics.vercel.app/studio#descargar) · [Repositorio](https://github.com/sarch-codelab/Atelier-Studio)
- **Atelier Field:** cámara y audio desde el teléfono. [Abrir Field](https://atelier-graphics.vercel.app/field)
- **InfiniHon Corp.:** empresa detrás del proyecto. [Conocer InfiniHon](https://infinihon.vercel.app/)

---

<div align="center">
  <img src="public/atelier-mark.svg" alt="" width="32" />
  <p><strong>Hecho para contar historias.</strong><br />Atelier Graphics · Un proyecto de InfiniHon Corp.</p>
</div>
