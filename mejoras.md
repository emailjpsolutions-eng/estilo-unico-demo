# Mejoras futuras — Estilo Único (demo)

## Simulador de color generativo (pendiente, por decidir)

### Estado actual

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

### Decisión y prueba

Pendiente de Julio. No contratar ni conectar nada sin su orden. Al
probar: una sola foto de prueba con un tono claro (rubio o platino)
sobre pelo oscuro, comparar el resultado con el simulador actual y
decidir con el ojo.
