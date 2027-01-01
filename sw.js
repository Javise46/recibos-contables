/*
 * ============================================================================
 * Archivo: recibos-contables/sw.js
 * Propósito: Service Worker PWA que guarda en caché todos los archivos de la
 *            aplicación para que pueda instalarse en Android y iPhone y abrirse
 *            incluso sin conexión a internet (estrategia Network-First con
 *            respaldo inmediato en caché offline).
 * Conexiones:
 *   - Registrado desde recibos-contables/index.html.
 * ============================================================================
 */
'use strict';

var CACHE_NOMBRE = 'recibos-contables-gt-v7';
var RECURSOS_APP = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/utils.js',
  './js/data.js',
  './js/storage.js',
  './js/github-sync.js',
  './js/views.js',
  './js/app.js',
  './assets/logo-recibos.ico',
  './assets/logo-recibos.png',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

self.addEventListener('install', function (ev) {
  ev.waitUntil(
    caches.open(CACHE_NOMBRE).then(function (cache) {
      return cache.addAll(RECURSOS_APP);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (ev) {
  ev.waitUntil(
    caches.keys().then(function (claves) {
      return Promise.all(
        claves.map(function (clave) {
          if (clave !== CACHE_NOMBRE) {
            return caches.delete(clave);
          }
          return null;
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (ev) {
  var req = ev.request;
  if (req.method !== 'GET') {
    return;
  }

  var url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // Estrategia Network-First: siempre trae la versión más reciente si hay red y usa caché si está sin conexión
  ev.respondWith(
    fetch(req).then(function (respuesta) {
      if (respuesta && respuesta.status === 200) {
        var copia = respuesta.clone();
        caches.open(CACHE_NOMBRE).then(function (cache) {
          cache.put(req, copia);
        });
      }
      return respuesta;
    }).catch(function () {
      return caches.match(req).then(function (enCache) {
        if (enCache) {
          return enCache;
        }
        if (req.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return new Response('Sin conexión a internet.', { status: 503 });
      });
    })
  );
});
