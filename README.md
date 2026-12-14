# Estilo Único — Demo de landing page

Demo de landing page para el salón de belleza **Estilo Único**, creada por JP Solutions.
Es una página demostrativa, no la página oficial del salón.

## Archivos

- `index.html` — la página completa, autocontenida (estilos, guiones y fotos en línea).
- `api/cambio-look.js` — función serverless del cambio de look con IA (Gemini).
- `pruebas/prueba-cambio-look.js` — pruebas locales de la función, sin clave real.
- `llms.txt` — resumen del contenido para agentes de IA.
- `llms-full.txt` — contenido completo para agentes de IA.

## Simulador de color

Dos modos en el mismo modal: gratuito en el teléfono (MediaPipe, la foto
nunca se sube) y con IA (Gemini `gemini-2.5-flash-image`, resultado más
realista). El modo IA llama a `api/cambio-look.js`, que lee la clave de la
variable de entorno `GEMINI_API_KEY` de Vercel: la clave nunca va en el
código. Topes de costo: 60 generaciones/día en total y 3/día por IP y por
navegador; al llegar a un tope, el modal ofrece el simulador gratuito.
Sin la variable configurada, la demo funciona igual con el modo gratis.
Detalle y límites en `mejoras.md`.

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
