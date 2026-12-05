# Estilo Único — Demo de landing page

Demo de landing page para el salón de belleza **Estilo Único**, creada por JP Solutions.
Es una página demostrativa, no la página oficial del salón.

## Archivos

- `index.html` — la página completa, autocontenida (estilos, guiones y fotos en línea).
- `llms.txt` — resumen del contenido para agentes de IA.
- `llms-full.txt` — contenido completo para agentes de IA.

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
