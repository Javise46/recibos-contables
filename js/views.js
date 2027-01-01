/*
 * ============================================================================
 * Archivo: recibos-contables/js/views.js
 * Propósito: Genera el HTML de todas las pantallas internas del explorador
 *            (Mis Clientes, Carpetas por Año, Contenido de Año, Estado de
 *            Cuenta Corriente estilo Excel, Vista/Edición de Recibo con vista
 *            previa exacta en vivo, Recibos por Fecha globales y Configuración),
 *            así como los íconos SVG estilo Windows y el formato de impresión.
 * Conexiones:
 *   - Depende de: window.RecibosUtils y window.RecibosData.
 *   - Consumido por: js/app.js a través de window.RecibosViews.
 * ============================================================================
 */
(function (globalScope) {
  'use strict';

  var utils = globalScope.RecibosUtils;
  var dataApi = globalScope.RecibosData;

  /**
   * Devuelve el SVG de una carpeta amarilla estilo Explorador de Windows.
   * Parámetros:
   *   - ancho (number, opcional): Ancho en píxeles (por defecto 78).
   * Devuelve:
   *   - (string): Markup SVG seguro.
   */
  function svgCarpetaAmarilla(ancho) {
    var w = ancho || 78;
    var h = Math.round(w * 0.8);
    return (
      '<svg viewBox="0 0 64 52" width="' + w + '" height="' + h + '" aria-hidden="true">' +
        '<path d="M4 10C4 6.7 6.7 4 10 4H24L29 10H54C57.3 10 60 12.7 60 16V42C60 45.3 57.3 48 54 48H10C6.7 48 4 45.3 4 42V10Z" fill="#E0A106"/>' +
        '<path d="M4 18C4 15.8 5.8 14 8 14H56C58.2 14 60 15.8 60 18V42C60 45.3 57.3 48 54 48H10C6.7 48 4 45.3 4 42V18Z" fill="#F7C948"/>' +
        '<path d="M4 18H60V21H4Z" fill="#FDE68A"/>' +
      '</svg>'
    );
  }

  /**
   * Devuelve el SVG de una hoja de cálculo verde para el Estado de Cuenta Corriente.
   * Parámetros:
   *   - ancho (number, opcional): Ancho en píxeles (por defecto 70).
   * Devuelve:
   *   - (string): Markup SVG seguro.
   */
  function svgHojaExcel(ancho) {
    var w = ancho || 70;
    return (
      '<svg viewBox="0 0 56 64" width="' + w + '" height="' + w + '" aria-hidden="true">' +
        '<path d="M8 4H36L48 16V56C48 58.2 46.2 60 44 60H8C5.8 60 4 58.2 4 56V8C4 5.8 5.8 4 8 4Z" fill="#15803D"/>' +
        '<path d="M36 4V16H48Z" fill="#86EFAC"/>' +
        '<rect x="11" y="24" width="30" height="26" rx="2" fill="#FFFFFF"/>' +
        '<line x1="11" y1="32" x2="41" y2="32" stroke="#15803D" stroke-width="2"/>' +
        '<line x1="11" y1="41" x2="41" y2="41" stroke="#15803D" stroke-width="2"/>' +
        '<line x1="21" y1="24" x2="21" y2="50" stroke="#15803D" stroke-width="2"/>' +
        '<line x1="31" y1="24" x2="31" y2="50" stroke="#15803D" stroke-width="2"/>' +
      '</svg>'
    );
  }

  /**
   * Devuelve el SVG de un archivo de recibo contable (verde si cancelado, azul/ámbar si pendiente).
   * Parámetros:
   *   - cancelado (boolean): Estado de pago del recibo.
   *   - ancho (number, opcional): Ancho en píxeles (por defecto 66).
   * Devuelve:
   *   - (string): Markup SVG seguro.
   */
  function svgRecibo(cancelado, ancho) {
    var w = ancho || 66;
    var colorBorde = cancelado ? '#15803D' : '#1D4ED8';
    var colorCinta = cancelado ? '#DCFCE7' : '#DBEAFE';
    return (
      '<svg viewBox="0 0 56 64" width="' + w + '" height="' + w + '" aria-hidden="true">' +
        '<path d="M8 4H36L48 16V56C48 58.2 46.2 60 44 60H8C5.8 60 4 58.2 4 56V8C4 5.8 5.8 4 8 4Z" fill="#FFFFFF" stroke="' + colorBorde + '" stroke-width="3"/>' +
        '<path d="M36 4V16H48Z" fill="' + colorBorde + '"/>' +
        '<rect x="11" y="18" width="30" height="8" rx="2" fill="' + colorCinta + '"/>' +
        '<line x1="12" y1="33" x2="40" y2="33" stroke="#64748B" stroke-width="2.5" stroke-linecap="round"/>' +
        '<line x1="12" y1="41" x2="36" y2="41" stroke="#64748B" stroke-width="2.5" stroke-linecap="round"/>' +
        '<line x1="12" y1="49" x2="30" y2="49" stroke="' + colorBorde + '" stroke-width="3" stroke-linecap="round"/>' +
      '</svg>'
    );
  }

  /**
   * Genera el bloque conmutador entre "Íconos Grandes" y "Lista".
   * Parámetros:
   *   - modoVista (string): 'iconos' o 'lista'.
   * Devuelve:
   *   - (string): HTML de los botones de conmutación.
   */
  function renderConmutadorVista(modoVista) {
    return (
      '<div class="conmutador-vista" role="group" aria-label="Cambiar modo de vista">' +
        '<button type="button" data-accion="cambiar-vista" data-vista="iconos" class="' + (modoVista === 'iconos' ? 'activo' : '') + '">⊞ Íconos Grandes</button>' +
        '<button type="button" data-accion="cambiar-vista" data-vista="lista" class="' + (modoVista === 'lista' ? 'activo' : '') + '">☰ Lista</button>' +
      '</div>'
    );
  }

  /**
   * Genera la hoja visual exacta de un recibo (reutilizada en pantalla, en la
   * vista previa en vivo al editar y en el área de impresión PDF).
   * Parámetros:
   *   - recibo (object): Datos del recibo.
   *   - cliente (object): Cliente al que pertenece el recibo.
   *   - configUsuario (object): Configuración de firma y cuenta bancaria del usuario.
   *   - idPrefijo (string, opcional): Prefijo para IDs de actualización en vivo.
   * Devuelve:
   *   - (string): HTML de .hoja-recibo.
   */
  function renderHojaReciboHtml(recibo, cliente, configUsuario, idPrefijo) {
    var p = idPrefijo ? (idPrefijo + '-') : '';
    var numFmt = utils.formatearNumeroRecibo(recibo.numero);
    var montoFmt = utils.formatearQuetzales(recibo.monto);
    var letras = utils.numeroALetrasQuetzales(recibo.monto);
    var lineaCliente = utils.formatearLineaCliente(cliente);
    var ciudad = String(recibo.ciudad || (configUsuario && configUsuario.ciudadDefecto) || 'Villa Nueva').trim();
    var fechaLarga = utils.formatearFechaLarga(recibo.fecha);
    var nombreFirma = (configUsuario && configUsuario.nombreFirma) ? configUsuario.nombreFirma : '';
    var firmaImagen = (configUsuario && typeof configUsuario.firmaImagen === 'string' && configUsuario.firmaImagen.indexOf('data:image/') === 0)
      ? configUsuario.firmaImagen
      : '';
    var pie = utils.formatearPieBancario(configUsuario);
    var resumenPago = utils.calcularResumenPagoRecibo(recibo);
    var textoCanc = utils.formatearTextoCancelacion(recibo);
    var detalleAbonos = utils.formatearDetalleAbonos(recibo);

    var htmlEstado = '';
    if (resumenPago.estado === 'cancelado') {
      htmlEstado = '<span class="sello-cancelado">' + utils.escaparHtml(textoCanc) + '</span>' +
        (resumenPago.abonos.length > 1 && detalleAbonos
          ? '<div class="detalle-abonos-recibo">Pagos: ' + utils.escaparHtml(detalleAbonos) + '</div>'
          : '');
    } else if (resumenPago.estado === 'parcial') {
      htmlEstado = '<span class="sello-parcial">' + utils.escaparHtml(textoCanc) + '</span>' +
        (detalleAbonos
          ? '<div class="detalle-abonos-recibo">Abonos: ' + utils.escaparHtml(detalleAbonos) + '</div>'
          : '');
    } else {
      htmlEstado = '<span class="sello-pendiente">Estado: PENDIENTE DE PAGO</span>';
    }

    var esFactura = utils.esDocumentoFactura(recibo);
    var numFmt = utils.formatearNumeroRecibo(recibo.numero);
    var tituloDoc = esFactura ? 'FACTURA' : 'RECIBO';
    var numVisible = esFactura ? (String(recibo.numeroFactura || '').trim() || numFmt) : numFmt;

    return (
      '<article class="hoja-recibo" aria-label="' + utils.escaparHtml(utils.obtenerEtiquetaDocumento(recibo)) + '">' +
        '<div class="recibo-encabezado">' +
          '<div>' +
            '<h2 class="recibo-titulo" id="' + p + 'vista-titulo">' + utils.escaparHtml(tituloDoc) + '</h2>' +
            '<div class="recibo-numero" id="' + p + 'vista-numero">No. ' + utils.escaparHtml(numVisible) + '</div>' +
          '</div>' +
          '<div class="recibo-valor-box">' +
            '<span class="valor-etiqueta">Valor por:</span>' +
            '<span class="valor-monto" id="' + p + 'vista-monto">' + utils.escaparHtml(montoFmt) + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="recibo-fila">' +
          '<span class="recibo-etiqueta">Recibí de:</span>' +
          '<div class="recibo-linea" id="' + p + 'vista-cliente">' + utils.escaparHtml(lineaCliente) + '</div>' +
        '</div>' +

        '<div class="recibo-fila">' +
          '<span class="recibo-etiqueta">La cantidad de:</span>' +
          '<div class="recibo-linea" id="' + p + 'vista-letras">' + utils.escaparHtml(letras) + '</div>' +
        '</div>' +

        '<div class="recibo-fila">' +
          '<span class="recibo-etiqueta">Por concepto de:</span>' +
          '<div class="recibo-linea" id="' + p + 'vista-concepto">' + utils.escaparHtml(recibo.concepto || '') + '</div>' +
        '</div>' +

        '<div class="recibo-estado-centro" id="' + p + 'vista-estado">' +
          htmlEstado +
        '</div>' +

        '<div class="recibo-lugar-fecha">' +
          '<strong>Lugar y fecha:</strong> <span id="' + p + 'vista-lugar-fecha">' + utils.escaparHtml(ciudad + ', ' + fechaLarga + '.') + '</span>' +
        '</div>' +

        '<div class="recibo-firma-wrap">' +
          '<div class="recibo-firma-bloque">' +
            (firmaImagen
              ? '<div class="recibo-firma-zona"><img class="recibo-firma-img" src="' + utils.escaparHtml(firmaImagen) + '" alt="Firma guardada"></div>'
              : '') +
            '<div class="recibo-firma-linea">f)</div>' +
            '<div class="recibo-firma-leyenda">Nombre y Firma</div>' +
            (nombreFirma ? '<div class="recibo-firma-nombre">' + utils.escaparHtml(nombreFirma) + '</div>' : '') +
          '</div>' +
        '</div>' +

        (pie ? '<div class="recibo-pie">' + utils.escaparHtml(pie) + '</div>' : '') +
      '</article>'
    );
  }

  /**
   * Renderiza Nivel 1: carpeta principal "Mis Clientes" con buscador por nombre o NIT,
   * botón "+ Nuevo Cliente" y alternancia entre Íconos Grandes y Lista.
   * Parámetros:
   *   - usuario (object): Usuario activo.
   *   - appState (object): Estado de UI (busquedaClientes, modoVista).
   * Devuelve:
   *   - (string): HTML de la vista de clientes.
   */
  function renderVistaClientes(usuario, appState) {
    var termino = String(appState.busquedaClientes || '').trim().toLowerCase();
    var listaOriginal = Array.isArray(usuario.clientes) ? usuario.clientes.slice() : [];
    listaOriginal.sort(function (a, b) {
      return a.nombre.localeCompare(b.nombre, 'es');
    });

    var filtrados = listaOriginal.filter(function (cli) {
      if (!termino) { return true; }
      return (
        cli.nombre.toLowerCase().indexOf(termino) !== -1 ||
        String(cli.nit || '').toLowerCase().indexOf(termino) !== -1
      );
    });

    var htmlCuerpo = '';
    if (filtrados.length === 0) {
      htmlCuerpo = (
        '<div class="estado-vacio">' +
          '<div class="icono-vacio">📁</div>' +
          '<h3>' + (termino ? 'No se encontraron clientes con esa búsqueda' : 'Aún no tiene clientes registrados') + '</h3>' +
          '<p>' + (termino ? 'Pruebe con otro nombre o número de NIT, o limpie el buscador.' : 'Presione el botón "+ Nuevo Cliente" para crear su primera carpeta.') + '</p>' +
        '</div>'
      );
    } else if (appState.modoVista === 'iconos') {
      var tarjetas = filtrados.map(function (cli) {
        var anios = Object.keys(cli.anios || {});
        var pendientes = 0;
        var totalRecs = 0;
        for (var i = 0; i < anios.length; i++) {
          var recs = (cli.anios[anios[i]] && cli.anios[anios[i]].recibos) || [];
          totalRecs += recs.length;
          for (var r = 0; r < recs.length; r++) {
            if (!recs[r].cancelado) { pendientes += 1; }
          }
        }
        var etiquetaNit = cli.nit ? ('NIT ' + cli.nit) : 'Sin NIT';
        var insigniaPend = pendientes > 0
          ? '<span class="insignia insignia-pendiente">' + pendientes + ' pendiente' + (pendientes === 1 ? '' : 's') + '</span>'
          : (totalRecs > 0 ? '<span class="insignia insignia-cancelado">Al día</span>' : '');

        return (
          '<div class="tarjeta-elemento">' +
            '<button type="button" class="area-click-elemento" data-accion="abrir-cliente" data-cliente-id="' + utils.escaparHtml(cli.id) + '">' +
              '<div class="icono-grande-svg">' + svgCarpetaAmarilla(82) + '</div>' +
              '<div class="titulo-elemento">' + utils.escaparHtml(cli.nombre) + ' - ' + utils.escaparHtml(etiquetaNit) + '</div>' +
              '<div class="meta-elemento">' + anios.length + ' año' + (anios.length === 1 ? '' : 's') + ' · ' + totalRecs + ' recibo' + (totalRecs === 1 ? '' : 's') + '</div>' +
              insigniaPend +
            '</button>' +
            '<div class="acciones-elemento">' +
              '<button type="button" class="btn btn-secundario btn-chico" data-accion="editar-cliente" data-cliente-id="' + utils.escaparHtml(cli.id) + '">✏️ Editar</button>' +
              '<button type="button" class="btn btn-peligro-suave btn-chico" data-accion="eliminar-cliente" data-cliente-id="' + utils.escaparHtml(cli.id) + '">🗑️ Eliminar</button>' +
            '</div>' +
          '</div>'
        );
      }).join('');
      htmlCuerpo = '<div class="grid-explorador">' + tarjetas + '</div>';
    } else {
      var filas = filtrados.map(function (cli) {
        var anios = Object.keys(cli.anios || {});
        var totalRecs = 0;
        var pendientes = 0;
        for (var i = 0; i < anios.length; i++) {
          var recs = (cli.anios[anios[i]] && cli.anios[anios[i]].recibos) || [];
          totalRecs += recs.length;
          for (var r = 0; r < recs.length; r++) {
            if (!recs[r].cancelado) { pendientes += 1; }
          }
        }
        return (
          '<tr>' +
            '<td>' +
              '<button type="button" class="link-fila" data-accion="abrir-cliente" data-cliente-id="' + utils.escaparHtml(cli.id) + '">' +
                '📁 ' + utils.escaparHtml(cli.nombre) +
              '</button>' +
            '</td>' +
            '<td>' + utils.escaparHtml(cli.nit || '—') + '</td>' +
            '<td>' + anios.length + '</td>' +
            '<td>' + totalRecs + '</td>' +
            '<td>' + (pendientes > 0 ? '<span class="insignia insignia-pendiente">' + pendientes + ' pendiente' + (pendientes === 1 ? '' : 's') + '</span>' : '<span class="insignia insignia-cancelado">Al día</span>') + '</td>' +
            '<td>' +
              '<div class="acciones-fila">' +
                '<button type="button" class="btn btn-primario btn-chico" data-accion="abrir-cliente" data-cliente-id="' + utils.escaparHtml(cli.id) + '">Abrir</button>' +
                '<button type="button" class="btn btn-secundario btn-chico" data-accion="editar-cliente" data-cliente-id="' + utils.escaparHtml(cli.id) + '">✏️ Editar</button>' +
                '<button type="button" class="btn btn-peligro-suave btn-chico" data-accion="eliminar-cliente" data-cliente-id="' + utils.escaparHtml(cli.id) + '">🗑️</button>' +
              '</div>' +
            '</td>' +
          '</tr>'
        );
      }).join('');

      htmlCuerpo = (
        '<div class="tabla-contenedor">' +
          '<table class="tabla-datos">' +
            '<thead><tr><th>Nombre del Cliente</th><th>NIT</th><th>Años</th><th>Recibos</th><th>Estado</th><th>Acciones</th></tr></thead>' +
            '<tbody>' + filas + '</tbody>' +
          '</table>' +
        '</div>'
      );
    }

    return (
      '<section aria-label="Mis Clientes">' +
        '<div class="cabecera-vista">' +
          '<div>' +
            '<h2>📁 Mis Clientes</h2>' +
            '<p class="subtitulo-vista">Haga clic en una carpeta para abrir los años y recibos de ese cliente.</p>' +
          '</div>' +
          '<div class="acciones-cabecera">' +
            '<button type="button" class="btn btn-primario btn-grande" data-accion="nuevo-cliente">+ Nuevo Cliente</button>' +
          '</div>' +
        '</div>' +

        '<div class="barra-herramientas">' +
          '<div class="buscador-wrap">' +
            '<span aria-hidden="true">🔍</span>' +
            '<input id="input-buscar-cliente" type="search" value="' + utils.escaparHtml(appState.busquedaClientes || '') + '" placeholder="Buscar cliente por nombre o NIT..." aria-label="Buscar cliente por nombre o NIT">' +
          '</div>' +
          renderConmutadorVista(appState.modoVista) +
        '</div>' +

        htmlCuerpo +
      '</section>'
    );
  }

  /**
   * Renderiza Nivel 2: carpetas por año dentro de un cliente seleccionado.
   * Parámetros:
   *   - cliente (object): Cliente abierto.
   *   - appState (object): Estado de UI.
   * Devuelve:
   *   - (string): HTML de la vista de años del cliente.
   */
  function renderVistaAniosCliente(cliente, appState) {
    var anios = Object.keys(cliente.anios || {}).sort(function (a, b) {
      return Number(b) - Number(a);
    });

    var htmlCuerpo = '';
    if (anios.length === 0) {
      htmlCuerpo = (
        '<div class="estado-vacio">' +
          '<div class="icono-vacio">📂</div>' +
          '<h3>Este cliente todavía no tiene carpetas de años</h3>' +
          '<p>Presione "+ Nuevo Año" para crear una carpeta (por ejemplo: 2025 o 2026).</p>' +
        '</div>'
      );
    } else if (appState.modoVista === 'iconos') {
      var tarjetas = anios.map(function (anio) {
        var carpeta = cliente.anios[anio];
        var recs = Array.isArray(carpeta.recibos) ? carpeta.recibos : [];
        var movs = Array.isArray(carpeta.movimientos) ? carpeta.movimientos : [];
        var saldo = dataApi.calcularSaldosMovimientos(movs).saldoFinal;
        var pendientes = recs.filter(function (r) { return !r.cancelado; }).length;

        return (
          '<div class="tarjeta-elemento">' +
            '<button type="button" class="area-click-elemento" data-accion="abrir-anio" data-anio="' + utils.escaparHtml(anio) + '">' +
              '<div class="icono-grande-svg">' + svgCarpetaAmarilla(82) + '</div>' +
              '<div class="titulo-elemento">' + utils.escaparHtml(anio) + '</div>' +
              '<div class="meta-elemento">' + recs.length + ' recibo' + (recs.length === 1 ? '' : 's') + ' · Saldo: <strong>' + utils.escaparHtml(utils.formatearQuetzales(saldo)) + '</strong></div>' +
              (pendientes > 0
                ? '<span class="insignia insignia-pendiente">' + pendientes + ' pendiente' + (pendientes === 1 ? '' : 's') + '</span>'
                : '<span class="insignia insignia-cancelado">Sin pendientes</span>') +
            '</button>' +
            '<div class="acciones-elemento">' +
              '<button type="button" class="btn btn-peligro-suave btn-chico" data-accion="eliminar-anio" data-anio="' + utils.escaparHtml(anio) + '">🗑️ Eliminar</button>' +
            '</div>' +
          '</div>'
        );
      }).join('');
      htmlCuerpo = '<div class="grid-explorador">' + tarjetas + '</div>';
    } else {
      var filas = anios.map(function (anio) {
        var carpeta = cliente.anios[anio];
        var recs = Array.isArray(carpeta.recibos) ? carpeta.recibos : [];
        var movs = Array.isArray(carpeta.movimientos) ? carpeta.movimientos : [];
        var saldo = dataApi.calcularSaldosMovimientos(movs).saldoFinal;
        var pendientes = recs.filter(function (r) { return !r.cancelado; }).length;

        return (
          '<tr>' +
            '<td><button type="button" class="link-fila" data-accion="abrir-anio" data-anio="' + utils.escaparHtml(anio) + '">📁 Carpeta ' + utils.escaparHtml(anio) + '</button></td>' +
            '<td>' + recs.length + '</td>' +
            '<td>' + pendientes + '</td>' +
            '<td class="col-num"><strong>' + utils.escaparHtml(utils.formatearQuetzales(saldo)) + '</strong></td>' +
            '<td>' +
              '<div class="acciones-fila">' +
                '<button type="button" class="btn btn-primario btn-chico" data-accion="abrir-anio" data-anio="' + utils.escaparHtml(anio) + '">Abrir</button>' +
                '<button type="button" class="btn btn-peligro-suave btn-chico" data-accion="eliminar-anio" data-anio="' + utils.escaparHtml(anio) + '">🗑️</button>' +
              '</div>' +
            '</td>' +
          '</tr>'
        );
      }).join('');
      htmlCuerpo = (
        '<div class="tabla-contenedor">' +
          '<table class="tabla-datos">' +
            '<thead><tr><th>Año</th><th>Recibos</th><th>Pendientes</th><th class="col-num">Saldo del Año</th><th>Acciones</th></tr></thead>' +
            '<tbody>' + filas + '</tbody>' +
          '</table>' +
        '</div>'
      );
    }

    return (
      '<section aria-label="Carpetas por año">' +
        '<div class="cabecera-vista">' +
          '<div>' +
            '<h2>📁 ' + utils.escaparHtml(cliente.nombre) + '</h2>' +
            '<p class="subtitulo-vista">NIT: <strong>' + utils.escaparHtml(cliente.nit || 'Sin NIT') + '</strong>' + (cliente.telefono ? ' &nbsp;|&nbsp; Tel: ' + utils.escaparHtml(cliente.telefono) : '') + '</p>' +
          '</div>' +
          '<div class="acciones-cabecera">' +
            '<button type="button" class="btn btn-secundario" data-accion="editar-cliente" data-cliente-id="' + utils.escaparHtml(cliente.id) + '">✏️ Editar Cliente</button>' +
            '<button type="button" class="btn btn-primario btn-grande" data-accion="nuevo-anio">+ Nuevo Año</button>' +
          '</div>' +
        '</div>' +

        '<div class="barra-herramientas">' +
          '<div style="font-weight:700;color:#334155;">Elija un año para ver su Estado de Cuenta y sus recibos.</div>' +
          renderConmutadorVista(appState.modoVista) +
        '</div>' +

        htmlCuerpo +
      '</section>'
    );
  }

  /**
   * Renderiza Nivel 3: contenido de un año específico (Estado de Cuenta Corriente [Año]
   * y todos los archivos de recibos emitidos ordenados).
   * Parámetros:
   *   - cliente (object): Cliente abierto.
   *   - anio (string): Año abierto.
   *   - appState (object): Estado de UI.
   * Devuelve:
   *   - (string): HTML de la carpeta del año.
   */
  function renderVistaContenidoAnio(cliente, anio, appState) {
    var carpeta = cliente.anios[anio] || { recibos: [], movimientos: [] };
    var recibos = (carpeta.recibos || []).slice().sort(function (a, b) {
      if ((a.numero || 0) !== (b.numero || 0)) {
        return (a.numero || 0) - (b.numero || 0);
      }
      return String(a.fecha || '').localeCompare(String(b.fecha || ''));
    });

    var calculo = dataApi.calcularSaldosMovimientos(carpeta.movimientos || []);
    var htmlCuerpo = '';

    if (appState.modoVista === 'iconos') {
      var tarjetaEstado = (
        '<div class="tarjeta-elemento destacado-estado">' +
          '<button type="button" class="area-click-elemento" data-accion="abrir-estado-cuenta">' +
            '<div class="icono-grande-svg">' + svgHojaExcel(72) + '</div>' +
            '<div class="titulo-elemento">Estado de Cuenta Corriente ' + utils.escaparHtml(anio) + '</div>' +
            '<div class="meta-elemento">' + calculo.filas.length + ' movimiento' + (calculo.filas.length === 1 ? '' : 's') + ' · Saldo actual: <strong>' + utils.escaparHtml(utils.formatearQuetzales(calculo.saldoFinal)) + '</strong></div>' +
            '<span class="insignia insignia-vinculado">Tabla tipo Excel</span>' +
          '</button>' +
        '</div>'
      );

      var tarjetasRecibos = recibos.map(function (r) {
        var etiquetaDoc = utils.obtenerEtiquetaDocumento(r);
        var mesAnio = utils.obtenerMesCortoAnio(r.fecha);
        var montoFmt = utils.formatearQuetzales(r.monto);
        var resP = utils.calcularResumenPagoRecibo(r);
        var etiquetaEstado = resP.estado === 'cancelado' ? 'CANCELADO' : (resP.estado === 'parcial' ? 'PARCIAL' : 'PENDIENTE');
        var claseEstado = resP.estado === 'cancelado' ? 'insignia-cancelado' : (resP.estado === 'parcial' ? 'insignia-parcial' : 'insignia-pendiente');
        var textoInsignia = resP.estado === 'cancelado' ? '✅ CANCELADO' : (resP.estado === 'parcial' ? '🪙 PARCIAL' : '⏳ PENDIENTE');
        var resumenLinea = 'Total: ' + utils.formatearQuetzales(resP.monto) + ' | Abonado: ' + utils.formatearQuetzales(resP.totalAbonado) + ' | Pendiente: ' + utils.formatearQuetzales(resP.saldoPendiente);

        return (
          '<div class="tarjeta-elemento">' +
            '<button type="button" class="area-click-elemento" data-accion="abrir-recibo" data-recibo-id="' + utils.escaparHtml(r.id) + '">' +
              '<div class="icono-grande-svg">' + svgRecibo(resP.estado === 'cancelado', 68) + '</div>' +
              '<div class="titulo-elemento">' + utils.escaparHtml(etiquetaDoc) + ' - ' + utils.escaparHtml(mesAnio) + ' - ' + utils.escaparHtml(montoFmt) + ' [' + etiquetaEstado + ']</div>' +
              '<div class="meta-elemento">' + utils.escaparHtml(r.concepto) + '</div>' +
              '<div class="meta-saldos-recibo">' + utils.escaparHtml(resumenLinea) + '</div>' +
              '<span class="insignia ' + claseEstado + '">' + textoInsignia + '</span>' +
            '</button>' +
            '<div class="acciones-elemento">' +
              '<button type="button" class="btn btn-secundario btn-chico" data-accion="abrir-recibo" data-recibo-id="' + utils.escaparHtml(r.id) + '">Abrir</button>' +
              '<button type="button" class="btn btn-secundario btn-chico" data-accion="duplicar-recibo" data-recibo-id="' + utils.escaparHtml(r.id) + '">📋 Duplicar</button>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      htmlCuerpo = '<div class="grid-explorador">' + tarjetaEstado + tarjetasRecibos + '</div>';
    } else {
      var filaEstado = (
        '<tr class="fila-destacada">' +
          '<td><button type="button" class="link-fila" data-accion="abrir-estado-cuenta">📄 Estado de Cuenta Corriente ' + utils.escaparHtml(anio) + '</button></td>' +
          '<td>Hoja de movimientos (Debe / Haber / Saldo)</td>' +
          '<td>—</td>' +
          '<td class="col-num"><strong>' + utils.escaparHtml(utils.formatearQuetzales(calculo.saldoFinal)) + '</strong></td>' +
          '<td><span class="insignia insignia-vinculado">Excel</span></td>' +
          '<td><button type="button" class="btn btn-exito btn-chico" data-accion="abrir-estado-cuenta">Abrir</button></td>' +
        '</tr>'
      );

      var filasRecibos = recibos.map(function (r) {
        var etiquetaDoc = utils.obtenerEtiquetaDocumento(r);
        var iconoDoc = utils.esDocumentoFactura(r) ? '📄 ' : '🧾 ';
        var mesAnio = utils.obtenerMesCortoAnio(r.fecha);
        var resP = utils.calcularResumenPagoRecibo(r);
        var estadoHtml = resP.estado === 'cancelado'
          ? '<span class="insignia insignia-cancelado">CANCELADO</span>'
          : (resP.estado === 'parcial'
            ? '<span class="insignia insignia-parcial">PARCIAL</span>'
            : '<span class="insignia insignia-pendiente">PENDIENTE</span>');
        var resumenLinea = 'Total: ' + utils.formatearQuetzales(resP.monto) + ' | Abonado: ' + utils.formatearQuetzales(resP.totalAbonado) + ' | Pendiente: ' + utils.formatearQuetzales(resP.saldoPendiente);

        return (
          '<tr>' +
            '<td><button type="button" class="link-fila" data-accion="abrir-recibo" data-recibo-id="' + utils.escaparHtml(r.id) + '">' + iconoDoc + utils.escaparHtml(etiquetaDoc) + ' - ' + utils.escaparHtml(mesAnio) + '</button></td>' +
            '<td>' + utils.escaparHtml(r.concepto) + '<br><small class="meta-saldos-inline">' + utils.escaparHtml(resumenLinea) + '</small></td>' +
            '<td>' + utils.escaparHtml(utils.formatearFechaCorta(r.fecha)) + '</td>' +
            '<td class="col-num"><strong>' + utils.escaparHtml(utils.formatearQuetzales(r.monto)) + '</strong>' +
              (resP.saldoPendiente > 0 && resP.totalAbonado > 0 ? '<br><small style="color:#b45309;">Pend: ' + utils.escaparHtml(utils.formatearQuetzales(resP.saldoPendiente)) + '</small>' : '') +
            '</td>' +
            '<td>' + estadoHtml + '</td>' +
            '<td>' +
              '<div class="acciones-fila">' +
                '<button type="button" class="btn btn-primario btn-chico" data-accion="abrir-recibo" data-recibo-id="' + utils.escaparHtml(r.id) + '">Abrir</button>' +
                '<button type="button" class="btn btn-secundario btn-chico" data-accion="duplicar-recibo" data-recibo-id="' + utils.escaparHtml(r.id) + '">📋 Duplicar</button>' +
              '</div>' +
            '</td>' +
          '</tr>'
        );
      }).join('');

      htmlCuerpo = (
        '<div class="tabla-contenedor">' +
          '<table class="tabla-datos">' +
            '<thead><tr><th>Archivo</th><th>Detalle / Concepto</th><th>Fecha</th><th class="col-num">Monto / Saldo</th><th>Estado</th><th>Acciones</th></tr></thead>' +
            '<tbody>' + filaEstado + filasRecibos + '</tbody>' +
          '</table>' +
        '</div>'
      );
    }

    return (
      '<section aria-label="Carpeta del año ' + utils.escaparHtml(anio) + '">' +
        '<div class="cabecera-vista">' +
          '<div>' +
            '<h2>📂 ' + utils.escaparHtml(cliente.nombre) + ' — ' + utils.escaparHtml(anio) + '</h2>' +
            '<p class="subtitulo-vista">NIT: <strong>' + utils.escaparHtml(cliente.nit || 'Sin NIT') + '</strong> &nbsp;|&nbsp; ' + recibos.length + ' recibo' + (recibos.length === 1 ? '' : 's') + ' emitido' + (recibos.length === 1 ? '' : 's') + '</p>' +
          '</div>' +
          '<div class="acciones-cabecera">' +
            '<button type="button" class="btn btn-exito" data-accion="abrir-estado-cuenta">📄 Estado de Cuenta ' + utils.escaparHtml(anio) + '</button>' +
            '<button type="button" class="btn btn-primario btn-grande" data-accion="nuevo-recibo">+ Nuevo Recibo</button>' +
          '</div>' +
        '</div>' +

        '<div class="barra-herramientas">' +
          '<div style="font-weight:700;color:#334155;">Saldo actual del año ' + utils.escaparHtml(anio) + ': <span style="color:#1e3a8a;font-size:1.1rem;">' + utils.escaparHtml(utils.formatearQuetzales(calculo.saldoFinal)) + '</span></div>' +
          renderConmutadorVista(appState.modoVista) +
        '</div>' +

        htmlCuerpo +
      '</section>'
    );
  }

  /**
   * Renderiza la tabla estilo Excel del Estado de Cuenta Corriente [Año].
   * Parámetros:
   *   - cliente (object): Cliente abierto.
   *   - anio (string): Año abierto.
   * Devuelve:
   *   - (string): HTML de la vista de Estado de Cuenta.
   */
  function renderVistaEstadoCuenta(cliente, anio) {
    var carpeta = cliente.anios[anio] || { recibos: [], movimientos: [] };
    var calculo = dataApi.calcularSaldosMovimientos(carpeta.movimientos || []);

    var filasHtml = '';
    if (calculo.filas.length === 0) {
      filasHtml = (
        '<tr><td colspan="7" style="text-align:center;padding:28px;color:#475569;">' +
          'No hay movimientos registrados todavía en ' + utils.escaparHtml(anio) + '. Agregue un movimiento o emita un recibo con registro automático.' +
        '</td></tr>'
      );
    } else {
      filasHtml = calculo.filas.map(function (fila) {
        var esVinculado = Boolean(fila.reciboId);
        return (
          '<tr>' +
            '<td>' + utils.escaparHtml(utils.formatearFechaCorta(fila.fecha)) + '</td>' +
            '<td>' + utils.escaparHtml(fila.concepto) + (esVinculado ? ' <span class="insignia insignia-vinculado">Recibo</span>' : '') + '</td>' +
            '<td>' + utils.escaparHtml(fila.docPago || '—') + '</td>' +
            '<td class="col-num">' + (fila.debe > 0 ? utils.escaparHtml(utils.formatearQuetzales(fila.debe)) : '—') + '</td>' +
            '<td class="col-num">' + (fila.haber > 0 ? utils.escaparHtml(utils.formatearQuetzales(fila.haber)) : '—') + '</td>' +
            '<td class="col-num"><strong>' + utils.escaparHtml(utils.formatearQuetzales(fila.saldoCalculado)) + '</strong></td>' +
            '<td class="no-print">' +
              '<div class="acciones-fila">' +
                '<button type="button" class="btn btn-secundario btn-chico" data-accion="editar-movimiento" data-mov-id="' + utils.escaparHtml(fila.id) + '">✏️</button>' +
                '<button type="button" class="btn btn-peligro-suave btn-chico" data-accion="eliminar-movimiento" data-mov-id="' + utils.escaparHtml(fila.id) + '">🗑️</button>' +
              '</div>' +
            '</td>' +
          '</tr>'
        );
      }).join('');
    }

    return (
      '<section aria-label="Estado de Cuenta Corriente ' + utils.escaparHtml(anio) + '">' +
        '<div class="cabecera-vista">' +
          '<div>' +
            '<h2>📄 Estado de Cuenta Corriente ' + utils.escaparHtml(anio) + '</h2>' +
            '<p class="subtitulo-vista"><strong>' + utils.escaparHtml(cliente.nombre) + '</strong> — NIT: ' + utils.escaparHtml(cliente.nit || 'Sin NIT') + '</p>' +
          '</div>' +
          '<div class="acciones-cabecera">' +
            '<button type="button" class="btn btn-secundario" data-accion="imprimir-estado-cuenta">🖨️ Imprimir / PDF</button>' +
            '<button type="button" class="btn btn-exito" data-accion="exportar-csv-estado">📊 Exportar Excel (.csv)</button>' +
            '<button type="button" class="btn btn-primario btn-grande" data-accion="nuevo-movimiento">+ Agregar Movimiento</button>' +
          '</div>' +
        '</div>' +

        '<div class="grid-kpis">' +
          '<div class="tarjeta-kpi kpi-azul">' +
            '<div class="etiqueta-kpi">Total Cargos (Debe)</div>' +
            '<div class="valor-kpi">' + utils.escaparHtml(utils.formatearQuetzales(calculo.totalDebe)) + '</div>' +
          '</div>' +
          '<div class="tarjeta-kpi kpi-verde">' +
            '<div class="etiqueta-kpi">Total Abonos (Haber)</div>' +
            '<div class="valor-kpi">' + utils.escaparHtml(utils.formatearQuetzales(calculo.totalHaber)) + '</div>' +
          '</div>' +
          '<div class="tarjeta-kpi ' + (calculo.saldoFinal > 0 ? 'kpi-ambar' : 'kpi-verde') + '">' +
            '<div class="etiqueta-kpi">Saldo Actual (Automático)</div>' +
            '<div class="valor-kpi">' + utils.escaparHtml(utils.formatearQuetzales(calculo.saldoFinal)) + '</div>' +
          '</div>' +
        '</div>' +

        '<div class="tabla-contenedor">' +
          '<table class="tabla-datos tabla-excel">' +
            '<thead>' +
              '<tr>' +
                '<th>Fecha</th>' +
                '<th>Concepto</th>' +
                '<th>Doc. Pago</th>' +
                '<th class="col-num">Debe</th>' +
                '<th class="col-num">Haber</th>' +
                '<th class="col-num">Saldo</th>' +
                '<th class="no-print">Acciones</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody>' + filasHtml + '</tbody>' +
            '<tfoot>' +
              '<tr>' +
                '<td colspan="3">TOTALES DEL AÑO ' + utils.escaparHtml(anio) + '</td>' +
                '<td class="col-num">' + utils.escaparHtml(utils.formatearQuetzales(calculo.totalDebe)) + '</td>' +
                '<td class="col-num">' + utils.escaparHtml(utils.formatearQuetzales(calculo.totalHaber)) + '</td>' +
                '<td class="col-num">' + utils.escaparHtml(utils.formatearQuetzales(calculo.saldoFinal)) + '</td>' +
                '<td class="no-print"></td>' +
              '</tr>' +
            '</tfoot>' +
          '</table>' +
        '</div>' +
      '</section>'
    );
  }

  /**
   * Renderiza la pantalla del Recibo:
   *  - En modo lectura: barra de acciones grandes + hoja exacta del recibo.
   *  - En modo creación/edición: formulario amplio + hoja exacta en vivo al lado.
   * Parámetros:
   *   - usuario (object): Usuario activo.
   *   - cliente (object): Cliente actual.
   *   - anio (string): Año actual.
   *   - recibo (object): Recibo guardado o borrador en edición.
   *   - modoEdicion (boolean): true para formulario + vista previa.
   *   - esNuevo (boolean): true si aún no se guarda en la lista.
   * Devuelve:
   *   - (string): HTML completo de la vista de recibo.
   */
  function renderVistaRecibo(usuario, cliente, anio, recibo, modoEdicion, esNuevo) {
    var numFmt = utils.formatearNumeroRecibo(recibo.numero);
    var vinculo = esNuevo
      ? { tieneEmision: false, tieneCancelacion: false }
      : dataApi.consultarVinculoEstadoCuenta(cliente, anio, recibo.id);

    // Modo visualización (solo lectura con todos los botones grandes de acción)
    if (!modoEdicion) {
      var resPago = utils.calcularResumenPagoRecibo(recibo);
      var insigniaEstado = resPago.estado === 'cancelado'
        ? '<span class="insignia insignia-cancelado">CANCELADO</span>'
        : (resPago.estado === 'parcial'
          ? '<span class="insignia insignia-parcial">ABONADO / PARCIAL</span>'
          : '<span class="insignia insignia-pendiente">PENDIENTE</span>');

      var botonesPago = '';
      if (resPago.saldoPendiente > 0) {
        botonesPago =
          '<button type="button" class="btn btn-primario btn-grande" data-accion="modal-registrar-abono">💵 Registrar Abono</button>' +
          '<button type="button" class="btn btn-exito btn-grande" data-accion="modal-cancelar-recibo">✅ Marcar como Cancelado' +
            (resPago.totalAbonado > 0 ? ' (Saldar ' + utils.escaparHtml(utils.formatearQuetzales(resPago.saldoPendiente)) + ')' : '') +
          '</button>';
      } else {
        botonesPago =
          '<button type="button" class="btn btn-exito" disabled title="Saldo pendiente Q 0.00">✅ Recibo Saldado</button>' +
          '<button type="button" class="btn btn-ambar-suave" data-accion="revertir-cancelacion">↩️ Revertir Pagos</button>';
      }

      var botonSync = '';
      if (!vinculo.tieneEmision || (resPago.abonos.length > 0 && !vinculo.tieneCancelacion)) {
        botonSync = '<button type="button" class="btn btn-secundario" data-accion="registrar-recibo-en-ec">📒 Sincronizar con Estado de Cuenta</button>';
      }

      var historialAbonosHtml = '';
      if (resPago.abonos.length > 0) {
        var filasAb = resPago.abonos.map(function (ab) {
          return (
            '<tr>' +
              '<td>' + utils.escaparHtml(utils.formatearFechaCorta(ab.fecha)) + '</td>' +
              '<td>' + utils.escaparHtml(ab.docPago || '—') + '</td>' +
              '<td>' + utils.escaparHtml(ab.nota || 'Abono al recibo') + '</td>' +
              '<td class="col-num"><strong>' + utils.escaparHtml(utils.formatearQuetzales(ab.monto)) + '</strong></td>' +
              '<td class="no-print">' +
                '<div class="acciones-fila">' +
                  '<button type="button" class="btn btn-secundario btn-chico" data-accion="editar-abono" data-abono-id="' + utils.escaparHtml(ab.id) + '" title="Editar abono">✏️</button>' +
                  '<button type="button" class="btn btn-peligro-suave btn-chico" data-accion="eliminar-abono" data-abono-id="' + utils.escaparHtml(ab.id) + '" title="Eliminar abono">🗑️</button>' +
                '</div>' +
              '</td>' +
            '</tr>'
          );
        }).join('');

        historialAbonosHtml = (
          '<div class="tarjeta-historial-abonos">' +
            '<div class="cabecera-historial-abonos">' +
              '<h3>💵 Historial de Abonos (' + resPago.abonos.length + ')</h3>' +
              (resPago.saldoPendiente > 0
                ? '<button type="button" class="btn btn-primario btn-chico" data-accion="modal-registrar-abono">+ Nuevo Abono</button>'
                : '<span class="insignia insignia-cancelado">Saldado al 100%</span>') +
            '</div>' +
            '<div class="tabla-contenedor">' +
              '<table class="tabla-datos">' +
                '<thead><tr><th>Fecha</th><th>Doc. Pago</th><th>Nota / Detalle</th><th class="col-num">Monto</th><th class="no-print">Acciones</th></tr></thead>' +
                '<tbody>' + filasAb + '</tbody>' +
              '</table>' +
            '</div>' +
          '</div>'
        );
      }

      var etiquetaCab = utils.obtenerEtiquetaDocumento(recibo);
      var iconoCab = utils.esDocumentoFactura(recibo) ? '📄 ' : '🧾 ';

      return (
        '<section aria-label="' + utils.escaparHtml(etiquetaCab) + '">' +
          '<div class="cabecera-vista">' +
            '<div>' +
              '<h2>' + iconoCab + utils.escaparHtml(etiquetaCab) + ' — ' + utils.escaparHtml(cliente.nombre) + '</h2>' +
              '<p class="subtitulo-vista">Carpeta del año ' + utils.escaparHtml(anio) + ' &nbsp;|&nbsp; ' +
                insigniaEstado +
                (vinculo.tieneEmision ? ' &nbsp;<span class="insignia insignia-vinculado">En Estado de Cuenta</span>' : '') +
              '</p>' +
            '</div>' +
          '</div>' +

          '<div class="barra-resumen-pago-recibo" role="status">' +
            '<span><strong>Total:</strong> ' + utils.escaparHtml(utils.formatearQuetzales(resPago.monto)) + '</span>' +
            '<span class="sep-resumen">|</span>' +
            '<span class="texto-abonado"><strong>Abonado:</strong> ' + utils.escaparHtml(utils.formatearQuetzales(resPago.totalAbonado)) + '</span>' +
            '<span class="sep-resumen">|</span>' +
            '<span class="' + (resPago.saldoPendiente > 0 ? 'texto-pendiente' : 'texto-abonado') + '"><strong>Pendiente:</strong> ' + utils.escaparHtml(utils.formatearQuetzales(resPago.saldoPendiente)) + '</span>' +
          '</div>' +

          '<div class="barra-acciones-recibo">' +
            '<button type="button" class="btn btn-primario btn-grande" data-accion="imprimir-recibo">🖨️ Imprimir / PDF</button>' +
            botonesPago +
            '<button type="button" class="btn btn-secundario" data-accion="duplicar-recibo" data-recibo-id="' + utils.escaparHtml(recibo.id) + '">📋 Duplicar Recibo</button>' +
            '<button type="button" class="btn btn-secundario" data-accion="compartir-recibo-png">📤 Compartir / WhatsApp</button>' +
            '<button type="button" class="btn btn-secundario" data-accion="descargar-recibo-png">📥 Descargar PNG</button>' +
            '<button type="button" class="btn btn-secundario" data-accion="editar-recibo">✏️ Editar</button>' +
            botonSync +
            '<button type="button" class="btn btn-peligro-suave" data-accion="eliminar-recibo">🗑️ Eliminar</button>' +
          '</div>' +

          '<div class="hoja-recibo-wrap">' +
            renderHojaReciboHtml(recibo, cliente, usuario.config, '') +
          '</div>' +

          historialAbonosHtml +
        '</section>'
      );
    }

    // Modo creación o edición con vista previa en vivo
    var ciudadActual = String(recibo.ciudad || (usuario.config && usuario.config.ciudadDefecto) || 'Villa Nueva');
    var esOtraCiudad = ciudadActual !== 'Villa Nueva' && ciudadActual !== 'Guatemala';
    var letrasInicial = utils.numeroALetrasQuetzales(recibo.monto);
    var mesAnioTexto = utils.obtenerMesCortoAnio(recibo.fecha);
    var esFacturaForm = utils.esDocumentoFactura(recibo);
    var etiquetaEdicion = utils.obtenerEtiquetaDocumento(recibo);

    return (
      '<section aria-label="' + (esNuevo ? 'Nuevo documento' : ('Editar ' + utils.escaparHtml(etiquetaEdicion))) + '">' +
        '<div class="cabecera-vista">' +
          '<div>' +
            '<h2>' + (esNuevo ? '➕ Nuevo Recibo / Factura' : ('✏️ Editando ' + utils.escaparHtml(etiquetaEdicion))) + '</h2>' +
            '<p class="subtitulo-vista">' + utils.escaparHtml(cliente.nombre) + ' — NIT #' + utils.escaparHtml(cliente.nit || 'Sin NIT') + ' &nbsp;|&nbsp; Carpeta: ' + utils.escaparHtml(anio) + '</p>' +
          '</div>' +
          '<div class="acciones-cabecera">' +
            '<button type="button" class="btn btn-secundario" data-accion="cancelar-edicion-recibo">Cancelar</button>' +
          '</div>' +
        '</div>' +

        '<div class="layout-recibo-edicion">' +
          '<form id="form-recibo" class="panel-form-recibo" novalidate>' +
            '<h3>Datos del Documento</h3>' +

            '<div class="campo-grupo">' +
              '<label for="rec-tipo-doc">Tipo de respaldo</label>' +
              '<select id="rec-tipo-doc">' +
                '<option value="recibo"' + (!esFacturaForm ? ' selected' : '') + '>🧾 Recibo interno</option>' +
                '<option value="factura"' + (esFacturaForm ? ' selected' : '') + '>📄 Factura (con número de factura)</option>' +
              '</select>' +
            '</div>' +

            '<div id="grupo-rec-factura" class="campo-grupo' + (esFacturaForm ? '' : ' oculto') + '">' +
              '<label for="rec-numero-factura">Número de Factura</label>' +
              '<input id="rec-numero-factura" type="text" value="' + utils.escaparHtml(recibo.numeroFactura || '') + '" placeholder="Ej. FEL-123456 o Serie A #00452">' +
            '</div>' +

            '<div class="fila-dos-cols">' +
              '<div class="campo-grupo">' +
                '<label for="rec-numero">' + (esFacturaForm ? 'No. Correlativo interno' : 'No. Recibo') + '</label>' +
                '<input id="rec-numero" type="number" min="1" step="1" value="' + utils.escaparHtml(recibo.numero) + '" required>' +
              '</div>' +
              '<div class="campo-grupo">' +
                '<label for="rec-fecha">Fecha</label>' +
                '<input id="rec-fecha" type="date" value="' + utils.escaparHtml(recibo.fecha) + '" required>' +
              '</div>' +
            '</div>' +

            '<div class="campo-grupo">' +
              '<label for="rec-monto">Valor en Quetzales (Q)</label>' +
              '<input id="rec-monto" type="number" min="0.01" step="0.01" value="' + utils.escaparHtml(recibo.monto ? Number(recibo.monto).toFixed(2) : '') + '" placeholder="Ej. 1600.00" required>' +
            '</div>' +

            '<div class="preview-letras-box" id="rec-preview-letras">' +
              'En letras: ' + utils.escaparHtml(letrasInicial) +
            '</div>' +

            '<div class="campo-grupo">' +
              '<label for="rec-concepto">Por concepto de</label>' +
              '<textarea id="rec-concepto" placeholder="Ej. Servicios prestados en diciembre 2025." required>' + utils.escaparHtml(recibo.concepto || '') + '</textarea>' +
              '<div class="chips-concepto" aria-label="Conceptos rápidos">' +
                '<button type="button" class="chip-rapido" data-concepto="Servicios prestados en ' + utils.escaparHtml(mesAnioTexto ? mesAnioTexto.toLowerCase() : 'este mes') + '.">Servicios del mes</button>' +
                '<button type="button" class="chip-rapido" data-concepto="Cierre Fiscal ' + utils.escaparHtml(anio) + '.">Cierre Fiscal</button>' +
                '<button type="button" class="chip-rapido" data-concepto="Formularios.">Formularios</button>' +
                '<button type="button" class="chip-rapido" data-concepto="Certificaciones contables.">Certificaciones contables</button>' +
              '</div>' +
            '</div>' +

            '<div class="fila-dos-cols">' +
              '<div class="campo-grupo">' +
                '<label for="rec-ciudad-select">Ciudad</label>' +
                '<select id="rec-ciudad-select">' +
                  '<option value="Villa Nueva"' + (ciudadActual === 'Villa Nueva' ? ' selected' : '') + '>Villa Nueva</option>' +
                  '<option value="Guatemala"' + (ciudadActual === 'Guatemala' ? ' selected' : '') + '>Guatemala</option>' +
                  '<option value="otra"' + (esOtraCiudad ? ' selected' : '') + '>Otra ciudad...</option>' +
                '</select>' +
              '</div>' +
              '<div class="campo-grupo ' + (esOtraCiudad ? '' : 'oculto') + '" id="grupo-rec-ciudad-otra">' +
                '<label for="rec-ciudad-otra">Escriba la ciudad</label>' +
                '<input id="rec-ciudad-otra" type="text" value="' + utils.escaparHtml(esOtraCiudad ? ciudadActual : '') + '" placeholder="Ej. Mixco">' +
              '</div>' +
            '</div>' +

            '<div class="caja-estado-pago">' +
              '<label class="checkbox-grande" style="background:#ffffff;border-color:#cbd5e1;margin-bottom:10px;">' +
                '<input id="rec-cancelado" type="checkbox"' + (recibo.cancelado ? ' checked' : '') + '>' +
                '<span>Marcar como CANCELADO (ya fue pagado)</span>' +
              '</label>' +
              '<div id="grupo-rec-pago" class="fila-dos-cols ' + (recibo.cancelado ? '' : 'oculto') + '">' +
                '<div class="campo-grupo" style="margin-bottom:0;">' +
                  '<label for="rec-fecha-canc">Fecha de pago</label>' +
                  '<input id="rec-fecha-canc" type="date" value="' + utils.escaparHtml(recibo.fechaCancelacion || utils.obtenerFechaHoyISO()) + '">' +
                '</div>' +
                '<div class="campo-grupo" style="margin-bottom:0;">' +
                  '<label for="rec-doc-pago">No. transferencia / boleta</label>' +
                  '<input id="rec-doc-pago" type="text" value="' + utils.escaparHtml(recibo.docPago || '') + '" placeholder="Ej. T#114002">' +
                '</div>' +
              '</div>' +
            '</div>' +

            '<div class="campo-grupo">' +
              '<label class="checkbox-grande">' +
                '<input id="rec-sync-ec" type="checkbox" checked>' +
                '<span>Registrar automáticamente en el Estado de Cuenta Corriente ' + utils.escaparHtml(anio) + '</span>' +
              '</label>' +
            '</div>' +

            '<div id="rec-form-error" class="mensaje-error oculto" role="alert"></div>' +

            '<button type="submit" class="btn btn-primario btn-grande btn-ancho-completo">💾 Guardar Recibo</button>' +
          '</form>' +

          '<div>' +
            '<p style="margin:0 0 10px 0;font-weight:800;color:#334155;">Vista previa exacta (lista para imprimir o enviar):</p>' +
            '<div class="hoja-recibo-wrap">' +
              renderHojaReciboHtml(recibo, cliente, usuario.config, 'live') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  /**
   * Renderiza la vista global "Recibos por Fecha (Todos)" con filtros avanzados
   * y tarjetas grandes de totales emitidos, cobrados y pendientes.
   * Parámetros:
   *   - usuario (object): Usuario activo.
   *   - filtros (object): Filtros actuales de búsqueda.
   * Devuelve:
   *   - (string): HTML de la vista global.
   */
  function renderVistaGlobales(usuario, filtros) {
    var reporte = dataApi.obtenerRecibosGlobalesFiltrados(usuario, filtros);
    var clientes = (usuario.clientes || []).slice().sort(function (a, b) {
      return a.nombre.localeCompare(b.nombre, 'es');
    });

    var opcionesClientes = '<option value="">Todos los clientes</option>' + clientes.map(function (c) {
      return '<option value="' + utils.escaparHtml(c.id) + '"' + (filtros.clienteId === c.id ? ' selected' : '') + '>' + utils.escaparHtml(c.nombre) + '</option>';
    }).join('');

    var opcionesAnios = '<option value="">Todos los años</option>' + reporte.aniosDisponibles.map(function (a) {
      return '<option value="' + utils.escaparHtml(a) + '"' + (filtros.anio === a ? ' selected' : '') + '>' + utils.escaparHtml(a) + '</option>';
    }).join('');

    var opcionesMeses = '<option value="">Todos los meses</option>' + utils.MESES_LARGOS.map(function (m, idx) {
      var val = String(idx + 1).padStart(2, '0');
      var cap = m.charAt(0).toUpperCase() + m.slice(1);
      return '<option value="' + val + '"' + (filtros.mes === val ? ' selected' : '') + '>' + cap + '</option>';
    }).join('');

    var filasHtml = '';
    if (reporte.items.length === 0) {
      filasHtml = (
        '<tr><td colspan="7" style="text-align:center;padding:28px;color:#475569;">' +
          'No hay recibos que coincidan con los filtros seleccionados.' +
        '</td></tr>'
      );
    } else {
      filasHtml = reporte.items.map(function (item) {
        var r = item.recibo;
        var numFmt = utils.formatearNumeroRecibo(r.numero);
        var docColHtml = utils.esDocumentoFactura(r)
          ? '<strong>📄 ' + utils.escaparHtml(r.numeroFactura || ('#' + numFmt)) + '</strong><br><small style="color:#1e40af;">Factura</small>'
          : '<strong>#' + utils.escaparHtml(numFmt) + '</strong>';
        var resP = utils.calcularResumenPagoRecibo(r);
        var estadoHtml = resP.estado === 'cancelado'
          ? '<span class="insignia insignia-cancelado">CANCELADO</span>'
          : (resP.estado === 'parcial'
            ? '<span class="insignia insignia-parcial">PARCIAL</span>'
            : '<span class="insignia insignia-pendiente">PENDIENTE</span>');
        var resumenLinea = 'Total: ' + utils.formatearQuetzales(resP.monto) + ' | Abonado: ' + utils.formatearQuetzales(resP.totalAbonado) + ' | Pendiente: ' + utils.formatearQuetzales(resP.saldoPendiente);

        return (
          '<tr>' +
            '<td>' + utils.escaparHtml(utils.formatearFechaCorta(r.fecha)) + '</td>' +
            '<td>' + docColHtml + '</td>' +
            '<td>' + utils.escaparHtml(item.clienteNombre) + (item.clienteNit ? '<br><small style="color:#475569;">NIT ' + utils.escaparHtml(item.clienteNit) + '</small>' : '') + '</td>' +
            '<td>' + utils.escaparHtml(r.concepto) + '<br><small class="meta-saldos-inline">' + utils.escaparHtml(resumenLinea) + '</small></td>' +
            '<td>' + estadoHtml + (r.cancelado && r.docPago ? '<br><small style="color:#15803d;">' + utils.escaparHtml(r.docPago) + '</small>' : '') + '</td>' +
            '<td class="col-num"><strong>' + utils.escaparHtml(utils.formatearQuetzales(r.monto)) + '</strong>' +
              (resP.saldoPendiente > 0 && resP.totalAbonado > 0 ? '<br><small style="color:#b45309;">Pend: ' + utils.escaparHtml(utils.formatearQuetzales(resP.saldoPendiente)) + '</small>' : '') +
            '</td>' +
            '<td class="no-print">' +
              '<div class="acciones-fila">' +
                '<button type="button" class="btn btn-primario btn-chico" data-accion="abrir-recibo-global" data-cliente-id="' + utils.escaparHtml(item.clienteId) + '" data-anio="' + utils.escaparHtml(item.anio) + '" data-recibo-id="' + utils.escaparHtml(r.id) + '">Abrir</button>' +
                (resP.saldoPendiente > 0
                  ? '<button type="button" class="btn btn-exito btn-chico" data-accion="cancelar-recibo-global" data-cliente-id="' + utils.escaparHtml(item.clienteId) + '" data-anio="' + utils.escaparHtml(item.anio) + '" data-recibo-id="' + utils.escaparHtml(r.id) + '" title="Saldar saldo pendiente">✅</button>'
                  : '') +
              '</div>' +
            '</td>' +
          '</tr>'
        );
      }).join('');
    }

    return (
      '<section aria-label="Recibos por Fecha (Todos)">' +
        '<div class="cabecera-vista">' +
          '<div>' +
            '<h2>📅 Recibos por Fecha (Todos)</h2>' +
            '<p class="subtitulo-vista">Vista global de todos los clientes de ' + utils.escaparHtml(usuario.nombre) + ' (' + reporte.cantidadTotal + ' recibo' + (reporte.cantidadTotal === 1 ? '' : 's') + ' mostrados).</p>' +
          '</div>' +
          '<div class="acciones-cabecera">' +
            '<button type="button" class="btn btn-secundario" data-accion="imprimir-globales">🖨️ Imprimir Reporte</button>' +
            '<button type="button" class="btn btn-exito" data-accion="exportar-csv-globales">📊 Exportar CSV</button>' +
          '</div>' +
        '</div>' +

        '<div class="grid-kpis">' +
          '<div class="tarjeta-kpi kpi-azul">' +
            '<div class="etiqueta-kpi">Total Emitido (' + reporte.cantidadTotal + ')</div>' +
            '<div class="valor-kpi">' + utils.escaparHtml(utils.formatearQuetzales(reporte.totalEmitido)) + '</div>' +
          '</div>' +
          '<div class="tarjeta-kpi kpi-verde">' +
            '<div class="etiqueta-kpi">Total Cobrado (' + reporte.cantidadCobrados + ')</div>' +
            '<div class="valor-kpi">' + utils.escaparHtml(utils.formatearQuetzales(reporte.totalCobrado)) + '</div>' +
          '</div>' +
          '<div class="tarjeta-kpi kpi-ambar">' +
            '<div class="etiqueta-kpi">Total Pendiente (' + reporte.cantidadPendientes + ')</div>' +
            '<div class="valor-kpi">' + utils.escaparHtml(utils.formatearQuetzales(reporte.totalPendiente)) + '</div>' +
          '</div>' +
        '</div>' +

        '<div class="panel-filtros">' +
          '<div class="grid-filtros">' +
            '<div class="campo-grupo"><label for="flt-desde">Desde fecha</label><input id="flt-desde" type="date" value="' + utils.escaparHtml(filtros.fechaDesde || '') + '"></div>' +
            '<div class="campo-grupo"><label for="flt-hasta">Hasta fecha</label><input id="flt-hasta" type="date" value="' + utils.escaparHtml(filtros.fechaHasta || '') + '"></div>' +
            '<div class="campo-grupo"><label for="flt-anio">Año</label><select id="flt-anio">' + opcionesAnios + '</select></div>' +
            '<div class="campo-grupo"><label for="flt-mes">Mes</label><select id="flt-mes">' + opcionesMeses + '</select></div>' +
            '<div class="campo-grupo"><label for="flt-cliente">Cliente</label><select id="flt-cliente">' + opcionesClientes + '</select></div>' +
            '<div class="campo-grupo"><label for="flt-estado">Estado</label>' +
              '<select id="flt-estado">' +
                '<option value="todos"' + ((filtros.estado || 'todos') === 'todos' ? ' selected' : '') + '>Todos</option>' +
                '<option value="por_cobrar"' + (filtros.estado === 'por_cobrar' ? ' selected' : '') + '>Por cobrar (Pendiente + Parcial)</option>' +
                '<option value="pendiente"' + (filtros.estado === 'pendiente' ? ' selected' : '') + '>Pendiente (sin abonos)</option>' +
                '<option value="parcial"' + (filtros.estado === 'parcial' ? ' selected' : '') + '>Abonado / Parcial</option>' +
                '<option value="cancelado"' + (filtros.estado === 'cancelado' ? ' selected' : '') + '>Cancelado</option>' +
              '</select>' +
            '</div>' +
            '<div class="campo-grupo"><label for="flt-busqueda">Buscar texto</label><input id="flt-busqueda" type="search" placeholder="Cliente, concepto o #..." value="' + utils.escaparHtml(filtros.busqueda || '') + '"></div>' +
            '<div><button type="button" class="btn btn-secundario btn-ancho-completo" data-accion="limpiar-filtros-globales">Limpiar filtros</button></div>' +
          '</div>' +
        '</div>' +

        '<div class="tabla-contenedor">' +
          '<table class="tabla-datos">' +
            '<thead>' +
              '<tr>' +
                '<th>Fecha</th>' +
                '<th>Recibo</th>' +
                '<th>Cliente</th>' +
                '<th>Concepto</th>' +
                '<th>Estado</th>' +
                '<th class="col-num">Monto</th>' +
                '<th class="no-print">Acciones</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody>' + filasHtml + '</tbody>' +
          '</table>' +
        '</div>' +
      '</section>'
    );
  }

  /**
   * Renderiza la pantalla de Configuración del usuario activo: datos bancarios y firma,
   * gestión de carpeta vinculada, respaldos manuales (.json) y cambio de contraseña.
   * Parámetros:
   *   - usuario (object): Usuario activo.
   *   - estadoAlm (object): Estado actual de la carpeta vinculada.
   * Devuelve:
   *   - (string): HTML de la vista de configuración.
   */
  function renderVistaConfiguracion(usuario, estadoAlm) {
    var cfg = usuario.config || {};
    var pieActual = utils.formatearPieBancario(cfg);

    var descripcionCarpeta = '';
    if (estadoAlm.conectada && estadoAlm.nombreCarpeta) {
      descripcionCarpeta = '<div class="banner-estado-carpeta estado-conectada" style="margin-bottom:14px;">🟢 Guardando en: ' + utils.escaparHtml(estadoAlm.nombreCarpeta) + '</div>';
    } else if (estadoAlm.requierePermiso && estadoAlm.nombreCarpeta) {
      descripcionCarpeta = '<div class="banner-estado-carpeta estado-reconectar" style="margin-bottom:14px;">🔌 Carpeta recordada sin permiso: ' + utils.escaparHtml(estadoAlm.nombreCarpeta) + '</div>';
    } else {
      descripcionCarpeta = '<div class="banner-estado-carpeta estado-local" style="margin-bottom:14px;">🟡 Modo local (guardando dentro de este navegador)</div>';
    }

    return (
      '<section aria-label="Configuración">' +
        '<div class="cabecera-vista">' +
          '<div>' +
            '<h2>⚙️ Configuración — ' + utils.escaparHtml(usuario.nombre) + '</h2>' +
            '<p class="subtitulo-vista">Personalice la firma y cuenta bancaria que aparecen en sus recibos, su carpeta de guardado y sus respaldos.</p>' +
          '</div>' +
        '</div>' +

        '<div class="grid-config">' +
          '<form id="form-config-recibo" class="tarjeta-config" novalidate>' +
            '<h3>Datos del Recibo (Firma y Banco)</h3>' +
            '<p>Estos datos se imprimen automáticamente al pie de cada recibo emitido por ' + utils.escaparHtml(usuario.nombre) + '.</p>' +

            '<div class="campo-grupo">' +
              '<label for="cfg-firma">Nombre para Firma</label>' +
              '<input id="cfg-firma" type="text" value="' + utils.escaparHtml(cfg.nombreFirma || '') + '" placeholder="Ej. Abel de J. Ramírez C.">' +
            '</div>' +

            '<div class="campo-grupo">' +
              '<label for="cfg-cuenta">Cuenta Bancaria y Banco</label>' +
              '<input id="cfg-cuenta" type="text" value="' + utils.escaparHtml(cfg.cuentaBancaria || '') + '" placeholder="Ej. Cta. Dep. Monetario #127-055497-3 Bco. Industrial, S.A.">' +
            '</div>' +

            '<div class="campo-grupo">' +
              '<label for="cfg-titular">Titular de la Cuenta</label>' +
              '<input id="cfg-titular" type="text" value="' + utils.escaparHtml(cfg.titularCuenta || '') + '" placeholder="Ej. Abel de J. Ramírez C.">' +
            '</div>' +

            '<div class="campo-grupo">' +
              '<label for="cfg-ciudad">Ciudad por defecto</label>' +
              '<select id="cfg-ciudad">' +
                '<option value="Villa Nueva"' + (cfg.ciudadDefecto === 'Villa Nueva' ? ' selected' : '') + '>Villa Nueva</option>' +
                '<option value="Guatemala"' + (cfg.ciudadDefecto === 'Guatemala' ? ' selected' : '') + '>Guatemala</option>' +
              '</select>' +
            '</div>' +

            '<div class="preview-pie-config" id="cfg-preview-pie">' +
              utils.escaparHtml(pieActual || 'Aquí aparecerá su cuenta bancaria y titular al pie del recibo.') +
            '</div>' +

            '<div style="margin-top:16px;">' +
              '<button type="submit" class="btn btn-primario btn-grande btn-ancho-completo">💾 Guardar Configuración</button>' +
            '</div>' +
          '</form>' +

          '<div class="grupo-botones-vertical" style="gap:18px;">' +
            '<div class="tarjeta-config" id="tarjeta-firma-digital">' +
              '<h3>✍️ Firma Digital del Recibo</h3>' +
              '<p>Dibuje su firma con el <strong>mouse o panel táctil</strong>, o cargue una imagen (PNG / JPG). Quedará guardada y aparecerá automáticamente en todos sus recibos (pantalla, impresión/PDF y descarga PNG).</p>' +

              '<div class="firma-preview-guardada">' +
                '<div class="firma-preview-titulo">Firma guardada actualmente:</div>' +
                (cfg.firmaImagen
                  ? '<div class="firma-preview-hoja">' +
                      '<img class="firma-preview-img" src="' + utils.escaparHtml(cfg.firmaImagen) + '" alt="Firma actual">' +
                      '<div class="firma-preview-linea">f)</div>' +
                      '<div class="firma-preview-nombre">' + utils.escaparHtml(cfg.nombreFirma || usuario.nombre) + '</div>' +
                    '</div>' +
                    '<div style="margin-top:10px;">' +
                      '<button type="button" id="btn-quitar-firma" class="btn btn-peligro">🗑️ Quitar Firma Guardada</button>' +
                    '</div>'
                  : '<div class="firma-preview-vacia">Aún no ha guardado una firma digital. Los recibos mostrarán solo la línea <code>f)</code>.</div>') +
              '</div>' +

              '<div class="firma-seccion-pad">' +
                '<div class="firma-controles-fila">' +
                  '<span class="firma-etiqueta-tinta">Dibujar aquí:</span>' +
                  '<div class="firma-colores" role="group" aria-label="Color de tinta">' +
                    '<button type="button" class="firma-color-btn activo" data-color-firma="#1e3a8a" title="Tinta azul">' +
                      '<span class="firma-punto-color" style="background:#1e3a8a;"></span> Azul' +
                    '</button>' +
                    '<button type="button" class="firma-color-btn" data-color-firma="#0f172a" title="Tinta negra">' +
                      '<span class="firma-punto-color" style="background:#0f172a;"></span> Negro' +
                    '</button>' +
                  '</div>' +
                '</div>' +

                '<div class="firma-pad-contenedor">' +
                  '<canvas id="canvas-firma-pad" width="600" height="200" aria-label="Lienzo para dibujar su firma"></canvas>' +
                  '<div class="firma-pad-guia" aria-hidden="true">f) ______________________________________</div>' +
                '</div>' +

                '<div class="firma-acciones-pad">' +
                  '<button type="button" id="btn-guardar-firma-pad" class="btn btn-primario btn-grande">💾 Guardar Firma Dibujada</button>' +
                  '<button type="button" id="btn-limpiar-firma-pad" class="btn btn-secundario">🧹 Limpiar</button>' +
                '</div>' +
              '</div>' +

              '<div class="firma-seccion-subir">' +
                '<div class="firma-separador"><span>O cargue una imagen de su firma</span></div>' +
                '<label class="firma-check-fondo">' +
                  '<input type="checkbox" id="chk-quitar-fondo-firma" checked>' +
                  '<span>Quitar fondo blanco automáticamente (recomendado si tomó foto en papel)</span>' +
                '</label>' +
                '<button type="button" id="btn-cargar-firma" class="btn btn-secundario btn-grande btn-ancho-completo">📁 Cargar imagen de firma (PNG / JPG)</button>' +
                '<input id="input-cargar-firma" type="file" accept="image/*" class="oculto">' +
              '</div>' +
            '</div>' +

            '<div class="tarjeta-config">' +
              '<h3>Carpeta de Almacenamiento</h3>' +
              '<p>Elija una carpeta de su computadora para guardar automáticamente <code>datos_recibos.json</code> y subcarpetas por cliente y año.</p>' +
              descripcionCarpeta +
              '<div class="grupo-botones-vertical">' +
                (estadoAlm.requierePermiso
                  ? '<button type="button" class="btn btn-primario btn-grande" data-accion="reconectar-carpeta">🔌 Reconectar carpeta ' + utils.escaparHtml(estadoAlm.nombreCarpeta) + '</button>'
                  : '') +
                '<button type="button" class="btn btn-primario" data-accion="elegir-carpeta">📁 Elegir / Cambiar Carpeta</button>' +
                (estadoAlm.modo === 'carpeta'
                  ? '<button type="button" class="btn btn-secundario" data-accion="desvincular-carpeta">Usar Modo Local (solo navegador)</button>'
                  : '') +
              '</div>' +
            '</div>' +

            '<div class="tarjeta-config" id="tarjeta-onedrive-movil">' +
              '<h3>☁️ Conexión Directa a OneDrive (Teléfono)</h3>' +
              '<p>Conecta tu cuenta de Microsoft OneDrive para que la app <strong>lea y guarde automáticamente</strong> <code>Laptop/Recibos/datos_recibos.json</code> desde el teléfono sin usar "Mis Archivos".</p>' +
              (function () {
                var od = (typeof window !== 'undefined' && window.RecibosOneDrive) ? window.RecibosOneDrive.obtenerEstado() : null;
                if (!od) { return ''; }
                if (od.conectado) {
                  return (
                    '<div class="aviso-info" style="background:#f0fdf4;border-color:#86efac;color:#14532d;margin-bottom:12px;">' +
                      '<strong>🟢 Conectado a OneDrive</strong>' +
                      (od.email ? ' (' + utils.escaparHtml(od.email) + ')' : '') +
                      '<br><small>Archivo: <code>' + utils.escaparHtml(od.rutaArchivo) + '</code></small>' +
                    '</div>' +
                    '<div class="grupo-botones-vertical">' +
                      '<button type="button" class="btn btn-primario btn-grande" data-accion="onedrive-sincronizar-bajar">🔄 Traer cambios de OneDrive ahora</button>' +
                      '<button type="button" class="btn btn-exito btn-grande" data-accion="onedrive-sincronizar-subir">☁️ Subir mis datos a OneDrive ahora</button>' +
                      '<button type="button" class="btn btn-secundario" data-accion="onedrive-desconectar">🔌 Desconectar OneDrive</button>' +
                    '</div>'
                  );
                }
                return (
                  '<div class="campo-grupo">' +
                    '<label for="od-client-id">Client ID de Microsoft Azure (se configura 1 sola vez)</label>' +
                    '<input id="od-client-id" type="text" value="' + utils.escaparHtml(od.clientId || '') + '" placeholder="Ej. 12345678-abcd-efgh-ijkl-1234567890ab">' +
                  '</div>' +
                  '<div class="campo-grupo">' +
                    '<label for="od-ruta-archivo">Ruta del archivo en tu OneDrive</label>' +
                    '<input id="od-ruta-archivo" type="text" value="' + utils.escaparHtml(od.rutaArchivo || 'Laptop/Recibos/datos_recibos.json') + '">' +
                  '</div>' +
                  '<div class="grupo-botones-vertical">' +
                    '<button type="button" class="btn btn-primario btn-grande" data-accion="onedrive-conectar">☁️ Conectar con mi OneDrive</button>' +
                  '</div>' +
                  '<p style="font-size:0.82rem;color:#475569;margin-top:8px;">Redirect URI para Azure (SPA): <code>' + utils.escaparHtml(od.redirectUri) + '</code></p>'
                );
              })() +
              '<hr style="border:none;border-top:1px solid #e2e8f0;margin:14px 0;">' +
              '<div class="grupo-botones-vertical">' +
                '<button type="button" id="btn-instalar-pwa" class="btn btn-primario btn-grande oculto" data-accion="instalar-pwa">📲 Instalar App en este Teléfono</button>' +
                '<button type="button" class="btn btn-secundario" data-accion="restaurar-respaldo">📥 Cargar datos_recibos.json manualmente</button>' +
                '<button type="button" class="btn btn-secundario" data-accion="compartir-datos-onedrive">📤 Compartir / Descargar datos_recibos.json</button>' +
              '</div>' +
            '</div>' +

            '<div class="tarjeta-config">' +
              '<h3>Respaldo Manual</h3>' +
              '<p>Guarde una copia completa en un archivo <code>.json</code> o recupere sus datos desde una copia anterior.</p>' +
              '<div class="grupo-botones-vertical">' +
                '<button type="button" class="btn btn-exito btn-grande" data-accion="descargar-respaldo">💾 Descargar Respaldo (.json)</button>' +
                '<button type="button" class="btn btn-secundario btn-grande" data-accion="restaurar-respaldo">📂 Restaurar desde Respaldo</button>' +
                '<input id="input-restaurar-archivo" type="file" accept=".json,application/json,text/plain,*/*" class="oculto">' +
              '</div>' +
            '</div>' +

            '<form id="form-cambiar-password" class="tarjeta-config" novalidate>' +
              '<h3>Seguridad — Cambiar Contraseña</h3>' +
              '<div class="campo-grupo">' +
                '<label for="pwd-actual">Contraseña actual</label>' +
                '<input id="pwd-actual" type="password" autocomplete="current-password" required>' +
              '</div>' +
              '<div class="campo-grupo">' +
                '<label for="pwd-nueva">Nueva contraseña</label>' +
                '<input id="pwd-nueva" type="password" autocomplete="new-password" required placeholder="Mínimo 4 caracteres">' +
              '</div>' +
              '<button type="submit" class="btn btn-secundario btn-ancho-completo">🔒 Actualizar Contraseña</button>' +
            '</form>' +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  /**
   * Genera el HTML imprimible para el Estado de Cuenta Corriente [Año].
   * Parámetros:
   *   - cliente (object): Cliente abierto.
   *   - anio (string): Año abierto.
   *   - configUsuario (object): Datos bancarios y firma del contador.
   * Devuelve:
   *   - (string): HTML listo para #area-impresion.
   */
  function renderImpresionEstadoCuenta(cliente, anio, configUsuario) {
    var carpeta = cliente.anios[anio] || { movimientos: [] };
    var calculo = dataApi.calcularSaldosMovimientos(carpeta.movimientos || []);
    var pie = utils.formatearPieBancario(configUsuario);

    var filas = calculo.filas.map(function (f) {
      return (
        '<tr>' +
          '<td>' + utils.escaparHtml(utils.formatearFechaCorta(f.fecha)) + '</td>' +
          '<td>' + utils.escaparHtml(f.concepto) + '</td>' +
          '<td>' + utils.escaparHtml(f.docPago || '') + '</td>' +
          '<td class="col-num">' + (f.debe > 0 ? utils.escaparHtml(utils.formatearQuetzales(f.debe)) : '') + '</td>' +
          '<td class="col-num">' + (f.haber > 0 ? utils.escaparHtml(utils.formatearQuetzales(f.haber)) : '') + '</td>' +
          '<td class="col-num"><strong>' + utils.escaparHtml(utils.formatearQuetzales(f.saldoCalculado)) + '</strong></td>' +
        '</tr>'
      );
    }).join('');

    return (
      '<div class="reporte-impresion-cabecera">' +
        '<h2>Estado de Cuenta Corriente ' + utils.escaparHtml(anio) + '</h2>' +
        '<div><strong>Cliente:</strong> ' + utils.escaparHtml(cliente.nombre) + ' &nbsp;|&nbsp; <strong>NIT:</strong> ' + utils.escaparHtml(cliente.nit || 'Sin NIT') + '</div>' +
        '<div><strong>Fecha de impresión:</strong> ' + utils.escaparHtml(utils.formatearFechaLarga(utils.obtenerFechaHoyISO())) + '</div>' +
      '</div>' +
      '<div class="tabla-contenedor">' +
        '<table class="tabla-datos tabla-excel">' +
          '<thead><tr><th>Fecha</th><th>Concepto</th><th>Doc. Pago</th><th class="col-num">Debe</th><th class="col-num">Haber</th><th class="col-num">Saldo</th></tr></thead>' +
          '<tbody>' + (filas || '<tr><td colspan="6" style="text-align:center;">Sin movimientos</td></tr>') + '</tbody>' +
          '<tfoot><tr><td colspan="3">TOTALES</td><td class="col-num">' + utils.escaparHtml(utils.formatearQuetzales(calculo.totalDebe)) + '</td><td class="col-num">' + utils.escaparHtml(utils.formatearQuetzales(calculo.totalHaber)) + '</td><td class="col-num">' + utils.escaparHtml(utils.formatearQuetzales(calculo.saldoFinal)) + '</td></tr></tfoot>' +
        '</table>' +
      '</div>' +
      (pie ? '<p style="margin-top:16px;text-align:center;font-weight:700;font-size:10.5pt;">' + utils.escaparHtml(pie) + '</p>' : '')
    );
  }

  /**
   * Genera el HTML imprimible del reporte global de recibos filtrados.
   * Parámetros:
   *   - usuario (object): Usuario activo.
   *   - filtros (object): Filtros activos.
   * Devuelve:
   *   - (string): HTML listo para #area-impresion.
   */
  function renderImpresionGlobales(usuario, filtros) {
    var reporte = dataApi.obtenerRecibosGlobalesFiltrados(usuario, filtros);
    var filas = reporte.items.map(function (item) {
      var r = item.recibo;
      var est = r.cancelado ? 'CANCELADO' : 'PENDIENTE';
      return (
        '<tr>' +
          '<td>' + utils.escaparHtml(utils.formatearFechaCorta(r.fecha)) + '</td>' +
          '<td>#' + utils.escaparHtml(utils.formatearNumeroRecibo(r.numero)) + '</td>' +
          '<td>' + utils.escaparHtml(item.clienteNombre) + '</td>' +
          '<td>' + utils.escaparHtml(r.concepto) + '</td>' +
          '<td>' + est + '</td>' +
          '<td class="col-num">' + utils.escaparHtml(utils.formatearQuetzales(r.monto)) + '</td>' +
        '</tr>'
      );
    }).join('');

    return (
      '<div class="reporte-impresion-cabecera">' +
        '<h2>Reporte de Recibos — ' + utils.escaparHtml(usuario.nombre) + '</h2>' +
        '<div><strong>Total Emitido:</strong> ' + utils.escaparHtml(utils.formatearQuetzales(reporte.totalEmitido)) +
          ' &nbsp;|&nbsp; <strong>Cobrado:</strong> ' + utils.escaparHtml(utils.formatearQuetzales(reporte.totalCobrado)) +
          ' &nbsp;|&nbsp; <strong>Pendiente:</strong> ' + utils.escaparHtml(utils.formatearQuetzales(reporte.totalPendiente)) + '</div>' +
      '</div>' +
      '<div class="tabla-contenedor">' +
        '<table class="tabla-datos">' +
          '<thead><tr><th>Fecha</th><th>Recibo</th><th>Cliente</th><th>Concepto</th><th>Estado</th><th class="col-num">Monto</th></tr></thead>' +
          '<tbody>' + (filas || '<tr><td colspan="6" style="text-align:center;">Sin recibos</td></tr>') + '</tbody>' +
        '</table>' +
      '</div>'
    );
  }

  globalScope.RecibosViews = {
    svgCarpetaAmarilla: svgCarpetaAmarilla,
    svgHojaExcel: svgHojaExcel,
    svgRecibo: svgRecibo,
    renderHojaReciboHtml: renderHojaReciboHtml,
    renderVistaClientes: renderVistaClientes,
    renderVistaAniosCliente: renderVistaAniosCliente,
    renderVistaContenidoAnio: renderVistaContenidoAnio,
    renderVistaEstadoCuenta: renderVistaEstadoCuenta,
    renderVistaRecibo: renderVistaRecibo,
    renderVistaGlobales: renderVistaGlobales,
    renderVistaConfiguracion: renderVistaConfiguracion,
    renderImpresionEstadoCuenta: renderImpresionEstadoCuenta,
    renderImpresionGlobales: renderImpresionGlobales
  };
})(typeof window !== 'undefined' ? window : globalThis);
