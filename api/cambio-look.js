/* ============================================================
   Cambio de look con IA (Gemini Nano Banana) — Estilo Único
   Función serverless de Vercel: POST /api/cambio-look

   Recibe { tono, imagen, mime } donde:
   - tono: nombre EXACTO de la lista blanca TONOS (sin texto libre:
     esta función no es un editor de imágenes general).
   - imagen: foto en base64 (sin el prefijo data:), ya reducida
     por el navegador a máximo 900 px de lado.
   - mime: image/jpeg, image/png o image/webp.

   Devuelve { ok: true, imagen, mime } o
   { ok: false, codigo, mensaje } con mensaje amable en español.

   La clave vive SOLO en la variable de entorno GEMINI_API_KEY de
   Vercel. Nunca va en el código ni se registra en logs. La foto se
   procesa en memoria y no se guarda en ningún sitio.

   Control de abuso y de costo (cada generación cuesta ~$0,039):
   - Tope global diario (defecto 20/día ≈ $0,78/día máximo): es el
     techo duro de costo aunque roten las IP.
   - Límite por IP (defecto 2/día).
   - Clave de administrador opcional en el campo `claveAdmin`: si
     coincide con la variable de entorno CAMBIO_LOOK_CLAVE_ADMIN,
     genera sin el límite por persona ni el tope global público,
     con topes propios de 40/día por IP y 40/día entre todas las
     IP con clave (CAMBIO_LOOK_TOPE_ADMIN_DIARIO): aunque la clave
     se filtre y se use desde muchas IP, el gasto tiene techo.
     Peor caso diario total: 20 públicas + 40 admin = 60
     generaciones (~$2,34/día). La clave se compara en
     tiempo constante, nunca se registra ni se devuelve, y 5
     intentos fallidos por IP bloquean el acceso admin ese día.
     Si la variable no está puesta, el acceso admin no funciona y
     el resto se comporta igual.
   - Verificación de origen: Origin/Referer del mismo dominio.
   - Lista blanca estricta de tonos; el prompt es fijo y solo se
     completa con la descripción del tono de la lista.

   Límite honesto: los contadores viven en memoria de la instancia
   serverless. Vercel recicla instancias y puede correr varias en
   paralelo, así que el conteo es mejor esfuerzo, no exacto: el
   tope global acota el costo en la práctica, pero no es una
   garantía matemática. Si algún día hay abuso real de bots, la
   capa siguiente es Turnstile/hCaptcha y un contador persistente
   (p. ej. Vercel KV / Upstash) con la misma lógica.
   ============================================================ */

'use strict';

var crypto = require('crypto');

/* ---------- Configuración (ajustable por variables de entorno) ---------- */
function enteroEnv(nombre, defecto) {
  var v = parseInt(process.env[nombre], 10);
  return Number.isFinite(v) && v > 0 ? v : defecto;
}
var TOPE_GLOBAL_DIA = enteroEnv('CAMBIO_LOOK_TOPE_DIARIO', 20);
var LIMITE_IP_DIA = enteroEnv('CAMBIO_LOOK_LIMITE_IP', 2);
var LIMITE_ADMIN_IP_DIA = 40;
var TOPE_ADMIN_GLOBAL_DIA = enteroEnv('CAMBIO_LOOK_TOPE_ADMIN_DIARIO', 40);
var MAX_FALLOS_CLAVE_ADMIN_DIA = 5;
var MAX_IMAGEN_BYTES = 4 * 1024 * 1024; /* foto ya reducida a 900 px: sobra */
var MODELO = 'gemini-2.5-flash-image';
var URL_GEMINI =
  'https://generativelanguage.googleapis.com/v1beta/models/' +
  MODELO + ':generateContent';

/* ---------- Lista blanca de tonos ----------
   Los mismos 20 tonos del simulador gratuito. La descripción en
   inglés y el hex son fijos: nada de lo que escribe la visitante
   entra en el prompt. */
var TONOS = {
  'Platino':            { descripcion: 'platinum blonde',    hex: '#E8E6DF' },
  'Rubio ceniza':       { descripcion: 'ash blonde',         hex: '#C9B99A' },
  'Rubio dorado':       { descripcion: 'golden blonde',      hex: '#D9B36A' },
  'Rubio miel':         { descripcion: 'honey blonde',       hex: '#C08A3E' },
  'Rubio fresa':        { descripcion: 'strawberry blonde',  hex: '#D08A5E' },
  'Castaño ceniza claro': { descripcion: 'light ash brown',  hex: '#8A6F52' },
  'Castaño':            { descripcion: 'medium brown',       hex: '#6B4A2F' },
  'Chocolate':          { descripcion: 'chocolate brown',    hex: '#4A2E1B' },
  'Espresso':           { descripcion: 'espresso dark brown', hex: '#2E1C12' },
  'Negro suave':        { descripcion: 'soft black',         hex: '#1F1B18' },
  'Negro azulado':      { descripcion: 'blue-black',         hex: '#14161F' },
  'Cobrizo':            { descripcion: 'copper',             hex: '#B45A2A' },
  'Caoba':              { descripcion: 'mahogany',           hex: '#7A2E22' },
  'Borgoña':            { descripcion: 'burgundy',           hex: '#5E1F2E' },
  'Rojo cereza':        { descripcion: 'cherry red',         hex: '#8E1F2F' },
  'Oro rosado':         { descripcion: 'rose gold',          hex: '#D9A08C' },
  'Lavanda':            { descripcion: 'lavender',           hex: '#A08CC0' },
  'Rosa pastel':        { descripcion: 'pastel pink',        hex: '#E3B7C7' },
  'Plateado':           { descripcion: 'silver grey',        hex: '#C8C8CC' },
  'Verde azulado':      { descripcion: 'teal',               hex: '#2E7F7A' }
};

var MIMES_OK = { 'image/jpeg': true, 'image/png': true, 'image/webp': true };

/* ---------- Contadores en memoria (mejor esfuerzo) ---------- */
var contadores = {
  fecha: '',
  global: 0,
  porIp: Object.create(null),
  adminGlobal: 0,
  adminPorIp: Object.create(null),
  fallosClaveAdminPorIp: Object.create(null)
};

function fechaHoy() {
  return new Date().toISOString().slice(0, 10); /* día UTC */
}
function rotarDia() {
  var hoy = fechaHoy();
  if (contadores.fecha !== hoy) {
    contadores = {
      fecha: hoy,
      global: 0,
      porIp: Object.create(null),
      adminGlobal: 0,
      adminPorIp: Object.create(null),
      fallosClaveAdminPorIp: Object.create(null)
    };
  }
}

/* ---------- Utilidades ---------- */
function responder(res, status, cuerpo) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(cuerpo));
}
function error(res, status, codigo, mensaje) {
  /* Log mínimo para Vercel: solo el código, nunca la foto ni la clave. */
  console.warn('[cambio-look]', codigo);
  responder(res, status, { ok: false, codigo: codigo, mensaje: mensaje });
}

function ipDe(req) {
  var xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  if (req.socket && req.socket.remoteAddress) return req.socket.remoteAddress;
  return 'desconocida';
}

/* Filtro básico de origen: la petición debe venir de una página del
   mismo dominio que sirve la función. Un cliente que no sea navegador
   puede falsificarlo; por eso la protección real del costo son los
   topes, no este filtro. */
function origenOk(req) {
  var host = req.headers.host;
  if (!host) return false;
  var candidatos = [req.headers.origin, req.headers.referer];
  for (var i = 0; i < candidatos.length; i++) {
    var valor = candidatos[i];
    if (typeof valor !== 'string' || !valor) continue;
    try {
      if (new URL(valor).host === host) return true;
    } catch (e) { /* valor inválido: se ignora */ }
  }
  return false;
}

function leerCuerpo(req) {
  return new Promise(function (resolve, reject) {
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    if (typeof req.body === 'string' && req.body) {
      try { return resolve(JSON.parse(req.body)); } catch (e) { return reject(e); }
    }
    var trozos = [];
    var total = 0;
    req.on('data', function (t) {
      total += t.length;
      if (total > 6 * 1024 * 1024) { reject(new Error('cuerpo demasiado grande')); req.destroy(); return; }
      trozos.push(t);
    });
    req.on('end', function () {
      try { resolve(JSON.parse(Buffer.concat(trozos).toString('utf8'))); }
      catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

/* Comprueba que los bytes sean de verdad el tipo declarado. */
function firmaOk(buf, mime) {
  if (buf.length < 12) return false;
  if (mime === 'image/jpeg') return buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF;
  if (mime === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47;
  }
  if (mime === 'image/webp') {
    return buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
  }
  return false;
}

function promptPara(tono) {
  var t = TONOS[tono];
  return 'Change only the hair color to ' + t.descripcion +
    ' (approximately ' + t.hex + '). Keep the same hairstyle, length, ' +
    'face, identity, skin tone, clothing and background exactly the same. ' +
    'Photorealistic result, as if done in a professional beauty salon.';
}

/* Comparación en tiempo constante sobre resúmenes de igual longitud:
   no revela por temporización ni la clave ni cuánto mide. */
function claveAdminValida(recibida, esperada) {
  var a = crypto.createHash('sha256').update(recibida, 'utf8').digest();
  var b = crypto.createHash('sha256').update(esperada, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

/* ---------- Manejador ---------- */
module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return error(res, 405, 'metodo_no_permitido', 'Este servicio solo acepta peticiones POST.');
  }
  if (!origenOk(req)) {
    return error(res, 403, 'origen_no_permitido',
      'El cambio de look con IA solo funciona desde la página del salón.');
  }

  var cuerpo;
  try {
    cuerpo = await leerCuerpo(req);
  } catch (e) {
    return error(res, 400, 'solicitud_invalida', 'No pudimos leer tu petición. Inténtalo de nuevo.');
  }

  var tono = cuerpo && cuerpo.tono;
  if (typeof tono !== 'string' || !Object.prototype.hasOwnProperty.call(TONOS, tono)) {
    return error(res, 400, 'tono_invalido',
      'Elige uno de los tonos de la paleta para generar tu look.');
  }

  var mime = cuerpo.mime;
  var imagen = cuerpo.imagen;
  if (typeof mime !== 'string' || !MIMES_OK[mime] ||
      typeof imagen !== 'string' || imagen.length < 100 ||
      !/^[A-Za-z0-9+/=]+$/.test(imagen)) {
    return error(res, 400, 'imagen_invalida',
      'No pudimos leer tu foto. Prueba con otra imagen, de frente y con buena luz.');
  }
  var bytes;
  try {
    bytes = Buffer.from(imagen, 'base64');
  } catch (e) {
    bytes = null;
  }
  if (!bytes || bytes.length === 0 || bytes.length > MAX_IMAGEN_BYTES || !firmaOk(bytes, mime)) {
    return error(res, 400, 'imagen_invalida',
      'No pudimos leer tu foto. Prueba con otra imagen, de frente y con buena luz.');
  }

  var clave = process.env.GEMINI_API_KEY;
  if (!clave) {
    return error(res, 503, 'sin_clave',
      'El modo IA todavía no está activado en esta demo. Mientras tanto, prueba el simulador gratuito: funciona en tu teléfono y no cuesta nada.');
  }

  rotarDia();
  var ip = ipDe(req);

  /* Acceso de administrador: solo si viene una clave en el cuerpo.
     Sin clave, todo sigue por los límites públicos de siempre. */
  var claveAdmin = cuerpo.claveAdmin;
  var quiereAdmin = claveAdmin !== undefined && claveAdmin !== null && claveAdmin !== '';
  var esAdmin = false;
  if (quiereAdmin) {
    var claveEsperada = process.env.CAMBIO_LOOK_CLAVE_ADMIN;
    if (!claveEsperada) {
      return error(res, 503, 'clave_admin_no_disponible',
        'El acceso de administrador no está activado en esta demo. Puedes usar el simulador gratuito.');
    }
    if ((contadores.fallosClaveAdminPorIp[ip] || 0) >= MAX_FALLOS_CLAVE_ADMIN_DIA) {
      return error(res, 429, 'clave_admin_bloqueada',
        'Demasiados intentos con clave de administrador por hoy. Prueba el simulador gratuito o vuelve mañana.');
    }
    if (typeof claveAdmin !== 'string' || claveAdmin.length > 256 ||
        !claveAdminValida(claveAdmin, claveEsperada)) {
      contadores.fallosClaveAdminPorIp[ip] =
        (contadores.fallosClaveAdminPorIp[ip] || 0) + 1;
      if (contadores.fallosClaveAdminPorIp[ip] >= MAX_FALLOS_CLAVE_ADMIN_DIA) {
        return error(res, 429, 'clave_admin_bloqueada',
          'Demasiados intentos con clave de administrador por hoy. Prueba el simulador gratuito o vuelve mañana.');
      }
      return error(res, 401, 'clave_admin_invalida',
        'La clave de administrador no es válida. Revisa e inténtalo de nuevo, o usa el simulador gratuito.');
    }
    esAdmin = true;
    if ((contadores.adminPorIp[ip] || 0) >= LIMITE_ADMIN_IP_DIA) {
      return error(res, 429, 'limite_admin',
        'El modo administrador alcanzó su límite de hoy. Prueba el simulador gratuito o vuelve mañana.');
    }
    if (contadores.adminGlobal >= TOPE_ADMIN_GLOBAL_DIA) {
      return error(res, 429, 'limite_admin_global',
        'El modo administrador alcanzó su límite de hoy entre todos los accesos. Prueba el simulador gratuito o vuelve mañana.');
    }
  }

  if (!esAdmin) {
    if (contadores.global >= TOPE_GLOBAL_DIA) {
      return error(res, 429, 'limite_global',
        'El modo IA alcanzó su límite de hoy. Prueba el simulador gratuito o vuelve mañana.');
    }
    if ((contadores.porIp[ip] || 0) >= LIMITE_IP_DIA) {
      return error(res, 429, 'limite_ip',
        'Ya generaste tus looks con IA de hoy. Puedes seguir probando tonos con el simulador gratuito, sin límite.');
    }
  }

  /* Se reserva el cupo antes de llamar; si Google falla, se devuelve.
     El modo administrador no consume cupo público: lleva el suyo. */
  if (esAdmin) {
    contadores.adminGlobal += 1;
    contadores.adminPorIp[ip] = (contadores.adminPorIp[ip] || 0) + 1;
  } else {
    contadores.global += 1;
    contadores.porIp[ip] = (contadores.porIp[ip] || 0) + 1;
  }
  function devolverCupo() {
    if (esAdmin) {
      contadores.adminGlobal -= 1;
      contadores.adminPorIp[ip] -= 1;
    } else {
      contadores.global -= 1;
      contadores.porIp[ip] -= 1;
    }
  }

  var controlador = new AbortController();
  var temporizador = setTimeout(function () { controlador.abort(); }, 55000);
  var respuesta;
  try {
    respuesta = await fetch(URL_GEMINI, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': clave
      },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: promptPara(tono) },
            { inline_data: { mime_type: mime, data: imagen } }
          ]
        }],
        generationConfig: { responseModalities: ['IMAGE'] }
      }),
      signal: controlador.signal
    });
  } catch (e) {
    clearTimeout(temporizador);
    devolverCupo();
    return error(res, 502, 'error_ia',
      'La IA no respondió a tiempo. Prueba de nuevo o usa el simulador gratuito.');
  }
  clearTimeout(temporizador);

  if (!respuesta.ok) {
    devolverCupo();
    /* No se devuelve el detalle de Google: puede traer datos de la cuenta. */
    return error(res, 502, 'error_ia',
      'La IA no pudo generar tu look esta vez. Prueba de nuevo o usa el simulador gratuito.');
  }

  var datos;
  try {
    datos = await respuesta.json();
  } catch (e) {
    devolverCupo();
    return error(res, 502, 'error_ia',
      'La IA no pudo generar tu look esta vez. Prueba de nuevo o usa el simulador gratuito.');
  }

  var partes = datos && datos.candidates && datos.candidates[0] &&
    datos.candidates[0].content && datos.candidates[0].content.parts;
  var salida = null;
  if (Array.isArray(partes)) {
    for (var i = 0; i < partes.length; i++) {
      var inline = partes[i].inlineData || partes[i].inline_data;
      if (inline && typeof inline.data === 'string' && inline.data) {
        salida = {
          imagen: inline.data,
          mime: inline.mimeType || inline.mime_type || 'image/png'
        };
        break;
      }
    }
  }
  if (!salida) {
    devolverCupo();
    return error(res, 502, 'error_ia',
      'La IA no pudo generar tu look con esta foto. Prueba con otra, de frente y con el cabello visible, o usa el simulador gratuito.');
  }

  responder(res, 200, { ok: true, imagen: salida.imagen, mime: salida.mime });
};

/* La edición de imagen puede tardar más de 10 s: se pide el máximo
   que permite el plan Hobby de Vercel. */
module.exports.config = { maxDuration: 60 };
