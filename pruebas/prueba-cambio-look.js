/* Pruebas locales de api/cambio-look.js con la respuesta de Gemini
   simulada: no se usa ninguna clave real ni se llama a Google.
   Ejecutar:  node pruebas/prueba-cambio-look.js
   Sale con código 0 si todo pasa, 1 si algo falla. */

'use strict';

var path = require('path');
var RUTA = path.join(__dirname, '..', 'api', 'cambio-look.js');

var pasadas = 0, falladas = 0;
function comprobar(nombre, condicion, detalle) {
  if (condicion) { pasadas++; console.log('  ok  ' + nombre); }
  else { falladas++; console.log('  FALLO  ' + nombre + (detalle ? ' — ' + detalle : '')); }
}

/* Foto JPEG mínima válida para la firma de bytes. */
function fotoJpegBase64(bytesExtra) {
  var buf = Buffer.alloc(300 + (bytesExtra || 0), 0x42);
  buf[0] = 0xFF; buf[1] = 0xD8; buf[2] = 0xFF; buf[3] = 0xE0;
  return buf.toString('base64');
}
var FOTO = fotoJpegBase64();

function peticion(opciones) {
  opciones = opciones || {};
  var cuerpo = opciones.body !== undefined ? opciones.body
    : { tono: 'Platino', imagen: FOTO, mime: 'image/jpeg' };
  if (opciones.claveAdmin !== undefined && opciones.body === undefined) {
    cuerpo = Object.assign({}, cuerpo, { claveAdmin: opciones.claveAdmin });
  }
  return {
    method: opciones.method || 'POST',
    headers: Object.assign(
      { host: 'estilo-unico-demo.vercel.app', origin: 'https://estilo-unico-demo.vercel.app' },
      opciones.headers || {}),
    body: cuerpo,
    socket: { remoteAddress: opciones.ip || '203.0.113.10' }
  };
}
function respuesta() {
  return {
    statusCode: 0, cabeceras: {}, cuerpo: null,
    setHeader: function (k, v) { this.cabeceras[k] = v; },
    end: function (texto) { this.cuerpo = JSON.parse(texto); }
  };
}

/* Gemini simulado: registra la última llamada y responde según el guion. */
var llamadas = [];
var guionGemini = null;
global.fetch = function (url, opciones) {
  llamadas.push({ url: url, opciones: opciones });
  return guionGemini(url, opciones);
};
function geminiOk() {
  return Promise.resolve({
    ok: true, status: 200,
    json: function () {
      return Promise.resolve({
        candidates: [{ content: { parts: [
          { inlineData: { mimeType: 'image/png', data: 'aGVsbG8=' } }
        ] } }]
      });
    }
  });
}

function cargarHandler(env) {
  delete require.cache[require.resolve(RUTA)];
  delete process.env.GEMINI_API_KEY;
  delete process.env.CAMBIO_LOOK_CLAVE_ADMIN;
  delete process.env.CAMBIO_LOOK_TOPE_DIARIO;
  delete process.env.CAMBIO_LOOK_LIMITE_IP;
  delete process.env.CAMBIO_LOOK_TOPE_ADMIN_DIARIO;
  Object.keys(env || {}).forEach(function (k) { process.env[k] = env[k]; });
  llamadas = [];
  return require(RUTA);
}

async function correr(handler, req) {
  var res = respuesta();
  await handler(req, res);
  return res;
}

(async function () {
  console.log('Camino feliz');
  var h = cargarHandler({ GEMINI_API_KEY: 'clave-de-prueba' });
  guionGemini = geminiOk;
  var r = await correr(h, peticion());
  comprobar('responde 200 ok con imagen', r.statusCode === 200 && r.cuerpo.ok === true && r.cuerpo.imagen === 'aGVsbG8=');
  comprobar('llama al modelo gemini-2.5-flash-image',
    llamadas.length === 1 && llamadas[0].url.indexOf('gemini-2.5-flash-image') !== -1);
  var cuerpoEnviado = JSON.parse(llamadas[0].opciones.body);
  var prompt = cuerpoEnviado.contents[0].parts[0].text;
  comprobar('el prompt es la plantilla fija con el tono de la lista',
    prompt.indexOf('platinum blonde') !== -1 && prompt.indexOf('#E8E6DF') !== -1 &&
    prompt.indexOf('Keep the same hairstyle') !== -1);
  comprobar('la clave va en cabecera, no en la URL',
    llamadas[0].opciones.headers['x-goog-api-key'] === 'clave-de-prueba' &&
    llamadas[0].url.indexOf('clave-de-prueba') === -1);
  comprobar('respuesta sin caché', r.cabeceras['Cache-Control'] === 'no-store');

  console.log('Lista blanca de tonos (sin texto libre)');
  h = cargarHandler({ GEMINI_API_KEY: 'clave-de-prueba' });
  guionGemini = geminiOk;
  r = await correr(h, peticion({ body: { tono: 'ponme un sombrero de pirata', imagen: FOTO, mime: 'image/jpeg' } }));
  comprobar('tono libre rechazado 400', r.statusCode === 400 && r.cuerpo.codigo === 'tono_invalido');
  comprobar('no se llamó a Gemini', llamadas.length === 0);
  r = await correr(h, peticion({ body: { tono: 'platino', imagen: FOTO, mime: 'image/jpeg' } }));
  comprobar('tono con otra capitalización rechazado', r.statusCode === 400 && r.cuerpo.codigo === 'tono_invalido');

  console.log('Validación de imagen');
  r = await correr(h, peticion({ body: { tono: 'Platino', imagen: FOTO, mime: 'image/gif' } }));
  comprobar('mime no permitido rechazado', r.statusCode === 400 && r.cuerpo.codigo === 'imagen_invalida');
  r = await correr(h, peticion({ body: { tono: 'Platino', imagen: '!!!no-es-base64!!!', mime: 'image/jpeg' } }));
  comprobar('base64 inválido rechazado', r.statusCode === 400 && r.cuerpo.codigo === 'imagen_invalida');
  var falsoJpeg = Buffer.alloc(400, 0x41).toString('base64');
  r = await correr(h, peticion({ body: { tono: 'Platino', imagen: falsoJpeg, mime: 'image/jpeg' } }));
  comprobar('bytes que no son JPEG rechazados por firma', r.statusCode === 400 && r.cuerpo.codigo === 'imagen_invalida');
  r = await correr(h, peticion({ body: { tono: 'Platino', imagen: fotoJpegBase64(5 * 1024 * 1024), mime: 'image/jpeg' } }));
  comprobar('imagen demasiado grande rechazada', r.statusCode === 400 && r.cuerpo.codigo === 'imagen_invalida');
  comprobar('ninguna imagen inválida llegó a Gemini', llamadas.length === 0);

  console.log('Origen y método');
  r = await correr(h, peticion({ headers: { origin: 'https://otro-sitio.example' } }));
  comprobar('origen ajeno rechazado 403', r.statusCode === 403 && r.cuerpo.codigo === 'origen_no_permitido');
  var sinOrigen = peticion(); delete sinOrigen.headers.origin;
  r = await correr(h, sinOrigen);
  comprobar('sin Origin ni Referer rechazado 403', r.statusCode === 403);
  var conReferer = peticion({ headers: { referer: 'https://estilo-unico-demo.vercel.app/' } });
  delete conReferer.headers.origin;
  r = await correr(h, conReferer);
  comprobar('Referer del mismo dominio aceptado', r.statusCode === 200);
  r = await correr(h, peticion({ method: 'GET' }));
  comprobar('GET rechazado 405', r.statusCode === 405 && r.cuerpo.codigo === 'metodo_no_permitido');

  console.log('Sin clave configurada');
  h = cargarHandler({});
  guionGemini = geminiOk;
  r = await correr(h, peticion());
  comprobar('503 sin_clave con mensaje amable', r.statusCode === 503 && r.cuerpo.codigo === 'sin_clave' &&
    /simulador gratuito/.test(r.cuerpo.mensaje));
  comprobar('no se llamó a Gemini sin clave', llamadas.length === 0);

  console.log('Límite por IP (2/día)');
  h = cargarHandler({ GEMINI_API_KEY: 'clave-de-prueba' });
  guionGemini = geminiOk;
  var i, ultima;
  for (i = 0; i < 2; i++) ultima = await correr(h, peticion());
  comprobar('las 2 primeras generaciones pasan', ultima.statusCode === 200);
  r = await correr(h, peticion());
  comprobar('la tercera desde la misma IP da 429 limite_ip',
    r.statusCode === 429 && r.cuerpo.codigo === 'limite_ip');
  r = await correr(h, peticion({ ip: '203.0.113.99' }));
  comprobar('otra IP sí puede generar', r.statusCode === 200);

  console.log('Tope global diario por defecto (20/día, techo de costo)');
  h = cargarHandler({ GEMINI_API_KEY: 'clave-de-prueba' });
  guionGemini = geminiOk;
  for (i = 0; i < 20; i++) {
    ultima = await correr(h, peticion({ ip: '198.51.100.' + (i + 1) }));
  }
  comprobar('las 20 primeras generaciones pasan', ultima.statusCode === 200);
  r = await correr(h, peticion({ ip: '198.51.100.21' }));
  comprobar('al llegar al tope global da 429 limite_global aunque rote la IP',
    r.statusCode === 429 && r.cuerpo.codigo === 'limite_global');
  comprobar('el mensaje ofrece el simulador gratuito', /simulador gratuito/.test(r.cuerpo.mensaje));

  console.log('Errores de la API y devolución de cupo');
  h = cargarHandler({ GEMINI_API_KEY: 'clave-de-prueba' });
  guionGemini = function () {
    return Promise.resolve({ ok: false, status: 500, json: function () { return Promise.resolve({}); } });
  };
  r = await correr(h, peticion());
  comprobar('error de Google da 502 error_ia sin filtrar detalle',
    r.statusCode === 502 && r.cuerpo.codigo === 'error_ia' &&
    JSON.stringify(r.cuerpo).indexOf('500') === -1);
  guionGemini = function () { return Promise.reject(new Error('red caída')); };
  r = await correr(h, peticion());
  comprobar('fallo de red da 502 error_ia', r.statusCode === 502 && r.cuerpo.codigo === 'error_ia');
  guionGemini = function () {
    return Promise.resolve({
      ok: true, status: 200,
      json: function () { return Promise.resolve({ candidates: [{ content: { parts: [{ text: 'sin imagen' }] } }] }); }
    });
  };
  r = await correr(h, peticion());
  comprobar('respuesta sin imagen da 502 error_ia', r.statusCode === 502 && r.cuerpo.codigo === 'error_ia');
  guionGemini = geminiOk;
  for (i = 0; i < 2; i++) ultima = await correr(h, peticion());
  comprobar('los errores no consumieron el cupo de la IP (2 éxitos después)',
    ultima.statusCode === 200);
  r = await correr(h, peticion());
  comprobar('y el tercer éxito sí choca con el límite', r.statusCode === 429);

  console.log('Clave de administrador');
  var CLAVE_ADMIN_PRUEBA = 'clave-admin-de-prueba';
  h = cargarHandler({
    GEMINI_API_KEY: 'clave-de-prueba',
    CAMBIO_LOOK_CLAVE_ADMIN: CLAVE_ADMIN_PRUEBA
  });
  guionGemini = geminiOk;
  await correr(h, peticion());
  await correr(h, peticion());
  r = await correr(h, peticion());
  comprobar('sin clave, la tercera sigue bloqueada por limite_ip',
    r.statusCode === 429 && r.cuerpo.codigo === 'limite_ip');
  r = await correr(h, peticion({ claveAdmin: CLAVE_ADMIN_PRUEBA }));
  comprobar('con clave correcta supera el límite personal', r.statusCode === 200);

  h = cargarHandler({
    GEMINI_API_KEY: 'clave-de-prueba',
    CAMBIO_LOOK_CLAVE_ADMIN: CLAVE_ADMIN_PRUEBA,
    CAMBIO_LOOK_TOPE_DIARIO: '2'
  });
  guionGemini = geminiOk;
  await correr(h, peticion({ ip: '198.51.100.31' }));
  r = await correr(h, peticion({ ip: '198.51.100.32', claveAdmin: CLAVE_ADMIN_PRUEBA }));
  comprobar('la generación admin no consume el tope global', r.statusCode === 200);
  r = await correr(h, peticion({ ip: '198.51.100.33' }));
  comprobar('queda cupo público tras la generación admin', r.statusCode === 200);
  r = await correr(h, peticion({ ip: '198.51.100.34' }));
  comprobar('el público choca con el tope global lleno',
    r.statusCode === 429 && r.cuerpo.codigo === 'limite_global');
  r = await correr(h, peticion({ ip: '198.51.100.35', claveAdmin: CLAVE_ADMIN_PRUEBA }));
  comprobar('con clave correcta supera el tope global', r.statusCode === 200);

  h = cargarHandler({
    GEMINI_API_KEY: 'clave-de-prueba',
    CAMBIO_LOOK_CLAVE_ADMIN: CLAVE_ADMIN_PRUEBA
  });
  guionGemini = geminiOk;
  r = await correr(h, peticion({ claveAdmin: 'clave-equivocada' }));
  comprobar('clave incorrecta da 401 clave_admin_invalida',
    r.statusCode === 401 && r.cuerpo.codigo === 'clave_admin_invalida');
  comprobar('la clave incorrecta no llamó a Gemini', llamadas.length === 0);
  comprobar('la respuesta no devuelve la clave enviada',
    JSON.stringify(r.cuerpo).indexOf('clave-equivocada') === -1);
  await correr(h, peticion());
  r = await correr(h, peticion());
  comprobar('el intento fallido no consumió cupo público', r.statusCode === 200);

  h = cargarHandler({
    GEMINI_API_KEY: 'clave-de-prueba',
    CAMBIO_LOOK_CLAVE_ADMIN: CLAVE_ADMIN_PRUEBA
  });
  guionGemini = geminiOk;
  for (i = 0; i < 5; i++) {
    r = await correr(h, peticion({ claveAdmin: 'intento-' + i }));
  }
  comprobar('cinco fallos bloquean el acceso admin',
    r.statusCode === 429 && r.cuerpo.codigo === 'clave_admin_bloqueada');
  r = await correr(h, peticion({ claveAdmin: CLAVE_ADMIN_PRUEBA }));
  comprobar('tras el bloqueo ni la clave correcta genera',
    r.statusCode === 429 && r.cuerpo.codigo === 'clave_admin_bloqueada');
  comprobar('ningún intento bloqueado llamó a Gemini', llamadas.length === 0);

  h = cargarHandler({ GEMINI_API_KEY: 'clave-de-prueba' });
  guionGemini = geminiOk;
  r = await correr(h, peticion({ claveAdmin: CLAVE_ADMIN_PRUEBA }));
  comprobar('sin variable admin, el acceso no está disponible',
    r.statusCode === 503 && r.cuerpo.codigo === 'clave_admin_no_disponible');
  comprobar('sin variable admin no se llamó a Gemini', llamadas.length === 0);
  r = await correr(h, peticion());
  comprobar('sin variable admin, el público sigue funcionando', r.statusCode === 200);

  h = cargarHandler({
    GEMINI_API_KEY: 'clave-de-prueba',
    CAMBIO_LOOK_CLAVE_ADMIN: CLAVE_ADMIN_PRUEBA
  });
  guionGemini = geminiOk;
  for (i = 0; i < 40; i++) {
    ultima = await correr(h, peticion({ claveAdmin: CLAVE_ADMIN_PRUEBA }));
  }
  comprobar('el modo admin permite 40 generaciones por IP', ultima.statusCode === 200);
  r = await correr(h, peticion({ claveAdmin: CLAVE_ADMIN_PRUEBA }));
  comprobar('la generación admin 41 da 429 limite_admin',
    r.statusCode === 429 && r.cuerpo.codigo === 'limite_admin');

  console.log('Tope global admin entre todas las IP (defecto 40/día)');
  h = cargarHandler({
    GEMINI_API_KEY: 'clave-de-prueba',
    CAMBIO_LOOK_CLAVE_ADMIN: CLAVE_ADMIN_PRUEBA,
    CAMBIO_LOOK_TOPE_DIARIO: '1',
    CAMBIO_LOOK_TOPE_ADMIN_DIARIO: '3'
  });
  guionGemini = geminiOk;
  r = await correr(h, peticion({ ip: '198.51.100.41' }));
  comprobar('la única generación pública del día pasa', r.statusCode === 200);
  r = await correr(h, peticion({ ip: '198.51.100.42' }));
  comprobar('el público choca con su tope global', r.statusCode === 429 && r.cuerpo.codigo === 'limite_global');
  for (i = 0; i < 3; i++) {
    ultima = await correr(h, peticion({ ip: '198.51.100.' + (50 + i), claveAdmin: CLAVE_ADMIN_PRUEBA }));
  }
  comprobar('con clave se genera desde varias IP aunque el cupo público esté agotado',
    ultima.statusCode === 200);
  var llamadasAntes = llamadas.length;
  r = await correr(h, peticion({ ip: '198.51.100.60', claveAdmin: CLAVE_ADMIN_PRUEBA }));
  comprobar('al agotar el tope admin global da 429 limite_admin_global',
    r.statusCode === 429 && r.cuerpo.codigo === 'limite_admin_global');
  comprobar('el rechazo por tope admin global no llamó a Gemini', llamadas.length === llamadasAntes);

  h = cargarHandler({
    GEMINI_API_KEY: 'clave-de-prueba',
    CAMBIO_LOOK_CLAVE_ADMIN: CLAVE_ADMIN_PRUEBA,
    CAMBIO_LOOK_TOPE_ADMIN_DIARIO: '1'
  });
  guionGemini = geminiOk;
  await correr(h, peticion({ ip: '198.51.100.61', claveAdmin: CLAVE_ADMIN_PRUEBA }));
  r = await correr(h, peticion({ ip: '198.51.100.62', claveAdmin: CLAVE_ADMIN_PRUEBA }));
  comprobar('el tope admin global también corta desde otra IP',
    r.statusCode === 429 && r.cuerpo.codigo === 'limite_admin_global');
  r = await correr(h, peticion({ ip: '198.51.100.63' }));
  comprobar('el contador admin no afecta al público', r.statusCode === 200);

  console.log('\n' + pasadas + ' pasadas, ' + falladas + ' falladas');
  process.exit(falladas ? 1 : 0);
})().catch(function (e) {
  console.error('Error inesperado en las pruebas:', e);
  process.exit(1);
});
