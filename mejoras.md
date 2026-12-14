# Mejoras futuras — Estilo Único (demo)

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
- Control de abuso y costo: tope global de 60 generaciones/día
  (≈ $2,34/día máximo), límite de 3/día por IP y contador de 3/día
  en el navegador (localStorage). Al llegar a cualquier tope, el
  modal cae al simulador gratuito con mensaje amable.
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

### Pendiente para activar (Julio)

1. En Vercel, proyecto de la demo → Settings → Environment Variables:
   agregar `GEMINI_API_KEY` con la clave de la API de Gemini
   (Production, y Preview si se quiere probar ahí).
2. Push de este cambio: Vercel redespliega y la función queda viva.
   Sin la variable, la demo sigue funcionando con el modo gratis y
   el modo IA avisa que aún no está activado.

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
