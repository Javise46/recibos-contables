/*
 * ============================================================================
 * Archivo: recibos-contables/js/github-sync.js
 * Propósito: Sincroniza automáticamente datos_recibos.json con un repositorio
 *            PRIVADO de GitHub (Javise46/recibos-contables-datos) usando la
 *            API REST oficial de GitHub y un Fine-Grained Personal Access Token
 *            guardado únicamente en localStorage del dispositivo.
 *            Funciona en Android, iPhone y PC (sin servidor intermedio y gratis).
 * Conexiones:
 *   - Expuesto globalmente como window.RecibosGitHub.
 *   - Consumido por js/app.js y js/views.js.
 * ============================================================================
 */
(function (globalScope) {
  'use strict';

  var LS_GH_KEY = 'recibos_github_sync_v1';
  var DEFAULTS = {
    owner: 'Javise46',
    repo: 'recibos-contables-datos',
    ruta: 'datos_recibos.json',
    branch: 'main'
  };

  var ultimoSha = null;
  var colaSubida = Promise.resolve();

  /**
   * Codifica una cadena UTF-8 (incluyendo acentos y emojis) a Base64 en bloques
   * seguros sin desbordar la pila en archivos grandes (>500 KB).
   * Parámetros:
   *   - texto (string): Texto JSON UTF-8.
   * Devuelve:
   *   - (string): Cadena Base64 estándar.
   */
  function utf8ABase64(texto) {
    var bytes = new TextEncoder().encode(String(texto || ''));
    var partes = [];
    var bloque = 8192;
    for (var i = 0; i < bytes.length; i += bloque) {
      var sub = bytes.subarray(i, Math.min(i + bloque, bytes.length));
      var str = '';
      for (var j = 0; j < sub.length; j++) {
        str += String.fromCharCode(sub[j]);
      }
      partes.push(str);
    }
    return btoa(partes.join(''));
  }

  /**
   * Decodifica una cadena Base64 devuelta por GitHub API a texto UTF-8 válido.
   * Parámetros:
   *   - base64 (string): Contenido Base64 (puede incluir saltos de línea).
   * Devuelve:
   *   - (string): Texto UTF-8 decodificado.
   */
  function base64AUtf8(base64) {
    var limpio = String(base64 || '').replace(/\s+/g, '');
    var bin = atob(limpio);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  }

  /**
   * Lee la configuración de sincronización de GitHub almacenada localmente.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (object): { token, owner, repo, ruta, branch }.
   */
  function obtenerConfig() {
    try {
      var raw = localStorage.getItem(LS_GH_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        return {
          token: String(parsed.token || '').trim(),
          owner: String(parsed.owner || DEFAULTS.owner).trim() || DEFAULTS.owner,
          repo: String(parsed.repo || DEFAULTS.repo).trim() || DEFAULTS.repo,
          ruta: String(parsed.ruta || DEFAULTS.ruta).trim().replace(/^\/+/, '') || DEFAULTS.ruta,
          branch: String(parsed.branch || DEFAULTS.branch).trim() || DEFAULTS.branch
        };
      }
    } catch (e) {}
    return {
      token: '',
      owner: DEFAULTS.owner,
      repo: DEFAULTS.repo,
      ruta: DEFAULTS.ruta,
      branch: DEFAULTS.branch
    };
  }

  /**
   * Guarda la configuración de GitHub en localStorage del dispositivo actual.
   * Parámetros:
   *   - cfg (object): { token, owner, repo, ruta, branch }.
   * Devuelve:
   *   - (object): Configuración normalizada.
   */
  function guardarConfig(cfg) {
    var norm = {
      token: String((cfg && cfg.token) || '').trim(),
      owner: String((cfg && cfg.owner) || DEFAULTS.owner).trim() || DEFAULTS.owner,
      repo: String((cfg && cfg.repo) || DEFAULTS.repo).trim() || DEFAULTS.repo,
      ruta: String((cfg && cfg.ruta) || DEFAULTS.ruta).trim().replace(/^\/+/, '') || DEFAULTS.ruta,
      branch: String((cfg && cfg.branch) || DEFAULTS.branch).trim() || DEFAULTS.branch
    };
    try {
      localStorage.setItem(LS_GH_KEY, JSON.stringify(norm));
    } catch (e) {}
    return norm;
  }

  /**
   * Devuelve el estado actual de la conexión con GitHub.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (object): { conectado, owner, repo, ruta, branch, repoCompleto }.
   */
  function obtenerEstado() {
    var cfg = obtenerConfig();
    return {
      conectado: Boolean(cfg.token && cfg.owner && cfg.repo),
      owner: cfg.owner,
      repo: cfg.repo,
      ruta: cfg.ruta,
      branch: cfg.branch,
      repoCompleto: cfg.owner + '/' + cfg.repo
    };
  }

  /**
   * Construye la URL base del endpoint Contents de GitHub API.
   * Parámetros:
   *   - cfg (object): Configuración activa.
   * Devuelve:
   *   - (string): URL del archivo en GitHub REST API.
   */
  function construirUrlContenido(cfg) {
    var rutaCod = cfg.ruta.split('/').map(encodeURIComponent).join('/');
    return 'https://api.github.com/repos/' + encodeURIComponent(cfg.owner) + '/' + encodeURIComponent(cfg.repo) + '/contents/' + rutaCod;
  }

  /**
   * Descarga y parsea datos_recibos.json desde el repositorio privado de GitHub.
   * Soporta archivos grandes (>1 MB) usando el endpoint git/blobs cuando GitHub omite content.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (Promise<object|null>): Datos JSON o null si el archivo aún no existe.
   */
  function leerDatos() {
    var cfg = obtenerConfig();
    if (!cfg.token) {
      return Promise.reject(new Error('GitHub no está conectado. Ingrese su Token de GitHub.'));
    }

    var headers = {
      Authorization: 'Bearer ' + cfg.token,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    };

    var url = construirUrlContenido(cfg) + '?ref=' + encodeURIComponent(cfg.branch) + '&_t=' + Date.now();
    return fetch(url, { method: 'GET', headers: headers, cache: 'no-store' })
      .then(function (res) {
        if (res.status === 404) {
          ultimoSha = null;
          return null;
        }
        if (res.status === 401 || res.status === 403) {
          throw new Error('Token de GitHub inválido o sin permisos sobre ' + cfg.owner + '/' + cfg.repo + '.');
        }
        if (!res.ok) {
          throw new Error('Error al leer desde GitHub (HTTP ' + res.status + ').');
        }
        return res.json();
      })
      .then(function (meta) {
        if (!meta) {
          return null;
        }
        ultimoSha = meta.sha || null;

        if (meta.content && meta.encoding === 'base64') {
          var texto = base64AUtf8(meta.content);
          return texto.trim() ? JSON.parse(texto) : null;
        }

        // Si el archivo supera 1 MB, GitHub omite content y se lee mediante Git Blobs API
        if (meta.sha) {
          var blobUrl = 'https://api.github.com/repos/' + encodeURIComponent(cfg.owner) + '/' + encodeURIComponent(cfg.repo) + '/git/blobs/' + encodeURIComponent(meta.sha);
          return fetch(blobUrl, { method: 'GET', headers: headers, cache: 'no-store' })
            .then(function (rBlob) {
              if (!rBlob.ok) {
                throw new Error('No se pudo descargar el contenido desde GitHub (HTTP ' + rBlob.status + ').');
              }
              return rBlob.json();
            })
            .then(function (blob) {
              var txtBlob = base64AUtf8(blob.content || '');
              return txtBlob.trim() ? JSON.parse(txtBlob) : null;
            });
        }

        return null;
      });
  }

  /**
   * Consulta el SHA actual del archivo en GitHub para evitar conflictos 409 al guardar.
   * Parámetros:
   *   - cfg (object): Configuración activa.
   * Devuelve:
   *   - (Promise<string|null>): SHA actual o null si no existe.
   */
  function obtenerShaRemoto(cfg) {
    var headers = {
      Authorization: 'Bearer ' + cfg.token,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    };
    var url = construirUrlContenido(cfg) + '?ref=' + encodeURIComponent(cfg.branch) + '&_t=' + Date.now();
    return fetch(url, { method: 'GET', headers: headers, cache: 'no-store' })
      .then(function (res) {
        if (res.status === 404) { return null; }
        if (!res.ok) { return ultimoSha; }
        return res.json().then(function (d) { return (d && d.sha) || null; });
      })
      .catch(function () { return ultimoSha; });
  }

  /**
   * Sube el estado completo a datos_recibos.json en el repositorio privado de GitHub.
   * Encola escrituras consecutivas y reintenta automáticamente una vez si hay conflicto 409.
   * Parámetros:
   *   - estado (object): Estado completo de la aplicación.
   * Devuelve:
   *   - (Promise<object>): { ok: boolean, error?: string }.
   */
  function guardarDatos(estado) {
    var cfg = obtenerConfig();
    if (!cfg.token) {
      return Promise.resolve({ ok: false, error: 'GitHub no conectado.' });
    }

    var jsonTexto = JSON.stringify(estado, null, 2);
    var b64 = utf8ABase64(jsonTexto);

    function ejecutarPut(shaUsar, permitirReintento) {
      var headers = {
        Authorization: 'Bearer ' + cfg.token,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json'
      };
      var payload = {
        message: 'Actualización automática desde Recibos Contables (' + new Date().toISOString().slice(0, 19).replace('T', ' ') + ')',
        content: b64,
        branch: cfg.branch
      };
      if (shaUsar) {
        payload.sha = shaUsar;
      }

      return fetch(construirUrlContenido(cfg), {
        method: 'PUT',
        headers: headers,
        body: JSON.stringify(payload)
      }).then(function (res) {
        if (res.status === 409 && permitirReintento) {
          return obtenerShaRemoto(cfg).then(function (nuevoSha) {
            ultimoSha = nuevoSha;
            return ejecutarPut(nuevoSha, false);
          });
        }
        return res.json().then(function (data) {
          if (!res.ok) {
            throw new Error((data && data.message) || ('Error al guardar en GitHub (HTTP ' + res.status + ').'));
          }
          if (data && data.content && data.content.sha) {
            ultimoSha = data.content.sha;
          }
          return { ok: true };
        });
      });
    }

    var tarea = colaSubida.then(function () {
      var promesaSha = ultimoSha ? Promise.resolve(ultimoSha) : obtenerShaRemoto(cfg);
      return promesaSha
        .then(function (sha) {
          return ejecutarPut(sha, true);
        })
        .catch(function (err) {
          return {
            ok: false,
            error: (err && err.message) ? err.message : 'Sin conexión para subir a GitHub.'
          };
        });
    });

    colaSubida = tarea.catch(function () {});
    return tarea;
  }

  /**
   * Desconecta GitHub eliminando el token guardado en este dispositivo.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (void)
   */
  function desconectar() {
    var cfg = obtenerConfig();
    cfg.token = '';
    guardarConfig(cfg);
    ultimoSha = null;
  }

  globalScope.RecibosGitHub = {
    DEFAULTS: DEFAULTS,
    utf8ABase64: utf8ABase64,
    base64AUtf8: base64AUtf8,
    obtenerConfig: obtenerConfig,
    guardarConfig: guardarConfig,
    obtenerEstado: obtenerEstado,
    leerDatos: leerDatos,
    guardarDatos: guardarDatos,
    desconectar: desconectar
  };
})(typeof window !== 'undefined' ? window : globalThis);
