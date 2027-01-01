/*
 * ============================================================================
 * Archivo: recibos-contables/js/utils.js
 * Propósito: Reúne utilidades puras de formato guatemalteco (Quetzales Q),
 *            conversión exacta de números a letras, manejo de fechas locales,
 *            sanitización de nombres de carpeta/archivo para Windows, hash
 *            SHA-256 sin dependencias externas y exportadores (CSV, HTML
 *            independiente e imagen PNG en Canvas lista para WhatsApp).
 * Conexiones:
 *   - Consumido por: js/data.js, js/storage.js, js/views.js y js/app.js
 *     a través del objeto global window.RecibosUtils.
 *   - Exportable vía module.exports para pruebas unitarias en Node.js.
 * ============================================================================
 */
(function (globalScope) {
  'use strict';

  var MESES_LARGOS = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
  ];

  var MESES_CORTOS = [
    'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
    'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'
  ];

  var NOMBRES_RESERVADOS_WINDOWS = {
    CON: true, PRN: true, AUX: true, NUL: true,
    COM1: true, COM2: true, COM3: true, COM4: true, COM5: true,
    COM6: true, COM7: true, COM8: true, COM9: true,
    LPT1: true, LPT2: true, LPT3: true, LPT4: true, LPT5: true,
    LPT6: true, LPT7: true, LPT8: true, LPT9: true
  };

  /**
   * Formatea un valor numérico con coma para miles, punto decimal y 2 decimales fijos,
   * sin depender de la configuración regional del navegador.
   * Parámetros:
   *   - monto (number|string): Valor numérico a formatear.
   * Devuelve:
   *   - (string): Número formateado (ej. "1,600.00" o "-200.00").
   */
  function formatearNumero(monto) {
    var numero = Number(monto);
    if (!isFinite(numero)) {
      numero = 0;
    }

    // Separar signo negativo y redondear a 2 decimales exactos
    var esNegativo = numero < 0;
    var absoluto = Math.abs(numero);
    var fijo = absoluto.toFixed(2);
    var partes = fijo.split('.');

    // Insertar comas cada 3 dígitos en la parte entera
    var enteraConComas = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (esNegativo ? '-' : '') + enteraConComas + '.' + partes[1];
  }

  /**
   * Formatea un monto monetario en Quetzales de Guatemala (ej. "Q 1,600.00").
   * Parámetros:
   *   - monto (number|string): Cantidad en Quetzales.
   * Devuelve:
   *   - (string): Monto formateado con símbolo Q (o "-Q 200.00" si es negativo).
   */
  function formatearQuetzales(monto) {
    var numero = Number(monto);
    if (!isFinite(numero)) {
      numero = 0;
    }

    // Evitar "-Q 0.00" cuando un redondeo negativo llega a cero
    if (Math.abs(numero) < 0.005) {
      return 'Q 0.00';
    }

    var esNegativo = numero < 0;
    var textoNumero = formatearNumero(Math.abs(numero));
    return (esNegativo ? '-Q ' : 'Q ') + textoNumero;
  }

  /**
   * Convierte un número de 0 a 999 a letras en español.
   * Parámetros:
   *   - n (number): Entero entre 0 y 999.
   *   - apocopar (boolean): Si es true convierte uno->un, veintiuno->veintiún, etc.
   * Devuelve:
   *   - (string): Representación en palabras (en minúsculas).
   */
  function convertirGrupoMenorMil(n, apocopar) {
    var unidades = [
      '', apocopar ? 'un' : 'uno', 'dos', 'tres', 'cuatro',
      'cinco', 'seis', 'siete', 'ocho', 'nueve'
    ];
    var especiales = [
      'diez', 'once', 'doce', 'trece', 'catorce',
      'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve'
    ];
    var decenas = [
      '', '', 'veinte', 'treinta', 'cuarenta',
      'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'
    ];
    var centenas = [
      '', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos',
      'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'
    ];

    if (n === 0) {
      return '';
    }
    // Regla del 100 exacto: se escribe "cien", no "ciento"
    if (n === 100) {
      return 'cien';
    }

    var c = Math.floor(n / 100);
    var resto = n % 100;
    var salida = '';

    if (c > 0) {
      salida += centenas[c];
    }

    if (resto > 0) {
      if (salida) {
        salida += ' ';
      }

      if (resto < 10) {
        salida += unidades[resto];
      } else if (resto < 20) {
        salida += especiales[resto - 10];
      } else if (resto === 20) {
        salida += 'veinte';
      } else if (resto < 30) {
        var uVeinti = resto - 20;
        var sufijosVeinti = [
          '', apocopar ? 'veintiún' : 'veintiuno', 'veintidós', 'veintitrés',
          'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'
        ];
        salida += sufijosVeinti[uVeinti];
      } else {
        var d = Math.floor(resto / 10);
        var u = resto % 10;
        salida += decenas[d];
        if (u > 0) {
          salida += ' y ' + unidades[u];
        }
      }
    }

    return salida;
  }

  /**
   * Convierte un entero entre 0 y 999,999,999 a letras con apócope masculino
   * adecuado para acompañar sustantivos como "quetzales" o "centavos".
   * Parámetros:
   *   - entero (number): Valor entero no negativo.
   * Devuelve:
   *   - (string): Texto en minúsculas representando el número.
   */
  function convertirEnteroALetras(entero) {
    if (entero === 0) {
      return 'cero';
    }

    var millones = Math.floor(entero / 1000000);
    var miles = Math.floor((entero % 1000000) / 1000);
    var unidades = entero % 1000;
    var partes = [];

    // Bloque de millones: "un millón" o "[n] millones"
    if (millones === 1) {
      partes.push('un millón');
    } else if (millones > 1) {
      partes.push(convertirGrupoMenorMil(millones, true) + ' millones');
    }

    // Bloque de miles: "mil" sin "un" cuando vale exactamente 1
    if (miles === 1) {
      partes.push('mil');
    } else if (miles > 1) {
      partes.push(convertirGrupoMenorMil(miles, true) + ' mil');
    }

    // Bloque final de 1 a 999 siempre apocopado antes de "quetzal/quetzales"
    if (unidades > 0) {
      partes.push(convertirGrupoMenorMil(unidades, true));
    }

    return partes.join(' ');
  }

  /**
   * Convierte un monto en Quetzales (0 hasta 999,999,999.99) a texto formal
   * para recibos contables en Guatemala.
   * Parámetros:
   *   - monto (number|string): Monto numérico a convertir.
   * Devuelve:
   *   - (string): Texto en letras con mayúscula inicial y punto final
   *               (ej. "Doscientos quetzales exactos.").
   */
  function numeroALetrasQuetzales(monto) {
    var numero = Number(monto);
    if (!isFinite(numero) || numero < 0) {
      numero = 0;
    }

    // Trabajar en centavos enteros evita errores típicos de punto flotante (ej. 1.005)
    var totalCentavos = Math.round(numero * 100);
    if (totalCentavos > 99999999999) {
      return 'Monto excede el límite soportado.';
    }

    var enteros = Math.floor(totalCentavos / 100);
    var centavos = totalCentavos % 100;

    // Construir la frase de la parte entera y el sustantivo de moneda
    var textoEntero = convertirEnteroALetras(enteros);
    var moneda;
    if (enteros === 1) {
      moneda = 'quetzal';
    } else if (enteros >= 1000000 && enteros % 1000000 === 0) {
      // Regla gramatical del español: "Un millón de quetzales"
      moneda = 'de quetzales';
    } else {
      moneda = 'quetzales';
    }

    // Construir la terminación de centavos o exactitud
    var textoCentavos;
    if (centavos === 0) {
      textoCentavos = enteros === 1 ? 'exacto.' : 'exactos.';
    } else if (centavos === 1) {
      textoCentavos = 'con un centavo.';
    } else {
      textoCentavos = 'con ' + convertirGrupoMenorMil(centavos, true) + ' centavos.';
    }

    var resultado = textoEntero + ' ' + moneda + ' ' + textoCentavos;
    return resultado.charAt(0).toUpperCase() + resultado.slice(1);
  }

  /**
   * Obtiene la fecha local del equipo en formato ISO corto "YYYY-MM-DD"
   * (no usa toISOString para evitar adelantar un día en zona horaria UTC-6 de Guatemala).
   * Parámetros:
   *   - fechaBase (Date, opcional): Fecha específica; si se omite usa hoy.
   * Devuelve:
   *   - (string): Fecha en formato "YYYY-MM-DD".
   */
  function obtenerFechaHoyISO(fechaBase) {
    var fecha = fechaBase instanceof Date ? fechaBase : new Date();
    var anio = fecha.getFullYear();
    var mes = String(fecha.getMonth() + 1).padStart(2, '0');
    var dia = String(fecha.getDate()).padStart(2, '0');
    return anio + '-' + mes + '-' + dia;
  }

  /**
   * Convierte una fecha ISO "YYYY-MM-DD" a formato corto "DD/MM/YYYY".
   * Parámetros:
   *   - fechaISO (string): Fecha en formato "YYYY-MM-DD".
   * Devuelve:
   *   - (string): Fecha formateada "DD/MM/YYYY" o cadena vacía si no es válida.
   */
  function formatearFechaCorta(fechaISO) {
    if (!fechaISO || typeof fechaISO !== 'string') {
      return '';
    }
    var coincidencia = /^(\d{4})-(\d{2})-(\d{2})/.exec(fechaISO.trim());
    if (!coincidencia) {
      return fechaISO;
    }
    return coincidencia[3] + '/' + coincidencia[2] + '/' + coincidencia[1];
  }

  /**
   * Convierte una fecha ISO "YYYY-MM-DD" a formato largo en español
   * (ej. "15 de enero de 2026").
   * Parámetros:
   *   - fechaISO (string): Fecha en formato "YYYY-MM-DD".
   * Devuelve:
   *   - (string): Fecha legible para el recibo.
   */
  function formatearFechaLarga(fechaISO) {
    if (!fechaISO || typeof fechaISO !== 'string') {
      return '';
    }
    var coincidencia = /^(\d{4})-(\d{2})-(\d{2})/.exec(fechaISO.trim());
    if (!coincidencia) {
      return fechaISO;
    }
    var anio = coincidencia[1];
    var mesIndice = parseInt(coincidencia[2], 10) - 1;
    var dia = parseInt(coincidencia[3], 10);
    var nombreMes = MESES_LARGOS[mesIndice] || coincidencia[2];
    return dia + ' de ' + nombreMes + ' de ' + anio;
  }

  /**
   * Obtiene una etiqueta compacta mes-año (ej. "Ene 2025") para mostrar en nombres de recibo.
   * Parámetros:
   *   - fechaISO (string): Fecha en formato "YYYY-MM-DD".
   * Devuelve:
   *   - (string): Mes abreviado y año.
   */
  function obtenerMesCortoAnio(fechaISO) {
    if (!fechaISO || typeof fechaISO !== 'string') {
      return '';
    }
    var coincidencia = /^(\d{4})-(\d{2})-(\d{2})/.exec(fechaISO.trim());
    if (!coincidencia) {
      return '';
    }
    var mesIndice = parseInt(coincidencia[2], 10) - 1;
    var mesCorto = MESES_CORTOS[mesIndice] || coincidencia[2];
    return mesCorto + ' ' + coincidencia[1];
  }

  /**
   * Avanza en un mes el último nombre de mes en español detectado dentro de un concepto.
   * Si pasa de diciembre a enero y existe un año 20XX inmediato, incrementa también el año.
   * Parámetros:
   *   - texto (string): Concepto original del recibo.
   * Devuelve:
   *   - (string): Concepto actualizado al mes siguiente (o igual si no contiene mes).
   */
  function avanzarMesEnConcepto(texto) {
    if (!texto || typeof texto !== 'string') {
      return '';
    }

    // Buscar todas las menciones de meses completos y tomar la última (suele ser el período cobrado)
    var regex = /\b(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(\s+(?:de\s+|del\s+)?)(20\d{2})?\b/gi;
    var ultimaCoincidencia = null;
    var actual;
    while ((actual = regex.exec(texto)) !== null) {
      ultimaCoincidencia = {
        texto: actual[0],
        mes: actual[1],
        separador: actual[2] || '',
        anio: actual[3] || '',
        inicio: actual.index,
        fin: actual.index + actual[0].length
      };
    }

    if (!ultimaCoincidencia) {
      return texto;
    }

    var mesMinus = ultimaCoincidencia.mes.toLowerCase();
    if (mesMinus === 'setiembre') {
      mesMinus = 'septiembre';
    }
    var indice = MESES_LARGOS.indexOf(mesMinus);
    if (indice === -1) {
      return texto;
    }

    var siguienteIndice = (indice + 1) % 12;
    var nuevoMes = MESES_LARGOS[siguienteIndice];

    // Preservar mayúscula total o inicial del mes original
    if (ultimaCoincidencia.mes === ultimaCoincidencia.mes.toUpperCase()) {
      nuevoMes = nuevoMes.toUpperCase();
    } else if (ultimaCoincidencia.mes.charAt(0) === ultimaCoincidencia.mes.charAt(0).toUpperCase()) {
      nuevoMes = nuevoMes.charAt(0).toUpperCase() + nuevoMes.slice(1);
    }

    // Incrementar año si saltamos de diciembre a enero y había año inmediato
    var nuevoAnio = ultimaCoincidencia.anio;
    if (indice === 11 && nuevoAnio) {
      nuevoAnio = String(parseInt(nuevoAnio, 10) + 1);
    }

    // Mantener el separador exacto solo si hubo año presente
    var reemplazo = nuevoAnio
      ? (nuevoMes + ultimaCoincidencia.separador + nuevoAnio)
      : (nuevoMes + ultimaCoincidencia.separador);

    return texto.slice(0, ultimaCoincidencia.inicio) + reemplazo + texto.slice(ultimaCoincidencia.fin);
  }

  /**
   * Formatea un número correlativo de recibo con al menos 3 dígitos (ej. 1 -> "001").
   * Parámetros:
   *   - numero (number|string): Número correlativo del recibo.
   * Devuelve:
   *   - (string): Número con ceros a la izquierda.
   */
  /**
   * Indica si el documento corresponde a una Factura en lugar de un Recibo interno.
   * Parámetros:
   *   - recibo (object): Objeto recibo/documento.
   * Devuelve:
   *   - (boolean): true si tipoDocumento === 'factura'.
   */
  function esDocumentoFactura(recibo) {
    return Boolean(recibo && recibo.tipoDocumento === 'factura');
  }

  /**
   * Devuelve la etiqueta corta del documento de respaldo para listas, estado de cuenta
   * y encabezados (ej. "Factura FEL-12345" o "Recibo #001").
   * Parámetros:
   *   - recibo (object): Objeto recibo/documento.
   * Devuelve:
   *   - (string): Etiqueta legible del documento.
   */
  function obtenerEtiquetaDocumento(recibo) {
    if (esDocumentoFactura(recibo)) {
      var numFac = String((recibo && recibo.numeroFactura) || '').trim();
      return 'Factura ' + (numFac || ('#' + formatearNumeroRecibo(recibo.numero)));
    }
    return 'Recibo #' + formatearNumeroRecibo(recibo && recibo.numero);
  }

  function formatearNumeroRecibo(numero) {
    var limpio = String(numero || '').replace(/\D+/g, '');
    if (!limpio) {
      return '001';
    }
    var n = parseInt(limpio, 10);
    if (!isFinite(n) || n <= 0) {
      return '001';
    }
    return String(n).padStart(3, '0');
  }

  /**
   * Convierte un texto cualquiera en un nombre seguro de carpeta o archivo en Windows
   * y compatible con File System Access API (quita caracteres prohibidos, nombres
   * reservados y puntos/espacios al final como ocurre en "S.A.").
   * Parámetros:
   *   - nombre (string): Nombre original (ej. "TRUE CORPORATION, S.A.").
   * Devuelve:
   *   - (string): Nombre sanitizado de máximo 80 caracteres.
   */
  function sanitizarNombreArchivoWindows(nombre) {
    var limpio = String(nombre || '');
    // Reemplazar caracteres de control y prohibidos en NTFS/FAT
    limpio = limpio.replace(/[\x00-\x1f<>:"/\\|?*]+/g, ' ');
    // Colapsar espacios consecutivos
    limpio = limpio.replace(/\s+/g, ' ').trim();
    // Eliminar puntos y espacios al inicio y al final (Windows rechaza carpetas terminadas en ".")
    limpio = limpio.replace(/^[.\s]+|[.\s]+$/g, '');

    if (!limpio) {
      return 'Sin_Nombre';
    }

    // Evitar nombres reservados del sistema operativo Windows
    var baseMayus = limpio.split('.')[0].toUpperCase();
    if (NOMBRES_RESERVADOS_WINDOWS[baseMayus]) {
      limpio = '_' + limpio;
    }

    // Limitar longitud para evitar rutas excesivamente largas en Windows
    if (limpio.length > 80) {
      limpio = limpio.slice(0, 80).replace(/[.\s]+$/g, '');
    }

    return limpio || 'Sin_Nombre';
  }

  /**
   * Genera un identificador único con prefijo legible.
   * Parámetros:
   *   - prefijo (string): Etiqueta corta para reconocer el tipo (ej. "rec", "cli", "mov").
   * Devuelve:
   *   - (string): ID único.
   */
  function generarId(prefijo) {
    var p = prefijo || 'id';
    var tiempo = Date.now().toString(36);
    var azar = Math.random().toString(36).slice(2, 8);
    return p + '_' + tiempo + '_' + azar;
  }

  /**
   * Escapa caracteres especiales HTML para evitar inyección de etiquetas en el DOM.
   * Parámetros:
   *   - texto (any): Valor a escapar.
   * Devuelve:
   *   - (string): Texto seguro para insertar en HTML.
   */
  function escaparHtml(texto) {
    return String(texto == null ? '' : texto)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Calcula SHA-256 en JavaScript puro (síncrono, sin depender de crypto.subtle),
   * permitiendo autenticación idéntica en http://localhost, https:// y file://.
   * Parámetros:
   *   - texto (string): Cadena de entrada a resumir.
   * Devuelve:
   *   - (string): Hash hexadecimal de 64 caracteres.
   */
  function sha256Puro(texto) {
    function rotarDerecha(valor, bits) {
      return (valor >>> bits) | (valor << (32 - bits));
    }

    var k = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];

    var h0 = 0x6a09e667;
    var h1 = 0xbb67ae85;
    var h2 = 0x3c6ef372;
    var h3 = 0xa54ff53a;
    var h4 = 0x510e527f;
    var h5 = 0x9b05688c;
    var h6 = 0x1f83d9ab;
    var h7 = 0x5be0cd19;

    // Convertir cadena UTF-8 a arreglo de bytes
    var utf8 = unescape(encodeURIComponent(String(texto)));
    var bytes = [];
    for (var i = 0; i < utf8.length; i++) {
      bytes.push(utf8.charCodeAt(i));
    }

    // Agregar bit de relleno y longitud en bits (big-endian 64-bit)
    var longitudBits = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) {
      bytes.push(0);
    }
    var bitsAltos = Math.floor(longitudBits / 0x100000000);
    var bitsBajos = longitudBits >>> 0;
    bytes.push((bitsAltos >>> 24) & 0xff, (bitsAltos >>> 16) & 0xff, (bitsAltos >>> 8) & 0xff, bitsAltos & 0xff);
    bytes.push((bitsBajos >>> 24) & 0xff, (bitsBajos >>> 16) & 0xff, (bitsBajos >>> 8) & 0xff, bitsBajos & 0xff);

    var w = new Array(64);
    for (var offset = 0; offset < bytes.length; offset += 64) {
      for (var t = 0; t < 16; t++) {
        var idx = offset + t * 4;
        w[t] = (bytes[idx] << 24) | (bytes[idx + 1] << 16) | (bytes[idx + 2] << 8) | bytes[idx + 3];
      }
      for (t = 16; t < 64; t++) {
        var s0 = rotarDerecha(w[t - 15], 7) ^ rotarDerecha(w[t - 15], 18) ^ (w[t - 15] >>> 3);
        var s1 = rotarDerecha(w[t - 2], 17) ^ rotarDerecha(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }

      var a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (t = 0; t < 64; t++) {
        var S1 = rotarDerecha(e, 6) ^ rotarDerecha(e, 11) ^ rotarDerecha(e, 25);
        var ch = (e & f) ^ ((~e) & g);
        var temp1 = (h + S1 + ch + k[t] + w[t]) | 0;
        var S0 = rotarDerecha(a, 2) ^ rotarDerecha(a, 13) ^ rotarDerecha(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var temp2 = (S0 + maj) | 0;

        h = g; g = f; f = e; e = (d + temp1) | 0;
        d = c; c = b; b = a; a = (temp1 + temp2) | 0;
      }

      h0 = (h0 + a) | 0;
      h1 = (h1 + b) | 0;
      h2 = (h2 + c) | 0;
      h3 = (h3 + d) | 0;
      h4 = (h4 + e) | 0;
      h5 = (h5 + f) | 0;
      h6 = (h6 + g) | 0;
      h7 = (h7 + h) | 0;
    }

    function aHex(num) {
      return ('00000000' + (num >>> 0).toString(16)).slice(-8);
    }

    return aHex(h0) + aHex(h1) + aHex(h2) + aHex(h3) + aHex(h4) + aHex(h5) + aHex(h6) + aHex(h7);
  }

  /**
   * Genera un hash SHA-256 combinado con sal por usuario para almacenar contraseñas
   * sin texto plano.
   * Parámetros:
   *   - password (string): Contraseña ingresada.
   *   - salt (string): Sal única del usuario.
   * Devuelve:
   *   - (string): Hash hexadecimal de 64 caracteres.
   */
  function hashPassword(password, salt) {
    return sha256Puro(String(salt || '') + '::recibos_gt::' + String(password || ''));
  }

  /**
   * Escapa un valor de celda CSV según RFC 4180 para Excel.
   * Parámetros:
   *   - valor (any): Contenido de la celda.
   * Devuelve:
   *   - (string): Celda segura para CSV.
   */
  function escaparCeldaCsv(valor) {
    var texto = String(valor == null ? '' : valor);
    if (/[",\r\n]/.test(texto)) {
      return '"' + texto.replace(/"/g, '""') + '"';
    }
    return texto;
  }

  /**
   * Genera el contenido CSV (con BOM UTF-8 para tildes y ñ en Excel) del
   * Estado de Cuenta Corriente de un cliente y año.
   * Parámetros:
   *   - cliente (object): Cliente con nombre y nit.
   *   - anio (string): Año de la carpeta (ej. "2025").
   *   - filasConSaldo (Array): Movimientos ordenados con propiedad saldoCalculado.
   *   - totales (object): { totalDebe, totalHaber, saldoFinal }.
   * Devuelve:
   *   - (string): Archivo CSV listo para descargar o guardar en disco.
   */
  function generarCsvEstadoCuenta(cliente, anio, filasConSaldo, totales) {
    var lineas = [];
    lineas.push('Estado de Cuenta Corriente,' + escaparCeldaCsv(anio));
    lineas.push('Cliente,' + escaparCeldaCsv(cliente.nombre));
    lineas.push('NIT,' + escaparCeldaCsv(cliente.nit || 'C/F'));
    lineas.push('');
    lineas.push(['Fecha', 'Concepto', 'Doc. Pago', 'Debe', 'Haber', 'Saldo'].join(','));

    for (var i = 0; i < filasConSaldo.length; i++) {
      var fila = filasConSaldo[i];
      lineas.push([
        escaparCeldaCsv(formatearFechaCorta(fila.fecha)),
        escaparCeldaCsv(fila.concepto),
        escaparCeldaCsv(fila.docPago || ''),
        escaparCeldaCsv(fila.debe > 0 ? formatearNumero(fila.debe) : '0.00'),
        escaparCeldaCsv(fila.haber > 0 ? formatearNumero(fila.haber) : '0.00'),
        escaparCeldaCsv(formatearNumero(fila.saldoCalculado))
      ].join(','));
    }

    lineas.push([
      '',
      escaparCeldaCsv('TOTALES DEL AÑO ' + anio),
      '',
      escaparCeldaCsv(formatearNumero(totales.totalDebe || 0)),
      escaparCeldaCsv(formatearNumero(totales.totalHaber || 0)),
      escaparCeldaCsv(formatearNumero(totales.saldoFinal || 0))
    ].join(','));

    // BOM UTF-8 garantiza que Microsoft Excel reconozca tildes y ñ automáticamente
    return '\uFEFF' + lineas.join('\r\n');
  }

  /**
   * Genera el contenido CSV del reporte global "Recibos por Fecha (Todos)".
   * Parámetros:
   *   - nombreUsuario (string): Nombre del contador activo.
   *   - items (Array): Lista de recibos filtrados con clienteNombre y clienteNit.
   *   - resumen (object): { totalEmitido, totalCobrado, totalPendiente }.
   * Devuelve:
   *   - (string): CSV con BOM UTF-8.
   */
  function generarCsvRecibosGlobales(nombreUsuario, items, resumen) {
    var lineas = [];
    lineas.push('Reporte Global de Recibos,' + escaparCeldaCsv(nombreUsuario));
    lineas.push('Total Emitido,' + escaparCeldaCsv(formatearQuetzales(resumen.totalEmitido)));
    lineas.push('Total Cobrado,' + escaparCeldaCsv(formatearQuetzales(resumen.totalCobrado)));
    lineas.push('Total Pendiente,' + escaparCeldaCsv(formatearQuetzales(resumen.totalPendiente)));
    lineas.push('');
    lineas.push(['No. Recibo', 'Fecha', 'Cliente', 'NIT', 'Concepto', 'Estado', 'Detalle Pago', 'Monto (Q)'].join(','));

    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var r = item.recibo;
      var estado = r.cancelado ? 'CANCELADO' : 'PENDIENTE';
      var detallePago = r.cancelado
        ? ('CANCELADO EL ' + formatearFechaCorta(r.fechaCancelacion) + (r.docPago ? ' ' + r.docPago : ''))
        : '';
      lineas.push([
        escaparCeldaCsv('#' + formatearNumeroRecibo(r.numero)),
        escaparCeldaCsv(formatearFechaCorta(r.fecha)),
        escaparCeldaCsv(item.clienteNombre),
        escaparCeldaCsv(item.clienteNit || 'C/F'),
        escaparCeldaCsv(r.concepto),
        escaparCeldaCsv(estado),
        escaparCeldaCsv(detallePago),
        escaparCeldaCsv(formatearNumero(r.monto))
      ].join(','));
    }

    return '\uFEFF' + lineas.join('\r\n');
  }

  /**
   * Construye la línea estándar de cliente para el recibo: "NOMBRE - NIT #12345678".
   * Parámetros:
   *   - cliente (object): Datos del cliente.
   * Devuelve:
   *   - (string): Texto listo para mostrar en "Recibí de:".
   */
  function formatearLineaCliente(cliente) {
    if (!cliente) {
      return '';
    }
    var nombre = String(cliente.nombre || '').trim();
    var nit = String(cliente.nit || '').trim();
    if (!nit) {
      return nombre;
    }
    // Evitar duplicar el símbolo "#" si el usuario ya lo escribió
    var nitLimpio = nit.replace(/^#\s*/, '');
    return nombre + ' - NIT #' + nitLimpio;
  }

  /**
   * Calcula el resumen de pagos de un recibo (total abonado, saldo pendiente y estado).
   * Compatible tanto con el nuevo esquema (recibo.abonos[]) como con recibos antiguos
   * que solo tenían cancelado=true sin arreglo de abonos.
   * Parámetros:
   *   - recibo (object): Objeto recibo.
   * Devuelve:
   *   - (object): { monto, totalAbonado, saldoPendiente, estado, abonos, ultimoAbono }.
   *     estado: 'pendiente' | 'parcial' | 'cancelado'.
   */
  function calcularResumenPagoRecibo(recibo) {
    var r = recibo || {};
    var montoCent = Math.max(0, Math.round((Number(r.monto) || 0) * 100));
    var abonos = Array.isArray(r.abonos) ? r.abonos : [];
    var abonadoCent = 0;
    var ultimoAbono = null;

    if (abonos.length > 0) {
      for (var i = 0; i < abonos.length; i++) {
        var ab = abonos[i];
        if (!ab) { continue; }
        var mCent = Math.max(0, Math.round((Number(ab.monto) || 0) * 100));
        abonadoCent += mCent;
        if (!ultimoAbono || String(ab.fecha || '') >= String(ultimoAbono.fecha || '')) {
          ultimoAbono = ab;
        }
      }
    } else if (r.cancelado && montoCent > 0) {
      // Compatibilidad con recibos heredados o vista previa rápida sin lista de abonos
      abonadoCent = montoCent;
      ultimoAbono = {
        id: '',
        fecha: r.fechaCancelacion || r.fecha || '',
        monto: montoCent / 100,
        docPago: r.docPago || '',
        nota: ''
      };
    }

    var saldoCent = Math.max(0, montoCent - abonadoCent);
    var estado = 'pendiente';
    if (montoCent > 0 && saldoCent === 0 && (abonadoCent > 0 || r.cancelado)) {
      estado = 'cancelado';
    } else if (abonadoCent > 0 && saldoCent > 0) {
      estado = 'parcial';
    }

    return {
      monto: montoCent / 100,
      totalAbonado: abonadoCent / 100,
      saldoPendiente: saldoCent / 100,
      estado: estado,
      abonos: abonos,
      ultimoAbono: ultimoAbono
    };
  }

  /**
   * Genera un resumen textual corto de los abonos registrados en un recibo.
   * Parámetros:
   *   - recibo (object): Objeto recibo.
   * Devuelve:
   *   - (string): Ej. "10/02/2026 Q 200.00 (T#123) · 15/02/2026 Q 400.00 (T#456)" o "".
   */
  function formatearDetalleAbonos(recibo) {
    var resumen = calcularResumenPagoRecibo(recibo);
    if (!resumen.abonos || resumen.abonos.length === 0) {
      return '';
    }
    var partes = [];
    for (var i = 0; i < resumen.abonos.length; i++) {
      var ab = resumen.abonos[i];
      var f = ab.fecha ? formatearFechaCorta(ab.fecha) : '';
      var m = formatearQuetzales(ab.monto);
      var doc = String(ab.docPago || '').trim();
      partes.push((f ? f + ' ' : '') + m + (doc ? ' (' + doc + ')' : ''));
    }
    return partes.join(' · ');
  }

  /**
   * Construye el texto oficial de estado de pago del recibo (CANCELADO o ABONADO PARCIAL).
   * Parámetros:
   *   - recibo (object): Objeto recibo.
   * Devuelve:
   *   - (string): Texto principal del sello o vacío si está pendiente sin abonos.
   */
  function formatearTextoCancelacion(recibo) {
    var resumen = calcularResumenPagoRecibo(recibo);
    if (resumen.estado === 'pendiente') {
      return '';
    }
    if (resumen.estado === 'parcial') {
      return 'ABONADO ' + formatearQuetzales(resumen.totalAbonado) + ' — SALDO PENDIENTE: ' + formatearQuetzales(resumen.saldoPendiente);
    }
    var ultimo = resumen.ultimoAbono;
    var fechaRef = (ultimo && ultimo.fecha) || (recibo && recibo.fechaCancelacion) || (recibo && recibo.fecha);
    var fecha = fechaRef ? formatearFechaCorta(fechaRef) : '';
    var doc = String((ultimo && ultimo.docPago) || (recibo && recibo.docPago) || '').trim();
    if (resumen.abonos && resumen.abonos.length > 1) {
      return 'CANCELADO EL ' + fecha + ' (' + resumen.abonos.length + ' abonos)';
    }
    return 'CANCELADO EL ' + fecha + (doc ? ' ' + doc : '');
  }

  /**
   * Construye el pie de página bancario del recibo según la configuración del usuario.
   * Parámetros:
   *   - configUsuario (object): Configuración con cuentaBancaria y titularCuenta.
   * Devuelve:
   *   - (string): Texto del pie de página.
   */
  function formatearPieBancario(configUsuario) {
    var cfg = configUsuario || {};
    var partes = [];
    if (cfg.cuentaBancaria && String(cfg.cuentaBancaria).trim()) {
      partes.push(String(cfg.cuentaBancaria).trim());
    }
    if (cfg.titularCuenta && String(cfg.titularCuenta).trim()) {
      partes.push('Titular: ' + String(cfg.titularCuenta).trim());
    }
    return partes.join(' | ');
  }

  /**
   * Genera un documento HTML autocontenido con el formato exacto del recibo para
   * guardarse dentro de la carpeta vinculada de Windows (/Clientes/[Cliente]/[Año]/).
   * Parámetros:
   *   - recibo (object): Datos del recibo.
   *   - cliente (object): Cliente dueño de la carpeta.
   *   - configUsuario (object): Firma y datos bancarios del usuario.
   * Devuelve:
   *   - (string): Código HTML completo e independiente.
   */
  function generarHtmlReciboIndependiente(recibo, cliente, configUsuario) {
    var esFactura = esDocumentoFactura(recibo);
    var numFmt = formatearNumeroRecibo(recibo.numero);
    var tituloDoc = esFactura ? 'FACTURA' : 'RECIBO';
    var numVisible = esFactura ? (String(recibo.numeroFactura || '').trim() || numFmt) : numFmt;
    var etiquetaDoc = obtenerEtiquetaDocumento(recibo);
    var montoFmt = formatearQuetzales(recibo.monto);
    var letras = numeroALetrasQuetzales(recibo.monto);
    var clienteLinea = formatearLineaCliente(cliente);
    var resumenPago = calcularResumenPagoRecibo(recibo);
    var textoCancelacion = formatearTextoCancelacion(recibo);
    var detalleAbonos = formatearDetalleAbonos(recibo);
    var ciudad = (recibo.ciudad || (configUsuario && configUsuario.ciudadDefecto) || 'Villa Nueva').trim();
    var fechaLarga = formatearFechaLarga(recibo.fecha);
    var nombreFirma = (configUsuario && configUsuario.nombreFirma) ? configUsuario.nombreFirma : '';
    var firmaImagen = (configUsuario && typeof configUsuario.firmaImagen === 'string' && configUsuario.firmaImagen.indexOf('data:image/') === 0)
      ? configUsuario.firmaImagen
      : '';
    var pie = formatearPieBancario(configUsuario);

    var bloqueEstado = '';
    if (resumenPago.estado === 'cancelado') {
      bloqueEstado = '<div class="sello-cancelado">' + escaparHtml(textoCancelacion) + '</div>' +
        (resumenPago.abonos.length > 1 && detalleAbonos
          ? '<div class="detalle-abonos-recibo">Pagos: ' + escaparHtml(detalleAbonos) + '</div>'
          : '');
    } else if (resumenPago.estado === 'parcial') {
      bloqueEstado = '<div class="sello-parcial">' + escaparHtml(textoCancelacion) + '</div>' +
        (detalleAbonos
          ? '<div class="detalle-abonos-recibo">Abonos: ' + escaparHtml(detalleAbonos) + '</div>'
          : '');
    } else {
      bloqueEstado = '<div class="etiqueta-pendiente">Estado: PENDIENTE DE PAGO</div>';
    }

    return [
      '<!DOCTYPE html>',
      '<html lang="es">',
      '<head>',
      '<meta charset="UTF-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
      '<title>' + escaparHtml(etiquetaDoc) + ' - ' + escaparHtml(cliente.nombre) + '</title>',
      '<style>',
      '  body { font-family: "Segoe UI", Arial, sans-serif; background: #eef2f6; margin: 0; padding: 24px; color: #0f172a; }',
      '  .recibo { max-width: 820px; margin: 0 auto; background: #fff; border: 3px double #1e3a8a; border-radius: 6px; padding: 34px 38px; box-shadow: 0 4px 16px rgba(15,23,42,0.08); }',
      '  .encabezado { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #1e3a8a; padding-bottom: 16px; margin-bottom: 22px; }',
      '  .titulo { font-size: 30px; font-weight: 800; color: #1e3a8a; letter-spacing: 2px; margin: 0; }',
      '  .correlativo { font-size: 20px; font-weight: 700; color: #b91c1c; margin-top: 4px; }',
      '  .valor-box { border: 2px solid #0f172a; background: #f8fafc; padding: 10px 18px; border-radius: 4px; font-size: 21px; font-weight: 800; white-space: nowrap; }',
      '  .valor-box span { font-size: 15px; font-weight: 600; color: #334155; display: block; margin-bottom: 2px; }',
      '  .fila { display: flex; gap: 12px; align-items: baseline; margin: 16px 0; font-size: 17px; }',
      '  .etiqueta { font-weight: 700; min-width: 155px; color: #1e293b; }',
      '  .linea { flex: 1; border-bottom: 1.5px solid #475569; padding-bottom: 4px; min-height: 24px; }',
      '  .estado-wrap { margin: 22px 0; text-align: center; }',
      '  .sello-cancelado { display: inline-block; border: 3px solid #15803d; color: #15803d; background: #f0fdf4; padding: 8px 20px; font-size: 17px; font-weight: 800; letter-spacing: 0.6px; border-radius: 4px; }',
      '  .sello-parcial { display: inline-block; border: 3px solid #1d4ed8; color: #1e3a8a; background: #eff6ff; padding: 8px 20px; font-size: 16px; font-weight: 800; letter-spacing: 0.4px; border-radius: 4px; }',
      '  .detalle-abonos-recibo { margin-top: 8px; font-size: 13px; color: #334155; font-weight: 600; }',
      '  .etiqueta-pendiente { display: inline-block; border: 2px dashed #b45309; color: #b45309; background: #fffbeb; padding: 6px 18px; font-size: 16px; font-weight: 700; border-radius: 4px; }',
      '  .lugar-fecha { margin: 24px 0 36px 0; font-size: 17px; }',
      '  .firma-wrap { display: flex; justify-content: flex-end; margin: 28px 0 28px 0; }',
      '  .firma { width: 320px; text-align: center; }',
      '  .firma-img-wrap { min-height: 58px; display: flex; align-items: flex-end; justify-content: center; margin-bottom: -14px; }',
      '  .firma-img { max-width: 240px; max-height: 76px; object-fit: contain; pointer-events: none; }',
      '  .firma-linea { border-bottom: 1.5px solid #0f172a; text-align: left; padding-bottom: 6px; margin-bottom: 6px; font-size: 18px; font-weight: 700; }',
      '  .firma-sub { font-size: 14px; color: #334155; font-weight: 600; }',
      '  .firma-nombre { font-size: 15px; font-weight: 700; color: #0f172a; margin-top: 2px; }',
      '  .pie { border-top: 2px solid #1e3a8a; padding-top: 12px; text-align: center; font-size: 14px; font-weight: 600; color: #1e293b; }',
      '  @media print { body { background: #fff; padding: 0; } .recibo { box-shadow: none; } }',
      '</style>',
      '</head>',
      '<body>',
      '<div class="recibo">',
      '  <div class="encabezado">',
      '    <div><p class="titulo">' + escaparHtml(tituloDoc) + '</p><div class="correlativo">No. ' + escaparHtml(numVisible) + '</div></div>',
      '    <div class="valor-box"><span>Valor por:</span>' + escaparHtml(montoFmt) + '</div>',
      '  </div>',
      '  <div class="fila"><div class="etiqueta">Recibí de:</div><div class="linea">' + escaparHtml(clienteLinea) + '</div></div>',
      '  <div class="fila"><div class="etiqueta">La cantidad de:</div><div class="linea">' + escaparHtml(letras) + '</div></div>',
      '  <div class="fila"><div class="etiqueta">Por concepto de:</div><div class="linea">' + escaparHtml(recibo.concepto || '') + '</div></div>',
      '  <div class="estado-wrap">' + bloqueEstado + '</div>',
      '  <div class="lugar-fecha"><strong>Lugar y fecha:</strong> ' + escaparHtml(ciudad + ', ' + fechaLarga + '.') + '</div>',
      '  <div class="firma-wrap"><div class="firma">',
      (firmaImagen ? '    <div class="firma-img-wrap"><img class="firma-img" src="' + escaparHtml(firmaImagen) + '" alt="Firma"></div>' : ''),
      '    <div class="firma-linea">f)</div>',
      '    <div class="firma-sub">Nombre y Firma</div>',
      (nombreFirma ? '    <div class="firma-nombre">' + escaparHtml(nombreFirma) + '</div>' : ''),
      '  </div></div>',
      (pie ? '  <div class="pie">' + escaparHtml(pie) + '</div>' : ''),
      '</div>',
      '</body>',
      '</html>'
    ].join('\n');
  }

  /**
   * Divide un texto largo en múltiples líneas respetando el ancho máximo en un Canvas 2D.
   * Parámetros:
   *   - ctx (CanvasRenderingContext2D): Contexto activo del canvas.
   *   - texto (string): Texto completo a ajustar.
   *   - maxAncho (number): Ancho máximo permitido en píxeles.
   * Devuelve:
   *   - (Array<string>): Líneas resultantes.
   */
  function envolverTextoCanvas(ctx, texto, maxAncho) {
    var palabras = String(texto || '').split(/\s+/);
    var lineas = [];
    var lineaActual = '';

    for (var i = 0; i < palabras.length; i++) {
      var prueba = lineaActual ? (lineaActual + ' ' + palabras[i]) : palabras[i];
      if (ctx.measureText(prueba).width > maxAncho && lineaActual) {
        lineas.push(lineaActual);
        lineaActual = palabras[i];
      } else {
        lineaActual = prueba;
      }
    }
    if (lineaActual) {
      lineas.push(lineaActual);
    }
    return lineas.length ? lineas : [''];
  }

  /**
   * Dibuja un rectángulo con esquinas redondeadas en Canvas 2D (compatible con navegadores antiguos).
   * Parámetros:
   *   - ctx (CanvasRenderingContext2D): Contexto de dibujo.
   *   - x, y, w, h, r (number): Posición, dimensiones y radio.
   * Devuelve:
   *   - (void)
   */
  function trazarRectanguloRedondeado(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  /**
   * Dibuja el recibo completo en alta resolución (1600x1040 px) dentro de un Canvas
   * y dispara la descarga de una imagen PNG lista para enviar por WhatsApp.
   * Parámetros:
   *   - recibo (object): Datos del recibo.
   *   - cliente (object): Cliente asociado.
   *   - configUsuario (object): Configuración de firma y cuenta bancaria.
   * Devuelve:
   *   - (string): Nombre del archivo descargado.
   */
  function dibujarReciboEnCanvasYDescargar(recibo, cliente, configUsuario, opciones) {
    var opts = opciones || {};
    var ancho = 1600;
    var alto = 1040;
    var canvas = document.createElement('canvas');
    canvas.width = ancho;
    canvas.height = alto;
    var ctx = canvas.getContext('2d');

    var esFactura = esDocumentoFactura(recibo);
    var numFmt = formatearNumeroRecibo(recibo.numero);
    var tituloDoc = esFactura ? 'FACTURA' : 'RECIBO';
    var numVisible = esFactura ? (String(recibo.numeroFactura || '').trim() || numFmt) : numFmt;
    var montoFmt = formatearQuetzales(recibo.monto);
    var letras = numeroALetrasQuetzales(recibo.monto);
    var clienteLinea = formatearLineaCliente(cliente);
    var concepto = String(recibo.concepto || '');
    var textoCancelacion = formatearTextoCancelacion(recibo);
    var ciudad = String(recibo.ciudad || (configUsuario && configUsuario.ciudadDefecto) || 'Villa Nueva').trim();
    var fechaLarga = formatearFechaLarga(recibo.fecha);
    var nombreFirma = (configUsuario && configUsuario.nombreFirma) ? String(configUsuario.nombreFirma) : '';
    var pie = formatearPieBancario(configUsuario);

    // 1. Fondo blanco puro y doble marco contable clásico
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, ancho, alto);

    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 6;
    ctx.strokeRect(42, 42, ancho - 84, alto - 84);
    ctx.lineWidth = 2;
    ctx.strokeRect(54, 54, ancho - 108, alto - 108);

    // 2. Encabezado: RECIBO / No. correlativo a la izquierda y Valor por a la derecha
    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'bold 62px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(tituloDoc, 100, 152);

    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 40px "Segoe UI", Arial, sans-serif';
    ctx.fillText('No. ' + numVisible, 102, 208);

    // Caja destacada de monto
    trazarRectanguloRedondeado(ctx, 1010, 96, 490, 118, 10);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.font = '600 28px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Valor por:', 1038, 138);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 44px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(montoFmt, 1472, 186);

    // Línea divisoria del encabezado
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(100, 246);
    ctx.lineTo(1500, 246);
    ctx.stroke();

    // 3. Función auxiliar para dibujar filas con etiqueta en negrita y línea inferior
    function dibujarFilaCampo(etiqueta, valor, yInicial, maxLineas) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 31px "Segoe UI", Arial, sans-serif';
      ctx.fillText(etiqueta, 100, yInicial);

      var xInicioLinea = 385;
      var anchoLinea = 1500 - xInicioLinea;

      ctx.fillStyle = '#0f172a';
      ctx.font = 'normal 31px "Segoe UI", Arial, sans-serif';
      var lineas = envolverTextoCanvas(ctx, valor, anchoLinea - 14).slice(0, maxLineas);

      for (var i = 0; i < maxLineas; i++) {
        var yLinea = yInicial + i * 54;
        if (lineas[i]) {
          ctx.fillText(lineas[i], xInicioLinea + 8, yLinea);
        }
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(xInicioLinea, yLinea + 12);
        ctx.lineTo(1500, yLinea + 12);
        ctx.stroke();
      }
    }

    dibujarFilaCampo('Recibí de:', clienteLinea, 326, 1);
    dibujarFilaCampo('La cantidad de:', letras, 420, 2);
    dibujarFilaCampo('Por concepto de:', concepto, 554, 2);

    // 4. Sello de cancelación, abono parcial o etiqueta de pendiente
    var resumenPagoCanvas = calcularResumenPagoRecibo(recibo);
    var detalleAbonosCanvas = formatearDetalleAbonos(recibo);
    ctx.textAlign = 'center';
    if (resumenPagoCanvas.estado === 'cancelado') {
      ctx.font = 'bold 30px "Segoe UI", Arial, sans-serif';
      var anchoTextoSello = ctx.measureText(textoCancelacion).width;
      var anchoSello = Math.min(1260, Math.max(540, anchoTextoSello + 80));
      var xSello = (ancho - anchoSello) / 2;
      trazarRectanguloRedondeado(ctx, xSello, 648, anchoSello, 68, 8);
      ctx.fillStyle = '#f0fdf4';
      ctx.fill();
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.fillStyle = '#15803d';
      ctx.fillText(textoCancelacion, ancho / 2, 692);
      if (resumenPagoCanvas.abonos.length > 1 && detalleAbonosCanvas) {
        ctx.fillStyle = '#334155';
        ctx.font = '600 20px "Segoe UI", Arial, sans-serif';
        ctx.fillText('Pagos: ' + detalleAbonosCanvas, ancho / 2, 744, 1360);
      }
    } else if (resumenPagoCanvas.estado === 'parcial') {
      ctx.font = 'bold 27px "Segoe UI", Arial, sans-serif';
      var anchoTextoParcial = ctx.measureText(textoCancelacion).width;
      var anchoSelloP = Math.min(1320, Math.max(620, anchoTextoParcial + 80));
      var xSelloP = (ancho - anchoSelloP) / 2;
      trazarRectanguloRedondeado(ctx, xSelloP, 648, anchoSelloP, 68, 8);
      ctx.fillStyle = '#eff6ff';
      ctx.fill();
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#1e3a8a';
      ctx.fillText(textoCancelacion, ancho / 2, 691, 1280);
      if (detalleAbonosCanvas) {
        ctx.fillStyle = '#334155';
        ctx.font = '600 20px "Segoe UI", Arial, sans-serif';
        ctx.fillText('Abonos: ' + detalleAbonosCanvas, ancho / 2, 744, 1360);
      }
    } else {
      trazarRectanguloRedondeado(ctx, 560, 660, 480, 64, 8);
      ctx.fillStyle = '#fffbeb';
      ctx.fill();
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#b45309';
      ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
      ctx.fillText('PENDIENTE DE PAGO', ancho / 2, 702);
    }

    // 5. Lugar y fecha
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 30px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Lugar y fecha:', 100, 816);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'normal 30px "Segoe UI", Arial, sans-serif';
    ctx.fillText(ciudad + ', ' + fechaLarga + '.', 320, 816);

    // 6. Bloque de firma alineado a la derecha
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 32px "Segoe UI", Arial, sans-serif';
    ctx.fillText('f)', 990, 822);

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(990, 834);
    ctx.lineTo(1495, 834);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#334155';
    ctx.font = '600 24px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Nombre y Firma', 1242, 868);
    if (nombreFirma) {
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
      ctx.fillText(nombreFirma, 1242, 902);
    }

    // 7. Pie de página con datos bancarios del usuario
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(100, 932);
    ctx.lineTo(1500, 932);
    ctx.stroke();

    if (pie) {
      ctx.fillStyle = '#1e293b';
      ctx.font = '600 25px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pie, ancho / 2, 974, 1380);
    }

    // 8. Disparar descarga del archivo PNG (dibujando primero la firma digital si existe)
    var clienteArchivo = sanitizarNombreArchivoWindows(cliente.nombre).replace(/\s+/g, '_');
    var prefijoArchivo = esFactura ? ('Factura_' + sanitizarNombreArchivoWindows(numVisible).replace(/\s+/g, '_')) : ('Recibo_' + numFmt);
    var nombreArchivo = prefijoArchivo + '_' + clienteArchivo + '.png';
    var firmaImagen = (configUsuario && typeof configUsuario.firmaImagen === 'string' && configUsuario.firmaImagen.indexOf('data:image/') === 0)
      ? configUsuario.firmaImagen
      : '';

    function dispararDescargaPng() {
      if (opts.compartirSiSoporta && typeof canvas.toBlob === 'function') {
        canvas.toBlob(function (blob) {
          if (blob) {
            compartirODescargarArchivo(
              blob,
              nombreArchivo,
              obtenerEtiquetaDocumento(recibo) + ' - ' + cliente.nombre,
              'Comprobante contable generado desde Recibos Contables Guatemala.'
            );
            return;
          }
          var urlFallback = canvas.toDataURL('image/png');
          var enlaceFb = document.createElement('a');
          enlaceFb.href = urlFallback;
          enlaceFb.download = nombreArchivo;
          document.body.appendChild(enlaceFb);
          enlaceFb.click();
          document.body.removeChild(enlaceFb);
        }, 'image/png');
        return;
      }

      var urlDatos = canvas.toDataURL('image/png');
      var enlace = document.createElement('a');
      enlace.href = urlDatos;
      enlace.download = nombreArchivo;
      document.body.appendChild(enlace);
      enlace.click();
      document.body.removeChild(enlace);
    }

    if (firmaImagen && typeof Image !== 'undefined') {
      var imgFirma = new Image();
      imgFirma.onload = function () {
        // Ajustar proporcionalmente la firma sobre la línea f) (zona 1045..1485 x 715..826)
        var maxW = 420;
        var maxH = 112;
        var escala = Math.min(maxW / (imgFirma.width || maxW), maxH / (imgFirma.height || maxH), 1);
        var w = Math.round((imgFirma.width || maxW) * escala);
        var h = Math.round((imgFirma.height || maxH) * escala);
        var x = Math.round(1260 - w / 2);
        var y = Math.round(828 - h);
        ctx.drawImage(imgFirma, x, y, w, h);
        dispararDescargaPng();
      };
      imgFirma.onerror = function () {
        dispararDescargaPng();
      };
      imgFirma.src = firmaImagen;
      return nombreArchivo;
    }

    dispararDescargaPng();
    return nombreArchivo;
  }

  /**
   * Recorta automáticamente los márgenes transparentes de un canvas de firma
   * y devuelve un PNG compacto en formato Data URL (o cadena vacía si no hay trazos).
   * Parámetros:
   *   - canvas (HTMLCanvasElement): Lienzo donde se dibujó o procesó la firma.
   * Devuelve:
   *   - (string): Data URL "data:image/png;base64,..." o "" si está vacío.
   */
  function exportarLienzoFirmaPng(canvas) {
    if (!canvas || !canvas.getContext) {
      return '';
    }
    var w = canvas.width;
    var h = canvas.height;
    var ctx = canvas.getContext('2d');
    var imgData = ctx.getImageData(0, 0, w, h);
    var data = imgData.data;

    var minX = w;
    var minY = h;
    var maxX = -1;
    var maxY = -1;

    // Detectar el rectángulo mínimo ocupado por píxeles visibles (alpha > 10)
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var alpha = data[(y * w + x) * 4 + 3];
        if (alpha > 10) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) {
      return '';
    }

    var margen = 10;
    var sx = Math.max(0, minX - margen);
    var sy = Math.max(0, minY - margen);
    var sw = Math.min(w - sx, (maxX - minX + 1) + margen * 2);
    var sh = Math.min(h - sy, (maxY - minY + 1) + margen * 2);

    var salida = document.createElement('canvas');
    salida.width = sw;
    salida.height = sh;
    var sctx = salida.getContext('2d');
    sctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
    return salida.toDataURL('image/png');
  }

  /**
   * Lee un archivo de imagen seleccionado por el usuario (PNG, JPG, WEBP),
   * lo redimensiona a un tamaño óptimo para recibos, opcionalmente elimina
   * el fondo blanco (para fotos de firma en papel) y recorta márgenes sobrantes.
   * Parámetros:
   *   - archivo (File): Archivo de imagen elegido desde el explorador.
   *   - opciones (object, opcional): { quitarFondoBlanco: boolean }.
   * Devuelve:
   *   - (Promise<string>): Data URL PNG listo para guardar en usuario.config.firmaImagen.
   */
  function procesarImagenFirma(archivo, opciones) {
    var quitarFondo = !opciones || opciones.quitarFondoBlanco !== false;
    return new Promise(function (resolve, reject) {
      if (!archivo || !archivo.type || archivo.type.indexOf('image/') !== 0) {
        reject(new Error('Seleccione un archivo de imagen válido (PNG o JPG).'));
        return;
      }

      var lector = new FileReader();
      lector.onerror = function () {
        reject(new Error('No se pudo leer la imagen seleccionada.'));
      };
      lector.onload = function () {
        var img = new Image();
        img.onerror = function () {
          reject(new Error('La imagen no pudo abrirse. Intente con otro archivo PNG o JPG.'));
        };
        img.onload = function () {
          var maxW = 600;
          var maxH = 220;
          var escala = Math.min(maxW / (img.width || maxW), maxH / (img.height || maxH), 1);
          var w = Math.max(1, Math.round((img.width || maxW) * escala));
          var h = Math.max(1, Math.round((img.height || maxH) * escala));

          var lienzo = document.createElement('canvas');
          lienzo.width = w;
          lienzo.height = h;
          var lctx = lienzo.getContext('2d');
          lctx.drawImage(img, 0, 0, w, h);

          if (quitarFondo) {
            // Convertir píxeles blancos o gris muy claro del papel en transparentes
            var imgData = lctx.getImageData(0, 0, w, h);
            var px = imgData.data;
            for (var i = 0; i < px.length; i += 4) {
              var r = px[i];
              var g = px[i + 1];
              var b = px[i + 2];
              var a = px[i + 3];
              if (a === 0) continue;
              var brillo = (r + g + b) / 3;
              var maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
              if (brillo > 225 && maxDiff < 25) {
                px[i + 3] = 0;
              } else if (brillo > 195 && maxDiff < 22) {
                // Transición suave en bordes de trazos sobre papel
                px[i + 3] = Math.round(a * ((225 - brillo) / 30));
              }
            }
            lctx.putImageData(imgData, 0, 0);
          }

          var resultado = exportarLienzoFirmaPng(lienzo);
          if (!resultado) {
            reject(new Error('La imagen parece estar en blanco. Desactive "Quitar fondo blanco" o elija otra imagen.'));
            return;
          }
          resolve(resultado);
        };
        img.src = lector.result;
      };
      lector.readAsDataURL(archivo);
    });
  }

  /**
   * Comparte un archivo usando el menú nativo del teléfono (WhatsApp, OneDrive, etc.)
   * mediante Web Share API; si el navegador no lo soporta o es PC, lo descarga automáticamente.
   * Parámetros:
   *   - blob (Blob): Contenido binario o texto del archivo.
   *   - nombreArchivo (string): Nombre del archivo (ej. "datos_recibos.json" o "Recibo_001.png").
   *   - titulo (string, opcional): Título para la hoja de compartir.
   *   - texto (string, opcional): Descripción breve.
   * Devuelve:
   *   - (Promise<string>): 'compartido' o 'descargado'.
   */
  function compartirODescargarArchivo(blob, nombreArchivo, titulo, texto) {
    function descargarLocal() {
      var url = URL.createObjectURL(blob);
      var enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = nombreArchivo;
      document.body.appendChild(enlace);
      enlace.click();
      document.body.removeChild(enlace);
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1000);
      return Promise.resolve('descargado');
    }

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File !== 'undefined') {
        var archivo = new File([blob], nombreArchivo, { type: blob.type || 'application/octet-stream' });
        if (!navigator.canShare || navigator.canShare({ files: [archivo] })) {
          return navigator.share({
            files: [archivo],
            title: titulo || nombreArchivo,
            text: texto || ''
          }).then(function () {
            return 'compartido';
          }).catch(function (err) {
            if (err && err.name === 'AbortError') {
              return 'cancelado';
            }
            return descargarLocal();
          });
        }
      }
    } catch (e) {
      return descargarLocal();
    }

    return descargarLocal();
  }

  /**
   * Dispara la descarga de un archivo de texto (.json, .csv, .html) en el navegador.
   * Parámetros:
   *   - contenido (string): Texto completo del archivo.
   *   - nombreArchivo (string): Nombre sugerido para guardar.
   *   - mimeType (string): Tipo MIME (ej. "application/json;charset=utf-8").
   * Devuelve:
   *   - (void)
   */
  function descargarArchivoTexto(contenido, nombreArchivo, mimeType) {
    var blob = new Blob([contenido], { type: mimeType || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreArchivo;
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  var api = {
    MESES_LARGOS: MESES_LARGOS,
    MESES_CORTOS: MESES_CORTOS,
    formatearNumero: formatearNumero,
    formatearQuetzales: formatearQuetzales,
    numeroALetrasQuetzales: numeroALetrasQuetzales,
    obtenerFechaHoyISO: obtenerFechaHoyISO,
    formatearFechaCorta: formatearFechaCorta,
    formatearFechaLarga: formatearFechaLarga,
    obtenerMesCortoAnio: obtenerMesCortoAnio,
    avanzarMesEnConcepto: avanzarMesEnConcepto,
    esDocumentoFactura: esDocumentoFactura,
    obtenerEtiquetaDocumento: obtenerEtiquetaDocumento,
    formatearNumeroRecibo: formatearNumeroRecibo,
    sanitizarNombreArchivoWindows: sanitizarNombreArchivoWindows,
    generarId: generarId,
    escaparHtml: escaparHtml,
    hashPassword: hashPassword,
    generarCsvEstadoCuenta: generarCsvEstadoCuenta,
    generarCsvRecibosGlobales: generarCsvRecibosGlobales,
    formatearLineaCliente: formatearLineaCliente,
    calcularResumenPagoRecibo: calcularResumenPagoRecibo,
    formatearDetalleAbonos: formatearDetalleAbonos,
    formatearTextoCancelacion: formatearTextoCancelacion,
    formatearPieBancario: formatearPieBancario,
    generarHtmlReciboIndependiente: generarHtmlReciboIndependiente,
    dibujarReciboEnCanvasYDescargar: dibujarReciboEnCanvasYDescargar,
    exportarLienzoFirmaPng: exportarLienzoFirmaPng,
    procesarImagenFirma: procesarImagenFirma,
    compartirODescargarArchivo: compartirODescargarArchivo,
    descargarArchivoTexto: descargarArchivoTexto
  };

  globalScope.RecibosUtils = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
