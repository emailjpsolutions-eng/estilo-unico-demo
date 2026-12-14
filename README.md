# Estilo Único — Demo de landing page

Demo de landing page para el salón de belleza **Estilo Único**, creada por JP Solutions.
Es una página demostrativa, no la página oficial del salón.

## Archivos

- `index.html` — la página completa, autocontenida (estilos, guiones y fotos en línea).
- `api/cambio-look.js` — función serverless del cambio de look con IA (Gemini).
- `pruebas/prueba-cambio-look.js` — pruebas locales de la función, sin clave real.
- `llms.txt` — resumen del contenido para agentes de IA.
- `llms-full.txt` — contenido completo para agentes de IA.

## Video del hero

El hero lleva un recorrido silencioso en bucle de 13 segundos por la
recepción, los puestos de corte y la zona de lavado/color. Se produjo
el 2026-12-14 con autorización explícita de Julio mediante tres clips
de 5 segundos de Gemini Omni (`gemini-omni-1.2-flash`, 1280×720),
montados con fundidos y un cierre enlazado con el inicio. Costo real
según el consumo devuelto por la API: ≈ $1,07 en total. El montaje
final pesa 1,47 MB (H.264 yuv420p, sin audio, faststart) y va
incrustado en `index.html` como `data:video/mp4`; la foto anterior del
hero queda como póster y respaldo si el video no carga, si el autoplay
se bloquea o si la visitante prefiere movimiento reducido. La esquina
inferior del hero declara «Video generado con IA».

## Simulador de color

Dos modos en el mismo modal: gratuito en el teléfono (MediaPipe, la foto
nunca se sube) y con IA (Gemini `gemini-2.5-flash-image`, resultado más
realista). El modo IA llama a `api/cambio-look.js`, que lee la clave de la
variable de entorno `GEMINI_API_KEY` de Vercel: la clave nunca va en el
código. Topes de costo: 20 generaciones/día en total y 2/día por IP y por
navegador; al llegar a un tope, el modal ofrece el simulador gratuito.
Al llegar al límite, también ofrece acceso con clave de administrador:
la clave vive solo en la variable de entorno `CAMBIO_LOOK_CLAVE_ADMIN`
de Vercel y, en el navegador, solo en `sessionStorage`. Con clave
válida se genera sin el límite por persona ni el tope global público,
con topes propios de 40/día por IP y 40/día entre todas las IP con
clave (`CAMBIO_LOOK_TOPE_ADMIN_DIARIO`, defecto 40), así el peor caso
diario total queda en 20 públicas + 40 admin = 60 generaciones
(≈ $2,34/día) aunque la clave se filtre. Bloqueo tras 5 intentos
fallidos por IP en el día. Sin esa variable, el acceso admin no funciona y el
resto se comporta igual. Para activarlo, Julio crea
`CAMBIO_LOOK_CLAVE_ADMIN` en Vercel → Settings → Environment
Variables → Production, con una clave que él invente, y redespliega
o espera al próximo push.
Sin la variable configurada, la demo funciona igual con el modo gratis.
Detalle y límites en `mejoras.md`.

## Pestaña Corte

Segunda pestaña del mismo modal, solo con IA (sin simulador gratuito:
el gratuito es solo de color). La clienta elige una de 24 opciones de
una lista blanca cerrada en el backend y se la ve puesta con su misma
cara y su mismo color de pelo:

- **Cortes:** Bob, Lob, Pixie, Capas, Shag, Wolf cut, Butterfly,
  Media melena, Melena larga.
- **Flequillo:** Flequillo recto, Flequillo cortina.
- **Peinados:** Recogido, Moño alto, Moño bajo, Trenza, Coleta alta.
- **Ondas y rizos:** Ondas suaves, Ondas de playa, Rizado definido,
  Permanente rizada, Ondulado permanente.
- **Alisados:** Liso tabla, Alisado japonés, Alisado con keratina
  (tratamientos que el salón vende: japonés ultra liso espejo sin
  frizz; keratina lisa con brillo y movimiento natural).

La petición lleva `tipo: "color" | "corte"` (sin `tipo` = color) y el
nombre exacto del tono o del corte; fuera de lista se rechaza sin
llamar a Google (`tono_invalido` / `corte_invalido` / `tipo_invalido`).
Los contadores son compartidos entre color y corte: los mismos 2/día
por persona, tope global de 20/día y topes admin de 40/40 cuentan
ambas pestañas juntas, con el mismo costo (~$0,039/imagen) y el mismo
techo diario. Límites honestos: acortar funciona mejor que alargar,
el flequillo y los recogidos son delicados, y el resultado es una
vista previa aproximada. Detalle en `mejoras.md`.

## Reseñas

La sección Opiniones lee las reseñas en vivo desde la hoja pública de Google del salón
(ID y gid en el código de la página) y lleva 20 reseñas incrustadas como respaldo,
que se muestran si la lectura en vivo falla o tarda más de 8 segundos.

Detalle: en la hoja, el título está guardado como «Estilo Unico», sin tilde, y el filtro
de la consulta usa ese valor exacto. El nombre visible en la página sigue siendo
«Estilo Único», con tilde.

## Notas

- Servicios tradicionales, sin precios publicados.
- Dirección: Centro Comercial Santa Fe, Av. José María Vargas, Caracas 1080.
- Reservas por el WhatsApp de JP Solutions (`https://wa.me/jpsolutions`).
- Las fotos de los servicios son fotos de referencia de Pexels, no del salón.

## Despliegue

Sitio estático, sin proceso de construcción: basta importar este repositorio en
Vercel o servirlo desde cualquier hosting estático.
