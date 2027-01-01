/*
 * ============================================================================
 * Archivo: recibos-contables/server.js
 * Propósito: Servidor HTTP estático mínimo sin dependencias externas para
 *            ejecutar la aplicación en http://127.0.0.1:3456. Esto habilita
 *            un contexto seguro en Edge/Chrome para usar File System Access API
 *            (vincular carpetas reales de Windows) sin necesidad de compilar.
 *            Además imprime logs claros con marca de hora en la consola negra
 *            y abre el navegador automáticamente cuando se inicia con --abrir.
 * Conexiones:
 *   - Sirve los archivos estáticos de recibos-contables/ (index.html, css/, js/, assets/).
 *   - Invocado por recibos-contables/Iniciar-Recibos.bat (y el acceso directo
 *     Recibos Contables.lnk) o manualmente mediante node server.js.
 * ============================================================================
 */
'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');
var childProcess = require('child_process');

var PUERTO = Number(process.env.PORT) || 3456;
var HOST = '127.0.0.1';
var RAIZ = __dirname;
var DEBE_ABRIR_NAVEGADOR = process.argv.indexOf('--abrir') !== -1;

var TIPOS_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8'
};

/**
 * Obtiene la hora local actual en formato HH:MM:SS para prefijar los logs en consola.
 * Parámetros: ninguno.
 * Devuelve:
 *   - (string): Hora local formateada (ej. "13:05:12").
 */
function obtenerHoraLocal() {
  var ahora = new Date();
  var h = String(ahora.getHours()).padStart(2, '0');
  var m = String(ahora.getMinutes()).padStart(2, '0');
  var s = String(ahora.getSeconds()).padStart(2, '0');
  return h + ':' + m + ':' + s;
}

/**
 * Registra un mensaje con marca de hora en la consola del servidor.
 * Parámetros:
 *   - mensaje (string): Texto informativo o de error en español.
 * Devuelve:
 *   - (void)
 */
function registrarLog(mensaje) {
  console.log('[' + obtenerHoraLocal() + '] ' + mensaje);
}

/**
 * Abre una URL en el navegador predeterminado del sistema operativo.
 * Se invoca únicamente cuando el script se lanza con el argumento --abrir.
 * Parámetros:
 *   - url (string): Dirección local que se desea abrir (ej. http://localhost:3456).
 * Devuelve:
 *   - (void)
 */
function abrirNavegador(url) {
  var comando;
  if (process.platform === 'win32') {
    comando = 'start "" "' + url + '"';
  } else if (process.platform === 'darwin') {
    comando = 'open "' + url + '"';
  } else {
    comando = 'xdg-open "' + url + '"';
  }

  registrarLog('Abriendo navegador en ' + url + ' ...');
  childProcess.exec(comando, function (err) {
    if (err) {
      registrarLog('AVISO: No se pudo abrir el navegador automáticamente. Ábralo en: ' + url);
    }
  });
}

/**
 * Resuelve de forma segura la ruta solicitada dentro de la carpeta raíz,
 * evitando accesos fuera de recibos-contables/ (protección contra path traversal).
 * Parámetros:
 *   - urlPath (string): Ruta URL recibida en la petición HTTP.
 * Devuelve:
 *   - (string|null): Ruta absoluta segura dentro de RAIZ, o null si es inválida.
 */
function resolverRutaSegura(urlPath) {
  var limpio;
  try {
    limpio = decodeURIComponent(String(urlPath || '/').split('?')[0]);
  } catch (err) {
    return null;
  }

  if (limpio === '/') {
    limpio = '/index.html';
  }
  var relativa = limpio.replace(/^\/+/, '');
  var candidata = path.normalize(path.join(RAIZ, relativa));

  // Garantizar que la ruta final permanezca dentro del directorio RAIZ
  if (candidata !== RAIZ && candidata.indexOf(RAIZ + path.sep) !== 0) {
    return null;
  }
  return candidata;
}

/**
 * Atiende cada petición HTTP estática devolviendo el archivo solicitado con su
 * Content-Type correcto, registra la línea de log con código HTTP y protege
 * contra rutas fuera de la carpeta raíz.
 * Parámetros:
 *   - req (http.IncomingMessage): Solicitud entrante.
 *   - res (http.ServerResponse): Respuesta saliente.
 * Devuelve:
 *   - (void)
 */
function manejarSolicitud(req, res) {
  var urlMostrada = String(req.url || '/');

  // Validar que solo se permitan métodos de lectura de archivos estáticos
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Método no permitido');
    registrarLog(req.method + ' ' + urlMostrada + ' -> 405');
    return;
  }

  var rutaArchivo = resolverRutaSegura(urlMostrada);
  if (!rutaArchivo) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Ruta inválida');
    registrarLog(req.method + ' ' + urlMostrada + ' -> 400 (ruta bloqueada)');
    return;
  }

  fs.stat(rutaArchivo, function (errStat, stats) {
    if (errStat || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Archivo no encontrado');
      registrarLog(req.method + ' ' + urlMostrada + ' -> 404');
      return;
    }

    var ext = path.extname(rutaArchivo).toLowerCase();
    var contentType = TIPOS_MIME[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache'
    });

    if (req.method === 'HEAD') {
      res.end();
      registrarLog('HEAD ' + urlMostrada + ' -> 200');
      return;
    }

    var stream = fs.createReadStream(rutaArchivo);
    stream.on('error', function (errLectura) {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end('Error al leer el archivo');
      registrarLog(req.method + ' ' + urlMostrada + ' -> 500 (' + errLectura.message + ')');
    });
    stream.on('end', function () {
      registrarLog(req.method + ' ' + urlMostrada + ' -> 200');
    });
    stream.pipe(res);
  });
}

var servidor = http.createServer(manejarSolicitud);

// Manejar errores de arranque, especialmente si ya hay una instancia abierta en el mismo puerto
servidor.on('error', function (err) {
  var urlLocal = 'http://localhost:' + PUERTO;
  if (err && err.code === 'EADDRINUSE') {
    console.log('======================================================');
    registrarLog('El servidor ya está corriendo en ' + urlLocal);
    registrarLog('No es necesario abrir una segunda ventana.');
    console.log('======================================================');
    if (DEBE_ABRIR_NAVEGADOR) {
      abrirNavegador(urlLocal);
    }
    process.exit(0);
    return;
  }

  registrarLog('ERROR al iniciar el servidor: ' + (err ? err.message : 'Error desconocido'));
  process.exit(1);
});

servidor.listen(PUERTO, HOST, function () {
  var urlLocal = 'http://localhost:' + PUERTO;
  console.log('======================================================');
  console.log('  Recibos Contables Guatemala (servidor local listo)');
  console.log('  Dirección local: ' + urlLocal);
  console.log('  Logs en vivo activos. No cierre esta ventana');
  console.log('  mientras esté utilizando la aplicación.');
  console.log('======================================================');
  registrarLog('Servidor iniciado correctamente en ' + HOST + ':' + PUERTO);

  if (DEBE_ABRIR_NAVEGADOR) {
    abrirNavegador(urlLocal);
  }
});
