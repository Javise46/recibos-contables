/*
 * ============================================================================
 * Archivo: recibos-contables/js/app.js
 * Propósito: Controlador principal de la aplicación. Orquesta el arranque
 *            (verificación de carpeta vinculada en IndexedDB, asistente inicial
 *            o pantalla de login), manejo de sesión por usuario, navegación
 *            tipo Explorador de Archivos (botón Atrás y migas de pan), eventos
 *            delegados para crear/editar/eliminar clientes, años, recibos y
 *            movimientos, vista previa en vivo del recibo y guardado automático
 *            inmediato en disco y navegador.
 * Conexiones:
 *   - Manipula el DOM definido en recibos-contables/index.html.
 *   - Usa: window.RecibosUtils, window.RecibosData, window.RecibosStorage y
 *     window.RecibosViews.
 * ============================================================================
 */
(function () {
  'use strict';

  var utils = window.RecibosUtils;
  var dataApi = window.RecibosData;
  var storage = window.RecibosStorage;
  var ghSync = window.RecibosGitHub;
  var views = window.RecibosViews;

  // Estado central de ejecución de la aplicación
  var appState = {
    datos: null,
    usuarioId: null,
    seccion: 'clientes',        // 'clientes' | 'globales' | 'configuracion'
    clienteId: null,
    anio: null,
    vistaAnio: 'carpeta',       // 'carpeta' | 'estado_cuenta' | 'recibo'
    reciboId: null,
    borradorRecibo: null,
    modoEdicionRecibo: false,
    modoVista: 'iconos',        // 'iconos' | 'lista'
    busquedaClientes: '',
    filtrosGlobales: {
      fechaDesde: '',
      fechaHasta: '',
      anio: '',
      mes: '',
      clienteId: '',
      estado: 'todos',
      busqueda: ''
    },
    estadoAlmacenamiento: {
      modo: 'local',
      primeraVez: true,
      conectada: false,
      requierePermiso: false,
      nombreCarpeta: null,
      soportaFSA: false
    }
  };

  // Referencias rápidas a los elementos fijos del DOM
  var elPantallaCarpeta;
  var elPantallaLogin;
  var elAppPrincipal;
  var elModalRoot;
  var elToastRoot;
  var elAreaImpresion;
  var elContenidoCentral;
  var elMigasPan;
  var elBtnAtras;
  var elChipCarpeta;
  var elResumenLateral;
  var eventoInstalacionPwa = null;

  /**
   * Obtiene el objeto usuario que tiene sesión iniciada actualmente.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (object|null): Usuario activo o null si no hay sesión.
   */
  function getUsuarioActivo() {
    if (!appState.datos || !appState.usuarioId) {
      return null;
    }
    return dataApi.obtenerUsuarioPorId(appState.datos, appState.usuarioId);
  }

  /**
   * Obtiene el objeto cliente seleccionado dentro del usuario activo.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (object|null): Cliente actual o null.
   */
  function getClienteActual() {
    var usr = getUsuarioActivo();
    if (!usr || !appState.clienteId) {
      return null;
    }
    return dataApi.obtenerClientePorId(usr, appState.clienteId);
  }

  /**
   * Muestra una notificación temporal legible en la esquina inferior derecha.
   * Parámetros:
   *   - mensaje (string): Texto a mostrar.
   *   - tipo (string, opcional): 'exito' | 'aviso' | 'error' | 'info'.
   * Devuelve:
   *   - (void)
   */
  function mostrarToast(mensaje, tipo) {
    var div = document.createElement('div');
    div.className = 'toast' + (tipo ? (' toast-' + tipo) : '');
    div.textContent = mensaje;
    elToastRoot.appendChild(div);

    setTimeout(function () {
      if (div.parentNode) {
        div.parentNode.removeChild(div);
      }
    }, 3800);
  }

  /**
   * Abre un diálogo modal accesible con contenido HTML personalizado.
   * Parámetros:
   *   - titulo (string): Título visible del modal.
   *   - cuerpoHtml (string): HTML interior del formulario o mensaje.
   *   - alMontar (function, opcional): Callback que recibe el contenedor .modal-caja.
   * Devuelve:
   *   - (void)
   */
  function abrirModal(titulo, cuerpoHtml, alMontar) {
    elModalRoot.innerHTML =
      '<div class="modal-caja" role="dialog" aria-modal="true" aria-label="' + utils.escaparHtml(titulo) + '">' +
        '<h3>' + utils.escaparHtml(titulo) + '</h3>' +
        cuerpoHtml +
      '</div>';
    elModalRoot.classList.remove('oculto');

    var caja = elModalRoot.querySelector('.modal-caja');
    if (typeof alMontar === 'function') {
      alMontar(caja);
    }

    // Enfocar el primer input o botón para facilitar la navegación con teclado
    var foco = caja.querySelector('input, select, textarea, button');
    if (foco) {
      foco.focus();
    }
  }

  /**
   * Cierra el modal activo y limpia su contenido.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (void)
   */
  function cerrarModal() {
    elModalRoot.classList.add('oculto');
    elModalRoot.innerHTML = '';
  }

  /**
   * Guarda inmediatamente todos los datos en el navegador y, si hay carpeta vinculada,
   * en disco (datos_recibos.json y subcarpetas por usuario/cliente/año).
   * Parámetros:
   *   - infoSync (object, opcional): { cliente, anio } o { sincronizarTodo: true }.
   *   - mensajeExito (string, opcional): Mensaje personalizado para el toast.
   * Devuelve:
   *   - (Promise<object>): Resultado del guardado.
   */
  function persistirDatos(infoSync, mensajeExito) {
    var syncParam = null;
    if (infoSync && infoSync.sincronizarTodo) {
      syncParam = { sincronizarTodo: true };
    } else if (infoSync && infoSync.cliente && infoSync.anio) {
      syncParam = {
        usuario: getUsuarioActivo(),
        cliente: infoSync.cliente,
        anio: infoSync.anio
      };
    }

    return storage.guardarDatosCompletos(appState.datos, syncParam).then(function (res) {
      var ghConectado = Boolean(ghSync && ghSync.obtenerEstado().conectado);

      if (res.guardadoCarpeta) {
        if (ghConectado) {
          return ghSync.guardarDatos(appState.datos).then(function (resGh) {
            if (mensajeExito !== null) {
              var sufijoGh = (resGh && resGh.ok) ? ' + ☁️ GitHub' : ' (sin red para GitHub)';
              mostrarToast((mensajeExito ? (mensajeExito + ' · ') : '') + '🟢 ' + res.nombreCarpeta + sufijoGh, 'exito');
            }
            return res;
          });
        }
        if (mensajeExito !== null) {
          mostrarToast((mensajeExito ? (mensajeExito + ' · ') : '') + '🟢 Guardado en carpeta ' + res.nombreCarpeta, 'exito');
        }
      } else if (res.errorCarpeta) {
        appState.estadoAlmacenamiento.conectada = false;
        appState.estadoAlmacenamiento.requierePermiso = true;
        actualizarIndicadorCarpetaUI();
        mostrarToast('💾 Guardado en este navegador. Reconecte su carpeta para sincronizar.', 'aviso');
      } else if (ghConectado) {
        return ghSync.guardarDatos(appState.datos).then(function (resGh) {
          if (resGh && resGh.ok) {
            if (mensajeExito !== null) {
              mostrarToast((mensajeExito ? (mensajeExito + ' · ') : '') + '☁️ Guardado en GitHub', 'exito');
            }
          } else if (mensajeExito) {
            mostrarToast('💾 ' + mensajeExito + ' (Guardado local; sin red para GitHub)', 'aviso');
          }
          return res;
        });
      } else if (mensajeExito) {
        mostrarToast('💾 ' + mensajeExito + ' (Modo local)', 'exito');
      }
      return res;
    });
  }

  /**
   * Cambia cuál de las 3 pantallas principales está visible.
   * Parámetros:
   *   - nombre (string): 'carpeta' | 'login' | 'app'.
   * Devuelve:
   *   - (void)
   */
  function mostrarPantalla(nombre) {
    elPantallaCarpeta.classList.toggle('oculto', nombre !== 'carpeta');
    elPantallaLogin.classList.toggle('oculto', nombre !== 'login');
    elAppPrincipal.classList.toggle('oculto', nombre !== 'app');
  }

  /**
   * Actualiza los indicadores de carpeta en la pantalla de login y en la barra superior.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (void)
   */
  function actualizarIndicadorCarpetaUI() {
    var est = appState.estadoAlmacenamiento;

    // 1. Chip clickable en la barra superior del Explorador
    if (elChipCarpeta) {
      elChipCarpeta.classList.remove('conectada', 'reconectar', 'local');
      var ghAct = Boolean(ghSync && ghSync.obtenerEstado().conectado);
      if (est.conectada && est.nombreCarpeta) {
        elChipCarpeta.classList.add('conectada');
        elChipCarpeta.textContent = ghAct ? ('🟢 ' + est.nombreCarpeta + ' + ☁️ GitHub') : ('🟢 Guardando en: ' + est.nombreCarpeta);
      } else if (est.requierePermiso && est.nombreCarpeta) {
        elChipCarpeta.classList.add('reconectar');
        elChipCarpeta.textContent = '🔌 Reconectar carpeta ' + est.nombreCarpeta;
      } else if (ghAct) {
        elChipCarpeta.classList.add('conectada');
        elChipCarpeta.textContent = '☁️ GitHub conectado';
      } else {
        elChipCarpeta.classList.add('local');
        elChipCarpeta.textContent = '🟡 Modo local (sin carpeta vinculada)';
      }
    }

    // 2. Banner en la pantalla de inicio de sesión
    var banner = document.getElementById('banner-carpeta-login');
    if (banner) {
      banner.classList.remove('estado-conectada', 'estado-reconectar', 'estado-local');
      if (est.conectada && est.nombreCarpeta) {
        banner.classList.add('estado-conectada');
        banner.innerHTML =
          '<span>🟢 Guardando en: <strong>' + utils.escaparHtml(est.nombreCarpeta) + '</strong></span>' +
          '<button type="button" class="btn btn-secundario btn-chico" id="btn-login-cambiar-carpeta">Cambiar carpeta</button>';
      } else if (est.requierePermiso && est.nombreCarpeta) {
        banner.classList.add('estado-reconectar');
        banner.innerHTML =
          '<span>Carpeta recordada: <strong>' + utils.escaparHtml(est.nombreCarpeta) + '</strong></span>' +
          '<button type="button" class="btn btn-primario btn-chico" id="btn-login-reconectar">🔌 Reconectar carpeta ' + utils.escaparHtml(est.nombreCarpeta) + '</button>';
      } else {
        banner.classList.add('estado-local');
        banner.innerHTML =
          '<span>🟡 Modo local (sin carpeta vinculada)</span>' +
          (est.soportaFSA
            ? '<button type="button" class="btn btn-secundario btn-chico" id="btn-login-vincular">📁 Elegir carpeta</button>'
            : '');
      }

      var bRecon = document.getElementById('btn-login-reconectar');
      if (bRecon) { bRecon.addEventListener('click', manejarReconexionCarpeta); }
      var bVinc = document.getElementById('btn-login-vincular');
      if (bVinc) { bVinc.addEventListener('click', manejarEleccionCarpeta); }
      var bCamb = document.getElementById('btn-login-cambiar-carpeta');
      if (bCamb) { bCamb.addEventListener('click', manejarEleccionCarpeta); }
    }
  }

  /**
   * Dibuja las tarjetas de acceso rápido de usuarios registrados en el Login.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (void)
   */
  function renderUsuariosRapidosLogin() {
    var cont = document.getElementById('lista-usuarios-rapidos');
    if (!cont || !appState.datos) {
      return;
    }

    cont.innerHTML = appState.datos.usuarios.map(function (u) {
      var inicial = String(u.nombre || u.username).charAt(0).toUpperCase();
      var res = dataApi.obtenerResumenUsuario(u);
      return (
        '<button type="button" class="btn-usuario-rapido" data-username="' + utils.escaparHtml(u.username) + '">' +
          '<div class="avatar-usuario">' + utils.escaparHtml(inicial) + '</div>' +
          '<div>' +
            '<strong>' + utils.escaparHtml(u.nombre) + '</strong>' +
            '<small>' + res.totalClientes + ' cliente' + (res.totalClientes === 1 ? '' : 's') + ' · usuario: ' + utils.escaparHtml(u.username) + '</small>' +
          '</div>' +
        '</button>'
      );
    }).join('');

    var botones = cont.querySelectorAll('.btn-usuario-rapido');
    for (var i = 0; i < botones.length; i++) {
      botones[i].addEventListener('click', function () {
        var user = this.getAttribute('data-username');
        var inputUser = document.getElementById('login-usuario');
        var inputPass = document.getElementById('login-password');
        inputUser.value = user;
        for (var j = 0; j < botones.length; j++) {
          botones[j].classList.toggle('activo', botones[j] === this);
        }
        inputPass.focus();
      });
    }
  }

  /**
   * Muestra un modal cuando la carpeta elegida o reconectada ya contiene datos_recibos.json,
   * permitiendo elegir si cargar esos datos o conservar los actuales.
   * Parámetros:
   *   - nombreCarpeta (string): Nombre de la carpeta vinculada.
   *   - datosCarpeta (object): Datos JSON ya validados.
   * Devuelve:
   *   - (Promise<void>)
   */
  function ofrecerCargarDatosDeCarpeta(nombreCarpeta, datosCarpeta) {
    return new Promise(function (resolve) {
      var totalUsr = datosCarpeta.usuarios.length;
      abrirModal(
        'Datos encontrados en "' + nombreCarpeta + '"',
        '<p>La carpeta seleccionada ya tiene un archivo <strong>datos_recibos.json</strong> con <strong>' + totalUsr + ' usuario' + (totalUsr === 1 ? '' : 's') + '</strong>.</p>' +
        '<p>¿Qué desea hacer?</p>' +
        '<div class="grupo-botones-vertical">' +
          '<button type="button" id="btn-usar-datos-carpeta" class="btn btn-primario btn-grande">📂 Cargar los datos de esta carpeta (Recomendado)</button>' +
          '<button type="button" id="btn-sobrescribir-carpeta" class="btn btn-secundario btn-grande">💾 Mantener mis datos actuales y guardarlos allí</button>' +
        '</div>',
        function (caja) {
          caja.querySelector('#btn-usar-datos-carpeta').addEventListener('click', function () {
            appState.datos = datosCarpeta;
            cerrarModal();
            persistirDatos(null, 'Datos cargados desde la carpeta').then(resolve);
          });
          caja.querySelector('#btn-sobrescribir-carpeta').addEventListener('click', function () {
            cerrarModal();
            persistirDatos({ sincronizarTodo: true }, 'Carpeta actualizada').then(resolve);
          });
        }
      );
    });
  }

  /**
   * Abre el selector nativo de carpetas de Windows y sincroniza el resultado.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (Promise<void>)
   */
  function manejarEleccionCarpeta() {
    return storage.vincularNuevaCarpeta().then(function (res) {
      if (res.cancelado) {
        if (res.error) {
          mostrarToast(res.error, 'aviso');
        }
        return;
      }

      appState.estadoAlmacenamiento.modo = 'carpeta';
      appState.estadoAlmacenamiento.primeraVez = false;
      appState.estadoAlmacenamiento.conectada = true;
      appState.estadoAlmacenamiento.requierePermiso = false;
      appState.estadoAlmacenamiento.nombreCarpeta = res.nombreCarpeta;
      actualizarIndicadorCarpetaUI();

      var datosValidos = res.datosExistentes ? dataApi.validarYNormalizarEstado(res.datosExistentes) : null;
      var promesaPost;
      if (datosValidos) {
        promesaPost = ofrecerCargarDatosDeCarpeta(res.nombreCarpeta, datosValidos);
      } else {
        promesaPost = persistirDatos({ sincronizarTodo: true }, 'Carpeta vinculada correctamente');
      }

      return promesaPost.then(function () {
        if (getUsuarioActivo()) {
          renderApp();
        } else {
          renderUsuariosRapidosLogin();
          mostrarPantalla('login');
        }
      });
    });
  }

  /**
   * Reconecta la carpeta recordada en IndexedDB solicitando permiso de lectura/escritura.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (Promise<void>)
   */
  function manejarReconexionCarpeta() {
    return storage.reconectarCarpetaGuardada().then(function (res) {
      if (!res.ok) {
        mostrarToast(res.error || 'No se pudo reconectar la carpeta.', 'error');
        return;
      }

      appState.estadoAlmacenamiento.modo = 'carpeta';
      appState.estadoAlmacenamiento.conectada = true;
      appState.estadoAlmacenamiento.requierePermiso = false;
      appState.estadoAlmacenamiento.nombreCarpeta = res.nombreCarpeta;
      actualizarIndicadorCarpetaUI();

      var datosValidos = res.datosExistentes ? dataApi.validarYNormalizarEstado(res.datosExistentes) : null;
      var promesa;
      if (datosValidos) {
        appState.datos = datosValidos;
        promesa = persistirDatos(null, 'Carpeta reconectada: ' + res.nombreCarpeta);
      } else {
        promesa = persistirDatos({ sincronizarTodo: true }, 'Carpeta reconectada');
      }

      return promesa.then(function () {
        if (getUsuarioActivo()) {
          renderApp();
        } else {
          renderUsuariosRapidosLogin();
        }
      });
    });
  }

  /**
   * Construye y pinta la barra de ruta clickable (migas de pan) tipo Windows Explorer:
   * Inicio > Abel Ramírez > TRUE CORPORATION, S.A. > 2025 > Recibo #001
   * Parámetros: ninguno.
   * Devuelve:
   *   - (void)
   */
  function renderMigasPan() {
    var usr = getUsuarioActivo();
    if (!usr) {
      elMigasPan.innerHTML = '';
      return;
    }

    var pasos = [
      { etiqueta: 'Inicio', destino: 'inicio' },
      { etiqueta: usr.nombre, destino: 'usuario' }
    ];

    if (appState.seccion === 'globales') {
      pasos.push({ etiqueta: 'Recibos por Fecha (Todos)', destino: 'globales' });
    } else if (appState.seccion === 'configuracion') {
      pasos.push({ etiqueta: 'Configuración', destino: 'configuracion' });
    } else {
      var cli = getClienteActual();
      if (cli) {
        pasos.push({ etiqueta: cli.nombre, destino: 'cliente' });
        if (appState.anio) {
          pasos.push({ etiqueta: appState.anio, destino: 'anio' });
          if (appState.vistaAnio === 'estado_cuenta') {
            pasos.push({ etiqueta: 'Estado de Cuenta Corriente ' + appState.anio, destino: 'estado_cuenta' });
          } else if (appState.vistaAnio === 'recibo') {
            var rec = appState.borradorRecibo || dataApi.obtenerReciboPorId(cli, appState.anio, appState.reciboId);
            var tituloRec = rec ? ('Recibo #' + utils.formatearNumeroRecibo(rec.numero)) : 'Nuevo Recibo';
            pasos.push({ etiqueta: tituloRec, destino: 'recibo' });
          }
        }
      }
    }

    elMigasPan.innerHTML = pasos.map(function (paso, idx) {
      var esUltimo = idx === pasos.length - 1;
      var separador = idx > 0 ? '<span class="miga-separador" aria-hidden="true">&gt;</span>' : '';
      return (
        separador +
        '<button type="button" class="miga-btn' + (esUltimo ? ' actual' : '') + '" data-miga="' + paso.destino + '"' + (esUltimo ? ' aria-current="page"' : '') + '>' +
          utils.escaparHtml(paso.etiqueta) +
        '</button>'
      );
    }).join('');

    // Deshabilitar visualmente "Atrás" si estamos en la carpeta raíz de clientes
    var enRaiz = appState.seccion === 'clientes' && !appState.clienteId;
    elBtnAtras.disabled = enRaiz;
  }

  /**
   * Actualiza los botones del panel izquierdo y el resumen rápido del usuario.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (void)
   */
  function renderPanelIzquierdo() {
    var usr = getUsuarioActivo();
    if (!usr) { return; }

    var botones = document.querySelectorAll('.item-menu[data-seccion]');
    for (var i = 0; i < botones.length; i++) {
      botones[i].classList.toggle('activo', botones[i].getAttribute('data-seccion') === appState.seccion);
    }

    var res = dataApi.obtenerResumenUsuario(usr);
    elResumenLateral.innerHTML =
      '<div class="nombre-usr">👤 ' + utils.escaparHtml(usr.nombre) + '</div>' +
      '<div class="dato-resumen"><span>Clientes:</span><strong>' + res.totalClientes + '</strong></div>' +
      '<div class="dato-resumen"><span>Recibos emitidos:</span><strong>' + res.totalRecibos + '</strong></div>' +
      '<div class="dato-resumen"><span>Pendientes:</span><strong>' + res.totalPendientes + '</strong></div>' +
      '<div class="dato-resumen"><span>Por cobrar:</span><strong>' + utils.escaparHtml(utils.formatearQuetzales(res.montoPendiente)) + '</strong></div>';
  }

  /**
   * Renderiza toda la vista principal según el estado de navegación actual.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (void)
   */
  function renderApp() {
    var usr = getUsuarioActivo();
    if (!usr) {
      mostrarPantalla('login');
      return;
    }

    // Aplicar preferencia de tamaño de letra del usuario
    document.body.classList.toggle('texto-grande', Boolean(usr.config && usr.config.textoGrande));
    var btnLetra = document.getElementById('btn-tamano-texto');
    if (btnLetra) {
      btnLetra.textContent = (usr.config && usr.config.textoGrande) ? 'A- Normal' : 'A+ Letra';
    }

    actualizarIndicadorCarpetaUI();
    renderMigasPan();
    renderPanelIzquierdo();

    var html = '';
    if (appState.seccion === 'globales') {
      html = views.renderVistaGlobales(usr, appState.filtrosGlobales);
    } else if (appState.seccion === 'configuracion') {
      html = views.renderVistaConfiguracion(usr, appState.estadoAlmacenamiento);
    } else {
      var cli = getClienteActual();
      if (!cli) {
        html = views.renderVistaClientes(usr, appState);
      } else if (!appState.anio) {
        html = views.renderVistaAniosCliente(cli, appState);
      } else if (appState.vistaAnio === 'estado_cuenta') {
        html = views.renderVistaEstadoCuenta(cli, appState.anio);
      } else if (appState.vistaAnio === 'recibo') {
        var esNuevo = Boolean(appState.borradorRecibo && !appState.reciboId);
        var rec = appState.borradorRecibo || dataApi.obtenerReciboPorId(cli, appState.anio, appState.reciboId);
        if (!rec) {
          appState.vistaAnio = 'carpeta';
          html = views.renderVistaContenidoAnio(cli, appState.anio, appState);
        } else {
          html = views.renderVistaRecibo(usr, cli, appState.anio, rec, appState.modoEdicionRecibo, esNuevo);
        }
      } else {
        html = views.renderVistaContenidoAnio(cli, appState.anio, appState);
      }
    }

    elContenidoCentral.innerHTML = html;
    enlazarEventosDeVista();
  }

  /**
   * Navega un nivel hacia atrás imitando exactamente el botón Atrás del Explorador.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (void)
   */
  function navegarAtras() {
    if (appState.seccion === 'globales' || appState.seccion === 'configuracion') {
      appState.seccion = 'clientes';
      appState.clienteId = null;
      appState.anio = null;
      appState.vistaAnio = 'carpeta';
      appState.reciboId = null;
      appState.borradorRecibo = null;
      appState.modoEdicionRecibo = false;
    } else if (appState.vistaAnio === 'recibo' || appState.vistaAnio === 'estado_cuenta') {
      appState.vistaAnio = 'carpeta';
      appState.reciboId = null;
      appState.borradorRecibo = null;
      appState.modoEdicionRecibo = false;
    } else if (appState.anio) {
      appState.anio = null;
    } else if (appState.clienteId) {
      appState.clienteId = null;
    }
    renderApp();
  }

  /**
   * Navega hacia un nivel específico cuando el usuario hace clic en una miga de pan.
   * Parámetros:
   *   - destino (string): 'inicio' | 'usuario' | 'cliente' | 'anio' | etc.
   * Devuelve:
   *   - (void)
   */
  function navegarAMiga(destino) {
    if (destino === 'inicio' || destino === 'usuario') {
      appState.seccion = 'clientes';
      appState.clienteId = null;
      appState.anio = null;
      appState.vistaAnio = 'carpeta';
      appState.reciboId = null;
      appState.borradorRecibo = null;
      appState.modoEdicionRecibo = false;
    } else if (destino === 'cliente') {
      appState.seccion = 'clientes';
      appState.anio = null;
      appState.vistaAnio = 'carpeta';
      appState.reciboId = null;
      appState.borradorRecibo = null;
      appState.modoEdicionRecibo = false;
    } else if (destino === 'anio') {
      appState.seccion = 'clientes';
      appState.vistaAnio = 'carpeta';
      appState.reciboId = null;
      appState.borradorRecibo = null;
      appState.modoEdicionRecibo = false;
    }
    renderApp();
  }

  /**
   * Abre el modal para crear o editar un cliente.
   * Parámetros:
   *   - clienteExistente (object|null): Cliente a editar o null para crear uno nuevo.
   * Devuelve:
   *   - (void)
   */
  function abrirModalCliente(clienteExistente) {
    var esEdicion = Boolean(clienteExistente);
    var anioActual = String(new Date().getFullYear());

    abrirModal(
      esEdicion ? 'Editar Cliente' : 'Nuevo Cliente',
      '<form id="modal-form-cliente" novalidate>' +
        '<div class="campo-grupo"><label for="cli-nombre">Nombre o Razón Social</label>' +
          '<input id="cli-nombre" type="text" value="' + utils.escaparHtml(esEdicion ? clienteExistente.nombre : '') + '" placeholder="Ej. TRUE CORPORATION, S.A." required></div>' +
        '<div class="campo-grupo"><label for="cli-nit">NIT</label>' +
          '<input id="cli-nit" type="text" value="' + utils.escaparHtml(esEdicion ? clienteExistente.nit : '') + '" placeholder="Ej. 90154983"></div>' +
        '<div class="campo-grupo"><label for="cli-tel">Teléfono (opcional)</label>' +
          '<input id="cli-tel" type="text" value="' + utils.escaparHtml(esEdicion ? clienteExistente.telefono : '') + '" placeholder="Ej. 5555-5555"></div>' +
        (!esEdicion
          ? '<div class="campo-grupo"><label for="cli-anio">Crear carpeta inicial del año</label>' +
            '<input id="cli-anio" type="number" min="1990" max="2100" value="' + anioActual + '"></div>'
          : '') +
        '<div class="campo-grupo"><label for="cli-notas">Notas (opcional)</label>' +
          '<textarea id="cli-notas" placeholder="Observaciones del cliente">' + utils.escaparHtml(esEdicion ? clienteExistente.notas : '') + '</textarea></div>' +
        '<div id="cli-error" class="mensaje-error oculto"></div>' +
        '<div class="modal-acciones">' +
          '<button type="button" class="btn btn-secundario" id="btn-cancelar-modal">Cancelar</button>' +
          '<button type="submit" class="btn btn-primario">' + (esEdicion ? '💾 Guardar Cambios' : '📁 Crear Carpeta') + '</button>' +
        '</div>' +
      '</form>',
      function (caja) {
        caja.querySelector('#btn-cancelar-modal').addEventListener('click', cerrarModal);
        caja.querySelector('#modal-form-cliente').addEventListener('submit', function (ev) {
          ev.preventDefault();
          var usr = getUsuarioActivo();
          var payload = {
            nombre: caja.querySelector('#cli-nombre').value,
            nit: caja.querySelector('#cli-nit').value,
            telefono: caja.querySelector('#cli-tel').value,
            notas: caja.querySelector('#cli-notas').value,
            anioInicial: esEdicion ? '' : caja.querySelector('#cli-anio').value
          };
          var res = esEdicion
            ? dataApi.editarCliente(usr, clienteExistente.id, payload)
            : dataApi.crearCliente(usr, payload);

          if (!res.ok) {
            var errEl = caja.querySelector('#cli-error');
            errEl.textContent = res.error;
            errEl.classList.remove('oculto');
            return;
          }

          cerrarModal();
          var infoSync = (!esEdicion && payload.anioInicial)
            ? { cliente: res.cliente, anio: String(payload.anioInicial).trim() }
            : null;
          persistirDatos(infoSync, esEdicion ? 'Cliente actualizado' : 'Cliente creado');
          renderApp();
        });
      }
    );
  }

  /**
   * Abre el modal para agregar una nueva carpeta de año dentro del cliente actual.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (void)
   */
  function abrirModalNuevoAnio() {
    var cli = getClienteActual();
    if (!cli) { return; }
    var sugerido = String(new Date().getFullYear());

    abrirModal(
      'Nueva Carpeta de Año',
      '<form id="modal-form-anio" novalidate>' +
        '<p>Cliente: <strong>' + utils.escaparHtml(cli.nombre) + '</strong></p>' +
        '<div class="campo-grupo"><label for="nuevo-anio-input">Año (4 dígitos)</label>' +
          '<input id="nuevo-anio-input" type="number" min="1990" max="2100" value="' + sugerido + '" required></div>' +
        '<div id="anio-error" class="mensaje-error oculto"></div>' +
        '<div class="modal-acciones">' +
          '<button type="button" class="btn btn-secundario" id="btn-cancelar-modal">Cancelar</button>' +
          '<button type="submit" class="btn btn-primario">📁 Crear Año</button>' +
        '</div>' +
      '</form>',
      function (caja) {
        caja.querySelector('#btn-cancelar-modal').addEventListener('click', cerrarModal);
        caja.querySelector('#modal-form-anio').addEventListener('submit', function (ev) {
          ev.preventDefault();
          var val = caja.querySelector('#nuevo-anio-input').value;
          var res = dataApi.agregarAnioCliente(cli, val);
          if (!res.ok) {
            var errEl = caja.querySelector('#anio-error');
            errEl.textContent = res.error;
            errEl.classList.remove('oculto');
            return;
          }
          cerrarModal();
          persistirDatos({ cliente: cli, anio: res.anio }, 'Carpeta ' + res.anio + ' creada');
          renderApp();
        });
      }
    );
  }

  /**
   * Abre el modal para marcar un recibo como CANCELADO (o editar su fecha y boleta)
   * y ofrece registrarlo automáticamente en el Estado de Cuenta Corriente.
   * Parámetros:
   *   - cliente (object): Cliente dueño.
   *   - anio (string): Año de la carpeta.
   *   - recibo (object): Recibo a cancelar.
   *   - volverAGlobales (boolean, opcional): Indica si se invocó desde la vista global.
   * Devuelve:
   *   - (void)
   */
  /**
   * Abre el modal para registrar un abono parcial (o editar un abono existente) en un recibo.
   * Por defecto sugiere exactamente el saldo pendiente del recibo (nunca el total original).
   * Parámetros:
   *   - cliente (object): Cliente dueño.
   *   - anio (string): Año de la carpeta.
   *   - recibo (object): Recibo al que se aplica el abono.
   *   - abonoExistente (object|null): Abono a editar o null para registrar uno nuevo.
   * Devuelve:
   *   - (void)
   */
  function abrirModalRegistrarAbono(cliente, anio, recibo, abonoExistente) {
    var esEdicion = Boolean(abonoExistente);
    var resPago = utils.calcularResumenPagoRecibo(recibo);
    if (!esEdicion && resPago.saldoPendiente <= 0) {
      mostrarToast('Este recibo ya está saldado (pendiente Q 0.00).', 'info');
      return;
    }

    var montoSugerido = esEdicion ? abonoExistente.monto : resPago.saldoPendiente;
    var fechaSugerida = esEdicion ? abonoExistente.fecha : utils.obtenerFechaHoyISO();
    var docSugerido = esEdicion ? (abonoExistente.docPago || '') : '';
    var notaSugerida = esEdicion ? (abonoExistente.nota || '') : '';

    abrirModal(
      (esEdicion ? 'Editar Abono — ' : 'Registrar Abono — ') + 'Recibo #' + utils.formatearNumeroRecibo(recibo.numero),
      '<form id="modal-form-abono" novalidate>' +
        '<p><strong>' + utils.escaparHtml(cliente.nombre) + '</strong></p>' +
        '<div class="barra-resumen-pago-recibo" style="margin-bottom:14px;padding:10px 12px;font-size:0.92rem;">' +
          '<span><strong>Total:</strong> ' + utils.escaparHtml(utils.formatearQuetzales(resPago.monto)) + '</span>' +
          '<span class="sep-resumen">|</span>' +
          '<span class="texto-abonado"><strong>Abonado:</strong> ' + utils.escaparHtml(utils.formatearQuetzales(resPago.totalAbonado)) + '</span>' +
          '<span class="sep-resumen">|</span>' +
          '<span class="texto-pendiente"><strong>Pendiente:</strong> ' + utils.escaparHtml(utils.formatearQuetzales(resPago.saldoPendiente)) + '</span>' +
        '</div>' +
        '<div class="fila-dos-cols">' +
          '<div class="campo-grupo"><label for="abn-monto">Monto a abonar (Q)</label>' +
            '<input id="abn-monto" type="number" min="0.01" step="0.01" value="' + utils.escaparHtml(Number(montoSugerido).toFixed(2)) + '" required></div>' +
          '<div class="campo-grupo"><label for="abn-fecha">Fecha del abono</label>' +
            '<input id="abn-fecha" type="date" value="' + utils.escaparHtml(fechaSugerida) + '" required></div>' +
        '</div>' +
        '<div class="campo-grupo"><label for="abn-doc">No. de transferencia o boleta (Doc. Pago)</label>' +
          '<input id="abn-doc" type="text" value="' + utils.escaparHtml(docSugerido) + '" placeholder="Ej. T#114002"></div>' +
        '<div class="campo-grupo"><label for="abn-nota">Nota / Detalle (opcional)</label>' +
          '<input id="abn-nota" type="text" value="' + utils.escaparHtml(notaSugerida) + '" placeholder="Ej. Primer abono o transferencia parcial"></div>' +
        (!esEdicion
          ? '<div class="campo-grupo">' +
              '<label class="checkbox-grande">' +
                '<input id="abn-sync-ec" type="checkbox" checked>' +
                '<span>Registrar automáticamente este abono en el Estado de Cuenta Corriente ' + utils.escaparHtml(anio) + '</span>' +
              '</label>' +
            '</div>'
          : '') +
        '<div id="abn-error" class="mensaje-error oculto"></div>' +
        '<div class="modal-acciones">' +
          '<button type="button" class="btn btn-secundario" id="btn-cancelar-modal">Cancelar</button>' +
          '<button type="submit" class="btn btn-primario">💾 ' + (esEdicion ? 'Guardar Cambios' : 'Guardar Abono') + '</button>' +
        '</div>' +
      '</form>',
      function (caja) {
        caja.querySelector('#btn-cancelar-modal').addEventListener('click', cerrarModal);
        caja.querySelector('#modal-form-abono').addEventListener('submit', function (ev) {
          ev.preventDefault();
          var payload = {
            monto: Number(caja.querySelector('#abn-monto').value) || 0,
            fecha: caja.querySelector('#abn-fecha').value || utils.obtenerFechaHoyISO(),
            docPago: caja.querySelector('#abn-doc').value.trim(),
            nota: caja.querySelector('#abn-nota').value.trim()
          };
          var res;
          if (esEdicion) {
            res = dataApi.editarAbonoRecibo(cliente, anio, recibo.id, abonoExistente.id, payload);
          } else {
            var syncEc = caja.querySelector('#abn-sync-ec').checked;
            res = dataApi.registrarAbonoRecibo(cliente, anio, recibo.id, payload, {
              sincronizarEstadoCuenta: syncEc
            });
          }

          if (!res.ok) {
            var errEl = caja.querySelector('#abn-error');
            errEl.textContent = res.error;
            errEl.classList.remove('oculto');
            return;
          }

          cerrarModal();
          var msg = esEdicion
            ? 'Abono actualizado en recibo y Estado de Cuenta'
            : (res.resumen && res.resumen.estado === 'cancelado'
              ? 'Abono registrado — ¡Recibo saldado al 100%!'
              : 'Abono parcial registrado (' + utils.formatearQuetzales(payload.monto) + ')');
          persistirDatos({ cliente: cliente, anio: anio }, msg);
          renderApp();
        });
      }
    );
  }

  /**
   * Abre el modal para saldar el saldo pendiente restante de un recibo (sin duplicar
   * abonos previos ya registrados).
   * Parámetros:
   *   - cliente (object): Cliente dueño.
   *   - anio (string): Año de la carpeta.
   *   - recibo (object): Recibo a saldar.
   *   - volverAGlobales (boolean, opcional): Indica si se invocó desde la vista global.
   * Devuelve:
   *   - (void)
   */
  function abrirModalCancelarRecibo(cliente, anio, recibo, volverAGlobales) {
    var resPago = utils.calcularResumenPagoRecibo(recibo);
    if (resPago.saldoPendiente <= 0) {
      mostrarToast('Este recibo ya está saldado (saldo pendiente Q 0.00).', 'info');
      return;
    }

    var fechaSugerida = utils.obtenerFechaHoyISO();
    var docSugerido = '';

    abrirModal(
      'Marcar Recibo #' + utils.formatearNumeroRecibo(recibo.numero) + ' como CANCELADO',
      '<form id="modal-form-cancelar" novalidate>' +
        '<p><strong>' + utils.escaparHtml(cliente.nombre) + '</strong></p>' +
        '<div class="barra-resumen-pago-recibo" style="margin-bottom:14px;padding:10px 12px;font-size:0.92rem;">' +
          '<span><strong>Total:</strong> ' + utils.escaparHtml(utils.formatearQuetzales(resPago.monto)) + '</span>' +
          '<span class="sep-resumen">|</span>' +
          '<span class="texto-abonado"><strong>Ya abonado:</strong> ' + utils.escaparHtml(utils.formatearQuetzales(resPago.totalAbonado)) + '</span>' +
          '<span class="sep-resumen">|</span>' +
          '<span class="texto-pendiente"><strong>Saldo a saldar:</strong> ' + utils.escaparHtml(utils.formatearQuetzales(resPago.saldoPendiente)) + '</span>' +
        '</div>' +
        (resPago.totalAbonado > 0
          ? '<p style="font-size:0.92rem;color:#1e3a8a;background:#eff6ff;padding:8px 12px;border-radius:8px;margin-top:0;">' +
              'Solo se registrará el saldo pendiente de <strong>' + utils.escaparHtml(utils.formatearQuetzales(resPago.saldoPendiente)) + '</strong> para no duplicar pagos anteriores.' +
            '</p>'
          : '') +
        '<div class="campo-grupo"><label for="canc-fecha">Fecha de pago</label>' +
          '<input id="canc-fecha" type="date" value="' + utils.escaparHtml(fechaSugerida) + '" required></div>' +
        '<div class="campo-grupo"><label for="canc-doc">No. de transferencia o boleta</label>' +
          '<input id="canc-doc" type="text" value="' + utils.escaparHtml(docSugerido) + '" placeholder="Ej. T#114002"></div>' +
        '<div class="campo-grupo">' +
          '<label class="checkbox-grande">' +
            '<input id="canc-sync-ec" type="checkbox" checked>' +
            '<span>Registrar automáticamente este pago (' + utils.escaparHtml(utils.formatearQuetzales(resPago.saldoPendiente)) + ') en el Estado de Cuenta Corriente ' + utils.escaparHtml(anio) + '</span>' +
          '</label>' +
        '</div>' +
        '<div class="modal-acciones">' +
          '<button type="button" class="btn btn-secundario" id="btn-cancelar-modal">Cancelar</button>' +
          '<button type="submit" class="btn btn-exito">✅ Confirmar CANCELADO (' + utils.escaparHtml(utils.formatearQuetzales(resPago.saldoPendiente)) + ')</button>' +
        '</div>' +
      '</form>',
      function (caja) {
        caja.querySelector('#btn-cancelar-modal').addEventListener('click', cerrarModal);
        caja.querySelector('#modal-form-cancelar').addEventListener('submit', function (ev) {
          ev.preventDefault();
          var fecha = caja.querySelector('#canc-fecha').value || utils.obtenerFechaHoyISO();
          var doc = caja.querySelector('#canc-doc').value.trim();
          var syncEc = caja.querySelector('#canc-sync-ec').checked;

          var resCanc = dataApi.marcarReciboCancelado(cliente, anio, recibo.id, {
            fechaCancelacion: fecha,
            docPago: doc
          });

          if (resCanc.ok && !resCanc.yaCancelado && syncEc) {
            dataApi.sincronizarReciboConEstadoCuenta(cliente, anio, recibo, {
              registrarEmision: true,
              registrarCancelacion: true
            });
          }

          cerrarModal();
          persistirDatos({ cliente: cliente, anio: anio }, 'Recibo saldado por ' + utils.formatearQuetzales(resCanc.montoRegistrado || 0));
          if (volverAGlobales) {
            appState.seccion = 'globales';
          }
          renderApp();
        });
      }
    );
  }

  /**
   * Abre el modal para agregar o editar un renglón del Estado de Cuenta Corriente.
   * Al crear un nuevo movimiento, permite opcionalmente aplicar un pago (Haber)
   * directamente a un recibo PENDIENTE o PARCIAL del cliente.
   * Parámetros:
   *   - movExistente (object|null): Movimiento a editar o null para agregar nuevo.
   * Devuelve:
   *   - (void)
   */
  function abrirModalMovimiento(movExistente) {
    var cli = getClienteActual();
    var anio = appState.anio;
    if (!cli || !anio) { return; }
    var esEdicion = Boolean(movExistente);
    var pendientes = esEdicion ? [] : dataApi.obtenerRecibosPendientesCliente(cli, anio);

    var selectorReciboHtml = '';
    if (!esEdicion && pendientes.length > 0) {
      var optsHtml = '<option value="">— No vincular (movimiento independiente) —</option>' +
        pendientes.map(function (item) {
          var etiquetaDoc = utils.obtenerEtiquetaDocumento(item.recibo);
          var mes = utils.obtenerMesCortoAnio(item.recibo.fecha);
          var etiqueta = etiquetaDoc + ' (' + item.anio + ') - ' + mes + ' — Pendiente: ' + utils.formatearQuetzales(item.resumen.saldoPendiente);
          return '<option value="' + utils.escaparHtml(item.anio + '|' + item.recibo.id) + '" ' +
            'data-pendiente="' + item.resumen.saldoPendiente.toFixed(2) + '" ' +
            'data-concepto="Abono ' + utils.escaparHtml(etiquetaDoc) + ' - ' + utils.escaparHtml(item.recibo.concepto) + '">' +
            utils.escaparHtml(etiqueta) + '</option>';
        }).join('');

      selectorReciboHtml = (
        '<div class="selector-recibo-ec-box">' +
          '<div class="campo-grupo" style="margin-bottom:0;">' +
            '<label for="mov-recibo-vincular">¿Aplicar este pago a un recibo pendiente? (opcional)</label>' +
            '<select id="mov-recibo-vincular">' + optsHtml + '</select>' +
            '<div class="selector-recibo-ec-ayuda">Al elegir un recibo, el monto se llenará con su saldo pendiente (puede cambiarlo si es un abono parcial) y el recibo se actualizará solo.</div>' +
          '</div>' +
        '</div>'
      );
    }

    var avisoVinculadoHtml = (esEdicion && movExistente.reciboId && (movExistente.tipoVinculo === 'abono' || movExistente.tipoVinculo === 'cancelacion'))
      ? '<p style="font-size:0.9rem;color:#1e3a8a;background:#eff6ff;padding:8px 12px;border-radius:8px;margin-top:0;">Este pago está vinculado a un recibo: al editarlo se actualizará también el saldo del recibo automáticamente.</p>'
      : '';

    abrirModal(
      esEdicion ? 'Editar Movimiento' : 'Agregar Movimiento al Estado de Cuenta',
      '<form id="modal-form-mov" novalidate>' +
        selectorReciboHtml +
        avisoVinculadoHtml +
        '<div class="campo-grupo"><label for="mov-fecha">Fecha</label>' +
          '<input id="mov-fecha" type="date" value="' + utils.escaparHtml(esEdicion ? movExistente.fecha : utils.obtenerFechaHoyISO()) + '" required></div>' +
        '<div class="campo-grupo"><label for="mov-concepto">Concepto</label>' +
          '<input id="mov-concepto" type="text" value="' + utils.escaparHtml(esEdicion ? movExistente.concepto : '') + '" placeholder="Ej. Pago factura o servicios contables" required></div>' +
        '<div class="campo-grupo"><label for="mov-doc">Doc. Pago (opcional)</label>' +
          '<input id="mov-doc" type="text" value="' + utils.escaparHtml(esEdicion ? movExistente.docPago : '') + '" placeholder="Ej. T#114002 o Recibo #003"></div>' +
        '<div class="fila-dos-cols">' +
          '<div class="campo-grupo"><label for="mov-debe">Debe (Cargo Q)</label>' +
            '<input id="mov-debe" type="number" min="0" step="0.01" value="' + utils.escaparHtml(esEdicion && movExistente.debe > 0 ? movExistente.debe.toFixed(2) : '') + '" placeholder="0.00"></div>' +
          '<div class="campo-grupo"><label for="mov-haber">Haber (Abono Q)</label>' +
            '<input id="mov-haber" type="number" min="0" step="0.01" value="' + utils.escaparHtml(esEdicion && movExistente.haber > 0 ? movExistente.haber.toFixed(2) : '') + '" placeholder="0.00"></div>' +
        '</div>' +
        '<div id="mov-error" class="mensaje-error oculto"></div>' +
        '<div class="modal-acciones">' +
          '<button type="button" class="btn btn-secundario" id="btn-cancelar-modal">Cancelar</button>' +
          '<button type="submit" class="btn btn-primario">💾 Guardar Movimiento</button>' +
        '</div>' +
      '</form>',
      function (caja) {
        caja.querySelector('#btn-cancelar-modal').addEventListener('click', cerrarModal);

        // Autocompletar Haber y Concepto al elegir un recibo pendiente
        var selRec = caja.querySelector('#mov-recibo-vincular');
        if (selRec) {
          var conceptoAuto = '';
          selRec.addEventListener('change', function () {
            var opt = selRec.options[selRec.selectedIndex];
            var inConcepto = caja.querySelector('#mov-concepto');
            var inDebe = caja.querySelector('#mov-debe');
            var inHaber = caja.querySelector('#mov-haber');
            if (!selRec.value) {
              return;
            }
            var pend = opt.getAttribute('data-pendiente') || '';
            var concSug = opt.getAttribute('data-concepto') || '';
            inDebe.value = '';
            inHaber.value = pend;
            if (!inConcepto.value.trim() || inConcepto.value.trim() === conceptoAuto) {
              inConcepto.value = concSug;
              conceptoAuto = concSug;
            }
          });
        }

        caja.querySelector('#modal-form-mov').addEventListener('submit', function (ev) {
          ev.preventDefault();
          var payload = {
            fecha: caja.querySelector('#mov-fecha').value,
            concepto: caja.querySelector('#mov-concepto').value,
            docPago: caja.querySelector('#mov-doc').value,
            debe: Number(caja.querySelector('#mov-debe').value) || 0,
            haber: Number(caja.querySelector('#mov-haber').value) || 0
          };
          if (!esEdicion && selRec && selRec.value) {
            var partesRec = selRec.value.split('|');
            payload.reciboAnioAplicar = partesRec[0];
            payload.reciboIdAplicar = partesRec[1];
          }

          var res = esEdicion
            ? dataApi.editarMovimiento(cli, anio, movExistente.id, payload)
            : dataApi.agregarMovimientoManual(cli, anio, payload);

          if (!res.ok) {
            var errEl = caja.querySelector('#mov-error');
            errEl.textContent = res.error;
            errEl.classList.remove('oculto');
            return;
          }

          cerrarModal();
          var msg = esEdicion
            ? 'Movimiento actualizado'
            : (res.reciboAplicado ? 'Pago aplicado al Recibo #' + utils.formatearNumeroRecibo(res.reciboAplicado.numero) + ' y Estado de Cuenta' : 'Movimiento agregado');
          persistirDatos({ cliente: cli, anio: anio }, msg);
          renderApp();
        });
      }
    );
  }

  /**
   * Abre el modal para crear una nueva cuenta de usuario con su propia carpeta raíz.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (void)
   */
  function abrirModalCrearUsuario() {
    abrirModal(
      'Crear Nuevo Usuario',
      '<form id="modal-form-usuario" novalidate>' +
        '<div class="campo-grupo"><label for="nu-nombre">Nombre completo</label>' +
          '<input id="nu-nombre" type="text" placeholder="Ej. María López" required></div>' +
        '<div class="fila-dos-cols">' +
          '<div class="campo-grupo"><label for="nu-username">Usuario para entrar</label>' +
            '<input id="nu-username" type="text" placeholder="Ej. maria" required></div>' +
          '<div class="campo-grupo"><label for="nu-pass">Contraseña</label>' +
            '<input id="nu-pass" type="password" placeholder="Mínimo 4 caracteres" required></div>' +
        '</div>' +
        '<div class="campo-grupo"><label for="nu-cuenta">Cuenta bancaria (al pie del recibo)</label>' +
          '<input id="nu-cuenta" type="text" placeholder="Ej. Cta. Dep. Monetario #000-000000-0 Banco..."></div>' +
        '<div class="campo-grupo"><label for="nu-ciudad">Ciudad por defecto</label>' +
          '<select id="nu-ciudad"><option value="Villa Nueva">Villa Nueva</option><option value="Guatemala">Guatemala</option></select></div>' +
        '<div id="nu-error" class="mensaje-error oculto"></div>' +
        '<div class="modal-acciones">' +
          '<button type="button" class="btn btn-secundario" id="btn-cancelar-modal">Cancelar</button>' +
          '<button type="submit" class="btn btn-primario">Crear Usuario</button>' +
        '</div>' +
      '</form>',
      function (caja) {
        caja.querySelector('#btn-cancelar-modal').addEventListener('click', cerrarModal);
        caja.querySelector('#modal-form-usuario').addEventListener('submit', function (ev) {
          ev.preventDefault();
          var nombre = caja.querySelector('#nu-nombre').value;
          var res = dataApi.crearUsuario(appState.datos, {
            nombre: nombre,
            username: caja.querySelector('#nu-username').value,
            password: caja.querySelector('#nu-pass').value,
            cuentaBancaria: caja.querySelector('#nu-cuenta').value,
            titularCuenta: nombre,
            nombreFirma: nombre,
            ciudadDefecto: caja.querySelector('#nu-ciudad').value
          });
          if (!res.ok) {
            var errEl = caja.querySelector('#nu-error');
            errEl.textContent = res.error;
            errEl.classList.remove('oculto');
            return;
          }
          cerrarModal();
          persistirDatos(null, 'Usuario ' + res.usuario.nombre + ' creado');
          renderUsuariosRapidosLogin();
          document.getElementById('login-usuario').value = res.usuario.username;
          document.getElementById('login-password').value = '';
        });
      }
    );
  }

  /**
   * Abre un modal sencillo de confirmación antes de borrar un registro.
   * Parámetros:
   *   - titulo (string): Encabezado del diálogo.
   *   - mensaje (string): Explicación clara de lo que se eliminará.
   *   - etiquetaConfirmar (string): Texto del botón rojo.
   *   - onConfirmar (function): Acción a ejecutar si el usuario acepta.
   * Devuelve:
   *   - (void)
   */
  function confirmarAccion(titulo, mensaje, etiquetaConfirmar, onConfirmar) {
    abrirModal(
      titulo,
      '<p>' + utils.escaparHtml(mensaje) + '</p>' +
      '<div class="modal-acciones">' +
        '<button type="button" class="btn btn-secundario" id="btn-cancelar-modal">Cancelar</button>' +
        '<button type="button" class="btn btn-peligro" id="btn-confirmar-modal">' + utils.escaparHtml(etiquetaConfirmar) + '</button>' +
      '</div>',
      function (caja) {
        caja.querySelector('#btn-cancelar-modal').addEventListener('click', cerrarModal);
        caja.querySelector('#btn-confirmar-modal').addEventListener('click', function () {
          cerrarModal();
          onConfirmar();
        });
      }
    );
  }

  /**
   * Imprime un recibo, estado de cuenta o reporte global usando el área exclusiva
   * #area-impresion para generar PDF o salida limpia en impresora.
   * Parámetros:
   *   - htmlImpresion (string): Markup ya listo para imprimir.
   * Devuelve:
   *   - (void)
   */
  function imprimirContenido(htmlImpresion) {
    elAreaImpresion.innerHTML = htmlImpresion;
    window.print();
  }

  /**
   * Inicia el flujo de creación de un recibo nuevo dentro de la carpeta cliente/año actual.
   * Parámetros:
   *   - cliente (object): Cliente actual.
   *   - anio (string): Año actual.
   *   - borradorOpcional (object|null): Datos precargados (ej. al duplicar un recibo).
   * Devuelve:
   *   - (void)
   */
  function abrirNuevoRecibo(cliente, anio, borradorOpcional) {
    var usr = getUsuarioActivo();
    if (!cliente.anios[anio]) {
      cliente.anios[anio] = { recibos: [], movimientos: [] };
    }
    appState.seccion = 'clientes';
    appState.clienteId = cliente.id;
    appState.anio = anio;
    appState.vistaAnio = 'recibo';
    appState.reciboId = null;
    appState.modoEdicionRecibo = true;

    appState.borradorRecibo = borradorOpcional || {
      tipoDocumento: 'recibo',
      numeroFactura: '',
      numero: dataApi.obtenerSiguienteNumeroRecibo(usr, cliente, anio),
      fecha: utils.obtenerFechaHoyISO(),
      monto: '',
      concepto: '',
      ciudad: (usr.config && usr.config.ciudadDefecto) || 'Villa Nueva',
      cancelado: false,
      fechaCancelacion: utils.obtenerFechaHoyISO(),
      docPago: ''
    };
    renderApp();
  }

  /**
   * Enlaza los campos del formulario de recibo para que la hoja de vista previa
   * y el monto en letras se actualicen instantáneamente mientras el usuario escribe,
   * sin reconstruir el DOM ni perder el foco del input.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (void)
   */
  function enlazarVistaPreviaReciboEnVivo() {
    var form = document.getElementById('form-recibo');
    if (!form) { return; }

    var selTipoDoc = document.getElementById('rec-tipo-doc');
    var grupoFactura = document.getElementById('grupo-rec-factura');
    var inNumFactura = document.getElementById('rec-numero-factura');
    var inNumero = document.getElementById('rec-numero');
    var inFecha = document.getElementById('rec-fecha');
    var inMonto = document.getElementById('rec-monto');
    var inConcepto = document.getElementById('rec-concepto');
    var selCiudad = document.getElementById('rec-ciudad-select');
    var grupoOtraCiudad = document.getElementById('grupo-rec-ciudad-otra');
    var inOtraCiudad = document.getElementById('rec-ciudad-otra');
    var chkCancelado = document.getElementById('rec-cancelado');
    var grupoPago = document.getElementById('grupo-rec-pago');
    var inFechaCanc = document.getElementById('rec-fecha-canc');
    var inDocPago = document.getElementById('rec-doc-pago');
    var previewLetras = document.getElementById('rec-preview-letras');

    function leerCiudadActual() {
      if (selCiudad.value === 'otra') {
        return inOtraCiudad.value.trim() || 'Guatemala';
      }
      return selCiudad.value;
    }

    function actualizarVistaPrevia() {
      var esFac = selTipoDoc && selTipoDoc.value === 'factura';
      if (grupoFactura) {
        grupoFactura.classList.toggle('oculto', !esFac);
      }

      var montoNum = Number(inMonto.value) || 0;
      var letras = utils.numeroALetrasQuetzales(montoNum);
      var ciudad = leerCiudadActual();
      var cancelado = chkCancelado.checked;

      grupoOtraCiudad.classList.toggle('oculto', selCiudad.value !== 'otra');
      grupoPago.classList.toggle('oculto', !cancelado);

      previewLetras.textContent = 'En letras: ' + letras;

      var vTitulo = document.getElementById('live-vista-titulo');
      var vNum = document.getElementById('live-vista-numero');
      var vMonto = document.getElementById('live-vista-monto');
      var vLetras = document.getElementById('live-vista-letras');
      var vConcepto = document.getElementById('live-vista-concepto');
      var vEstado = document.getElementById('live-vista-estado');
      var vLugarFecha = document.getElementById('live-vista-lugar-fecha');

      var numVisible = esFac
        ? ((inNumFactura && inNumFactura.value.trim()) || utils.formatearNumeroRecibo(inNumero.value))
        : utils.formatearNumeroRecibo(inNumero.value);

      if (vTitulo) { vTitulo.textContent = esFac ? 'FACTURA' : 'RECIBO'; }
      if (vNum) { vNum.textContent = 'No. ' + numVisible; }
      if (vMonto) { vMonto.textContent = utils.formatearQuetzales(montoNum); }
      if (vLetras) { vLetras.textContent = letras; }
      if (vConcepto) { vConcepto.textContent = inConcepto.value; }
      if (vLugarFecha) { vLugarFecha.textContent = ciudad + ', ' + utils.formatearFechaLarga(inFecha.value) + '.'; }
      if (vEstado) {
        if (cancelado) {
          var txt = utils.formatearTextoCancelacion({
            cancelado: true,
            fechaCancelacion: inFechaCanc.value || utils.obtenerFechaHoyISO(),
            docPago: inDocPago.value.trim()
          });
          vEstado.innerHTML = '<span class="sello-cancelado">' + utils.escaparHtml(txt) + '</span>';
        } else {
          vEstado.innerHTML = '<span class="sello-pendiente">Estado: PENDIENTE DE PAGO</span>';
        }
      }
    }

    var controles = [selTipoDoc, inNumFactura, inNumero, inFecha, inMonto, inConcepto, selCiudad, inOtraCiudad, chkCancelado, inFechaCanc, inDocPago];
    for (var i = 0; i < controles.length; i++) {
      if (controles[i]) {
        controles[i].addEventListener('input', actualizarVistaPrevia);
        controles[i].addEventListener('change', actualizarVistaPrevia);
      }
    }

    // Botones de conceptos frecuentes
    var chips = form.querySelectorAll('.chip-rapido[data-concepto]');
    for (i = 0; i < chips.length; i++) {
      chips[i].addEventListener('click', function () {
        inConcepto.value = this.getAttribute('data-concepto');
        actualizarVistaPrevia();
        inConcepto.focus();
      });
    }

    // Guardado del formulario de recibo (creación o edición)
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var cli = getClienteActual();
      var anio = appState.anio;
      var errorBox = document.getElementById('rec-form-error');
      errorBox.classList.add('oculto');

      var payload = {
        tipoDocumento: (selTipoDoc && selTipoDoc.value === 'factura') ? 'factura' : 'recibo',
        numeroFactura: inNumFactura ? inNumFactura.value.trim() : '',
        numero: parseInt(inNumero.value, 10),
        fecha: inFecha.value,
        monto: Number(inMonto.value),
        concepto: inConcepto.value,
        ciudad: leerCiudadActual(),
        cancelado: chkCancelado.checked,
        fechaCancelacion: chkCancelado.checked ? (inFechaCanc.value || utils.obtenerFechaHoyISO()) : '',
        docPago: chkCancelado.checked ? inDocPago.value.trim() : ''
      };

      var esNuevo = !appState.reciboId;
      var res = esNuevo
        ? dataApi.crearRecibo(cli, anio, payload)
        : dataApi.actualizarRecibo(cli, anio, appState.reciboId, payload);

      if (!res.ok) {
        errorBox.textContent = res.error;
        errorBox.classList.remove('oculto');
        return;
      }

      // Sincronizar automáticamente con Estado de Cuenta Corriente si el usuario dejó la casilla marcada
      var syncEc = document.getElementById('rec-sync-ec').checked;
      if (syncEc) {
        dataApi.sincronizarReciboConEstadoCuenta(cli, anio, res.recibo, {
          registrarEmision: true,
          registrarCancelacion: res.recibo.cancelado
        });
      }

      appState.reciboId = res.recibo.id;
      appState.borradorRecibo = null;
      appState.modoEdicionRecibo = false;

      persistirDatos(
        { cliente: cli, anio: anio },
        esNuevo ? (utils.obtenerEtiquetaDocumento(res.recibo) + ' guardado') : 'Cambios guardados'
      );
      renderApp();
    });
  }

  /**
   * Enlaza los eventos propios de la vista recién renderizada en #contenido-central.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (void)
   */
  function enlazarEventosDeVista() {
    var usr = getUsuarioActivo();
    var cli = getClienteActual();

    // Buscador de clientes preservando posición del cursor
    var inputBuscarCli = document.getElementById('input-buscar-cliente');
    if (inputBuscarCli) {
      inputBuscarCli.addEventListener('input', function () {
        var pos = this.selectionStart;
        appState.busquedaClientes = this.value;
        renderApp();
        var nuevo = document.getElementById('input-buscar-cliente');
        if (nuevo) {
          nuevo.focus();
          try { nuevo.setSelectionRange(pos, pos); } catch (err) {}
        }
      });
    }

    // Vista previa en vivo del formulario de recibo
    enlazarVistaPreviaReciboEnVivo();

    // Filtros de la vista global "Recibos por Fecha (Todos)"
    var idsFiltros = [
      { id: 'flt-desde', key: 'fechaDesde', evt: 'change' },
      { id: 'flt-hasta', key: 'fechaHasta', evt: 'change' },
      { id: 'flt-anio', key: 'anio', evt: 'change' },
      { id: 'flt-mes', key: 'mes', evt: 'change' },
      { id: 'flt-cliente', key: 'clienteId', evt: 'change' },
      { id: 'flt-estado', key: 'estado', evt: 'change' },
      { id: 'flt-busqueda', key: 'busqueda', evt: 'input' }
    ];
    for (var i = 0; i < idsFiltros.length; i++) {
      (function (cfgF) {
        var el = document.getElementById(cfgF.id);
        if (el) {
          el.addEventListener(cfgF.evt, function () {
            var pos = (cfgF.id === 'flt-busqueda') ? this.selectionStart : null;
            appState.filtrosGlobales[cfgF.key] = this.value;
            renderApp();
            if (pos !== null) {
              var nuevoEl = document.getElementById(cfgF.id);
              if (nuevoEl) {
                nuevoEl.focus();
                try { nuevoEl.setSelectionRange(pos, pos); } catch (err) {}
              }
            }
          });
        }
      })(idsFiltros[i]);
    }

    // Formulario de configuración del recibo (firma, cuenta bancaria, titular, ciudad)
    var formCfg = document.getElementById('form-config-recibo');
    if (formCfg) {
      var inCuenta = document.getElementById('cfg-cuenta');
      var inTitular = document.getElementById('cfg-titular');
      var prevPie = document.getElementById('cfg-preview-pie');

      function actualizarPie() {
        var texto = utils.formatearPieBancario({
          cuentaBancaria: inCuenta.value,
          titularCuenta: inTitular.value
        });
        prevPie.textContent = texto || 'Aquí aparecerá su cuenta bancaria y titular al pie del recibo.';
      }
      inCuenta.addEventListener('input', actualizarPie);
      inTitular.addEventListener('input', actualizarPie);

      formCfg.addEventListener('submit', function (ev) {
        ev.preventDefault();
        usr.config.nombreFirma = document.getElementById('cfg-firma').value.trim();
        usr.config.cuentaBancaria = inCuenta.value.trim();
        usr.config.titularCuenta = inTitular.value.trim();
        usr.config.ciudadDefecto = document.getElementById('cfg-ciudad').value;
        persistirDatos({ sincronizarTodo: true }, 'Configuración guardada');
        renderApp();
      });
    }

    // Panel de Firma Digital (dibujo con mouse / panel táctil o carga de imagen)
    var canvasFirma = document.getElementById('canvas-firma-pad');
    if (canvasFirma && canvasFirma.getContext) {
      var fctx = canvasFirma.getContext('2d');
      var colorTinta = '#1e3a8a';
      var dibujando = false;
      var puntoAnterior = null;

      /**
       * Convierte coordenadas de un PointerEvent al espacio interno del canvas (600x200).
       * Parámetros:
       *   - ev (PointerEvent): Evento de puntero (mouse, panel táctil o lápiz).
       * Devuelve:
       *   - (object): { x, y } dentro de las dimensiones reales del canvas.
       */
      function obtenerPuntoCanvas(ev) {
        var rect = canvasFirma.getBoundingClientRect();
        var escalaX = canvasFirma.width / (rect.width || 1);
        var escalaY = canvasFirma.height / (rect.height || 1);
        return {
          x: (ev.clientX - rect.left) * escalaX,
          y: (ev.clientY - rect.top) * escalaY
        };
      }

      canvasFirma.addEventListener('pointerdown', function (ev) {
        if (ev.button !== undefined && ev.button !== 0 && ev.pointerType === 'mouse') {
          return;
        }
        ev.preventDefault();
        dibujando = true;
        puntoAnterior = obtenerPuntoCanvas(ev);
        if (canvasFirma.setPointerCapture) {
          try { canvasFirma.setPointerCapture(ev.pointerId); } catch (e) {}
        }
        // Dibujar un punto inicial para que incluso toques cortos queden registrados
        fctx.fillStyle = colorTinta;
        fctx.beginPath();
        fctx.arc(puntoAnterior.x, puntoAnterior.y, 1.8, 0, Math.PI * 2);
        fctx.fill();
      });

      canvasFirma.addEventListener('pointermove', function (ev) {
        if (!dibujando || !puntoAnterior) {
          return;
        }
        ev.preventDefault();
        var actual = obtenerPuntoCanvas(ev);
        fctx.strokeStyle = colorTinta;
        fctx.lineWidth = 3.4;
        fctx.lineCap = 'round';
        fctx.lineJoin = 'round';
        fctx.beginPath();
        fctx.moveTo(puntoAnterior.x, puntoAnterior.y);
        fctx.lineTo(actual.x, actual.y);
        fctx.stroke();
        puntoAnterior = actual;
      });

      function finalizarTrazo(ev) {
        if (!dibujando) { return; }
        dibujando = false;
        puntoAnterior = null;
        if (ev && canvasFirma.releasePointerCapture) {
          try { canvasFirma.releasePointerCapture(ev.pointerId); } catch (e) {}
        }
      }

      canvasFirma.addEventListener('pointerup', finalizarTrazo);
      canvasFirma.addEventListener('pointercancel', finalizarTrazo);

      // Botones de selección de color de tinta (azul o negro)
      var botonesColor = document.querySelectorAll('[data-color-firma]');
      for (var bc = 0; bc < botonesColor.length; bc++) {
        botonesColor[bc].addEventListener('click', function () {
          colorTinta = this.getAttribute('data-color-firma') || '#1e3a8a';
          for (var j = 0; j < botonesColor.length; j++) {
            botonesColor[j].classList.remove('activo');
          }
          this.classList.add('activo');
        });
      }

      // Limpiar el lienzo de dibujo
      var btnLimpiarPad = document.getElementById('btn-limpiar-firma-pad');
      if (btnLimpiarPad) {
        btnLimpiarPad.addEventListener('click', function () {
          fctx.clearRect(0, 0, canvasFirma.width, canvasFirma.height);
        });
      }

      // Guardar la firma dibujada en el perfil del usuario
      var btnGuardarPad = document.getElementById('btn-guardar-firma-pad');
      if (btnGuardarPad) {
        btnGuardarPad.addEventListener('click', function () {
          var dataUrl = utils.exportarLienzoFirmaPng(canvasFirma);
          if (!dataUrl) {
            mostrarToast('Primero dibuje su firma en el recuadro blanco.', 'aviso');
            return;
          }
          usr.config.firmaImagen = dataUrl;
          persistirDatos({ sincronizarTodo: true }, 'Firma digital guardada en todos sus recibos');
          renderApp();
        });
      }
    }

    // Cargar una imagen de firma (PNG / JPG) desde archivo
    var btnCargarFirma = document.getElementById('btn-cargar-firma');
    var inputCargarFirma = document.getElementById('input-cargar-firma');
    if (btnCargarFirma && inputCargarFirma) {
      btnCargarFirma.addEventListener('click', function () {
        inputCargarFirma.value = '';
        inputCargarFirma.click();
      });

      inputCargarFirma.addEventListener('change', function () {
        var archivo = this.files && this.files[0];
        if (!archivo) { return; }
        var chkFondo = document.getElementById('chk-quitar-fondo-firma');
        var quitarFondo = !chkFondo || chkFondo.checked;

        utils.procesarImagenFirma(archivo, { quitarFondoBlanco: quitarFondo })
          .then(function (dataUrl) {
            usr.config.firmaImagen = dataUrl;
            persistirDatos({ sincronizarTodo: true }, 'Imagen de firma cargada y guardada');
            renderApp();
          })
          .catch(function (err) {
            mostrarToast(err && err.message ? err.message : 'No se pudo cargar la imagen de firma.', 'error');
          });
      });
    }

    // Quitar la firma digital guardada
    var btnQuitarFirma = document.getElementById('btn-quitar-firma');
    if (btnQuitarFirma) {
      btnQuitarFirma.addEventListener('click', function () {
        usr.config.firmaImagen = '';
        persistirDatos({ sincronizarTodo: true }, 'Firma digital eliminada');
        renderApp();
      });
    }

    // Cambio de contraseña del usuario activo
    var formPwd = document.getElementById('form-cambiar-password');
    if (formPwd) {
      formPwd.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var actual = document.getElementById('pwd-actual').value;
        var nueva = document.getElementById('pwd-nueva').value;
        var res = dataApi.cambiarPasswordUsuario(usr, actual, nueva);
        if (!res.ok) {
          mostrarToast(res.error, 'error');
          return;
        }
        formPwd.reset();
        persistirDatos(null, 'Contraseña actualizada');
      });
    }

    // Mostrar botón de instalación PWA si el navegador lo ofreció
    var btnInstPwa = document.getElementById('btn-instalar-pwa');
    if (btnInstPwa && eventoInstalacionPwa) {
      btnInstPwa.classList.remove('oculto');
    }

    // Restaurar respaldo desde archivo .json
    var inputRestaurar = document.getElementById('input-restaurar-archivo');
    if (inputRestaurar) {
      inputRestaurar.addEventListener('change', function () {
        var file = this.files && this.files[0];
        if (!file) { return; }
        storage.leerRespaldoDesdeArchivo(file)
          .then(function (datosLeidos) {
            var validados = dataApi.validarYNormalizarEstado(datosLeidos);
            if (!validados) {
              mostrarToast('El archivo seleccionado no es un respaldo válido de Recibos Contables.', 'error');
              return;
            }
            confirmarAccion(
              'Restaurar Respaldo',
              'Se reemplazarán los datos actuales por los del archivo "' + file.name + '" (' + validados.usuarios.length + ' usuarios). ¿Desea continuar?',
              'Sí, restaurar respaldo',
              function () {
                appState.datos = validados;
                // Mantener sesión si el usuario sigue existiendo; si no, volver al login
                if (!dataApi.obtenerUsuarioPorId(appState.datos, appState.usuarioId)) {
                  appState.usuarioId = null;
                  persistirDatos({ sincronizarTodo: true }, 'Respaldo restaurado');
                  renderUsuariosRapidosLogin();
                  mostrarPantalla('login');
                  return;
                }
                appState.clienteId = null;
                appState.anio = null;
                appState.vistaAnio = 'carpeta';
                persistirDatos({ sincronizarTodo: true }, 'Respaldo restaurado correctamente');
                renderApp();
              }
            );
          })
          .catch(function (err) {
            mostrarToast(err.message || 'No se pudo leer el archivo.', 'error');
          });
      });
    }

    // Botones de acción delegados dentro de la vista central
    var botonesAccion = elContenidoCentral.querySelectorAll('[data-accion]');
    for (var b = 0; b < botonesAccion.length; b++) {
      botonesAccion[b].addEventListener('click', manejarAccionVista);
    }

    // Mantener referencia limpia
    void cli;
  }

  /**
   * Centraliza el despacho de acciones de todos los botones [data-accion] dentro
   * del área central de la aplicación.
   * Parámetros:
   *   - evento (Event): Evento click del botón.
   * Devuelve:
   *   - (void)
   */
  function manejarAccionVista(evento) {
    var boton = evento.currentTarget;
    var accion = boton.getAttribute('data-accion');
    var usr = getUsuarioActivo();
    var cli = getClienteActual();
    var anio = appState.anio;

    switch (accion) {
      case 'cambiar-vista':
        appState.modoVista = boton.getAttribute('data-vista') === 'lista' ? 'lista' : 'iconos';
        usr.config.vistaDefecto = appState.modoVista;
        persistirDatos(null, null);
        renderApp();
        break;

      case 'nuevo-cliente':
        abrirModalCliente(null);
        break;

      case 'editar-cliente': {
        var cliEd = dataApi.obtenerClientePorId(usr, boton.getAttribute('data-cliente-id'));
        if (cliEd) { abrirModalCliente(cliEd); }
        break;
      }

      case 'eliminar-cliente': {
        var cliDel = dataApi.obtenerClientePorId(usr, boton.getAttribute('data-cliente-id'));
        if (cliDel) {
          confirmarAccion(
            'Eliminar Cliente',
            '¿Seguro que desea eliminar la carpeta de "' + cliDel.nombre + '" y todos sus años/recibos? Recomendamos descargar un respaldo antes si tiene datos importantes.',
            'Eliminar cliente',
            function () {
              dataApi.eliminarCliente(usr, cliDel.id);
              if (appState.clienteId === cliDel.id) {
                appState.clienteId = null;
                appState.anio = null;
                appState.vistaAnio = 'carpeta';
              }
              persistirDatos(null, 'Cliente eliminado');
              renderApp();
            }
          );
        }
        break;
      }

      case 'abrir-cliente':
        appState.clienteId = boton.getAttribute('data-cliente-id');
        appState.anio = null;
        appState.vistaAnio = 'carpeta';
        appState.reciboId = null;
        appState.borradorRecibo = null;
        appState.modoEdicionRecibo = false;
        renderApp();
        break;

      case 'nuevo-anio':
        abrirModalNuevoAnio();
        break;

      case 'abrir-anio':
        appState.anio = boton.getAttribute('data-anio');
        appState.vistaAnio = 'carpeta';
        appState.reciboId = null;
        appState.borradorRecibo = null;
        appState.modoEdicionRecibo = false;
        renderApp();
        break;

      case 'eliminar-anio': {
        var anioDel = boton.getAttribute('data-anio');
        confirmarAccion(
          'Eliminar Carpeta ' + anioDel,
          '¿Seguro que desea eliminar la carpeta del año ' + anioDel + ' de ' + cli.nombre + ' junto con sus recibos y estado de cuenta?',
          'Eliminar año ' + anioDel,
          function () {
            dataApi.eliminarAnioCliente(cli, anioDel);
            if (appState.anio === anioDel) {
              appState.anio = null;
              appState.vistaAnio = 'carpeta';
            }
            persistirDatos(null, 'Carpeta ' + anioDel + ' eliminada');
            renderApp();
          }
        );
        break;
      }

      case 'abrir-estado-cuenta':
        appState.vistaAnio = 'estado_cuenta';
        appState.reciboId = null;
        appState.borradorRecibo = null;
        appState.modoEdicionRecibo = false;
        renderApp();
        break;

      case 'nuevo-movimiento':
        abrirModalMovimiento(null);
        break;

      case 'editar-movimiento': {
        var movId = boton.getAttribute('data-mov-id');
        var movs = (cli.anios[anio] && cli.anios[anio].movimientos) || [];
        var encontrado = movs.find(function (m) { return m.id === movId; });
        if (encontrado) { abrirModalMovimiento(encontrado); }
        break;
      }

      case 'eliminar-movimiento': {
        var movDelId = boton.getAttribute('data-mov-id');
        confirmarAccion(
          'Eliminar Movimiento',
          '¿Desea quitar este renglón del Estado de Cuenta Corriente ' + anio + '?',
          'Eliminar',
          function () {
            dataApi.eliminarMovimiento(cli, anio, movDelId);
            persistirDatos({ cliente: cli, anio: anio }, 'Movimiento eliminado');
            renderApp();
          }
        );
        break;
      }

      case 'exportar-csv-estado': {
        var calc = dataApi.calcularSaldosMovimientos((cli.anios[anio] && cli.anios[anio].movimientos) || []);
        var csv = utils.generarCsvEstadoCuenta(cli, anio, calc.filas, calc);
        var nomArchivo = 'Estado_de_Cuenta_' + utils.sanitizarNombreArchivoWindows(cli.nombre).replace(/\s+/g, '_') + '_' + anio + '.csv';
        utils.descargarArchivoTexto(csv, nomArchivo, 'text/csv;charset=utf-8');
        mostrarToast('Archivo CSV descargado (listo para Excel).', 'exito');
        break;
      }

      case 'imprimir-estado-cuenta':
        imprimirContenido(views.renderImpresionEstadoCuenta(cli, anio, usr.config));
        break;

      case 'nuevo-recibo':
        abrirNuevoRecibo(cli, anio, null);
        break;

      case 'abrir-recibo':
        appState.vistaAnio = 'recibo';
        appState.reciboId = boton.getAttribute('data-recibo-id');
        appState.borradorRecibo = null;
        appState.modoEdicionRecibo = false;
        renderApp();
        break;

      case 'editar-recibo': {
        var recEd = dataApi.obtenerReciboPorId(cli, anio, appState.reciboId);
        if (recEd) {
          appState.borradorRecibo = Object.assign({}, recEd);
          appState.modoEdicionRecibo = true;
          renderApp();
        }
        break;
      }

      case 'cancelar-edicion-recibo':
        if (appState.reciboId) {
          appState.borradorRecibo = null;
          appState.modoEdicionRecibo = false;
        } else {
          appState.vistaAnio = 'carpeta';
          appState.borradorRecibo = null;
          appState.modoEdicionRecibo = false;
        }
        renderApp();
        break;

      case 'duplicar-recibo': {
        var recOrigId = boton.getAttribute('data-recibo-id') || appState.reciboId;
        var recOrig = dataApi.obtenerReciboPorId(cli, anio, recOrigId);
        if (recOrig) {
          var dup = dataApi.prepararDuplicadoRecibo(usr, cli, anio, recOrig);
          if (!cli.anios[dup.anioDestino]) {
            cli.anios[dup.anioDestino] = { recibos: [], movimientos: [] };
          }
          abrirNuevoRecibo(cli, dup.anioDestino, dup.borrador);
          mostrarToast('Recibo duplicado para el mes siguiente. Revise y presione Guardar Recibo.', 'info');
        }
        break;
      }

      case 'modal-registrar-abono': {
        var recAb = dataApi.obtenerReciboPorId(cli, anio, appState.reciboId);
        if (recAb) { abrirModalRegistrarAbono(cli, anio, recAb, null); }
        break;
      }

      case 'editar-abono': {
        var recEdAb = dataApi.obtenerReciboPorId(cli, anio, appState.reciboId);
        var abEdId = boton.getAttribute('data-abono-id');
        if (recEdAb && Array.isArray(recEdAb.abonos)) {
          var abEnc = recEdAb.abonos.find(function (a) { return a.id === abEdId; });
          if (abEnc) { abrirModalRegistrarAbono(cli, anio, recEdAb, abEnc); }
        }
        break;
      }

      case 'eliminar-abono': {
        var recDelAb = dataApi.obtenerReciboPorId(cli, anio, appState.reciboId);
        var abDelId = boton.getAttribute('data-abono-id');
        if (recDelAb && abDelId) {
          confirmarAccion(
            'Eliminar Abono',
            '¿Desea eliminar este abono del Recibo #' + utils.formatearNumeroRecibo(recDelAb.numero) + '? También se quitará su renglón vinculado en el Estado de Cuenta.',
            'Eliminar abono',
            function () {
              dataApi.eliminarAbonoRecibo(cli, anio, recDelAb.id, abDelId);
              persistirDatos({ cliente: cli, anio: anio }, 'Abono eliminado en recibo y Estado de Cuenta');
              renderApp();
            }
          );
        }
        break;
      }

      case 'modal-cancelar-recibo': {
        var recCanc = dataApi.obtenerReciboPorId(cli, anio, appState.reciboId);
        if (recCanc) { abrirModalCancelarRecibo(cli, anio, recCanc, false); }
        break;
      }

      case 'revertir-cancelacion': {
        var recRev = dataApi.obtenerReciboPorId(cli, anio, appState.reciboId);
        if (recRev) {
          confirmarAccion(
            'Revertir Pagos y volver a Pendiente',
            'Se quitarán todos los abonos/pagos del Recibo #' + utils.formatearNumeroRecibo(recRev.numero) + ' y también sus renglones vinculados en el Estado de Cuenta. ¿Continuar?',
            'Sí, marcar Pendiente',
            function () {
              dataApi.revertirCancelacionRecibo(cli, anio, recRev.id, true);
              persistirDatos({ cliente: cli, anio: anio }, 'Recibo marcado como Pendiente');
              renderApp();
            }
          );
        }
        break;
      }

      case 'registrar-recibo-en-ec': {
        var recSync = dataApi.obtenerReciboPorId(cli, anio, appState.reciboId);
        if (recSync) {
          var tienePagos = (Array.isArray(recSync.abonos) && recSync.abonos.length > 0) || recSync.cancelado;
          dataApi.sincronizarReciboConEstadoCuenta(cli, anio, recSync, {
            registrarEmision: true,
            registrarCancelacion: tienePagos
          });
          persistirDatos({ cliente: cli, anio: anio }, 'Sincronizado con Estado de Cuenta ' + anio);
          renderApp();
        }
        break;
      }

      case 'eliminar-recibo': {
        var recDel = dataApi.obtenerReciboPorId(cli, anio, appState.reciboId);
        if (recDel) {
          confirmarAccion(
            'Eliminar Recibo #' + utils.formatearNumeroRecibo(recDel.numero),
            '¿Seguro que desea eliminar este recibo? También se quitarán sus renglones vinculados en el Estado de Cuenta ' + anio + '.',
            'Eliminar recibo',
            function () {
              dataApi.eliminarRecibo(cli, anio, recDel.id, true);
              appState.vistaAnio = 'carpeta';
              appState.reciboId = null;
              persistirDatos({ cliente: cli, anio: anio }, 'Recibo eliminado');
              renderApp();
            }
          );
        }
        break;
      }

      case 'imprimir-recibo': {
        var recImp = dataApi.obtenerReciboPorId(cli, anio, appState.reciboId);
        if (recImp) {
          imprimirContenido(views.renderHojaReciboHtml(recImp, cli, usr.config, 'print'));
        }
        break;
      }

      case 'descargar-recibo-png': {
        var recPng = dataApi.obtenerReciboPorId(cli, anio, appState.reciboId);
        if (recPng) {
          var nomPng = utils.dibujarReciboEnCanvasYDescargar(recPng, cli, usr.config);
          mostrarToast('Imagen descargada: ' + nomPng + ' (lista para enviar por WhatsApp).', 'exito');
        }
        break;
      }

      case 'compartir-recibo-png': {
        var recComp = dataApi.obtenerReciboPorId(cli, anio, appState.reciboId);
        if (recComp) {
          utils.dibujarReciboEnCanvasYDescargar(recComp, cli, usr.config, { compartirSiSoporta: true });
          mostrarToast('Preparando comprobante para compartir...', 'info');
        }
        break;
      }

      case 'compartir-datos-onedrive': {
        var textoJson = JSON.stringify(appState.datos, null, 2);
        var blobDatos = new Blob([textoJson], { type: 'application/json;charset=utf-8' });
        utils.compartirODescargarArchivo(
          blobDatos,
          'datos_recibos.json',
          'datos_recibos.json - Recibos Contables',
          'Guarde este archivo en OneDrive > Laptop > Recibos para sincronizar con la PC.'
        ).then(function (modo) {
          if (modo === 'compartido') {
            mostrarToast('Archivo datos_recibos.json enviado. Elija OneDrive > Laptop > Recibos.', 'exito');
          } else if (modo === 'descargado') {
            mostrarToast('Archivo datos_recibos.json descargado. Súbalo a su carpeta Recibos en OneDrive.', 'exito');
          }
        });
        break;
      }

      case 'instalar-pwa': {
        if (eventoInstalacionPwa) {
          eventoInstalacionPwa.prompt();
          eventoInstalacionPwa.userChoice.then(function (res) {
            if (res && res.outcome === 'accepted') {
              mostrarToast('¡Aplicación instalada en tu pantalla de inicio!', 'exito');
            }
            eventoInstalacionPwa = null;
            var btnInst = document.getElementById('btn-instalar-pwa');
            if (btnInst) { btnInst.classList.add('oculto'); }
          });
        }
        break;
      }

      case 'github-conectar': {
        if (!ghSync) { break; }
        var inTok = document.getElementById('gh-token');
        var inRepo = document.getElementById('gh-repo');
        var tokenVal = inTok ? inTok.value.trim() : '';
        if (!tokenVal) {
          mostrarToast('Pegue su Token de GitHub antes de conectar.', 'aviso');
          break;
        }
        var repoStr = (inRepo ? inRepo.value.trim() : '') || (ghSync.DEFAULTS.owner + '/' + ghSync.DEFAULTS.repo);
        var partesRepo = repoStr.split('/');
        ghSync.guardarConfig({
          token: tokenVal,
          owner: partesRepo[0] || ghSync.DEFAULTS.owner,
          repo: partesRepo[1] || ghSync.DEFAULTS.repo,
          ruta: ghSync.DEFAULTS.ruta,
          branch: ghSync.DEFAULTS.branch
        });
        mostrarToast('Conectando con GitHub y descargando datos...', 'info');
        ghSync.leerDatos()
          .then(function (datosGh) {
            var val = datosGh ? dataApi.validarYNormalizarEstado(datosGh) : null;
            if (val) {
              appState.datos = val;
              storage.guardarDatosCompletos(val, null);
            }
            actualizarIndicadorCarpetaUI();
            renderUsuariosRapidosLogin();
            renderApp();
            mostrarToast('☁️ ¡GitHub conectado! Todos tus datos están sincronizados.', 'exito');
          })
          .catch(function (err) {
            ghSync.desconectar();
            mostrarToast(err && err.message ? err.message : 'No se pudo conectar con GitHub.', 'error');
          });
        break;
      }

      case 'github-bajar': {
        if (!ghSync) { break; }
        mostrarToast('Descargando últimos cambios desde GitHub...', 'info');
        ghSync.leerDatos()
          .then(function (datosGh) {
            var val = datosGh ? dataApi.validarYNormalizarEstado(datosGh) : null;
            if (!val) {
              mostrarToast('No se encontró datos_recibos.json en el repositorio.', 'aviso');
              return;
            }
            appState.datos = val;
            storage.guardarDatosCompletos(val, null);
            renderUsuariosRapidosLogin();
            renderApp();
            mostrarToast('☁️ Datos actualizados desde GitHub.', 'exito');
          })
          .catch(function (err) {
            mostrarToast(err && err.message ? err.message : 'Error al leer desde GitHub.', 'error');
          });
        break;
      }

      case 'github-subir': {
        if (!ghSync) { break; }
        mostrarToast('Subiendo datos actuales a GitHub...', 'info');
        ghSync.guardarDatos(appState.datos).then(function (resGh) {
          if (resGh && resGh.ok) {
            mostrarToast('☁️ Datos guardados en GitHub correctamente.', 'exito');
          } else {
            mostrarToast((resGh && resGh.error) || 'No se pudo subir a GitHub.', 'error');
          }
        });
        break;
      }

      case 'github-desconectar': {
        if (!ghSync) { break; }
        ghSync.desconectar();
        actualizarIndicadorCarpetaUI();
        renderApp();
        mostrarToast('GitHub desconectado en este dispositivo.', 'aviso');
        break;
      }

      case 'abrir-recibo-global':
        appState.seccion = 'clientes';
        appState.clienteId = boton.getAttribute('data-cliente-id');
        appState.anio = boton.getAttribute('data-anio');
        appState.vistaAnio = 'recibo';
        appState.reciboId = boton.getAttribute('data-recibo-id');
        appState.borradorRecibo = null;
        appState.modoEdicionRecibo = false;
        renderApp();
        break;

      case 'cancelar-recibo-global': {
        var cliG = dataApi.obtenerClientePorId(usr, boton.getAttribute('data-cliente-id'));
        var anioG = boton.getAttribute('data-anio');
        var recG = cliG ? dataApi.obtenerReciboPorId(cliG, anioG, boton.getAttribute('data-recibo-id')) : null;
        if (cliG && recG) {
          abrirModalCancelarRecibo(cliG, anioG, recG, true);
        }
        break;
      }

      case 'limpiar-filtros-globales':
        appState.filtrosGlobales = {
          fechaDesde: '', fechaHasta: '', anio: '', mes: '',
          clienteId: '', estado: 'todos', busqueda: ''
        };
        renderApp();
        break;

      case 'imprimir-globales':
        imprimirContenido(views.renderImpresionGlobales(usr, appState.filtrosGlobales));
        break;

      case 'exportar-csv-globales': {
        var rep = dataApi.obtenerRecibosGlobalesFiltrados(usr, appState.filtrosGlobales);
        var csvG = utils.generarCsvRecibosGlobales(usr.nombre, rep.items, rep);
        utils.descargarArchivoTexto(csvG, 'Recibos_Globales_' + utils.obtenerFechaHoyISO() + '.csv', 'text/csv;charset=utf-8');
        mostrarToast('Reporte CSV descargado.', 'exito');
        break;
      }

      case 'elegir-carpeta':
        manejarEleccionCarpeta();
        break;

      case 'reconectar-carpeta':
        manejarReconexionCarpeta();
        break;

      case 'desvincular-carpeta':
        storage.desvincularCarpeta().then(function () {
          appState.estadoAlmacenamiento.modo = 'local';
          appState.estadoAlmacenamiento.conectada = false;
          appState.estadoAlmacenamiento.requierePermiso = false;
          appState.estadoAlmacenamiento.nombreCarpeta = null;
          actualizarIndicadorCarpetaUI();
          mostrarToast('Ahora está trabajando en Modo local (navegador).', 'aviso');
          renderApp();
        });
        break;

      case 'descargar-respaldo': {
        var archivo = storage.exportarRespaldo(appState.datos);
        mostrarToast('Respaldo descargado: ' + archivo, 'exito');
        break;
      }

      case 'restaurar-respaldo': {
        var inputArch = document.getElementById('input-restaurar-archivo');
        if (inputArch) { inputArch.click(); }
        break;
      }
    }
  }

  /**
   * Vincula los eventos fijos del documento (asistente inicial, login, barra superior
   * y panel izquierdo). Se llama una sola vez al arrancar la app.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (void)
   */
  function enlazarEventosGlobales() {
    // Asistente inicial de carpeta
    document.getElementById('btn-asistente-elegir-carpeta').addEventListener('click', function () {
      manejarEleccionCarpeta();
    });

    document.getElementById('btn-asistente-modo-local').addEventListener('click', function () {
      storage.activarModoLocal();
      appState.estadoAlmacenamiento.modo = 'local';
      appState.estadoAlmacenamiento.primeraVez = false;
      persistirDatos(null, 'Guardando en este navegador (Modo local)');
      actualizarIndicadorCarpetaUI();
      renderUsuariosRapidosLogin();
      mostrarPantalla('login');
    });

    // Mostrar u ocultar contraseña en login
    document.getElementById('btn-toggle-password').addEventListener('click', function () {
      var input = document.getElementById('login-password');
      var mostrar = input.type === 'password';
      input.type = mostrar ? 'text' : 'password';
      this.textContent = mostrar ? '🙈 Ocultar' : '👁 Mostrar';
    });

    // Envío del formulario de inicio de sesión
    document.getElementById('form-login').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var usuarioTxt = document.getElementById('login-usuario').value;
      var passTxt = document.getElementById('login-password').value;
      var errEl = document.getElementById('login-error');

      var encontrado = dataApi.autenticarUsuario(appState.datos, usuarioTxt, passTxt);
      if (!encontrado) {
        errEl.textContent = 'Usuario o contraseña incorrectos. Revise e intente de nuevo.';
        errEl.classList.remove('oculto');
        return;
      }

      errEl.classList.add('oculto');
      document.getElementById('login-password').value = '';
      appState.usuarioId = encontrado.id;
      appState.seccion = 'clientes';
      appState.clienteId = null;
      appState.anio = null;
      appState.vistaAnio = 'carpeta';
      appState.reciboId = null;
      appState.borradorRecibo = null;
      appState.modoEdicionRecibo = false;
      appState.modoVista = (encontrado.config && encontrado.config.vistaDefecto) || 'iconos';

      mostrarPantalla('app');
      renderApp();
    });

    document.getElementById('btn-abrir-crear-usuario').addEventListener('click', abrirModalCrearUsuario);

    // Barra superior
    elBtnAtras.addEventListener('click', navegarAtras);

    elMigasPan.addEventListener('click', function (ev) {
      var btn = ev.target.closest('button[data-miga]');
      if (!btn || btn.classList.contains('actual')) { return; }
      navegarAMiga(btn.getAttribute('data-miga'));
    });

    elChipCarpeta.addEventListener('click', function () {
      if (appState.estadoAlmacenamiento.requierePermiso) {
        manejarReconexionCarpeta();
      } else {
        manejarEleccionCarpeta();
      }
    });

    document.getElementById('btn-tamano-texto').addEventListener('click', function () {
      var usr = getUsuarioActivo();
      if (!usr) { return; }
      usr.config.textoGrande = !usr.config.textoGrande;
      persistirDatos(null, null);
      renderApp();
    });

    document.getElementById('btn-cerrar-sesion').addEventListener('click', function () {
      appState.usuarioId = null;
      appState.clienteId = null;
      appState.anio = null;
      appState.vistaAnio = 'carpeta';
      appState.reciboId = null;
      appState.borradorRecibo = null;
      appState.modoEdicionRecibo = false;
      document.body.classList.remove('texto-grande');
      renderUsuariosRapidosLogin();
      actualizarIndicadorCarpetaUI();
      mostrarPantalla('login');
    });

    // Panel izquierdo: accesos rápidos
    var botonesMenu = document.querySelectorAll('.item-menu[data-seccion]');
    for (var i = 0; i < botonesMenu.length; i++) {
      botonesMenu[i].addEventListener('click', function () {
        appState.seccion = this.getAttribute('data-seccion');
        if (appState.seccion !== 'clientes') {
          appState.clienteId = null;
          appState.anio = null;
          appState.vistaAnio = 'carpeta';
          appState.reciboId = null;
          appState.borradorRecibo = null;
          appState.modoEdicionRecibo = false;
        }
        renderApp();
      });
    }

    // Cerrar modal con clic en el fondo oscuro o con la tecla Escape
    elModalRoot.addEventListener('click', function (ev) {
      if (ev.target === elModalRoot) {
        cerrarModal();
      }
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !elModalRoot.classList.contains('oculto')) {
        cerrarModal();
      }
    });
  }

  /**
   * Punto de entrada principal al cargar la página.
   * Carga datos locales, inspecciona la carpeta vinculada en IndexedDB y decide
   * si mostrar el asistente inicial o la pantalla de inicio de sesión.
   * Parámetros: ninguno.
   * Devuelve:
   *   - (Promise<void>)
   */
  function inicializarAplicacion() {
    elPantallaCarpeta = document.getElementById('pantalla-carpeta');
    elPantallaLogin = document.getElementById('pantalla-login');
    elAppPrincipal = document.getElementById('app-principal');
    elModalRoot = document.getElementById('modal-root');
    elToastRoot = document.getElementById('toast-root');
    elAreaImpresion = document.getElementById('area-impresion');
    elContenidoCentral = document.getElementById('contenido-central');
    elMigasPan = document.getElementById('migas-pan');
    elBtnAtras = document.getElementById('btn-atras');
    elChipCarpeta = document.getElementById('btn-estado-carpeta');
    elResumenLateral = document.getElementById('resumen-usuario-lateral');

    enlazarEventosGlobales();

    return Promise.all([
      storage.cargarDatosLocales(),
      storage.obtenerEstadoInicialCarpeta()
    ]).then(function (resultados) {
      var datosLocales = resultados[0];
      var estadoCarpeta = resultados[1];

      appState.estadoAlmacenamiento = estadoCarpeta;

      // Validar datos locales o sembrar los datos de ejemplo iniciales
      var validados = datosLocales ? dataApi.validarYNormalizarEstado(datosLocales) : null;
      appState.datos = validados || dataApi.crearEstadoInicial();

      // Si la carpeta ya tenía permiso activo, leer la versión más reciente desde disco
      var promesaSinc = Promise.resolve();
      if (estadoCarpeta.conectada && estadoCarpeta.handle) {
        promesaSinc = storage.leerDatosDesdeCarpeta(estadoCarpeta.handle)
          .then(function (datosDisco) {
            var valDisco = datosDisco ? dataApi.validarYNormalizarEstado(datosDisco) : null;
            if (valDisco) {
              appState.datos = valDisco;
            }
          })
          .catch(function () {});
      }

      // Si GitHub Privado está conectado (en teléfono o PC), sincronizar si la nube tiene versión más reciente
      if (ghSync && ghSync.obtenerEstado().conectado) {
        promesaSinc = promesaSinc.then(function () {
          return ghSync.leerDatos()
            .then(function (datosGh) {
              var valGh = datosGh ? dataApi.validarYNormalizarEstado(datosGh) : null;
              if (!valGh) { return; }
              var fechaLocal = (appState.datos && appState.datos.actualizadoEn) || '';
              var fechaGh = valGh.actualizadoEn || '';
              if (!estadoCarpeta.conectada || fechaGh >= fechaLocal) {
                appState.datos = valGh;
                storage.guardarDatosCompletos(valGh, null);
              }
            })
            .catch(function () {});
        });
      }

      return promesaSinc.then(function () {
        // Registrar Service Worker PWA (para instalar y trabajar sin internet en teléfono/PC)
        if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
          navigator.serviceWorker.register('./sw.js').catch(function () {});
        }

        // Capturar evento de instalación PWA en Android Chrome / Edge
        window.addEventListener('beforeinstallprompt', function (ev) {
          ev.preventDefault();
          eventoInstalacionPwa = ev;
          var btnInst = document.getElementById('btn-instalar-pwa');
          if (btnInst) {
            btnInst.classList.remove('oculto');
          }
        });

        // Mostrar aviso amigable si File System Access API no está disponible (ej. teléfono móvil)
        if (!estadoCarpeta.soportaFSA) {
          var esMovil = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
          var aviso = document.getElementById('aviso-fsa-asistente');
          var btnElegir = document.getElementById('btn-asistente-elegir-carpeta');
          if (aviso) {
            aviso.innerHTML = esMovil
              ? '<strong>Modo Teléfono (PWA):</strong> Tus datos se guardan automáticamente en este teléfono y funcionan incluso sin internet. Puedes cargar o enviar <code>datos_recibos.json</code> desde/hacia <strong>OneDrive</strong> en <strong>⚙️ Configuración</strong>.'
              : '<strong>Nota:</strong> Para elegir una carpeta real de Windows, abra la aplicación ejecutando <code>Iniciar-Recibos.bat</code> en <strong>Microsoft Edge</strong> o <strong>Google Chrome</strong>. Mientras tanto, puede continuar en <strong>Modo Local</strong>.';
            aviso.classList.remove('oculto');
          }
          if (btnElegir) {
            btnElegir.disabled = true;
            if (esMovil) {
              btnElegir.classList.add('oculto');
            }
          }
        }

        // Registrar vigilancia automática de cambios externos en OneDrive (cada 10s y al volver a la ventana)
        var bannerSync = document.getElementById('banner-sync-onedrive');
        var btnRecargarSync = document.getElementById('btn-recargar-onedrive');
        var btnOcultarSync = document.getElementById('btn-ocultar-banner-onedrive');

        function comprobarCambiosExternos() {
          if (document.visibilityState === 'hidden') {
            return;
          }
          if (!appState.estadoAlmacenamiento || !appState.estadoAlmacenamiento.conectada) {
            return;
          }
          storage.verificarCambiosExternosCarpeta().then(function (res) {
            if (res && res.hayCambios && bannerSync) {
              bannerSync.classList.remove('oculto');
            }
          });
        }

        if (btnOcultarSync && bannerSync) {
          btnOcultarSync.addEventListener('click', function () {
            bannerSync.classList.add('oculto');
          });
        }

        if (btnRecargarSync && bannerSync) {
          btnRecargarSync.addEventListener('click', function () {
            storage.recargarDesdeCarpetaActiva()
              .then(function (datosNuevos) {
                var val = datosNuevos ? dataApi.validarYNormalizarEstado(datosNuevos) : null;
                if (!val) {
                  mostrarToast('No se pudieron leer los datos actualizados de la carpeta.', 'error');
                  return;
                }
                appState.datos = val;
                bannerSync.classList.add('oculto');
                // Actualizar respaldo local sin sobrescribir la carpeta de nuevo
                try {
                  localStorage.setItem('recibos_contables_gt_backup_v1', JSON.stringify(val));
                } catch (e) {}
                renderUsuariosRapidosLogin();
                renderApp();
                mostrarToast('Datos actualizados desde OneDrive correctamente.', 'exito');
              })
              .catch(function () {
                mostrarToast('No se pudo recargar desde la carpeta. Pruebe presionar F5.', 'error');
              });
          });
        }

        setInterval(comprobarCambiosExternos, 10000);
        window.addEventListener('focus', comprobarCambiosExternos);
        document.addEventListener('visibilitychange', function () {
          if (document.visibilityState === 'visible') {
            comprobarCambiosExternos();
          }
        });

        actualizarIndicadorCarpetaUI();
        renderUsuariosRapidosLogin();

        if (estadoCarpeta.primeraVez) {
          mostrarPantalla('carpeta');
        } else {
          mostrarPantalla('login');
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', inicializarAplicacion);
})();
