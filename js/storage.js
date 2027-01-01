/*
 * ============================================================================
 * Archivo: recibos-contables/js/storage.js
 * Propósito: Gestiona la persistencia resiliente en 3 niveles para la app:
 *            1) Carpeta real de Windows mediante File System Access API
 *               (datos_recibos.json y subcarpetas /[Usuario]/Clientes/[Cliente]/[Año]/).
 *            2) Base de datos local IndexedDB (estado y handle de la carpeta).
 *            3) Respaldo automático en localStorage si IndexedDB no está disponible.
 *            También provee exportación y lectura de respaldos manuales (.json).
 * Conexiones:
 *   - Depende de: window.RecibosUtils (sanitización, CSV y HTML de recibo).
 *   - Depende de: window.RecibosData (cálculo de saldos al exportar CSV por año).
 *   - Consumido por: js/app.js a través de window.RecibosStorage.
 * ============================================================================
 */
(function (globalScope) {
  'use strict';

  var DB_NAME = 'recibos_contables_gt_db';
  var DB_VERSION = 1;
  var STORE_ESTADO = 'estado';
  var STORE_HANDLES = 'handles';
  var KEY_APP_STATE = 'app_state';
  var KEY_CARPETA_RAIZ = 'carpeta_raiz';
  var LS_KEY = 'recibos_contables_gt_backup_v1';
  var LS_MODO_LOCAL_KEY = 'recibos_contables_gt_modo_local';
  var ARCHIVO_DATOS = 'datos_recibos.json';

  var handleActivo = null;
  var dbPromesa = null;
  var ultimaModificacionConocida = 0;
  var escribiendoEnDisco = false;
  // Cola serializada para evitar colisiones de createWritable() al guardar cambios seguidos
  var colaEscrituraDisco = Promise.resolve();

  /**
   * Comprueba si el navegador y el contexto actual (localhost o https) permiten
   * usar la File System Access API para vincular carpetas locales.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (boolean): true si showDirectoryPicker está disponible y es contexto seguro.
   */
  function soportaFileSystemAccess() {
    return Boolean(
      typeof window !== 'undefined' &&
      typeof window.showDirectoryPicker === 'function' &&
      window.isSecureContext
    );
  }

  /**
   * Abre o crea la base de datos IndexedDB con los almacenes de estado y handles.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (Promise<IDBDatabase|null>): Instancia abierta o null si no se soporta.
   */
  function abrirIndexedDB() {
    if (typeof indexedDB === 'undefined') {
      return Promise.resolve(null);
    }
    if (dbPromesa) {
      return dbPromesa;
    }

    dbPromesa = new Promise(function (resolve) {
      try {
        var req = indexedDB.open(DB_NAME, DB_VERSION);

        req.onupgradeneeded = function (evento) {
          var db = evento.target.result;
          if (!db.objectStoreNames.contains(STORE_ESTADO)) {
            db.createObjectStore(STORE_ESTADO);
          }
          if (!db.objectStoreNames.contains(STORE_HANDLES)) {
            db.createObjectStore(STORE_HANDLES);
          }
        };

        req.onsuccess = function (evento) {
          resolve(evento.target.result);
        };

        req.onerror = function () {
          resolve(null);
        };
      } catch (err) {
        resolve(null);
      }
    });

    return dbPromesa;
  }

  /**
   * Guarda un valor en un store específico de IndexedDB.
   * Parámetros:
   *   - store (string): Nombre del almacén ('estado' o 'handles').
   *   - clave (string): Clave de registro.
   *   - valor (any): Dato serializable o FileSystemDirectoryHandle.
   * Devuelve:
   *   - (Promise<boolean>): true si se guardó correctamente.
   */
  function guardarEnIndexedDB(store, clave, valor) {
    return abrirIndexedDB().then(function (db) {
      if (!db) {
        return false;
      }
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction([store], 'readwrite');
          var objStore = tx.objectStore(store);
          var req = objStore.put(valor, clave);
          req.onsuccess = function () { resolve(true); };
          req.onerror = function () { resolve(false); };
        } catch (err) {
          resolve(false);
        }
      });
    });
  }

  /**
   * Lee un valor guardado en IndexedDB.
   * Parámetros:
   *   - store (string): Nombre del almacén.
   *   - clave (string): Clave a consultar.
   * Devuelve:
   *   - (Promise<any>): Valor recuperado o null si no existe o falla.
   */
  function leerDeIndexedDB(store, clave) {
    return abrirIndexedDB().then(function (db) {
      if (!db) {
        return null;
      }
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction([store], 'readonly');
          var objStore = tx.objectStore(store);
          var req = objStore.get(clave);
          req.onsuccess = function () {
            resolve(typeof req.result === 'undefined' ? null : req.result);
          };
          req.onerror = function () { resolve(null); };
        } catch (err) {
          resolve(null);
        }
      });
    });
  }

  /**
   * Elimina una clave específica de un almacén de IndexedDB.
   * Parámetros:
   *   - store (string): Nombre del almacén.
   *   - clave (string): Clave a borrar.
   * Devuelve:
   *   - (Promise<boolean>): true si se eliminó correctamente.
   */
  function eliminarDeIndexedDB(store, clave) {
    return abrirIndexedDB().then(function (db) {
      if (!db) {
        return false;
      }
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction([store], 'readwrite');
          var objStore = tx.objectStore(store);
          var req = objStore.delete(clave);
          req.onsuccess = function () { resolve(true); };
          req.onerror = function () { resolve(false); };
        } catch (err) {
          resolve(false);
        }
      });
    });
  }

  /**
   * Lee de forma segura el archivo datos_recibos.json desde un FileSystemDirectoryHandle.
   * Parámetros:
   *   - dirHandle (FileSystemDirectoryHandle): Carpeta raíz vinculada.
   * Devuelve:
   *   - (Promise<object|null>): Datos JSON parseados o null si no existe el archivo.
   */
  function leerDatosDesdeCarpeta(dirHandle) {
    if (!dirHandle) {
      return Promise.resolve(null);
    }
    return dirHandle.getFileHandle(ARCHIVO_DATOS, { create: false })
      .then(function (fileHandle) {
        return fileHandle.getFile();
      })
      .then(function (archivo) {
        if (archivo && typeof archivo.lastModified === 'number') {
          ultimaModificacionConocida = archivo.lastModified;
        }
        return archivo.text();
      })
      .then(function (texto) {
        if (!texto || !texto.trim()) {
          return null;
        }
        return JSON.parse(texto);
      })
      .catch(function (err) {
        // NotFoundError es normal cuando la carpeta elegida es nueva o está vacía
        if (err && err.name === 'NotFoundError') {
          return null;
        }
        throw err;
      });
  }

  /**
   * Escribe un archivo de texto dentro de una carpeta FileSystemDirectoryHandle.
   * Parámetros:
   *   - dirHandle (FileSystemDirectoryHandle): Carpeta destino.
   *   - nombreArchivo (string): Nombre del archivo a crear o sobrescribir.
   *   - contenido (string): Contenido UTF-8 a escribir.
   * Devuelve:
   *   - (Promise<void>)
   */
  function escribirArchivoEnCarpeta(dirHandle, nombreArchivo, contenido) {
    return dirHandle.getFileHandle(nombreArchivo, { create: true })
      .then(function (fileHandle) {
        return fileHandle.createWritable();
      })
      .then(function (writable) {
        return writable.write(contenido).then(function () {
          return writable.close();
        });
      });
  }

  /**
   * Consulta el estado inicial de la carpeta vinculada al abrir la aplicación.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (Promise<object>): Estado descriptivo { modo, primeraVez, conectada,
   *                        requierePermiso, nombreCarpeta, handle, soportaFSA }.
   */
  function obtenerEstadoInicialCarpeta() {
    var soporta = soportaFileSystemAccess();
    var yaEligioLocal = false;
    try {
      yaEligioLocal = localStorage.getItem(LS_MODO_LOCAL_KEY) === '1';
    } catch (err) {
      yaEligioLocal = false;
    }

    return leerDeIndexedDB(STORE_HANDLES, KEY_CARPETA_RAIZ).then(function (handle) {
      if (handle && soporta) {
        handleActivo = handle;
        // Consultar permiso actual sin disparar un diálogo automático (no permitido sin clic)
        return handle.queryPermission({ mode: 'readwrite' })
          .then(function (permiso) {
            if (permiso === 'granted') {
              return {
                modo: 'carpeta',
                primeraVez: false,
                conectada: true,
                requierePermiso: false,
                nombreCarpeta: handle.name,
                handle: handle,
                soportaFSA: soporta
              };
            }
            return {
              modo: 'carpeta',
              primeraVez: false,
              conectada: false,
              requierePermiso: true,
              nombreCarpeta: handle.name,
              handle: handle,
              soportaFSA: soporta
            };
          })
          .catch(function () {
            return {
              modo: 'carpeta',
              primeraVez: false,
              conectada: false,
              requierePermiso: true,
              nombreCarpeta: handle.name || 'Carpeta vinculada',
              handle: handle,
              soportaFSA: soporta
            };
          });
      }

      handleActivo = null;
      return {
        modo: 'local',
        primeraVez: !yaEligioLocal,
        conectada: false,
        requierePermiso: false,
        nombreCarpeta: null,
        handle: null,
        soportaFSA: soporta
      };
    });
  }

  /**
   * Abre el explorador de Windows para que el usuario elija o cree su carpeta raíz,
   * guarda el handle en IndexedDB y revisa si ya contiene datos_recibos.json.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (Promise<object>): { cancelado, handle, nombreCarpeta, datosExistentes, error }.
   */
  function vincularNuevaCarpeta() {
    if (!soportaFileSystemAccess()) {
      return Promise.resolve({
        cancelado: true,
        error: 'Este navegador o forma de apertura no permite vincular carpetas locales. Abra la app con Iniciar-Recibos.bat en Microsoft Edge o Google Chrome.'
      });
    }

    return window.showDirectoryPicker({
      mode: 'readwrite',
      id: 'recibos-contables-gt'
    })
      .then(function (dirHandle) {
        handleActivo = dirHandle;
        try {
          localStorage.removeItem(LS_MODO_LOCAL_KEY);
        } catch (err) {
          // Ignorar si localStorage está restringido
        }
        return guardarEnIndexedDB(STORE_HANDLES, KEY_CARPETA_RAIZ, dirHandle)
          .then(function () {
            return leerDatosDesdeCarpeta(dirHandle).catch(function () {
              return null;
            });
          })
          .then(function (datosExistentes) {
            return {
              cancelado: false,
              handle: dirHandle,
              nombreCarpeta: dirHandle.name,
              datosExistentes: datosExistentes
            };
          });
      })
      .catch(function (err) {
        if (err && err.name === 'AbortError') {
          return { cancelado: true };
        }
        return {
          cancelado: true,
          error: (err && err.message) ? err.message : 'No se pudo acceder a la carpeta seleccionada.'
        };
      });
  }

  /**
   * Solicita permiso nuevamente sobre la carpeta previamente recordada en IndexedDB
   * (se llama tras un clic directo del usuario en "Reconectar carpeta").
   * Parámetros: ninguno.
   * Devuelve:
   *   - (Promise<object>): { ok, handle, nombreCarpeta, datosExistentes, error }.
   */
  function reconectarCarpetaGuardada() {
    return leerDeIndexedDB(STORE_HANDLES, KEY_CARPETA_RAIZ).then(function (handle) {
      if (!handle) {
        return { ok: false, error: 'No hay ninguna carpeta recordada para reconectar.' };
      }
      if (!soportaFileSystemAccess()) {
        return { ok: false, error: 'Este navegador no soporta reconectar carpetas locales.' };
      }
      return handle.requestPermission({ mode: 'readwrite' })
        .then(function (permiso) {
          if (permiso !== 'granted') {
            return { ok: false, error: 'Permiso no concedido. Vuelva a intentarlo o elija otra carpeta.' };
          }
          handleActivo = handle;
          return leerDatosDesdeCarpeta(handle)
            .catch(function () { return null; })
            .then(function (datosExistentes) {
              return {
                ok: true,
                handle: handle,
                nombreCarpeta: handle.name,
                datosExistentes: datosExistentes
              };
            });
        })
        .catch(function (err) {
          return {
            ok: false,
            error: (err && err.message) ? err.message : 'No fue posible reconectar la carpeta.'
          };
        });
    });
  }

  /**
   * Activa el modo local (IndexedDB + localStorage) sin borrar información guardada.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (void)
   */
  function activarModoLocal() {
    try {
      localStorage.setItem(LS_MODO_LOCAL_KEY, '1');
    } catch (err) {
      // Ignorar si está restringido
    }
  }

  /**
   * Desvincula la carpeta física guardada en IndexedDB y cambia al modo local.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (Promise<void>)
   */
  function desvincularCarpeta() {
    handleActivo = null;
    activarModoLocal();
    return eliminarDeIndexedDB(STORE_HANDLES, KEY_CARPETA_RAIZ).then(function () {});
  }

  /**
   * Carga los datos guardados en el navegador (primero IndexedDB y luego localStorage).
   * Parámetros: ninguno.
   * Devuelve:
   *   - (Promise<object|null>): Estado guardado o null si es la primera vez.
   */
  function cargarDatosLocales() {
    return leerDeIndexedDB(STORE_ESTADO, KEY_APP_STATE).then(function (datosIdb) {
      if (datosIdb && typeof datosIdb === 'object') {
        return datosIdb;
      }
      try {
        var texto = localStorage.getItem(LS_KEY);
        if (texto) {
          return JSON.parse(texto);
        }
      } catch (err) {
        return null;
      }
      return null;
    });
  }

  /**
   * Sincroniza la carpeta física de un cliente y año específicos creando:
   * /[Nombre Usuario]/Clientes/[Nombre Cliente]/[Año]/
   * con archivos HTML individuales por cada recibo y Estado_de_Cuenta_[Año].csv.
   * Parámetros:
   *   - dirRaiz (FileSystemDirectoryHandle): Carpeta raíz vinculada.
   *   - usuario (object): Usuario dueño de los registros.
   *   - cliente (object): Cliente específico.
   *   - anio (string): Año de la carpeta (ej. "2025").
   * Devuelve:
   *   - (Promise<void>)
   */
  function sincronizarSubcarpetaAnio(dirRaiz, usuario, cliente, anio) {
    var utils = globalScope.RecibosUtils;
    var dataApi = globalScope.RecibosData;
    if (!dirRaiz || !usuario || !cliente || !anio || !cliente.anios || !cliente.anios[anio]) {
      return Promise.resolve();
    }

    var nombreUsr = utils.sanitizarNombreArchivoWindows(usuario.nombre || usuario.username);
    var nombreCli = utils.sanitizarNombreArchivoWindows(cliente.nombre);
    var nombreAnio = utils.sanitizarNombreArchivoWindows(anio);
    var carpetaAnio = cliente.anios[anio];

    // Navegar/crear la jerarquía /[Usuario]/Clientes/[Cliente]/[Año]/
    return dirRaiz.getDirectoryHandle(nombreUsr, { create: true })
      .then(function (dirUsuario) {
        return dirUsuario.getDirectoryHandle('Clientes', { create: true });
      })
      .then(function (dirClientes) {
        return dirClientes.getDirectoryHandle(nombreCli, { create: true });
      })
      .then(function (dirCliente) {
        return dirCliente.getDirectoryHandle(nombreAnio, { create: true });
      })
      .then(function (dirAnio) {
        // Construir el mapa de archivos HTML deseados para este año
        var recibos = Array.isArray(carpetaAnio.recibos) ? carpetaAnio.recibos : [];
        var archivosDeseados = {};
        var operaciones = [];

        for (var i = 0; i < recibos.length; i++) {
          var r = recibos[i];
          var numFmt = utils.formatearNumeroRecibo(r.numero);
          var mesAnio = utils.sanitizarNombreArchivoWindows(utils.obtenerMesCortoAnio(r.fecha)).replace(/\s+/g, '_');
          var sufijoEstado = r.cancelado ? 'CANCELADO' : 'PENDIENTE';
          var nombreHtml = 'Recibo_' + numFmt + (mesAnio ? '_' + mesAnio : '') + '_' + sufijoEstado + '.html';
          archivosDeseados[nombreHtml] = true;

          var html = utils.generarHtmlReciboIndependiente(r, cliente, usuario.config);
          operaciones.push(escribirArchivoEnCarpeta(dirAnio, nombreHtml, html));
        }

        // Escribir también el archivo Estado_de_Cuenta_[Año].csv con saldos calculados
        var movimientos = Array.isArray(carpetaAnio.movimientos) ? carpetaAnio.movimientos : [];
        var calculo = dataApi ? dataApi.calcularSaldosMovimientos(movimientos) : { filas: [], totalDebe: 0, totalHaber: 0, saldoFinal: 0 };
        var csv = utils.generarCsvEstadoCuenta(cliente, anio, calculo.filas, calculo);
        var nombreCsv = 'Estado_de_Cuenta_' + nombreAnio + '.csv';
        archivosDeseados[nombreCsv] = true;
        operaciones.push(escribirArchivoEnCarpeta(dirAnio, nombreCsv, csv));

        return Promise.all(operaciones).then(function () {
          // Limpiar archivos HTML antiguos de recibos renombrados/eliminados en esta carpeta
          if (typeof dirAnio.values !== 'function') {
            return;
          }
          var porBorrar = [];
          return (function iterar(iterador) {
            return iterador.next().then(function (paso) {
              if (paso.done) {
                return Promise.all(porBorrar);
              }
              var entrada = paso.value;
              if (entrada && entrada.kind === 'file' && /^Recibo_.*\.html$/i.test(entrada.name) && !archivosDeseados[entrada.name]) {
                porBorrar.push(dirAnio.removeEntry(entrada.name).catch(function () {}));
              }
              return iterar(iterador);
            });
          })(dirAnio.values());
        });
      });
  }

  /**
   * Guarda el estado completo en localStorage, IndexedDB y (si hay carpeta conectada)
   * en datos_recibos.json y subcarpetas organizadas por usuario/cliente/año.
   * Parámetros:
   *   - estado (object): Objeto principal con usuarios, clientes, recibos y configuración.
   *   - infoSync (object, opcional): { usuario, cliente, anio } o { sincronizarTodo: true }.
   * Devuelve:
   *   - (Promise<object>): { guardadoLocal, guardadoCarpeta, nombreCarpeta, errorCarpeta }.
   */
  function guardarDatosCompletos(estado, infoSync) {
    estado.actualizadoEn = new Date().toISOString();
    var jsonTexto = JSON.stringify(estado, null, 2);

    // 1. Copia de seguridad rápida en localStorage
    try {
      localStorage.setItem(LS_KEY, jsonTexto);
    } catch (err) {
      // Si se llena el límite de localStorage, IndexedDB y disco siguen resguardando los datos
    }

    // 2. Copia principal local en IndexedDB
    var promesaIdb = guardarEnIndexedDB(STORE_ESTADO, KEY_APP_STATE, estado);

    // 3. Si no hay carpeta vinculada, terminar tras guardar en el navegador
    if (!handleActivo || !soportaFileSystemAccess()) {
      return promesaIdb.then(function () {
        return {
          guardadoLocal: true,
          guardadoCarpeta: false,
          nombreCarpeta: null
        };
      });
    }

    var dirRaiz = handleActivo;

    // 4. Encolar escritura en disco para garantizar orden estricto sin bloqueos
    var promesaDisco = colaEscrituraDisco.then(function () {
      escribiendoEnDisco = true;
      return dirRaiz.queryPermission({ mode: 'readwrite' }).then(function (permiso) {
        if (permiso !== 'granted') {
          escribiendoEnDisco = false;
          return { ok: false, error: 'Se requiere reconectar la carpeta para guardar cambios en disco.' };
        }

        // Escribir siempre el archivo maestro datos_recibos.json
        return escribirArchivoEnCarpeta(dirRaiz, ARCHIVO_DATOS, jsonTexto)
          .then(function () {
            return dirRaiz.getFileHandle(ARCHIVO_DATOS, { create: false })
              .then(function (fh) { return fh.getFile(); })
              .then(function (f) {
                if (f && typeof f.lastModified === 'number') {
                  ultimaModificacionConocida = f.lastModified;
                } else {
                  ultimaModificacionConocida = Date.now();
                }
              })
              .catch(function () {
                ultimaModificacionConocida = Date.now();
              });
          })
          .then(function () {
            var tareasSync = [];
            if (infoSync && infoSync.sincronizarTodo && Array.isArray(estado.usuarios)) {
              for (var u = 0; u < estado.usuarios.length; u++) {
                var usr = estado.usuarios[u];
                var clis = Array.isArray(usr.clientes) ? usr.clientes : [];
                for (var c = 0; c < clis.length; c++) {
                  var cli = clis[c];
                  var anios = Object.keys(cli.anios || {});
                  for (var a = 0; a < anios.length; a++) {
                    tareasSync.push(sincronizarSubcarpetaAnio(dirRaiz, usr, cli, anios[a]).catch(function () {}));
                  }
                }
              }
            } else if (infoSync && infoSync.usuario && infoSync.cliente && infoSync.anio) {
              tareasSync.push(
                sincronizarSubcarpetaAnio(dirRaiz, infoSync.usuario, infoSync.cliente, infoSync.anio).catch(function () {})
              );
            }
            return Promise.all(tareasSync);
          })
          .then(function () {
            escribiendoEnDisco = false;
            return { ok: true };
          })
          .catch(function (err) {
            escribiendoEnDisco = false;
            return {
              ok: false,
              error: (err && err.message) ? err.message : 'No se pudo escribir en la carpeta vinculada.'
            };
          });
      });
    });

    // Actualizar la referencia de cola sin dejar promesas rechazadas
    colaEscrituraDisco = promesaDisco.catch(function () {});

    return Promise.all([promesaIdb, promesaDisco]).then(function (resultados) {
      var resDisco = resultados[1];
      return {
        guardadoLocal: true,
        guardadoCarpeta: Boolean(resDisco && resDisco.ok),
        nombreCarpeta: dirRaiz.name,
        errorCarpeta: resDisco && !resDisco.ok ? resDisco.error : null
      };
    });
  }

  /**
   * Descarga manualmente un archivo de respaldo JSON con todos los usuarios y recibos.
   * Parámetros:
   *   - estado (object): Estado completo de la aplicación.
   * Devuelve:
   *   - (string): Nombre del archivo descargado.
   */
  function exportarRespaldo(estado) {
    var utils = globalScope.RecibosUtils;
    var fecha = utils.obtenerFechaHoyISO();
    var nombre = 'respaldo_recibos_' + fecha + '.json';
    var contenido = JSON.stringify(estado, null, 2);
    utils.descargarArchivoTexto(contenido, nombre, 'application/json;charset=utf-8');
    return nombre;
  }

  /**
   * Lee y parsea un archivo JSON seleccionado desde un input type="file" para restaurar respaldo.
   * Parámetros:
   *   - file (File): Archivo elegido por el usuario.
   * Devuelve:
   *   - (Promise<object>): Objeto JSON parseado.
   */
  function leerRespaldoDesdeArchivo(file) {
    return new Promise(function (resolve, reject) {
      if (!file) {
        reject(new Error('No se seleccionó ningún archivo.'));
        return;
      }
      var lector = new FileReader();
      lector.onload = function () {
        try {
          var datos = JSON.parse(String(lector.result || ''));
          resolve(datos);
        } catch (err) {
          reject(new Error('El archivo no tiene un formato JSON válido.'));
        }
      };
      lector.onerror = function () {
        reject(new Error('No se pudo leer el archivo seleccionado.'));
      };
      lector.readAsText(file, 'utf-8');
    });
  }

  /**
   * Comprueba si el archivo datos_recibos.json en la carpeta vinculada fue modificado
   * externamente (por ejemplo, sincronizado por OneDrive desde otra computadora).
   * Parámetros: ninguno.
   * Devuelve:
   *   - (Promise<object>): { hayCambios: boolean, lastModified: number }.
   */
  function verificarCambiosExternosCarpeta() {
    if (!handleActivo || !soportaFileSystemAccess() || escribiendoEnDisco || !ultimaModificacionConocida) {
      return Promise.resolve({ hayCambios: false, lastModified: ultimaModificacionConocida });
    }
    return handleActivo.queryPermission({ mode: 'read' })
      .then(function (permiso) {
        if (permiso !== 'granted') {
          return { hayCambios: false, lastModified: ultimaModificacionConocida };
        }
        return handleActivo.getFileHandle(ARCHIVO_DATOS, { create: false })
          .then(function (fh) { return fh.getFile(); })
          .then(function (archivo) {
            var lm = (archivo && typeof archivo.lastModified === 'number') ? archivo.lastModified : 0;
            // Tolerancia de 1.5s para evitar falsos positivos tras nuestro propio guardado
            var cambio = lm > (ultimaModificacionConocida + 1500);
            return { hayCambios: cambio, lastModified: lm };
          });
      })
      .catch(function () {
        return { hayCambios: false, lastModified: ultimaModificacionConocida };
      });
  }

  /**
   * Recarga datos_recibos.json desde la carpeta vinculada actualmente activa.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (Promise<object|null>): Objeto JSON recién leído o null.
   */
  function recargarDesdeCarpetaActiva() {
    if (!handleActivo || !soportaFileSystemAccess()) {
      return Promise.resolve(null);
    }
    return leerDatosDesdeCarpeta(handleActivo);
  }

  var api = {
    ARCHIVO_DATOS: ARCHIVO_DATOS,
    soportaFileSystemAccess: soportaFileSystemAccess,
    obtenerEstadoInicialCarpeta: obtenerEstadoInicialCarpeta,
    vincularNuevaCarpeta: vincularNuevaCarpeta,
    reconectarCarpetaGuardada: reconectarCarpetaGuardada,
    activarModoLocal: activarModoLocal,
    desvincularCarpeta: desvincularCarpeta,
    leerDatosDesdeCarpeta: leerDatosDesdeCarpeta,
    verificarCambiosExternosCarpeta: verificarCambiosExternosCarpeta,
    recargarDesdeCarpetaActiva: recargarDesdeCarpetaActiva,
    cargarDatosLocales: cargarDatosLocales,
    guardarDatosCompletos: guardarDatosCompletos,
    exportarRespaldo: exportarRespaldo,
    leerRespaldoDesdeArchivo: leerRespaldoDesdeArchivo
  };

  globalScope.RecibosStorage = api;
})(typeof window !== 'undefined' ? window : globalThis);
