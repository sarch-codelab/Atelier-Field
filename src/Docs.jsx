import React, { useEffect } from 'react';
import { ArrowLeft, ArrowUpRight, Download } from 'lucide-react';
import './docs.css';
import { applySeo } from './seo.js';

const REPO = 'https://github.com/sarch-codelab/Atelier-Studio';
const RELEASES = `${REPO}/releases/latest`;
const REPO_DOCS = `${REPO}/tree/main/docs`;
const DOWNLOAD = `${REPO}/releases/download/v1.3.0/ATELIER-1.3.0-setup.exe`;

const sections = [
  ['requisitos', 'Requisitos'],
  ['instalacion', 'Instalar Studio'],
  ['primeros-pasos', 'Primeros pasos'],
  ['perfiles', 'Perfiles de salida'],
  ['atajos', 'Atajos'],
  ['field', 'Atelier Field'],
  ['cuentas', 'Cuentas y vinculación'],
  ['red', 'Señalización y relay'],
  ['control-remoto', 'Control remoto'],
  ['asrun', 'Registro de emisión'],
  ['limites', 'Limitaciones'],
  ['faq', 'Preguntas frecuentes'],
  ['seguir', 'Dónde seguir'],
];

const steps = [
  ['Abrir Studio', 'El instalador deja el acceso en el menú Inicio. La primera vez no hay proyecto: se empieza con una escena vacía.'],
  ['Cargar fuentes', 'Escenas → + Fuente. Se puede tomar una cámara o capturadora, una pantalla o ventana, un video, una imagen, un texto, una señal RTSP/SRT/NDI (Señal profesional) o una carpeta completa como lista de reproducción.'],
  ['Preparar y cortar', 'Con Modo estudio activo, la siguiente escena se arma en previsualización (PVW) y entra al aire con CORTE o TRANSICIÓN. El monitor de programa (PGM) es lo que se graba y se transmite.'],
  ['Programar la tanda', 'En Anuncios se elige la carpeta de publicidad, cada cuántos minutos corta y el máximo de spots por tanda. Con «Cortar a publicidad sin intervención» la tanda entra sola y el programa vuelve donde quedó; «Tanda ahora» la dispara a mano.'],
  ['Grabar o transmitir', 'Grabar guarda la señal completa —tanda incluida— en MP4, MKV o WebM. Transmitir pide servidor y clave RTMP (YouTube, Twitch, Facebook, Nginx o uno propio) y puede correr a la vez que la grabación.'],
  ['Sumar el teléfono', '+ Fuente → Atelier Phone → Activar muestra un QR y un código de 8 caracteres. Desde Field se escanea o se escribe, y la cámara del teléfono aparece como una fuente más.'],
];

const shortcuts = [
  ['C', 'Corte al aire'],
  ['T', 'Transición'],
  ['A', 'Tanda publicitaria'],
  ['R', 'Grabación'],
  ['1–9', 'Cambiar de escena'],
];

const limits = [
  'Solo Windows 10 y 11 de 64 bits: macOS y Linux no están probados.',
  'Audio con una sola pista mezclada, sin compresor, puerta de ruido, EQ ni plugins VST.',
  'NDI y SDI/DeckLink dependen de un ffmpeg con esas entradas; el binario incluido cubre RTSP, SRT, RTMP, HLS y UDP.',
  'Sin filtros de video, sin recorte de fuentes y sin fuente de navegador (HTML).',
  'Sin replay, sin cámara virtual y sin salidas independientes de preview y multivista.',
  'Un proyecto a la vez y sin deshacer.',
];

const faq = [
  [
    '¿Es gratis?',
    'Sí. El código está bajo licencia MIT y no hay clave de activación ni prueba que venza. vMix, en cambio, cobra entre USD 60 y 1.200 según la licencia; OBS también es gratuito, pero es un switcher genérico que no trae el teléfono resuelto ni la tanda automática.',
  ],
  [
    '¿Necesita internet?',
    'No para preparar, grabar ni cortar: todo corre en la PC. Hace falta conexión para transmitir por RTMP y para conectar el teléfono cuando no está en la misma red Wi-Fi que la computadora.',
  ],
  [
    '¿Reemplaza a OBS o vMix?',
    'Para la cámara del teléfono y la continuidad del canal, sí. En cantidad de efectos, no: falta NDI nativo, titulación, replay y salidas independientes. El repositorio documenta qué falta en lugar de esconderlo, y el plan está en el roadmap del proyecto.',
  ],
  [
    '¿Hace falta una cuenta?',
    'No. Studio guarda todo en el equipo. La cuenta de InfiniHon sirve para que Field encuentre el estudio desde otra red, y para el control remoto por cuenta.',
  ],
  [
    '¿Qué necesita el teléfono?',
    'Un navegador moderno con permiso de cámara y micrófono. Field es una página web: no se instala nada. En la misma red funciona con la página que sirve Studio; fuera de la red hace falta el servicio de señalización y TURN configurados.',
  ],
  [
    '¿Dónde quedan las grabaciones?',
    'La grabación local pide dónde guardar y sugiere un nombre «atelier-fecha» en MP4, MKV o WebM. Cuando se inicia desde el control remoto no hay diálogo: se guarda sola en Videos/ATELIER. Desinstalar no borra la configuración, las grabaciones ni el registro de emisión.',
  ],
];

export default function Docs() {
  useEffect(() => {
    applySeo({
      title: 'Documentación — Atelier Studio y Field | Atelier Graphics',
      description:
        'Cómo funciona Atelier: requisitos, instalación de Studio, primeros pasos, atajos, cámara del teléfono con Field, control remoto, limitaciones y preguntas frecuentes.',
      path: '/documentacion',
    });
    document.querySelector('link[rel="icon"]')?.setAttribute('href', '/atelier-studio-icon.png');
  }, []);

  return (
    <div className="docs-page">
      <header className="docs-nav">
        <a href="/" className="docs-brand" aria-label="Atelier Graphics, inicio">
          <img src="/atelier-primary.png" alt="Atelier" />
          <span>GRAPHICS</span>
        </a>
        <nav aria-label="Navegación de documentación">
          <a href="/">Inicio</a>
          <a href="/studio">Studio</a>
          <a href="/field">Field</a>
        </nav>
        <a className="docs-nav-link" href={RELEASES} target="_blank" rel="noreferrer">
          Descargar <Download size={15} />
        </a>
      </header>

      <main className="docs-wrap">
        <div className="docs-hero">
          <div className="docs-eyebrow"><span /> DOCUMENTACIÓN</div>
          <h1>Cómo funciona<br /><em>Atelier.</em></h1>
          <p>
            Lo que necesitás para poner Studio al aire y conectar el teléfono con Field: requisitos, instalación,
            primeros pasos y las limitaciones conocidas, dichas sin adornos.
          </p>
          <div className="docs-meta">
            <span>VERSIÓN 1.3.0</span>
            <span>WINDOWS 10 / 11</span>
            <span>GRATIS · MIT</span>
          </div>
        </div>

        <div className="docs-layout">
          <aside className="docs-index" aria-label="Índice">
            <span>EN ESTA PÁGINA</span>
            {sections.map(([id, label]) => (
              <a key={id} href={`#${id}`}>{label}</a>
            ))}
            <a className="docs-index-repo" href={REPO_DOCS} target="_blank" rel="noreferrer">
              Documentación técnica <ArrowUpRight size={12} />
            </a>
          </aside>

          <article className="docs-body">
            <section id="requisitos">
              <h2>Requisitos</h2>
              <ul>
                <li>Windows 10 u 11 de 64 bits.</li>
                <li>4 GB de RAM para el perfil de 480p; 8 GB para 720p o más.</li>
                <li>FFmpeg viene incluido: no hay que instalar dependencias aparte.</li>
                <li>Para transmitir, servidor y clave RTMP. Para señales IP o de contribución, red con acceso al origen.</li>
              </ul>
            </section>

            <section id="instalacion">
              <h2>Instalar Studio</h2>
              <p>
                Se descarga el instalador de la versión actual y se ejecuta. La instalación es por usuario —no pide
                administrador— y crea el acceso en el menú Inicio, con opción de escritorio.
              </p>
              <p className="docs-callout">
                El instalador no está firmado digitalmente, así que Windows puede avisar con SmartScreen. Se continúa con
                «Más información» → «Ejecutar de todas formas». El SHA-256 de cada versión está publicado en la nota del
                release para comprobar la descarga.
              </p>
              <a className="docs-btn" href={DOWNLOAD}>
                Descargar Studio 1.3.0 <Download size={16} />
              </a>
            </section>

            <section id="primeros-pasos">
              <h2>Primeros pasos</h2>
              <ol className="docs-steps">
                {steps.map(([title, text], i) => (
                  <li key={title}>
                    <span>{String(i + 1).padStart(2, '0')}</span>
                    <div>
                      <strong>{title}</strong>
                      <p>{text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section id="perfiles">
              <h2>Perfiles de salida</h2>
              <p>
                Tres perfiles fijos. La composición se hace en Canvas 2D, así que no hace falta tarjeta de video
                dedicada, y las fuentes que no están al aire no abren decodificador.
              </p>
              <div className="docs-table-wrap">
                <table className="docs-table">
                  <thead>
                    <tr><th>Perfil</th><th>Resolución</th><th>Cuadros</th><th>RAM sugerida</th></tr>
                  </thead>
                  <tbody>
                    <tr><td>Legado</td><td>854 × 480</td><td>24 fps</td><td>4 GB</td></tr>
                    <tr><td>Estándar</td><td>1280 × 720</td><td>30 fps</td><td>8 GB</td></tr>
                    <tr><td>Alta definición</td><td>1920 × 1080</td><td>30 fps</td><td>8 GB</td></tr>
                  </tbody>
                </table>
              </div>
              <p className="docs-callout">
                El encoder se elige entre NVENC, Quick Sync, AMF y libx264, y se puede forzar CBR estable. Si la PC no
                tiene GPU compatible, libx264 graba igual: simplemente gasta más CPU.
              </p>
            </section>

            <section id="atajos">
              <h2>Atajos del operador</h2>
              <div className="docs-keys">
                {shortcuts.map(([key, action]) => (
                  <div key={key}><kbd>{key}</kbd><span>{action}</span></div>
                ))}
              </div>
            </section>

            <section id="field">
              <h2>Atelier Field</h2>
              <p>
                Field convierte el teléfono en una cámara del estudio. Se abre en el navegador del teléfono, se autoriza
                la cámara y el micrófono, y se vincula con Studio de dos maneras: escaneando el QR que muestra la app o
                escribiendo el código de 8 caracteres junto a la dirección del servicio.
              </p>
              <p>
                La vinculación es de un solo uso. Mientras el teléfono está al aire, el lado de Studio muestra RTT, FPS
                recibidos, bitrate y pérdida de paquetes reales; Field no inventa métricas cuando el navegador no las
                informa. El teléfono muestra «EN EL AIRE» solo cuando su fuente está en programa.
              </p>
              <a className="docs-link" href="/field">Abrir Atelier Field <ArrowUpRight size={13} /></a>
            </section>

            <section id="cuentas">
              <h2>Cuentas y vinculación</h2>
              <p>
                El código de 8 caracteres lo valida la PC, es de un solo uso y no lo reemplaza ninguna sala: entrar a
                una sala de señalización no prueba quién es el teléfono. El código es la segunda barrera y sigue
                existiendo para el camino por QR y para la red local.
              </p>
              <p>
                Con la misma cuenta de InfiniHon en las dos puntas, Field pide al relay la sala del estudio con su
                token y entra sin códigos; la PC comprueba que el canal sea de su cuenta antes de enlazar. Ese camino
                necesita dos cosas que se configuran una vez: el relay desplegado y la dirección del servicio en el
                sitio.
              </p>
            </section>

            <section id="red">
              <h2>Señalización y relay</h2>
              <p>
                En la misma red Wi-Fi alcanza con la página que sirve Studio. Para un reportero en la calle hace falta un
                servicio de señalización por WSS y un servidor TURN con puertos UDP abiertos: sin ellos, la conexión no
                atraviesa la red del operador móvil.
              </p>
              <p>
                No puede vivir en Vercel: las funciones serverless no mantienen WebSockets abiertos y TURN necesita UDP.
                Un VPS de 2 vCPU y 2 GB —unos USD 6 al mes— alcanza para decenas de teléfonos, porque la señalización
                son pocos KB por sesión; el costo real es el video que pasa por TURN. La app enciende el servicio solo
                cuando el operador lo activa.
              </p>
              <p className="docs-callout">
                Con la cuenta de InfiniHon, Field pide al relay la sala del estudio y no hay códigos que copiar. Eso
                requiere que el servicio esté configurado en el sitio; mientras no lo esté, el camino es el QR o el
                código.
              </p>
            </section>

            <section id="control-remoto">
              <h2>Control remoto</h2>
              <p>
                Se activa en Ajustes → Control remoto y muestra una dirección con token para abrir en el celular. Permite
                empezar y detener la grabación, cambiar de escena, lanzar o cortar la tanda y detener la transmisión, con
                estado y tiempo en vivo. La página la sirve la propia app: funciona con la PC y el teléfono en la misma
                red, y Windows puede pedir permiso de firewall la primera vez.
              </p>
            </section>

            <section id="asrun">
              <h2>Registro de emisión</h2>
              <p>
                Studio escribe un CSV diario con lo que pasó al aire: cambios de escena, entrada y salida de tandas,
                spots emitidos, grabaciones, transmisiones y cortes inesperados. Sirve para facturar emisión y para
                reconstruir qué se emitió a qué hora, sin depender de la memoria de quien estaba en la cabina.
              </p>
            </section>

            <section id="limites">
              <h2>Limitaciones conocidas</h2>
              <p>Lo que Atelier todavía no hace, para que nadie lo descubra a mitad de una emisión:</p>
              <ul>
                {limits.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </section>

            <section id="faq">
              <h2>Preguntas frecuentes</h2>
              {faq.map(([question, answer]) => (
                <details key={question} className="docs-faq">
                  <summary>{question}</summary>
                  <p>{answer}</p>
                </details>
              ))}
            </section>

            <section id="seguir">
              <h2>Dónde seguir</h2>
              <ul className="docs-links">
                <li><a href={REPO} target="_blank" rel="noreferrer">Repositorio de Atelier Studio <ArrowUpRight size={12} /></a></li>
                <li><a href={REPO_DOCS} target="_blank" rel="noreferrer">Documentación técnica (protocolo, relay, cuentas) <ArrowUpRight size={12} /></a></li>
                <li><a href={RELEASES} target="_blank" rel="noreferrer">Notas de versión y descargas <ArrowUpRight size={12} /></a></li>
              </ul>
              <p className="docs-note">
                Si algo de esta página no coincide con lo que ves en la app, gana la app: abrí un issue en el
                repositorio con la versión y el paso donde dejó de coincidir.
              </p>
            </section>
          </article>
        </div>
      </main>

      <footer className="docs-footer">
        <a href="/" className="docs-back"><ArrowLeft size={15} /> ATELIER GRAPHICS</a>
        <span>UN PROYECTO DE <a href="https://infinihon.vercel.app/" target="_blank" rel="noreferrer">INFINIHON CORP. <ArrowUpRight size={12} /></a></span>
        <a href="/studio">ATELIER STUDIO <ArrowUpRight size={13} /></a>
      </footer>
    </div>
  );
}
