# Mejoras futuras — Estilo Único (demo)

## Video del hero (implementado 2026-12-14)

Julio autorizó explícitamente un recorrido en tres clips con Gemini
Omni, por unos $1,04 estimados. Se generaron exactamente tres clips
de 5 segundos a 720p y 16:9 (recepción, puestos de corte y zona de
lavado/color), sin reintentos. El costo real calculado desde el
consumo devuelto por la API fue ≈ $1,07. El montaje final dura
13 segundos, pesa 1,47 MB, no lleva audio y enlaza el final con el
inicio para repetir sin salto visible. Va incrustado en `index.html`
como `data:video/mp4` (el export del artifact lo etiquetaba como
`application/octet-stream`; se corrigió el MIME antes de copiarlo al
repo, lección de la demo de la barbería). La foto anterior del hero
queda como póster/respaldo y la esquina inferior declara «Video
generado con IA».

## Simulador de color generativo (implementado 2026-12-14, pendiente de activar)

Julio aprobó la prueba el 2026-12-14: foto de pelo castaño oscuro a
rubio platino con `gemini-2.5-flash-image`, resultado realista, y
ordenó integrarlo en la demo. La cuenta de Gemini ya tiene créditos
prepagos (~$0,039 por imagen); el 402 de diciembre quedó atrás.

### Qué quedó construido

- Modal con dos modos: «Con IA · más realista» (por defecto) y
  «Gratis en tu teléfono» (el simulador MediaPipe de siempre, intacto).
  Misma foto, misma paleta de 20 tonos, antes/después, descarga y
  CTA de WhatsApp en ambos. En modo IA no se descarga MediaPipe.
- Backend `api/cambio-look.js` (función serverless de Vercel): lee
  `GEMINI_API_KEY` de las variables de entorno, lista blanca estricta
  de tonos (sin texto libre en el prompt), validación de tipo, firma
  y tamaño de imagen, y verificación de origen del mismo dominio.
- Control de abuso y costo: tope global de 20 generaciones/día
  (≈ $0,78/día máximo), límite de 2/día por IP y contador de 2/día
  en el navegador (localStorage). Al llegar a cualquier tope, el
  modal cae al simulador gratuito con mensaje amable.
- Clave de administrador: al llegar al límite personal o al tope
  global, el modal ofrece «¿Tienes clave de administrador?». La
  clave vive solo en la variable de entorno
  `CAMBIO_LOOK_CLAVE_ADMIN` de Vercel y, en el navegador, solo en
  `sessionStorage`. Con clave válida se genera sin el límite por
  persona ni el tope global público, con topes propios de
  40 generaciones/día por IP y 40/día entre todas las IP con clave
  (ajustable con `CAMBIO_LOOK_TOPE_ADMIN_DIARIO`): aunque la clave
  se filtre, el gasto tiene techo. Peor caso diario total:
  20 públicas + 40 admin = 60 generaciones (≈ $2,34/día).
  La comparación es en tiempo
  constante, la clave nunca se registra ni se devuelve, y 5
  intentos fallidos por IP bloquean el acceso admin ese día. Si
  la variable no está puesta, el acceso admin no funciona y el
  resto se comporta igual.
- Aviso de privacidad por modo y disclaimer de resultado aproximado.
- Degradación elegante: sin clave, con el backend caído o con error
  de Google, el modal muestra el mensaje y ofrece el modo gratis.

### Límites honestos

Los contadores del backend viven en memoria de la instancia
serverless: Vercel recicla instancias y puede correr varias en
paralelo, así que el conteo es mejor esfuerzo. El tope global es la
protección real del costo en la práctica, no una garantía matemática.
Si aparece abuso real de bots, la capa siguiente es Turnstile/hCaptcha
y un contador persistente (Vercel KV / Upstash).

### Pestaña Corte (aprobada por Julio el 2026-12-14)

Segunda pestaña del mismo modal: la clienta sube su foto, elige
un corte/peinado/tratamiento y se lo ve puesto con IA, con su
misma cara y su mismo color de pelo. Prueba previa aprobada con
Jeiling (pelo largo → bob, misma cara). Solo IA: el corte no
tiene simulador gratuito (el gratuito es solo de color), así que
al llegar a un tope se ofrece el simulador gratuito de color o
volver mañana.

Catálogo cerrado de 24 opciones (lista blanca en el backend,
sin texto libre; el prompt es fijo por opción):

- **Cortes:** Bob, Lob, Pixie, Capas, Shag, Wolf cut, Butterfly,
  Media melena, Melena larga.
- **Flequillo:** Flequillo recto, Flequillo cortina.
- **Peinados:** Recogido, Moño alto, Moño bajo, Trenza,
  Coleta alta.
- **Ondas y rizos:** Ondas suaves, Ondas de playa, Rizado
  definido, Permanente rizada, Ondulado permanente.
- **Alisados:** Liso tabla, Alisado japonés, Alisado con
  keratina. El japonés y la keratina son tratamientos que el
  salón vende: la clienta se ve el resultado antes de pagar el
  servicio, y el prompt los diferencia (japonés = ultra liso
  espejo sin frizz, caída recta perfecta; keratina = liso con
  brillo y movimiento natural, puntas suaves).

Contrato: la petición lleva `tipo: "color" | "corte"` (sin
`tipo` = color, compatibilidad) y `tono` o `corte` con el nombre
exacto de la lista blanca. Tipo desconocido = 400
`tipo_invalido`; corte fuera de lista = 400 `corte_invalido`,
sin llamar a Google en ambos casos.

Contadores **compartidos** entre color y corte: los mismos
2/día por persona, el mismo tope global de 20/día y los mismos
topes admin (40/día por IP y 40/día global, bloqueo tras 5
fallos de clave) cuentan ambas pestañas juntas. Mismo costo
(~$0,039/imagen) y mismo techo diario: peor caso 20 públicas +
40 admin = 60 generaciones (≈ $2,34/día).

Límites honestos del corte: acortar funciona mejor que alargar
(un bob o un pixie se ven más convincentes que una melena larga
sobre pelo corto); el flequillo y los recogidos son delicados
y a veces salen raros; es una vista previa aproximada para
decidir, no una promesa del resultado en la silla. Donde el
largo no define la opción, el prompt pide conservar el largo
general.

### Pendiente para activar (Julio)

1. En Vercel, proyecto de la demo → Settings → Environment Variables:
   agregar `GEMINI_API_KEY` con la clave de la API de Gemini
   (Production, y Preview si se quiere probar ahí).
2. Para el acceso de administrador, en el mismo sitio agregar
   `CAMBIO_LOOK_CLAVE_ADMIN` en Production, con una clave que
   invente Julio. No se pega en chats ni archivos.
3. Push de este cambio o redespliegue en Vercel: la función queda
   viva con ambas variables. Sin `GEMINI_API_KEY`, la demo sigue
   funcionando con el modo gratis y el modo IA avisa que aún no
   está activado; sin `CAMBIO_LOOK_CLAVE_ADMIN`, solo falta el
   acceso de administrador.

### Estado anterior (diciembre de 2026)

El simulador actual es gratuito y funciona 100 % en el teléfono de la
visitante: MediaPipe segmenta el cabello en el propio dispositivo y el
cambio de color es un teñido en luz lineal sobre la foto. La foto nunca
sale del teléfono ni se guarda.

Techo verificado en diciembre de 2026: de pelo oscuro a rubio claro el
resultado se ve artificial (gris plateado, tipo peluca, con halo en el
borde), pese a varias pasadas de afinación. En tonos cercanos al color
actual del cabello (cobrizos, castaños, rojos) se ve bastante más real.
El 5 de diciembre de 2026 Julio ordenó dejar el simulador así, sin más
pasadas.

### Cambio propuesto

Probar el cambio de color con un modelo generativo de edición de imagen,
que redibuja el cabello en vez de teñirlo sobre la foto, para obtener un
resultado más profesional y realista, sobre todo en rubios claros y
platinados sobre pelo oscuro.

### Opciones evaluadas (diciembre de 2026, sin decisión)

- **Gemini API (Nano Banana, `gemini-2.5-flash-image`)**: la clave
  gratuita NO genera imágenes: devuelve error 402, «prepayment credits
  are depleted». Para usarla hay que recargar créditos prepagos en
  AI Studio (unos $0,039 por imagen). La suscripción Gemini Pro NO da
  acceso a la API. El conector ya quedó creado y verificado
  (`custom.gemini`: `list-models` devuelve 200 y el modelo aparece
  disponible; la generación devuelve 402 sin créditos).
- **fal.ai (FLUX)**: pago por uso, sin mensualidad. FLUX 3 Klein Edit
  $0,009 por imagen (1K), FLUX 3 Image Edit $0,048, Kontext pro $0,04.
  Requiere un backend pequeño que guarde la clave: la clave nunca va
  en el código de la página.
- **Perfect Corp / YouCam AI Hairstyle Try-On API**: la opción
  profesional para salones. Cuenta gratis con unidades de prueba;
  suscripción API desde $24 al mes por 500 unidades (el costo por foto
  depende de las unidades que consuma cada peinado).

### Qué implica el cambio

- La foto debe subirse a un servicio externo: ya no sería 100 % en el
  dispositivo. Hay que actualizar el aviso de privacidad del modal.
- Hace falta un backend mínimo que guarde la clave y llame a la API.
- Mantener el simulador gratuito actual como alternativa sin costo.

### Decisión y prueba (histórico)

La prueba se hizo el 2026-12-14 con una foto de pelo oscuro a rubio
platino y Julio la aprobó con el ojo; la integración quedó construida
ese mismo día. Falta solo su paso de activación (variable de entorno
en Vercel y push), descrito arriba.
