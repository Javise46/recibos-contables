/*
 * ============================================================================
 * Archivo: recibos-contables/js/onedrive.js
 * Propósito: Integración directa con Microsoft OneDrive personal mediante
 *            Microsoft Graph API y OAuth 2.0 con PKCE (100% cliente, sin
 *            servidor intermedio, compatible con GitHub Pages y PWA móvil).
 *            Permite leer y guardar Laptop/Recibos/datos_recibos.json en la
 *            nube directamente desde el teléfono sin usar "Mis Archivos".
 * Conexiones:
 *   - Expuesto globalmente como window.RecibosOneDrive.
 *   - Consumido por js/app.js y js/views.js.
 * ============================================================================
 */
(function (globalScope) {
  'use strict';

  var LS_CFG_KEY = 'recibos_onedrive_cfg_v1';
  var LS_TOK_KEY = 'recibos_onedrive_tokens_v1';
  var LS_PKCE_KEY = 'recibos_onedrive_pkce_v1';
  var RUTA_DEFECTO = 'Laptop/Recibos/datos_recibos.json';
  var SCOPES = 'Files.ReadWrite offline_access User.Read';
  var AUTH_BASE = 'https://login.microsoftonline.com/consumers/oauth2/v2.0';
  var GRAPH_BASE = 'https://graph.microsoft.com/v1.0';

  var colaSubida = Promise.resolve();

  /**
   * Codifica un Uint8Array en formato Base64URL sin relleno (requerido por PKCE).
   * Parámetros:
   *   - bytes (Uint8Array): Bytes aleatorios o hash SHA-256.
   * Devuelve:
   *   - (string): Cadena Base64URL.
   */
  function aBase64Url(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  /**
   * Genera un verificador PKCE aleatorio criptográficamente seguro.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (string): Verificador PKCE.
   */
  function generarCodeVerifier() {
    var arr = new Uint8Array(48);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(arr);
    } else {
      for (var i = 0; i < arr.length; i++) {
        arr[i] = Math.floor(Math.random() * 256);
      }
    }
    return aBase64Url(arr);
  }

  /**
   * Calcula el code_challenge S256 a partir del code_verifier usando Web Crypto.
   * Parámetros:
   *   - verifier (string): Verificador PKCE.
   * Devuelve:
   *   - (Promise<string>): Challenge Base64URL.
   */
  function calcularCodeChallenge(verifier) {
    var encoder = new TextEncoder();
    var data = encoder.encode(verifier);
    return crypto.subtle.digest('SHA-256', data).then(function (buf) {
      return aBase64Url(new Uint8Array(buf));
    });
  }

  /**
   * Devuelve la URL de redirección exacta de la página actual (sin query ni hash).
   * Parámetros: ninguno.
   * Devuelve:
   *   - (string): Ej. "https://javise46.github.io/recibos-contables/".
   */
  function obtenerRedirectUri() {
    if (typeof window === 'undefined' || !window.location) {
      return '';
    }
    var path = window.location.pathname || '/';
    // Normalizar index.html a carpeta raíz si corresponde
    path = path.replace(/index\.html$/i, '');
    return window.location.origin + path;
  }

  /**
   * Lee la configuración guardada de OneDrive (clientId y rutaArchivo).
   * Parámetros: ninguno.
   * Devuelve:
   *   - (object): { clientId, rutaArchivo }.
   */
  function obtenerConfig() {
    try {
      var raw = localStorage.getItem(LS_CFG_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        return {
          clientId: String(parsed.clientId || '').trim(),
          rutaArchivo: String(parsed.rutaArchivo || RUTA_DEFECTO).trim().replace(/^\/+/, '') || RUTA_DEFECTO
        };
      }
    } catch (e) {}
    return {
      clientId: '',
      rutaArchivo: RUTA_DEFECTO
    };
  }

  /**
   * Guarda el Client ID de Azure y la ruta relativa del archivo en OneDrive.
   * Parámetros:
   *   - cfg (object): { clientId, rutaArchivo }.
   * Devuelve:
   *   - (object): Configuración normalizada.
   */
  function guardarConfig(cfg) {
    var normalizada = {
      clientId: String((cfg && cfg.clientId) || '').trim(),
      rutaArchivo: String((cfg && cfg.rutaArchivo) || RUTA_DEFECTO).trim().replace(/^\/+/, '') || RUTA_DEFECTO
    };
    try {
      localStorage.setItem(LS_CFG_KEY, JSON.stringify(normalizada));
    } catch (e) {}
    return normalizada;
  }

  /**
   * Lee los tokens OAuth almacenados localmente en el dispositivo.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (object|null): { accessToken, refreshToken, expiresAt, email, nombreCuenta } o null.
   */
  function leerTokens() {
    try {
      var raw = localStorage.getItem(LS_TOK_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  /**
   * Guarda los tokens OAuth en localStorage.
   * Parámetros:
   *   - tok (object|null): Tokens a guardar o null para limpiar.
   * Devuelve:
   *   - (void)
   */
  function guardarTokens(tok) {
    try {
      if (!tok) {
        localStorage.removeItem(LS_TOK_KEY);
      } else {
        localStorage.setItem(LS_TOK_KEY, JSON.stringify(tok));
      }
    } catch (e) {}
  }

  /**
   * Devuelve el estado actual de la conexión con OneDrive en la nube.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (object): { conectado, configurado, clientId, rutaArchivo, email, nombreCuenta, redirectUri }.
   */
  function obtenerEstado() {
    var cfg = obtenerConfig();
    var tok = leerTokens();
    return {
      conectado: Boolean(cfg.clientId && tok && (tok.refreshToken || (tok.accessToken && tok.expiresAt > Date.now()))),
      configurado: Boolean(cfg.clientId),
      clientId: cfg.clientId,
      rutaArchivo: cfg.rutaArchivo,
      email: (tok && tok.email) || '',
      nombreCuenta: (tok && tok.nombreCuenta) || '',
      redirectUri: obtenerRedirectUri()
    };
  }

  /**
   * Inicia el flujo OAuth 2.0 PKCE redirigiendo al inicio de sesión de Microsoft OneDrive.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (Promise<void>)
   */
  function iniciarSesion() {
    var cfg = obtenerConfig();
    if (!cfg.clientId) {
      return Promise.reject(new Error('Primero pegue y guarde su Client ID de Microsoft Azure.'));
    }
    if (typeof crypto === 'undefined' || !crypto.subtle) {
      return Promise.reject(new Error('La conexión con OneDrive requiere HTTPS (ábralo desde el enlace de GitHub Pages).'));
    }

    var verifier = generarCodeVerifier();
    var state = 'od_' + Math.random().toString(36).slice(2, 12);
    try {
      localStorage.setItem(LS_PKCE_KEY, JSON.stringify({
        verifier: verifier,
        state: state,
        creadoEn: Date.now()
      }));
    } catch (e) {}

    return calcularCodeChallenge(verifier).then(function (challenge) {
      var params = new URLSearchParams({
        client_id: cfg.clientId,
        response_type: 'code',
        redirect_uri: obtenerRedirectUri(),
        response_mode: 'query',
        scope: SCOPES,
        state: state,
        code_challenge: challenge,
        code_challenge_method: 'S256',
        prompt: 'select_account'
      });
      window.location.assign(AUTH_BASE + '/authorize?' + params.toString());
    });
  }

  /**
   * Intercambia un código de autorización OAuth o un refresh_token en Microsoft.
   * Parámetros:
   *   - cuerpo (URLSearchParams): Parámetros del formulario de token.
   * Devuelve:
   *   - (Promise<object>): Respuesta JSON con access_token, refresh_token y expires_in.
   */
  function solicitarToken(cuerpo) {
    return fetch(AUTH_BASE + '/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: cuerpo.toString()
    }).then(function (res) {
      return res.json().then(function (data) {
        if (!res.ok || data.error) {
          throw new Error(data.error_description || data.error || 'Error al autenticar con Microsoft OneDrive.');
        }
        return data;
      });
    });
  }

  /**
   * Procesa el retorno desde Microsoft (?code=...&state=...) cuando el usuario
   * acaba de iniciar sesión en OneDrive, intercambia el código por tokens y limpia la URL.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (Promise<object>): { procesado: boolean, ok: boolean, email?, error? }.
   */
  function procesarRetornoOAuth() {
    if (typeof window === 'undefined' || !window.location || !window.location.search) {
      return Promise.resolve({ procesado: false, ok: false });
    }
    var params = new URLSearchParams(window.location.search);
    var code = params.get('code');
    var state = params.get('state');
    var errorAuth = params.get('error');

    if (!code && !errorAuth) {
      return Promise.resolve({ procesado: false, ok: false });
    }

    // Limpiar la URL inmediatamente para no dejar el código visible en la barra de direcciones
    try {
      window.history.replaceState({}, document.title, obtenerRedirectUri());
    } catch (e) {}

    if (errorAuth) {
      return Promise.resolve({
        procesado: true,
        ok: false,
        error: params.get('error_description') || 'Inicio de sesión en OneDrive cancelado.'
      });
    }

    var pkce = null;
    try {
      pkce = JSON.parse(localStorage.getItem(LS_PKCE_KEY) || 'null');
      localStorage.removeItem(LS_PKCE_KEY);
    } catch (e) {}

    if (!pkce || !pkce.verifier || (pkce.state && state && pkce.state !== state)) {
      return Promise.resolve({
        procesado: true,
        ok: false,
        error: 'La sesión de seguridad PKCE expiró. Intente conectar OneDrive nuevamente.'
      });
    }

    var cfg = obtenerConfig();
    var body = new URLSearchParams({
      client_id: cfg.clientId,
      grant_type: 'authorization_code',
      code: code,
      redirect_uri: obtenerRedirectUri(),
      code_verifier: pkce.verifier,
      scope: SCOPES
    });

    return solicitarToken(body)
      .then(function (data) {
        var tokObj = {
          accessToken: data.access_token,
          refreshToken: data.refresh_token || '',
          expiresAt: Date.now() + ((Number(data.expires_in) || 3600) - 120) * 1000,
          email: '',
          nombreCuenta: ''
        };
        guardarTokens(tokObj);

        // Consultar nombre/correo del usuario conectado para mostrarlo en la UI
        return fetch(GRAPH_BASE + '/me', {
          headers: { Authorization: 'Bearer ' + tokObj.accessToken }
        })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (perfil) {
            if (perfil) {
              tokObj.email = perfil.userPrincipalName || perfil.mail || '';
              tokObj.nombreCuenta = perfil.displayName || '';
              guardarTokens(tokObj);
            }
            return { procesado: true, ok: true, email: tokObj.email, nombreCuenta: tokObj.nombreCuenta };
          })
          .catch(function () {
            return { procesado: true, ok: true, email: '', nombreCuenta: '' };
          });
      })
      .catch(function (err) {
        return {
          procesado: true,
          ok: false,
          error: (err && err.message) ? err.message : 'No se pudo completar el inicio de sesión con OneDrive.'
        };
      });
  }

  /**
   * Obtiene un access_token vigente, renovándolo silenciosamente con refresh_token si expiró.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (Promise<string>): Token Bearer listo para Microsoft Graph.
   */
  function obtenerTokenValido() {
    var cfg = obtenerConfig();
    var tok = leerTokens();
    if (!cfg.clientId || !tok) {
      return Promise.reject(new Error('OneDrive no está conectado.'));
    }
    if (tok.accessToken && tok.expiresAt && tok.expiresAt > Date.now()) {
      return Promise.resolve(tok.accessToken);
    }
    if (!tok.refreshToken) {
      guardarTokens(null);
      return Promise.reject(new Error('La sesión de OneDrive expiró. Vuelva a iniciar sesión.'));
    }

    var body = new URLSearchParams({
      client_id: cfg.clientId,
      grant_type: 'refresh_token',
      refresh_token: tok.refreshToken,
      scope: SCOPES
    });

    return solicitarToken(body).then(function (data) {
      tok.accessToken = data.access_token;
      if (data.refresh_token) {
        tok.refreshToken = data.refresh_token;
      }
      tok.expiresAt = Date.now() + ((Number(data.expires_in) || 3600) - 120) * 1000;
      guardarTokens(tok);
      return tok.accessToken;
    });
  }

  /**
   * Codifica cada segmento de la ruta de OneDrive para usarla en Microsoft Graph.
   * Parámetros:
   *   - ruta (string): Ej. "Laptop/Recibos/datos_recibos.json".
   * Devuelve:
   *   - (string): Ruta codificada segura para URL.
   */
  function codificarRutaGraph(ruta) {
    return String(ruta || RUTA_DEFECTO)
      .split('/')
      .filter(function (p) { return p.length > 0; })
      .map(function (p) { return encodeURIComponent(p); })
      .join('/');
  }

  /**
   * Descarga y parsea el archivo datos_recibos.json directamente desde OneDrive en la nube.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (Promise<object|null>): Estado JSON o null si el archivo aún no existe en OneDrive.
   */
  function leerDatos() {
    var cfg = obtenerConfig();
    var rutaCod = codificarRutaGraph(cfg.rutaArchivo);
    return obtenerTokenValido().then(function (token) {
      return fetch(GRAPH_BASE + '/me/drive/root:/' + rutaCod + ':/content', {
        method: 'GET',
        headers: { Authorization: 'Bearer ' + token },
        cache: 'no-store'
      });
    }).then(function (res) {
      if (res.status === 404) {
        return null;
      }
      if (!res.ok) {
        throw new Error('No se pudo leer el archivo de OneDrive (HTTP ' + res.status + ').');
      }
      return res.text().then(function (txt) {
        if (!txt || !txt.trim()) {
          return null;
        }
        return JSON.parse(txt);
      });
    });
  }

  /**
   * Sube el objeto de estado completo directamente a datos_recibos.json en OneDrive
   * (encolado para evitar colisiones de escritura cuando se guardan cambios seguidos).
   * Parámetros:
   *   - estado (object): Estado completo de la aplicación.
   * Devuelve:
   *   - (Promise<object>): { ok: boolean, error?: string }.
   */
  function guardarDatos(estado) {
    if (!obtenerEstado().conectado) {
      return Promise.resolve({ ok: false, error: 'OneDrive no conectado.' });
    }
    var cfg = obtenerConfig();
    var rutaCod = codificarRutaGraph(cfg.rutaArchivo);
    var jsonTexto = JSON.stringify(estado, null, 2);

    var tarea = colaSubida.then(function () {
      return obtenerTokenValido().then(function (token) {
        return fetch(GRAPH_BASE + '/me/drive/root:/' + rutaCod + ':/content', {
          method: 'PUT',
          headers: {
            Authorization: 'Bearer ' + token,
            'Content-Type': 'application/json; charset=utf-8'
          },
          body: jsonTexto
        });
      }).then(function (res) {
        if (!res.ok) {
          throw new Error('Error al guardar en OneDrive (HTTP ' + res.status + ').');
        }
        return { ok: true };
      }).catch(function (err) {
        return {
          ok: false,
          error: (err && err.message) ? err.message : 'Sin conexión para subir a OneDrive.'
        };
      });
    });

    colaSubida = tarea.catch(function () {});
    return tarea;
  }

  /**
   * Cierra la sesión de OneDrive en este dispositivo sin borrar los datos locales.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (void)
   */
  function desconectar() {
    guardarTokens(null);
  }

  globalScope.RecibosOneDrive = {
    RUTA_DEFECTO: RUTA_DEFECTO,
    obtenerConfig: obtenerConfig,
    guardarConfig: guardarConfig,
    obtenerEstado: obtenerEstado,
    iniciarSesion: iniciarSesion,
    procesarRetornoOAuth: procesarRetornoOAuth,
    leerDatos: leerDatos,
    guardarDatos: guardarDatos,
    desconectar: desconectar
  };
})(typeof window !== 'undefined' ? window : globalThis);
