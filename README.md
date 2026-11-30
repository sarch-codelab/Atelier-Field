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

> **Estado del proyecto:** Field incluye un cliente de señalización y WebRTC, pero la conexión completa depende de una versión compatible de Studio y de infraestructura de señalización adecuada. El flujo por Internet móvil, el relay y TURN aún requieren integración y pruebas con dispositivos reales. No se debe asumir que la transmisión en 4G ya está lista para producción.

## Lo que encontrarás

- **Cámara y micrófono reales**, con permisos del navegador y selección de entrada de audio cuando el dispositivo lo permite.
- **Vista previa adaptable**, orientación horizontal o vertical, cuadrícula y modo ampliado con salida visible.
- **Controles según las capacidades del dispositivo:** cambio de cámara, zoom, linterna y ajustes manuales cuando están disponibles.
- **Vinculación con Studio** mediante QR o código y dirección de señalización, según el contrato compatible implementado actualmente.
- **Estado de conexión, tally y estadísticas** obtenidas de la sesión WebRTC cuando están disponibles; sin inventar métricas que el navegador no proporcione.
- **Recuperación de sesión y reconexión**, sujetas al estado del navegador, la red y Studio.
- **Acceso desde la pantalla de inicio** mediante el manifiesto web en navegadores compatibles.

La imagen que aparece antes de activar la cámara es una pieza de identidad visual, **no una señal en vivo**.

## Empieza aquí

### Para usar Field

1. Abre [Atelier Field](https://atelier-graphics.vercel.app/field) desde un teléfono con navegador compatible.
2. Activa la cámara y concede los permisos de cámara y micrófono que necesites.
3. En una versión compatible de Atelier Studio, genera el enlace o QR de vinculación; también puedes introducir el código y la dirección de señalización en Field.
4. Comprueba el estado de conexión y la imagen en Studio antes de salir al aire.

> El enlace del QR y la señalización deben ser compatibles con la versión de Field. El diseño más reciente de relay por salas de Studio todavía necesita coordinación con este cliente; no se ha verificado el recorrido completo entre ambos proyectos.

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

## Cuenta InfiniHon

Se está explorando un inicio de sesión compartido para Atelier mediante una cuenta InfiniHon. **Aún no está integrado ni es requisito para usar Field.** La ruta `/auth` es una vista previa: todavía no crea cuentas ni inicia sesión. La conexión automática entre Studio y Field asociada a una cuenta también está en diseño; el flujo actual sigue utilizando vinculación por QR o código.

## Parte de Atelier Graphics

- **Atelier Studio:** producción y recepción desde la computadora. [Repositorio](https://github.com/sarch-codelab/Atelier)
- **Atelier Field:** cámara y audio desde el teléfono. [Abrir Field](https://atelier-graphics.vercel.app/field)
- **InfiniHon Corp.:** empresa detrás del proyecto. [Conocer InfiniHon](https://infinihon.vercel.app/)

---

<div align="center">
  <img src="public/atelier-mark.svg" alt="" width="32" />
  <p><strong>Hecho para contar historias.</strong><br />Atelier Graphics · Un proyecto de InfiniHon Corp.</p>
</div>
