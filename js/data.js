/*
 * ============================================================================
 * Archivo: recibos-contables/js/data.js
 * Propósito: Define el esquema de datos (usuarios, clientes, carpetas por año,
 *            recibos y movimientos de estado de cuenta corriente), los datos de
 *            ejemplo iniciales (Abel Ramírez y Arón Méndez), validación de
 *            respaldos, operaciones CRUD, sincronización idempotente entre
 *            recibos y Estado de Cuenta Corriente, cálculo de saldos y filtros
 *            globales de recibos por fecha.
 * Conexiones:
 *   - Depende de: window.RecibosUtils (en Node.js se requiere ./utils.js).
 *   - Consumido por: js/storage.js, js/views.js y js/app.js vía window.RecibosData.
 *   - Exportable vía module.exports para pruebas unitarias en Node.js.
 * ============================================================================
 */
(function (globalScope) {
  'use strict';

  var utilsRef = globalScope.RecibosUtils;
  if (!utilsRef && typeof require === 'function') {
    utilsRef = require('./utils.js');
  }

  var SCHEMA_VERSION = 1;

  /**
   * Crea el conjunto inicial de datos de demostración para que el usuario vea
   * de inmediato la estructura real con ejemplos de Guatemala (Quetzales).
   * Credenciales iniciales de prueba: "abel" / "1234" y "aron" / "1234".
   * Parámetros: ninguno.
   * Devuelve:
   *   - (object): Estado completo con usuarios Abel Ramírez y Arón Méndez.
   */
  function crearEstadoInicial() {
    var ahora = new Date().toISOString();
    var salAbel = 'sal_abel_v1';
    var salAron = 'sal_aron_v1';

    return {
      version: SCHEMA_VERSION,
      actualizadoEn: ahora,
      usuarios: [
        {
          id: 'usr_abel',
          username: 'abel',
          nombre: 'Abel Ramírez',
          salt: salAbel,
          passwordHash: utilsRef.hashPassword('1234', salAbel),
          config: {
            nombreFirma: 'Abel de J. Ramírez C.',
            firmaImagen: '',
            cuentaBancaria: 'Cta. Dep. Monetario #127-055497-3 Bco. Industrial, S.A.',
            titularCuenta: 'Abel de J. Ramírez C.',
            ciudadDefecto: 'Villa Nueva',
            vistaDefecto: 'iconos',
            textoGrande: false
          },
          clientes: [
            {
              id: 'cli_true_corp',
              nombre: 'TRUE CORPORATION, S.A.',
              nit: '90154983',
              telefono: '',
              notas: 'Cliente de ejemplo precargado.',
              anios: {
                '2024': {
                  recibos: [
                    {
                      id: 'rec_tc_2024_001',
                      numero: 1,
                      fecha: '2024-12-20',
                      monto: 1600.00,
                      concepto: 'Cierre Fiscal 2024.',
                      ciudad: 'Villa Nueva',
                      cancelado: true,
                      fechaCancelacion: '2024-12-28',
                      docPago: 'T#108450',
                      creadoEn: '2024-12-20T10:00:00.000Z'
                    }
                  ],
                  movimientos: [
                    {
                      id: 'mov_tc_2024_001_e',
                      fecha: '2024-12-20',
                      concepto: 'Recibo #001 - Cierre Fiscal 2024.',
                      docPago: 'Recibo #001',
                      debe: 1600.00,
                      haber: 0,
                      reciboId: 'rec_tc_2024_001',
                      tipoVinculo: 'emision',
                      orden: 1
                    },
                    {
                      id: 'mov_tc_2024_001_c',
                      fecha: '2024-12-28',
                      concepto: 'Pago Recibo #001 - Cierre Fiscal 2024.',
                      docPago: 'T#108450',
                      debe: 0,
                      haber: 1600.00,
                      reciboId: 'rec_tc_2024_001',
                      tipoVinculo: 'cancelacion',
                      orden: 2
                    }
                  ]
                },
                '2025': {
                  recibos: [
                    {
                      id: 'rec_tc_2025_001',
                      numero: 1,
                      fecha: '2025-01-15',
                      monto: 200.00,
                      concepto: 'Servicios prestados en diciembre 2024.',
                      ciudad: 'Villa Nueva',
                      cancelado: true,
                      fechaCancelacion: '2026-01-15',
                      docPago: 'T#114002',
                      creadoEn: '2025-01-15T10:00:00.000Z'
                    },
                    {
                      id: 'rec_tc_2025_002',
                      numero: 2,
                      fecha: '2025-02-10',
                      monto: 1600.00,
                      concepto: 'Servicios prestados en enero 2025.',
                      ciudad: 'Villa Nueva',
                      cancelado: false,
                      fechaCancelacion: '',
                      docPago: '',
                      creadoEn: '2025-02-10T10:00:00.000Z'
                    }
                  ],
                  movimientos: [
                    {
                      id: 'mov_tc_2025_001_e',
                      fecha: '2025-01-15',
                      concepto: 'Recibo #001 - Servicios prestados en diciembre 2024.',
                      docPago: 'Recibo #001',
                      debe: 200.00,
                      haber: 0,
                      reciboId: 'rec_tc_2025_001',
                      tipoVinculo: 'emision',
                      orden: 1
                    },
                    {
                      id: 'mov_tc_2025_002_e',
                      fecha: '2025-02-10',
                      concepto: 'Recibo #002 - Servicios prestados en enero 2025.',
                      docPago: 'Recibo #002',
                      debe: 1600.00,
                      haber: 0,
                      reciboId: 'rec_tc_2025_002',
                      tipoVinculo: 'emision',
                      orden: 2
                    },
                    {
                      id: 'mov_tc_2025_001_c',
                      fecha: '2026-01-15',
                      concepto: 'Pago Recibo #001 - Servicios prestados en diciembre 2024.',
                      docPago: 'T#114002',
                      debe: 0,
                      haber: 200.00,
                      reciboId: 'rec_tc_2025_001',
                      tipoVinculo: 'cancelacion',
                      orden: 3
                    }
                  ]
                },
                '2026': {
                  recibos: [],
                  movimientos: []
                }
              }
            },
            {
              id: 'cli_el_sol',
              nombre: 'DISTRIBUIDORA EL SOL, S.A.',
              nit: '45891234',
              telefono: '',
              notas: 'Cliente de ejemplo precargado.',
              anios: {
                '2025': {
                  recibos: [
                    {
                      id: 'rec_sol_2025_003',
                      numero: 3,
                      fecha: '2025-03-05',
                      monto: 350.00,
                      concepto: 'Certificaciones contables.',
                      ciudad: 'Guatemala',
                      cancelado: true,
                      fechaCancelacion: '2025-03-07',
                      docPago: 'B#883421',
                      creadoEn: '2025-03-05T10:00:00.000Z'
                    }
                  ],
                  movimientos: [
                    {
                      id: 'mov_sol_2025_003_e',
                      fecha: '2025-03-05',
                      concepto: 'Recibo #003 - Certificaciones contables.',
                      docPago: 'Recibo #003',
                      debe: 350.00,
                      haber: 0,
                      reciboId: 'rec_sol_2025_003',
                      tipoVinculo: 'emision',
                      orden: 1
                    },
                    {
                      id: 'mov_sol_2025_003_c',
                      fecha: '2025-03-07',
                      concepto: 'Pago Recibo #003 - Certificaciones contables.',
                      docPago: 'B#883421',
                      debe: 0,
                      haber: 350.00,
                      reciboId: 'rec_sol_2025_003',
                      tipoVinculo: 'cancelacion',
                      orden: 2
                    }
                  ]
                }
              }
            }
          ]
        },
        {
          id: 'usr_aron',
          username: 'aron',
          nombre: 'Arón Méndez',
          salt: salAron,
          passwordHash: utilsRef.hashPassword('1234', salAron),
          config: {
            nombreFirma: 'Arón Méndez',
            firmaImagen: '',
            cuentaBancaria: 'Cta. Dep. Monetario #345-019284-7 Banrural, S.A.',
            titularCuenta: 'Arón Méndez',
            ciudadDefecto: 'Guatemala',
            vistaDefecto: 'iconos',
            textoGrande: false
          },
          clientes: [
            {
              id: 'cli_la_esperanza',
              nombre: 'COMERCIAL LA ESPERANZA, S.A.',
              nit: '77412093',
              telefono: '',
              notas: 'Cliente de ejemplo precargado.',
              anios: {
                '2025': {
                  recibos: [
                    {
                      id: 'rec_esp_2025_001',
                      numero: 1,
                      fecha: '2025-01-22',
                      monto: 500.00,
                      concepto: 'Formularios y declaraciones mensuales.',
                      ciudad: 'Guatemala',
                      cancelado: false,
                      fechaCancelacion: '',
                      docPago: '',
                      creadoEn: '2025-01-22T10:00:00.000Z'
                    }
                  ],
                  movimientos: [
                    {
                      id: 'mov_esp_2025_001_e',
                      fecha: '2025-01-22',
                      concepto: 'Recibo #001 - Formularios y declaraciones mensuales.',
                      docPago: 'Recibo #001',
                      debe: 500.00,
                      haber: 0,
                      reciboId: 'rec_esp_2025_001',
                      tipoVinculo: 'emision',
                      orden: 1
                    }
                  ]
                }
              }
            }
          ]
        }
      ]
    };
  }

  /**
   * Valida y normaliza un objeto de estado leído desde carpeta o respaldo JSON,
   * rellenando propiedades faltantes con valores seguros para evitar fallos.
   * Parámetros:
   *   - datos (any): Objeto cargado desde JSON o IndexedDB.
   * Devuelve:
   *   - (object|null): Estado válido normalizado, o null si la estructura no sirve.
   */
  function validarYNormalizarEstado(datos) {
    if (!datos || typeof datos !== 'object' || !Array.isArray(datos.usuarios)) {
      return null;
    }

    var usuariosNormalizados = [];
    for (var i = 0; i < datos.usuarios.length; i++) {
      var u = datos.usuarios[i];
      if (!u || typeof u !== 'object' || !u.username || !u.nombre) {
        continue;
      }

      var salt = u.salt || ('sal_' + String(u.username).toLowerCase());
      var cfg = (u.config && typeof u.config === 'object') ? u.config : {};
      var clientesNorm = [];

      if (Array.isArray(u.clientes)) {
        for (var c = 0; c < u.clientes.length; c++) {
          var cli = u.clientes[c];
          if (!cli || typeof cli !== 'object' || !cli.nombre) {
            continue;
          }
          var aniosNorm = {};
          if (cli.anios && typeof cli.anios === 'object') {
            var clavesAnio = Object.keys(cli.anios);
            for (var a = 0; a < clavesAnio.length; a++) {
              var kAnio = String(clavesAnio[a]).trim();
              if (!/^\d{4}$/.test(kAnio)) {
                continue;
              }
              var carpeta = cli.anios[clavesAnio[a]] || {};
              var recibosNorm = Array.isArray(carpeta.recibos) ? carpeta.recibos.map(normalizarRecibo) : [];
              var movsNorm = Array.isArray(carpeta.movimientos) ? carpeta.movimientos.map(normalizarMovimiento) : [];
              aniosNorm[kAnio] = {
                recibos: recibosNorm,
                movimientos: movsNorm
              };
            }
          }

          clientesNorm.push({
            id: cli.id || utilsRef.generarId('cli'),
            nombre: String(cli.nombre).trim(),
            nit: String(cli.nit || '').trim(),
            telefono: String(cli.telefono || '').trim(),
            notas: String(cli.notas || '').trim(),
            anios: aniosNorm
          });
        }
      }

      usuariosNormalizados.push({
        id: u.id || utilsRef.generarId('usr'),
        username: String(u.username).trim().toLowerCase(),
        nombre: String(u.nombre).trim(),
        salt: salt,
        passwordHash: u.passwordHash || utilsRef.hashPassword('1234', salt),
        config: {
          nombreFirma: String(cfg.nombreFirma || u.nombre).trim(),
          firmaImagen: (typeof cfg.firmaImagen === 'string' && cfg.firmaImagen.indexOf('data:image/') === 0) ? cfg.firmaImagen : '',
          cuentaBancaria: String(cfg.cuentaBancaria || '').trim(),
          titularCuenta: String(cfg.titularCuenta || u.nombre).trim(),
          ciudadDefecto: String(cfg.ciudadDefecto || 'Villa Nueva').trim(),
          vistaDefecto: cfg.vistaDefecto === 'lista' ? 'lista' : 'iconos',
          textoGrande: Boolean(cfg.textoGrande)
        },
        clientes: clientesNorm
      });
    }

    if (usuariosNormalizados.length === 0) {
      return null;
    }

    return {
      version: SCHEMA_VERSION,
      actualizadoEn: datos.actualizadoEn || new Date().toISOString(),
      usuarios: usuariosNormalizados
    };
  }

  /**
   * Normaliza un abono individual asociado a un recibo.
   * Parámetros:
   *   - ab (object): Datos del abono.
   * Devuelve:
   *   - (object|null): Abono normalizado o null si el monto no es positivo.
   */
  function normalizarAbono(ab) {
    if (!ab || typeof ab !== 'object') {
      return null;
    }
    var monto = Math.round((Number(ab.monto) || 0) * 100) / 100;
    if (!isFinite(monto) || monto <= 0) {
      return null;
    }
    return {
      id: ab.id ? String(ab.id) : utilsRef.generarId('abn'),
      fecha: ab.fecha ? String(ab.fecha) : utilsRef.obtenerFechaHoyISO(),
      monto: monto,
      docPago: String(ab.docPago || '').trim(),
      nota: String(ab.nota || '').trim()
    };
  }

  /**
   * Recalcula los campos derivados de pago de un recibo (cancelado, fechaCancelacion,
   * docPago) a partir de su arreglo de abonos y su monto total.
   * Parámetros:
   *   - recibo (object): Recibo a actualizar en sitio.
   * Devuelve:
   *   - (object): Resumen calculado por calcularResumenPagoRecibo.
   */
  function recalcularEstadoRecibo(recibo) {
    if (!recibo) {
      return null;
    }
    if (!Array.isArray(recibo.abonos)) {
      recibo.abonos = [];
    }
    var resumen = utilsRef.calcularResumenPagoRecibo({
      monto: recibo.monto,
      abonos: recibo.abonos,
      cancelado: false
    });

    if (resumen.estado === 'cancelado') {
      recibo.cancelado = true;
      recibo.fechaCancelacion = (resumen.ultimoAbono && resumen.ultimoAbono.fecha) || recibo.fechaCancelacion || recibo.fecha;
      recibo.docPago = (resumen.ultimoAbono && resumen.ultimoAbono.docPago) || '';
    } else {
      recibo.cancelado = false;
      recibo.fechaCancelacion = '';
      recibo.docPago = '';
    }
    return resumen;
  }

  /**
   * Normaliza los campos de un recibo cargado desde almacenamiento.
   * Migra automáticamente recibos heredados con cancelado=true y sin lista de abonos.
   * Parámetros:
   *   - r (object): Recibo sin normalizar.
   * Devuelve:
   *   - (object): Recibo con tipos consistentes y lista de abonos válida.
   */
  function normalizarRecibo(r) {
    var id = (r && r.id) ? String(r.id) : utilsRef.generarId('rec');
    var monto = Math.max(0, Math.round((Number(r && r.monto) || 0) * 100) / 100);
    var fecha = (r && r.fecha) ? String(r.fecha) : utilsRef.obtenerFechaHoyISO();
    var abonosNorm = [];

    if (r && Array.isArray(r.abonos)) {
      for (var i = 0; i < r.abonos.length; i++) {
        var ab = normalizarAbono(r.abonos[i]);
        if (ab) {
          abonosNorm.push(ab);
        }
      }
    } else if (r && r.cancelado && monto > 0) {
      // Migración transparente de recibos guardados antes del soporte de abonos parciales
      abonosNorm.push({
        id: 'abn_legacy_' + id,
        fecha: r.fechaCancelacion ? String(r.fechaCancelacion) : fecha,
        monto: monto,
        docPago: r.docPago ? String(r.docPago).trim() : '',
        nota: ''
      });
    }

    var tipoDoc = (r && r.tipoDocumento === 'factura') ? 'factura' : 'recibo';
    var numFactura = (tipoDoc === 'factura' && r && r.numeroFactura) ? String(r.numeroFactura).trim() : '';

    var rec = {
      id: id,
      tipoDocumento: tipoDoc,
      numeroFactura: numFactura,
      numero: Math.max(1, parseInt(r && r.numero, 10) || 1),
      fecha: fecha,
      monto: monto,
      concepto: String((r && r.concepto) || ''),
      ciudad: String((r && r.ciudad) || 'Villa Nueva'),
      abonos: abonosNorm,
      cancelado: false,
      fechaCancelacion: '',
      docPago: '',
      creadoEn: (r && r.creadoEn) ? String(r.creadoEn) : new Date().toISOString()
    };

    recalcularEstadoRecibo(rec);
    return rec;
  }

  /**
   * Normaliza los campos de un movimiento del Estado de Cuenta Corriente.
   * Parámetros:
   *   - m (object): Movimiento sin normalizar.
   *   - indice (number): Posición original para preservar desempates de fecha.
   * Devuelve:
   *   - (object): Movimiento con tipos consistentes.
   */
  function normalizarMovimiento(m, indice) {
    return {
      id: (m && m.id) ? String(m.id) : utilsRef.generarId('mov'),
      fecha: (m && m.fecha) ? String(m.fecha) : utilsRef.obtenerFechaHoyISO(),
      concepto: String((m && m.concepto) || ''),
      docPago: String((m && m.docPago) || ''),
      debe: Math.max(0, Number(m && m.debe) || 0),
      haber: Math.max(0, Number(m && m.haber) || 0),
      reciboId: (m && m.reciboId) ? String(m.reciboId) : null,
      reciboAnio: (m && m.reciboAnio) ? String(m.reciboAnio) : null,
      abonoId: (m && m.abonoId) ? String(m.abonoId) : null,
      tipoVinculo: (m && m.tipoVinculo) ? String(m.tipoVinculo) : null,
      orden: (m && typeof m.orden === 'number') ? m.orden : (indice + 1)
    };
  }

  /**
   * Autentica un usuario comparando su username (insensible a mayúsculas) y
   * el hash SHA-256 de la contraseña con sal.
   * Parámetros:
   *   - estado (object): Estado global de la app.
   *   - username (string): Usuario ingresado.
   *   - password (string): Contraseña ingresada.
   * Devuelve:
   *   - (object|null): Usuario encontrado o null si las credenciales no coinciden.
   */
  function autenticarUsuario(estado, username, password) {
    if (!estado || !Array.isArray(estado.usuarios)) {
      return null;
    }
    var limpio = String(username || '').trim().toLowerCase();
    var clave = String(password || '');
    if (!limpio || !clave) {
      return null;
    }

    for (var i = 0; i < estado.usuarios.length; i++) {
      var u = estado.usuarios[i];
      if (String(u.username || '').toLowerCase() === limpio) {
        var hash = utilsRef.hashPassword(clave, u.salt);
        if (hash === u.passwordHash) {
          return u;
        }
        return null;
      }
    }
    return null;
  }

  /**
   * Busca un usuario por su ID interno.
   * Parámetros:
   *   - estado (object): Estado global.
   *   - usuarioId (string): ID del usuario.
   * Devuelve:
   *   - (object|null): Usuario o null.
   */
  function obtenerUsuarioPorId(estado, usuarioId) {
    if (!estado || !Array.isArray(estado.usuarios)) {
      return null;
    }
    for (var i = 0; i < estado.usuarios.length; i++) {
      if (estado.usuarios[i].id === usuarioId) {
        return estado.usuarios[i];
      }
    }
    return null;
  }

  /**
   * Crea un nuevo usuario independiente con su propia carpeta raíz y configuración bancaria.
   * Parámetros:
   *   - estado (object): Estado global.
   *   - datos (object): { username, nombre, password, cuentaBancaria, titularCuenta, nombreFirma, ciudadDefecto }.
   * Devuelve:
   *   - (object): { ok, usuario, error }.
   */
  function crearUsuario(estado, datos) {
    var username = String((datos && datos.username) || '').trim().toLowerCase().replace(/\s+/g, '');
    var nombre = String((datos && datos.nombre) || '').trim();
    var password = String((datos && datos.password) || '');

    if (!username || username.length < 2) {
      return { ok: false, error: 'Escriba un nombre de usuario corto (mínimo 2 letras o números).' };
    }
    if (!nombre) {
      return { ok: false, error: 'Escriba el nombre completo del contador o usuario.' };
    }
    if (password.length < 4) {
      return { ok: false, error: 'La contraseña debe tener al menos 4 caracteres.' };
    }

    for (var i = 0; i < estado.usuarios.length; i++) {
      if (estado.usuarios[i].username.toLowerCase() === username) {
        return { ok: false, error: 'Ese usuario ya existe. Elija otro nombre de usuario.' };
      }
    }

    var salt = utilsRef.generarId('sal');
    var nuevoUsuario = {
      id: utilsRef.generarId('usr'),
      username: username,
      nombre: nombre,
      salt: salt,
      passwordHash: utilsRef.hashPassword(password, salt),
      config: {
        nombreFirma: String(datos.nombreFirma || nombre).trim(),
        firmaImagen: '',
        cuentaBancaria: String(datos.cuentaBancaria || '').trim(),
        titularCuenta: String(datos.titularCuenta || nombre).trim(),
        ciudadDefecto: String(datos.ciudadDefecto || 'Villa Nueva').trim(),
        vistaDefecto: 'iconos',
        textoGrande: false
      },
      clientes: []
    };

    estado.usuarios.push(nuevoUsuario);
    return { ok: true, usuario: nuevoUsuario };
  }

  /**
   * Cambia la contraseña de un usuario validando primero su contraseña actual.
   * Parámetros:
   *   - usuario (object): Usuario activo.
   *   - passwordActual (string): Clave vigente.
   *   - passwordNueva (string): Nueva clave (mínimo 4 caracteres).
   * Devuelve:
   *   - (object): { ok, error }.
   */
  function cambiarPasswordUsuario(usuario, passwordActual, passwordNueva) {
    if (!usuario) {
      return { ok: false, error: 'No hay usuario activo.' };
    }
    var hashActual = utilsRef.hashPassword(passwordActual || '', usuario.salt);
    if (hashActual !== usuario.passwordHash) {
      return { ok: false, error: 'La contraseña actual no coincide.' };
    }
    if (!passwordNueva || String(passwordNueva).length < 4) {
      return { ok: false, error: 'La nueva contraseña debe tener al menos 4 caracteres.' };
    }
    var nuevaSal = utilsRef.generarId('sal');
    usuario.salt = nuevaSal;
    usuario.passwordHash = utilsRef.hashPassword(passwordNueva, nuevaSal);
    return { ok: true };
  }

  /**
   * Busca un cliente dentro del usuario activo por su ID.
   * Parámetros:
   *   - usuario (object): Usuario activo.
   *   - clienteId (string): ID del cliente.
   * Devuelve:
   *   - (object|null): Cliente o null.
   */
  function obtenerClientePorId(usuario, clienteId) {
    if (!usuario || !Array.isArray(usuario.clientes)) {
      return null;
    }
    for (var i = 0; i < usuario.clientes.length; i++) {
      if (usuario.clientes[i].id === clienteId) {
        return usuario.clientes[i];
      }
    }
    return null;
  }

  /**
   * Crea una nueva carpeta de cliente para el usuario activo con su año inicial.
   * Parámetros:
   *   - usuario (object): Usuario activo.
   *   - datos (object): { nombre, nit, telefono, notas, anioInicial }.
   * Devuelve:
   *   - (object): { ok, cliente, error }.
   */
  function crearCliente(usuario, datos) {
    var nombre = String((datos && datos.nombre) || '').trim();
    var nit = String((datos && datos.nit) || '').trim();
    if (!nombre) {
      return { ok: false, error: 'Escriba el nombre del cliente.' };
    }

    var anioInicial = String((datos && datos.anioInicial) || new Date().getFullYear()).trim();
    var anios = {};
    if (/^\d{4}$/.test(anioInicial)) {
      anios[anioInicial] = { recibos: [], movimientos: [] };
    }

    var nuevoCliente = {
      id: utilsRef.generarId('cli'),
      nombre: nombre,
      nit: nit,
      telefono: String((datos && datos.telefono) || '').trim(),
      notas: String((datos && datos.notas) || '').trim(),
      anios: anios
    };

    usuario.clientes.push(nuevoCliente);
    return { ok: true, cliente: nuevoCliente };
  }

  /**
   * Edita los datos generales de un cliente existente.
   * Parámetros:
   *   - usuario (object): Usuario activo.
   *   - clienteId (string): ID del cliente a modificar.
   *   - datos (object): { nombre, nit, telefono, notas }.
   * Devuelve:
   *   - (object): { ok, cliente, error }.
   */
  function editarCliente(usuario, clienteId, datos) {
    var cliente = obtenerClientePorId(usuario, clienteId);
    if (!cliente) {
      return { ok: false, error: 'No se encontró el cliente.' };
    }
    var nombre = String((datos && datos.nombre) || '').trim();
    if (!nombre) {
      return { ok: false, error: 'El nombre del cliente no puede estar vacío.' };
    }

    cliente.nombre = nombre;
    cliente.nit = String((datos && datos.nit) || '').trim();
    cliente.telefono = String((datos && datos.telefono) || '').trim();
    cliente.notas = String((datos && datos.notas) || '').trim();
    return { ok: true, cliente: cliente };
  }

  /**
   * Elimina una carpeta de cliente completa dentro del usuario activo.
   * Parámetros:
   *   - usuario (object): Usuario activo.
   *   - clienteId (string): ID del cliente.
   * Devuelve:
   *   - (boolean): true si se eliminó.
   */
  function eliminarCliente(usuario, clienteId) {
    if (!usuario || !Array.isArray(usuario.clientes)) {
      return false;
    }
    var idx = -1;
    for (var i = 0; i < usuario.clientes.length; i++) {
      if (usuario.clientes[i].id === clienteId) {
        idx = i;
        break;
      }
    }
    if (idx === -1) {
      return false;
    }
    usuario.clientes.splice(idx, 1);
    return true;
  }

  /**
   * Agrega una nueva carpeta de año dentro de un cliente.
   * Parámetros:
   *   - cliente (object): Cliente destino.
   *   - anio (string|number): Año de 4 dígitos (ej. 2026).
   * Devuelve:
   *   - (object): { ok, anio, error }.
   */
  function agregarAnioCliente(cliente, anio) {
    if (!cliente) {
      return { ok: false, error: 'Cliente no válido.' };
    }
    var textoAnio = String(anio || '').trim();
    if (!/^\d{4}$/.test(textoAnio)) {
      return { ok: false, error: 'Escriba un año de 4 dígitos (por ejemplo: 2026).' };
    }
    var numAnio = parseInt(textoAnio, 10);
    if (numAnio < 1990 || numAnio > 2100) {
      return { ok: false, error: 'Ingrese un año entre 1990 y 2100.' };
    }
    if (!cliente.anios) {
      cliente.anios = {};
    }
    if (cliente.anios[textoAnio]) {
      return { ok: false, error: 'La carpeta del año ' + textoAnio + ' ya existe.' };
    }
    cliente.anios[textoAnio] = { recibos: [], movimientos: [] };
    return { ok: true, anio: textoAnio };
  }

  /**
   * Elimina una carpeta de año de un cliente.
   * Parámetros:
   *   - cliente (object): Cliente dueño del año.
   *   - anio (string): Año a eliminar.
   * Devuelve:
   *   - (boolean): true si existía y fue eliminado.
   */
  function eliminarAnioCliente(cliente, anio) {
    if (!cliente || !cliente.anios || !cliente.anios[anio]) {
      return false;
    }
    delete cliente.anios[anio];
    return true;
  }

  /**
   * Calcula el siguiente número correlativo de recibo buscando el mayor existente
   * dentro de los recibos del usuario para el año indicado (o en todo el usuario si
   * se prefiere continuar secuencia).
   * Parámetros:
   *   - usuario (object): Usuario activo.
   *   - cliente (object): Cliente actual (no usado para limitar; reservado si se cambia regla).
   *   - anio (string): Año donde se emitirá el recibo.
   * Devuelve:
   *   - (number): Siguiente correlativo entero (>= 1).
   */
  function obtenerSiguienteNumeroRecibo(usuario, cliente, anio) {
    var maximo = 0;
    if (usuario && Array.isArray(usuario.clientes)) {
      for (var c = 0; c < usuario.clientes.length; c++) {
        var cli = usuario.clientes[c];
        if (cli.anios && cli.anios[anio] && Array.isArray(cli.anios[anio].recibos)) {
          var recs = cli.anios[anio].recibos;
          for (var r = 0; r < recs.length; r++) {
            var n = parseInt(recs[r].numero, 10) || 0;
            if (n > maximo) {
              maximo = n;
            }
          }
        }
      }
    }
    return maximo + 1;
  }

  /**
   * Busca un recibo específico dentro de la carpeta cliente/año.
   * Parámetros:
   *   - cliente (object): Cliente dueño.
   *   - anio (string): Año.
   *   - reciboId (string): ID del recibo.
   * Devuelve:
   *   - (object|null): Recibo o null.
   */
  function obtenerReciboPorId(cliente, anio, reciboId) {
    if (!cliente || !cliente.anios || !cliente.anios[anio]) {
      return null;
    }
    var lista = cliente.anios[anio].recibos || [];
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].id === reciboId) {
        return lista[i];
      }
    }
    return null;
  }

  /**
   * Crea y almacena un recibo nuevo dentro de la carpeta de un cliente y año.
   * Parámetros:
   *   - cliente (object): Cliente destino.
   *   - anio (string): Año destino.
   *   - datosRecibo (object): Campos del recibo.
   * Devuelve:
   *   - (object): { ok, recibo, error }.
   */
  function crearRecibo(cliente, anio, datosRecibo) {
    if (!cliente) {
      return { ok: false, error: 'No se encontró el cliente.' };
    }
    if (!cliente.anios) {
      cliente.anios = {};
    }
    if (!cliente.anios[anio]) {
      cliente.anios[anio] = { recibos: [], movimientos: [] };
    }

    var monto = Number(datosRecibo.monto);
    if (!isFinite(monto) || monto <= 0) {
      return { ok: false, error: 'Ingrese un monto mayor a Q 0.00.' };
    }

    var concepto = String(datosRecibo.concepto || '').trim();
    if (!concepto) {
      return { ok: false, error: 'Escriba el concepto del recibo.' };
    }

    var tipoDoc = datosRecibo.tipoDocumento === 'factura' ? 'factura' : 'recibo';
    var numFactura = tipoDoc === 'factura' ? String(datosRecibo.numeroFactura || '').trim() : '';
    if (tipoDoc === 'factura' && !numFactura) {
      return { ok: false, error: 'Ingrese el número de factura de respaldo.' };
    }

    var nuevo = normalizarRecibo({
      id: utilsRef.generarId('rec'),
      tipoDocumento: tipoDoc,
      numeroFactura: numFactura,
      numero: parseInt(datosRecibo.numero, 10) || 1,
      fecha: datosRecibo.fecha || utilsRef.obtenerFechaHoyISO(),
      monto: Math.round(monto * 100) / 100,
      concepto: concepto,
      ciudad: datosRecibo.ciudad || 'Villa Nueva',
      cancelado: Boolean(datosRecibo.cancelado),
      fechaCancelacion: datosRecibo.cancelado ? (datosRecibo.fechaCancelacion || utilsRef.obtenerFechaHoyISO()) : '',
      docPago: datosRecibo.cancelado ? String(datosRecibo.docPago || '').trim() : '',
      creadoEn: new Date().toISOString()
    });

    cliente.anios[anio].recibos.push(nuevo);
    return { ok: true, recibo: nuevo };
  }

  /**
   * Actualiza los datos de un recibo existente.
   * Parámetros:
   *   - cliente (object): Cliente dueño.
   *   - anio (string): Año.
   *   - reciboId (string): ID del recibo.
   *   - datosRecibo (object): Campos actualizados.
   * Devuelve:
   *   - (object): { ok, recibo, error }.
   */
  function actualizarRecibo(cliente, anio, reciboId, datosRecibo) {
    var recibo = obtenerReciboPorId(cliente, anio, reciboId);
    if (!recibo) {
      return { ok: false, error: 'No se encontró el recibo.' };
    }

    var monto = Number(datosRecibo.monto);
    if (!isFinite(monto) || monto <= 0) {
      return { ok: false, error: 'Ingrese un monto mayor a Q 0.00.' };
    }

    var concepto = String(datosRecibo.concepto || '').trim();
    if (!concepto) {
      return { ok: false, error: 'Escriba el concepto del recibo.' };
    }

    var tipoDoc = datosRecibo.tipoDocumento === 'factura' ? 'factura' : 'recibo';
    var numFactura = tipoDoc === 'factura' ? String(datosRecibo.numeroFactura || '').trim() : '';
    if (tipoDoc === 'factura' && !numFactura) {
      return { ok: false, error: 'Ingrese el número de factura de respaldo.' };
    }

    recibo.tipoDocumento = tipoDoc;
    recibo.numeroFactura = numFactura;
    recibo.numero = Math.max(1, parseInt(datosRecibo.numero, 10) || recibo.numero);
    recibo.fecha = datosRecibo.fecha || recibo.fecha;
    recibo.monto = Math.round(monto * 100) / 100;
    recibo.concepto = concepto;
    recibo.ciudad = String(datosRecibo.ciudad || recibo.ciudad || 'Villa Nueva').trim();

    if (!Array.isArray(recibo.abonos)) {
      recibo.abonos = [];
    }

    // Si en el formulario se marcó cancelado y el recibo aún tiene saldo pendiente, agregar solo el faltante
    if (datosRecibo.cancelado) {
      var resPrev = utilsRef.calcularResumenPagoRecibo({ monto: recibo.monto, abonos: recibo.abonos, cancelado: false });
      if (resPrev.saldoPendiente > 0) {
        recibo.abonos.push({
          id: utilsRef.generarId('abn'),
          fecha: datosRecibo.fechaCancelacion || utilsRef.obtenerFechaHoyISO(),
          monto: resPrev.saldoPendiente,
          docPago: String(datosRecibo.docPago || '').trim(),
          nota: resPrev.totalAbonado > 0 ? 'Saldo final' : ''
        });
      }
    } else if (datosRecibo.cancelado === false && recibo.abonos.length === 1 && !datosRecibo.preservarAbonos) {
      // Si el usuario desmarcó "Ya está cancelado" al editar un recibo con un solo pago total, limpiar ese pago
      var rSolo = utilsRef.calcularResumenPagoRecibo({ monto: recibo.monto, abonos: recibo.abonos, cancelado: false });
      if (rSolo.estado === 'cancelado') {
        recibo.abonos = [];
      }
    }

    recalcularEstadoRecibo(recibo);
    return { ok: true, recibo: recibo };
  }

  /**
   * Elimina un recibo y opcionalmente sus movimientos vinculados en el Estado de Cuenta.
   * Parámetros:
   *   - cliente (object): Cliente dueño.
   *   - anio (string): Año.
   *   - reciboId (string): ID del recibo.
   *   - eliminarVinculados (boolean): Si es true borra también los renglones vinculados.
   * Devuelve:
   *   - (boolean): true si el recibo fue eliminado.
   */
  function eliminarRecibo(cliente, anio, reciboId, eliminarVinculados) {
    if (!cliente || !cliente.anios || !cliente.anios[anio]) {
      return false;
    }
    var carpeta = cliente.anios[anio];
    var idx = -1;
    for (var i = 0; i < carpeta.recibos.length; i++) {
      if (carpeta.recibos[i].id === reciboId) {
        idx = i;
        break;
      }
    }
    if (idx === -1) {
      return false;
    }
    carpeta.recibos.splice(idx, 1);

    if (eliminarVinculados && cliente.anios) {
      var aniosKeys = Object.keys(cliente.anios);
      for (var a = 0; a < aniosKeys.length; a++) {
        var carp = cliente.anios[aniosKeys[a]];
        if (carp && Array.isArray(carp.movimientos)) {
          carp.movimientos = carp.movimientos.filter(function (m) {
            return m.reciboId !== reciboId;
          });
        }
      }
    }
    return true;
  }

  /**
   * Registra un abono parcial (o total del saldo pendiente) en un recibo y opcionalmente
   * crea el movimiento Haber correspondiente en el Estado de Cuenta Corriente.
   * Parámetros:
   *   - cliente (object): Cliente dueño.
   *   - anio (string): Año del recibo.
   *   - reciboId (string): ID del recibo.
   *   - datosAbono (object): { fecha, monto, docPago, nota }.
   *   - opciones (object, opcional): { sincronizarEstadoCuenta: boolean }.
   * Devuelve:
   *   - (object): { ok, recibo, abono, resumen, error }.
   */
  function registrarAbonoRecibo(cliente, anio, reciboId, datosAbono, opciones) {
    var recibo = obtenerReciboPorId(cliente, anio, reciboId);
    if (!recibo) {
      return { ok: false, error: 'No se encontró el recibo.' };
    }
    if (!Array.isArray(recibo.abonos)) {
      recibo.abonos = [];
    }

    var resumenAntes = recalcularEstadoRecibo(recibo);
    if (resumenAntes.saldoPendiente <= 0) {
      return { ok: false, error: 'Este recibo ya está saldado (saldo pendiente Q 0.00).' };
    }

    var monto = Math.round((Number(datosAbono && datosAbono.monto) || 0) * 100) / 100;
    if (!isFinite(monto) || monto <= 0) {
      return { ok: false, error: 'Ingrese un monto de abono mayor a Q 0.00.' };
    }
    if (monto > resumenAntes.saldoPendiente + 0.001) {
      return {
        ok: false,
        error: 'El abono (' + utilsRef.formatearQuetzales(monto) + ') supera el saldo pendiente del recibo (' + utilsRef.formatearQuetzales(resumenAntes.saldoPendiente) + ').'
      };
    }

    var abono = {
      id: utilsRef.generarId('abn'),
      fecha: (datosAbono && datosAbono.fecha) || utilsRef.obtenerFechaHoyISO(),
      monto: monto,
      docPago: String((datosAbono && datosAbono.docPago) || '').trim(),
      nota: String((datosAbono && datosAbono.nota) || '').trim()
    };

    recibo.abonos.push(abono);
    var resumenDespues = recalcularEstadoRecibo(recibo);

    var opts = opciones || {};
    if (opts.sincronizarEstadoCuenta !== false) {
      sincronizarReciboConEstadoCuenta(cliente, anio, recibo, {
        registrarEmision: true,
        registrarCancelacion: true
      });
    }

    return {
      ok: true,
      recibo: recibo,
      abono: abono,
      resumen: resumenDespues
    };
  }

  /**
   * Edita un abono existente en un recibo y actualiza el movimiento vinculado en el
   * Estado de Cuenta Corriente para mantener ambos lados cuadrados.
   * Parámetros:
   *   - cliente (object): Cliente dueño.
   *   - anio (string): Año del recibo.
   *   - reciboId (string): ID del recibo.
   *   - abonoId (string): ID del abono a editar.
   *   - datosAbono (object): { fecha, monto, docPago, nota }.
   * Devuelve:
   *   - (object): { ok, recibo, abono, resumen, error }.
   */
  function editarAbonoRecibo(cliente, anio, reciboId, abonoId, datosAbono) {
    var recibo = obtenerReciboPorId(cliente, anio, reciboId);
    if (!recibo || !Array.isArray(recibo.abonos)) {
      return { ok: false, error: 'No se encontró el recibo.' };
    }

    var objetivo = null;
    var sumaOtros = 0;
    for (var i = 0; i < recibo.abonos.length; i++) {
      if (recibo.abonos[i].id === abonoId) {
        objetivo = recibo.abonos[i];
      } else {
        sumaOtros = Math.round((sumaOtros + (Number(recibo.abonos[i].monto) || 0)) * 100) / 100;
      }
    }
    if (!objetivo) {
      return { ok: false, error: 'No se encontró el abono indicado.' };
    }

    var monto = Math.round((Number(datosAbono && datosAbono.monto) || 0) * 100) / 100;
    if (!isFinite(monto) || monto <= 0) {
      return { ok: false, error: 'Ingrese un monto mayor a Q 0.00.' };
    }
    var maximoPermitido = Math.max(0, Math.round((recibo.monto - sumaOtros) * 100) / 100);
    if (monto > maximoPermitido + 0.001) {
      return {
        ok: false,
        error: 'El monto supera el máximo permitido para este recibo (' + utilsRef.formatearQuetzales(maximoPermitido) + ').'
      };
    }

    objetivo.fecha = (datosAbono && datosAbono.fecha) || objetivo.fecha;
    objetivo.monto = monto;
    objetivo.docPago = String((datosAbono && datosAbono.docPago) || '').trim();
    objetivo.nota = String((datosAbono && datosAbono.nota) || '').trim();

    var resumen = recalcularEstadoRecibo(recibo);

    // Actualizar movimiento vinculado en cualquier año del cliente
    var aniosKeys = Object.keys(cliente.anios || {});
    var numFmt = utilsRef.formatearNumeroRecibo(recibo.numero);
    for (var a = 0; a < aniosKeys.length; a++) {
      var movs = (cliente.anios[aniosKeys[a]] && cliente.anios[aniosKeys[a]].movimientos) || [];
      for (var m = 0; m < movs.length; m++) {
        if (movs[m].abonoId === abonoId || (movs[m].reciboId === recibo.id && movs[m].tipoVinculo === 'cancelacion' && !movs[m].abonoId && recibo.abonos.length === 1)) {
          movs[m].abonoId = abonoId;
          movs[m].tipoVinculo = 'abono';
          movs[m].fecha = objetivo.fecha;
          movs[m].haber = objetivo.monto;
          movs[m].debe = 0;
          movs[m].docPago = objetivo.docPago || ('Abono Recibo #' + numFmt);
          movs[m].concepto = (objetivo.nota ? objetivo.nota + ' — ' : 'Abono Recibo #' + numFmt + ' - ') + recibo.concepto;
        }
      }
    }

    return { ok: true, recibo: recibo, abono: objetivo, resumen: resumen };
  }

  /**
   * Elimina un abono de un recibo y quita también su movimiento vinculado en el
   * Estado de Cuenta Corriente.
   * Parámetros:
   *   - cliente (object): Cliente dueño.
   *   - anio (string): Año del recibo.
   *   - reciboId (string): ID del recibo.
   *   - abonoId (string): ID del abono a eliminar.
   * Devuelve:
   *   - (object): { ok, recibo, resumen, error }.
   */
  function eliminarAbonoRecibo(cliente, anio, reciboId, abonoId) {
    var recibo = obtenerReciboPorId(cliente, anio, reciboId);
    if (!recibo || !Array.isArray(recibo.abonos)) {
      return { ok: false, error: 'No se encontró el recibo.' };
    }

    var idx = -1;
    for (var i = 0; i < recibo.abonos.length; i++) {
      if (recibo.abonos[i].id === abonoId) {
        idx = i;
        break;
      }
    }
    if (idx === -1) {
      return { ok: false, error: 'No se encontró el abono.' };
    }

    var eraUnico = recibo.abonos.length === 1;
    recibo.abonos.splice(idx, 1);
    var resumen = recalcularEstadoRecibo(recibo);

    // Eliminar movimiento vinculado en el Estado de Cuenta (en cualquier año del cliente)
    var aniosKeys = Object.keys(cliente.anios || {});
    for (var a = 0; a < aniosKeys.length; a++) {
      var carp = cliente.anios[aniosKeys[a]];
      if (carp && Array.isArray(carp.movimientos)) {
        carp.movimientos = carp.movimientos.filter(function (m) {
          if (m.abonoId === abonoId) {
            return false;
          }
          if (eraUnico && m.reciboId === recibo.id && m.tipoVinculo === 'cancelacion' && !m.abonoId) {
            return false;
          }
          return true;
        });
      }
    }

    return { ok: true, recibo: recibo, resumen: resumen };
  }

  /**
   * Salda un recibo registrando únicamente el SALDO PENDIENTE restante (nunca duplica
   * abonos previos). Si el saldo pendiente ya es Q 0.00, no crea ningún pago adicional.
   * Parámetros:
   *   - cliente (object): Cliente dueño.
   *   - anio (string): Año.
   *   - reciboId (string): ID del recibo.
   *   - datosPago (object): { fechaCancelacion, docPago, nota }.
   * Devuelve:
   *   - (object): { ok, recibo, montoRegistrado, yaCancelado, abono, error }.
   */
  function marcarReciboCancelado(cliente, anio, reciboId, datosPago) {
    var recibo = obtenerReciboPorId(cliente, anio, reciboId);
    if (!recibo) {
      return { ok: false, error: 'No se encontró el recibo.' };
    }
    if (!Array.isArray(recibo.abonos)) {
      recibo.abonos = [];
    }

    var resumenAntes = recalcularEstadoRecibo(recibo);
    if (resumenAntes.saldoPendiente <= 0) {
      return {
        ok: true,
        recibo: recibo,
        montoRegistrado: 0,
        yaCancelado: true,
        abono: null
      };
    }

    var abonoFinal = {
      id: utilsRef.generarId('abn'),
      fecha: (datosPago && datosPago.fechaCancelacion) || utilsRef.obtenerFechaHoyISO(),
      monto: resumenAntes.saldoPendiente,
      docPago: String((datosPago && datosPago.docPago) || '').trim(),
      nota: String((datosPago && datosPago.nota) || (resumenAntes.totalAbonado > 0 ? 'Saldo final' : '')).trim()
    };

    recibo.abonos.push(abonoFinal);
    recalcularEstadoRecibo(recibo);

    return {
      ok: true,
      recibo: recibo,
      montoRegistrado: abonoFinal.monto,
      yaCancelado: false,
      abono: abonoFinal
    };
  }

  /**
   * Revierte todos los pagos/abonos de un recibo dejándolo en estado Pendiente.
   * Parámetros:
   *   - cliente (object): Cliente dueño.
   *   - anio (string): Año.
   *   - reciboId (string): ID del recibo.
   *   - quitarAbonoEstadoCuenta (boolean): Si es true elimina todos los abonos vinculados.
   * Devuelve:
   *   - (object): { ok, recibo, error }.
   */
  function revertirCancelacionRecibo(cliente, anio, reciboId, quitarAbonoEstadoCuenta) {
    var recibo = obtenerReciboPorId(cliente, anio, reciboId);
    if (!recibo) {
      return { ok: false, error: 'No se encontró el recibo.' };
    }
    recibo.abonos = [];
    recalcularEstadoRecibo(recibo);

    if (quitarAbonoEstadoCuenta && cliente.anios) {
      var aniosKeys = Object.keys(cliente.anios);
      for (var a = 0; a < aniosKeys.length; a++) {
        var carp = cliente.anios[aniosKeys[a]];
        if (carp && Array.isArray(carp.movimientos)) {
          carp.movimientos = carp.movimientos.filter(function (m) {
            return !(m.reciboId === recibo.id && (m.tipoVinculo === 'cancelacion' || m.tipoVinculo === 'abono'));
          });
        }
      }
    }
    return { ok: true, recibo: recibo };
  }

  /**
   * Prepara los campos prellenados para duplicar un recibo hacia el mes siguiente
   * (sin datos de cancelación, fecha de hoy y correlativo actualizado).
   * Parámetros:
   *   - usuario (object): Usuario activo.
   *   - cliente (object): Cliente dueño.
   *   - anioOrigen (string): Año donde está el recibo original.
   *   - reciboOrigen (object): Recibo base a duplicar.
   * Devuelve:
   *   - (object): { anioDestino, borrador }.
   */
  function prepararDuplicadoRecibo(usuario, cliente, anioOrigen, reciboOrigen) {
    var nuevoConcepto = utilsRef.avanzarMesEnConcepto(reciboOrigen.concepto || '');
    // Detectar si el avance pasó de diciembre de un año a enero del siguiente
    var anioDestino = anioOrigen;
    var coincAnio = /\benero\s+(?:de\s+|del\s+)?(20\d{2})\b/i.exec(nuevoConcepto);
    if (/diciembre/i.test(reciboOrigen.concepto || '') && coincAnio) {
      var anioSugerido = coincAnio[1];
      if (parseInt(anioSugerido, 10) >= parseInt(anioOrigen, 10)) {
        anioDestino = anioSugerido;
      }
    }

    var siguienteNumero = obtenerSiguienteNumeroRecibo(usuario, cliente, anioDestino);
    var borrador = {
      numero: siguienteNumero,
      fecha: utilsRef.obtenerFechaHoyISO(),
      monto: reciboOrigen.monto,
      concepto: nuevoConcepto,
      ciudad: reciboOrigen.ciudad || (usuario && usuario.config && usuario.config.ciudadDefecto) || 'Villa Nueva',
      cancelado: false,
      fechaCancelacion: '',
      docPago: ''
    };

    return {
      anioDestino: anioDestino,
      borrador: borrador
    };
  }

  /**
   * Ordena los movimientos cronológicamente y calcula el saldo acumulado fila por fila
   * (Saldo = Saldo anterior + Debe - Haber), junto con los totales generales.
   * Parámetros:
   *   - movimientos (Array): Lista de movimientos de la carpeta de año.
   * Devuelve:
   *   - (object): { filas, totalDebe, totalHaber, saldoFinal }.
   */
  function calcularSaldosMovimientos(movimientos) {
    var copia = Array.isArray(movimientos) ? movimientos.slice() : [];

    // Ordenar por fecha ascendente; en igual fecha poner cargos antes que abonos y luego orden de creación
    copia.sort(function (a, b) {
      var fa = String(a.fecha || '');
      var fb = String(b.fecha || '');
      if (fa < fb) { return -1; }
      if (fa > fb) { return 1; }
      var aEsCargo = (Number(a.debe) || 0) > 0 ? 0 : 1;
      var bEsCargo = (Number(b.debe) || 0) > 0 ? 0 : 1;
      if (aEsCargo !== bEsCargo) { return aEsCargo - bEsCargo; }
      return (a.orden || 0) - (b.orden || 0);
    });

    var saldo = 0;
    var totalDebe = 0;
    var totalHaber = 0;
    var filas = [];

    for (var i = 0; i < copia.length; i++) {
      var m = copia[i];
      var debe = Math.round((Number(m.debe) || 0) * 100) / 100;
      var haber = Math.round((Number(m.haber) || 0) * 100) / 100;

      // Acumular en centavos redondeados para evitar residuos decimales como 0.00000001
      totalDebe = Math.round((totalDebe + debe) * 100) / 100;
      totalHaber = Math.round((totalHaber + haber) * 100) / 100;
      saldo = Math.round((saldo + debe - haber) * 100) / 100;

      filas.push({
        id: m.id,
        fecha: m.fecha,
        concepto: m.concepto,
        docPago: m.docPago || '',
        debe: debe,
        haber: haber,
        reciboId: m.reciboId || null,
        tipoVinculo: m.tipoVinculo || null,
        orden: m.orden || (i + 1),
        saldoCalculado: saldo
      });
    }

    return {
      filas: filas,
      totalDebe: totalDebe,
      totalHaber: totalHaber,
      saldoFinal: saldo
    };
  }

  /**
   * Sincroniza de forma idempotente un recibo con el Estado de Cuenta Corriente
   * de su misma carpeta de año (no duplica filas si ya existe vínculo por reciboId).
   * Parámetros:
   *   - cliente (object): Cliente dueño.
   *   - anio (string): Año.
   *   - recibo (object): Recibo emitido o actualizado.
   *   - opciones (object): { registrarEmision: boolean, registrarCancelacion: boolean }.
   * Devuelve:
   *   - (object): { emisionSincronizada, cancelacionSincronizada }.
   */
  function sincronizarReciboConEstadoCuenta(cliente, anio, recibo, opciones) {
    if (!cliente || !cliente.anios || !cliente.anios[anio] || !recibo) {
      return { emisionSincronizada: false, cancelacionSincronizada: false };
    }

    var opts = opciones || {};
    var movs = cliente.anios[anio].movimientos;
    if (!Array.isArray(movs)) {
      movs = [];
      cliente.anios[anio].movimientos = movs;
    }

    var numFmt = utilsRef.formatearNumeroRecibo(recibo.numero);
    var emisionOk = false;
    var cancelacionOk = false;

    var maxOrden = 0;
    for (var i = 0; i < movs.length; i++) {
      if ((movs[i].orden || 0) > maxOrden) {
        maxOrden = movs[i].orden;
      }
    }

    // 1. Cargo (Debe) por la emisión del recibo
    if (opts.registrarEmision) {
      var movEmision = null;
      for (i = 0; i < movs.length; i++) {
        if (movs[i].reciboId === recibo.id && movs[i].tipoVinculo === 'emision') {
          movEmision = movs[i];
          break;
        }
      }
      var etiquetaDoc = utilsRef.obtenerEtiquetaDocumento(recibo);
      var conceptoEmision = etiquetaDoc + ' - ' + recibo.concepto;
      var docEmision = etiquetaDoc;

      if (movEmision) {
        movEmision.fecha = recibo.fecha;
        movEmision.concepto = conceptoEmision;
        movEmision.docPago = docEmision;
        movEmision.debe = recibo.monto;
        movEmision.haber = 0;
      } else {
        maxOrden += 1;
        movs.push({
          id: utilsRef.generarId('mov'),
          fecha: recibo.fecha,
          concepto: conceptoEmision,
          docPago: docEmision,
          debe: recibo.monto,
          haber: 0,
          reciboId: recibo.id,
          tipoVinculo: 'emision',
          orden: maxOrden
        });
      }
      emisionOk = true;
    }

    // 2. Abonos (Haber): sincronizar 1-a-1 cada abono del recibo evitando cualquier duplicación
    if (opts.registrarCancelacion) {
      var abonosRec = Array.isArray(recibo.abonos) ? recibo.abonos : [];

      // Si el recibo tiene un abono heredado y ya existe un movimiento 'cancelacion' sin abonoId, adoptarlo
      var movLegacy = null;
      for (i = 0; i < movs.length; i++) {
        if (movs[i].reciboId === recibo.id && movs[i].tipoVinculo === 'cancelacion' && !movs[i].abonoId) {
          movLegacy = movs[i];
          break;
        }
      }

      for (var aIdx = 0; aIdx < abonosRec.length; aIdx++) {
        var ab = abonosRec[aIdx];
        if (!ab || !ab.monto || ab.monto <= 0) {
          continue;
        }

        // Buscar si este abono ya existe en cualquier año del cliente (evita duplicados entre años)
        var movExistente = null;
        var aniosCli = Object.keys(cliente.anios || {});
        for (var ak = 0; ak < aniosCli.length && !movExistente; ak++) {
          var listaMovsAnio = (cliente.anios[aniosCli[ak]] && cliente.anios[aniosCli[ak]].movimientos) || [];
          for (var mi = 0; mi < listaMovsAnio.length; mi++) {
            if (listaMovsAnio[mi].abonoId === ab.id) {
              movExistente = listaMovsAnio[mi];
              break;
            }
          }
        }

        // Adoptar movimiento legacy si corresponde al primer abono y aún no tiene abonoId
        if (!movExistente && movLegacy && abonosRec.length === 1) {
          movExistente = movLegacy;
          movExistente.abonoId = ab.id;
          movExistente.reciboAnio = anio;
          movExistente.tipoVinculo = 'abono';
          movLegacy = null;
        }

        var etiquetaDocAb = utilsRef.obtenerEtiquetaDocumento(recibo);
        var esPagoTotalUnico = (abonosRec.length === 1 && recibo.cancelado);
        var prefijo = esPagoTotalUnico ? ('Pago ' + etiquetaDocAb) : ('Abono ' + etiquetaDocAb);
        var conceptoAb = ab.nota
          ? (prefijo + ' (' + ab.nota + ') - ' + recibo.concepto)
          : (prefijo + ' - ' + recibo.concepto);
        var docAb = ab.docPago || ((esPagoTotalUnico ? 'Cancelación ' : 'Abono ') + etiquetaDocAb);
        var fechaAb = ab.fecha || recibo.fecha;

        if (movExistente) {
          movExistente.fecha = fechaAb;
          movExistente.concepto = conceptoAb;
          movExistente.docPago = docAb;
          movExistente.debe = 0;
          movExistente.haber = ab.monto;
        } else {
          maxOrden += 1;
          movs.push({
            id: utilsRef.generarId('mov'),
            fecha: fechaAb,
            concepto: conceptoAb,
            docPago: docAb,
            debe: 0,
            haber: ab.monto,
            reciboId: recibo.id,
            reciboAnio: anio,
            abonoId: ab.id,
            tipoVinculo: 'abono',
            orden: maxOrden
          });
        }
        cancelacionOk = true;
      }
    }

    return {
      emisionSincronizada: emisionOk,
      cancelacionSincronizada: cancelacionOk
    };
  }

  /**
   * Busca un recibo por su ID dentro de un cliente (en un año preferido o en todos sus años).
   * Parámetros:
   *   - cliente (object): Cliente dueño.
   *   - reciboId (string): ID del recibo.
   *   - anioPreferido (string, opcional): Año donde buscar primero.
   * Devuelve:
   *   - (object|null): { anio, recibo } o null.
   */
  function buscarReciboEnCliente(cliente, reciboId, anioPreferido) {
    if (!cliente || !cliente.anios || !reciboId) {
      return null;
    }
    if (anioPreferido && cliente.anios[anioPreferido]) {
      var rPref = obtenerReciboPorId(cliente, anioPreferido, reciboId);
      if (rPref) {
        return { anio: anioPreferido, recibo: rPref };
      }
    }
    var aniosKeys = Object.keys(cliente.anios);
    for (var i = 0; i < aniosKeys.length; i++) {
      var rec = obtenerReciboPorId(cliente, aniosKeys[i], reciboId);
      if (rec) {
        return { anio: aniosKeys[i], recibo: rec };
      }
    }
    return null;
  }

  /**
   * Devuelve todos los recibos de un cliente con estado PENDIENTE o PARCIAL,
   * listos para mostrarse en el selector de aplicación de pago del Estado de Cuenta.
   * Parámetros:
   *   - cliente (object): Cliente actual.
   *   - anioPreferido (string, opcional): Año que se mostrará primero.
   * Devuelve:
   *   - (Array<object>): Lista de { anio, recibo, resumen }.
   */
  function obtenerRecibosPendientesCliente(cliente, anioPreferido) {
    var lista = [];
    if (!cliente || !cliente.anios) {
      return lista;
    }
    var aniosKeys = Object.keys(cliente.anios).sort(function (a, b) {
      if (a === anioPreferido) { return -1; }
      if (b === anioPreferido) { return 1; }
      return Number(b) - Number(a);
    });
    for (var i = 0; i < aniosKeys.length; i++) {
      var anioKey = aniosKeys[i];
      var recs = (cliente.anios[anioKey] && cliente.anios[anioKey].recibos) || [];
      for (var r = 0; r < recs.length; r++) {
        var resumen = utilsRef.calcularResumenPagoRecibo(recs[r]);
        if (resumen.estado === 'pendiente' || resumen.estado === 'parcial') {
          lista.push({
            anio: anioKey,
            recibo: recs[r],
            resumen: resumen
          });
        }
      }
    }
    return lista;
  }

  /**
   * Agrega una fila manual al Estado de Cuenta Corriente.
   * Si se indica datos.reciboIdAplicar con un monto en Haber, vincula automáticamente
   * ese pago como abono del recibo seleccionado y actualiza su estado (PARCIAL/CANCELADO).
   * Parámetros:
   *   - cliente (object): Cliente dueño.
   *   - anio (string): Año del Estado de Cuenta.
   *   - datos (object): { fecha, concepto, docPago, debe, haber, reciboIdAplicar, reciboAnioAplicar }.
   * Devuelve:
   *   - (object): { ok, movimiento, reciboAplicado, error }.
   */
  function agregarMovimientoManual(cliente, anio, datos) {
    if (!cliente || !cliente.anios || !cliente.anios[anio]) {
      return { ok: false, error: 'Carpeta de año no válida.' };
    }
    var concepto = String((datos && datos.concepto) || '').trim();
    var debe = Math.round(Math.max(0, Number(datos && datos.debe) || 0) * 100) / 100;
    var haber = Math.round(Math.max(0, Number(datos && datos.haber) || 0) * 100) / 100;

    if (!concepto) {
      return { ok: false, error: 'Escriba el concepto del movimiento.' };
    }
    if (debe === 0 && haber === 0) {
      return { ok: false, error: 'Ingrese un valor en Debe o en Haber.' };
    }

    var reciboVinculado = null;
    var anioReciboVinculado = null;
    var abonoCreado = null;

    // Si el usuario eligió aplicar este Haber a un recibo pendiente/parcial
    if (datos && datos.reciboIdAplicar) {
      if (haber <= 0) {
        return { ok: false, error: 'Para aplicar un pago a un recibo, ingrese el monto en la columna Haber.' };
      }
      var hallado = buscarReciboEnCliente(cliente, datos.reciboIdAplicar, datos.reciboAnioAplicar || anio);
      if (!hallado) {
        return { ok: false, error: 'No se encontró el recibo seleccionado para aplicar el pago.' };
      }
      var recDest = hallado.recibo;
      var resDest = recalcularEstadoRecibo(recDest);
      if (resDest.saldoPendiente <= 0) {
        return { ok: false, error: 'El recibo seleccionado ya está saldado (pendiente Q 0.00).' };
      }
      if (haber > resDest.saldoPendiente + 0.001) {
        return {
          ok: false,
          error: 'El pago (' + utilsRef.formatearQuetzales(haber) + ') supera el saldo pendiente del recibo (' + utilsRef.formatearQuetzales(resDest.saldoPendiente) + ').'
        };
      }

      abonoCreado = {
        id: utilsRef.generarId('abn'),
        fecha: datos.fecha || utilsRef.obtenerFechaHoyISO(),
        monto: haber,
        docPago: String(datos.docPago || '').trim(),
        nota: concepto
      };
      recDest.abonos.push(abonoCreado);
      recalcularEstadoRecibo(recDest);
      reciboVinculado = recDest;
      anioReciboVinculado = hallado.anio;
    }

    var movs = cliente.anios[anio].movimientos;
    var maxOrden = 0;
    for (var i = 0; i < movs.length; i++) {
      if ((movs[i].orden || 0) > maxOrden) {
        maxOrden = movs[i].orden;
      }
    }

    var nuevo = {
      id: utilsRef.generarId('mov'),
      fecha: datos.fecha || utilsRef.obtenerFechaHoyISO(),
      concepto: concepto,
      docPago: String(datos.docPago || '').trim(),
      debe: debe,
      haber: haber,
      reciboId: reciboVinculado ? reciboVinculado.id : null,
      reciboAnio: anioReciboVinculado,
      abonoId: abonoCreado ? abonoCreado.id : null,
      tipoVinculo: abonoCreado ? 'abono' : null,
      orden: maxOrden + 1
    };

    movs.push(nuevo);
    return { ok: true, movimiento: nuevo, reciboAplicado: reciboVinculado };
  }

  /**
   * Edita un movimiento existente dentro del Estado de Cuenta Corriente.
   * Si el movimiento está vinculado a un abono de recibo, actualiza también ese abono
   * y recalcula el estado del recibo para mantener ambos lados cuadrados.
   * Parámetros:
   *   - cliente (object): Cliente dueño.
   *   - anio (string): Año.
   *   - movId (string): ID del movimiento.
   *   - datos (object): { fecha, concepto, docPago, debe, haber }.
   * Devuelve:
   *   - (object): { ok, movimiento, error }.
   */
  function editarMovimiento(cliente, anio, movId, datos) {
    if (!cliente || !cliente.anios || !cliente.anios[anio]) {
      return { ok: false, error: 'Carpeta de año no válida.' };
    }
    var movs = cliente.anios[anio].movimientos;
    var encontrado = null;
    for (var i = 0; i < movs.length; i++) {
      if (movs[i].id === movId) {
        encontrado = movs[i];
        break;
      }
    }
    if (!encontrado) {
      return { ok: false, error: 'No se encontró el movimiento.' };
    }

    var concepto = String((datos && datos.concepto) || '').trim();
    var debe = Math.round(Math.max(0, Number(datos && datos.debe) || 0) * 100) / 100;
    var haber = Math.round(Math.max(0, Number(datos && datos.haber) || 0) * 100) / 100;
    if (!concepto) {
      return { ok: false, error: 'Escriba el concepto del movimiento.' };
    }
    if (debe === 0 && haber === 0) {
      return { ok: false, error: 'Ingrese un valor en Debe o en Haber.' };
    }

    // Si este movimiento corresponde a un abono/cancelación de un recibo, reflejarlo en el recibo
    if (encontrado.reciboId && (encontrado.tipoVinculo === 'abono' || encontrado.tipoVinculo === 'cancelacion')) {
      var hallado = buscarReciboEnCliente(cliente, encontrado.reciboId, encontrado.reciboAnio || anio);
      if (hallado && hallado.recibo && Array.isArray(hallado.recibo.abonos)) {
        var rec = hallado.recibo;
        var abObjetivo = null;
        var sumaOtros = 0;
        for (var j = 0; j < rec.abonos.length; j++) {
          var esElMismo = encontrado.abonoId
            ? (rec.abonos[j].id === encontrado.abonoId)
            : (rec.abonos.length === 1);
          if (esElMismo && !abObjetivo) {
            abObjetivo = rec.abonos[j];
          } else {
            sumaOtros = Math.round((sumaOtros + (Number(rec.abonos[j].monto) || 0)) * 100) / 100;
          }
        }
        if (abObjetivo) {
          if (haber <= 0) {
            return { ok: false, error: 'Este movimiento es un pago vinculado a un recibo; el monto en Haber debe ser mayor a Q 0.00.' };
          }
          var maxPerm = Math.max(0, Math.round((rec.monto - sumaOtros) * 100) / 100);
          if (haber > maxPerm + 0.001) {
            return {
              ok: false,
              error: 'El pago supera el saldo disponible del Recibo #' + utilsRef.formatearNumeroRecibo(rec.numero) + ' (máximo ' + utilsRef.formatearQuetzales(maxPerm) + ').'
            };
          }
          abObjetivo.fecha = datos.fecha || encontrado.fecha;
          abObjetivo.monto = haber;
          abObjetivo.docPago = String(datos.docPago || '').trim();
          encontrado.abonoId = abObjetivo.id;
          encontrado.tipoVinculo = 'abono';
          recalcularEstadoRecibo(rec);
        }
      }
    }

    encontrado.fecha = datos.fecha || encontrado.fecha;
    encontrado.concepto = concepto;
    encontrado.docPago = String(datos.docPago || '').trim();
    encontrado.debe = debe;
    encontrado.haber = haber;
    return { ok: true, movimiento: encontrado };
  }

  /**
   * Elimina un movimiento del Estado de Cuenta Corriente.
   * Si el movimiento estaba vinculado a un abono de recibo, también quita ese abono
   * del recibo y recalcula su estado automáticamente.
   * Parámetros:
   *   - cliente (object): Cliente dueño.
   *   - anio (string): Año.
   *   - movId (string): ID del movimiento.
   * Devuelve:
   *   - (boolean): true si se eliminó.
   */
  function eliminarMovimiento(cliente, anio, movId) {
    if (!cliente || !cliente.anios || !cliente.anios[anio]) {
      return false;
    }
    var movs = cliente.anios[anio].movimientos;
    var idx = -1;
    for (var i = 0; i < movs.length; i++) {
      if (movs[i].id === movId) {
        idx = i;
        break;
      }
    }
    if (idx === -1) {
      return false;
    }

    var movEliminado = movs[idx];
    movs.splice(idx, 1);

    // Reflejar eliminación en el recibo vinculado si correspondía a un abono o cancelación
    if (movEliminado.reciboId && (movEliminado.tipoVinculo === 'abono' || movEliminado.tipoVinculo === 'cancelacion')) {
      var hallado = buscarReciboEnCliente(cliente, movEliminado.reciboId, movEliminado.reciboAnio || anio);
      if (hallado && hallado.recibo && Array.isArray(hallado.recibo.abonos)) {
        var rec = hallado.recibo;
        if (movEliminado.abonoId) {
          rec.abonos = rec.abonos.filter(function (ab) {
            return ab.id !== movEliminado.abonoId;
          });
        } else if (rec.abonos.length === 1) {
          rec.abonos = [];
        }
        recalcularEstadoRecibo(rec);
      }
    }

    return true;
  }

  /**
   * Verifica si un recibo tiene ya vinculado su cargo (emisión) y todos sus abonos
   * dentro del Estado de Cuenta Corriente.
   * Parámetros:
   *   - cliente (object): Cliente dueño.
   *   - anio (string): Año.
   *   - reciboId (string): ID del recibo.
   * Devuelve:
   *   - (object): { tieneEmision, tieneCancelacion, abonosSincronizados, totalAbonos }.
   */
  function consultarVinculoEstadoCuenta(cliente, anio, reciboId) {
    var resultado = { tieneEmision: false, tieneCancelacion: false, abonosSincronizados: 0, totalAbonos: 0 };
    if (!cliente || !cliente.anios || !cliente.anios[anio]) {
      return resultado;
    }
    var recibo = obtenerReciboPorId(cliente, anio, reciboId);
    var abonos = (recibo && Array.isArray(recibo.abonos)) ? recibo.abonos : [];
    resultado.totalAbonos = abonos.length;

    var movsAnio = cliente.anios[anio].movimientos || [];
    var tieneLegacyCanc = false;
    for (var i = 0; i < movsAnio.length; i++) {
      if (movsAnio[i].reciboId === reciboId) {
        if (movsAnio[i].tipoVinculo === 'emision') {
          resultado.tieneEmision = true;
        } else if (movsAnio[i].tipoVinculo === 'cancelacion' && !movsAnio[i].abonoId) {
          tieneLegacyCanc = true;
        }
      }
    }

    if (abonos.length > 0) {
      var aniosKeys = Object.keys(cliente.anios || {});
      var sincronizados = 0;
      for (var a = 0; a < abonos.length; a++) {
        var abId = abonos[a].id;
        var hallado = false;
        for (var ak = 0; ak < aniosKeys.length && !hallado; ak++) {
          var mLista = (cliente.anios[aniosKeys[ak]] && cliente.anios[aniosKeys[ak]].movimientos) || [];
          for (var mi = 0; mi < mLista.length; mi++) {
            if (mLista[mi].abonoId === abId) {
              hallado = true;
              break;
            }
          }
        }
        if (hallado || (tieneLegacyCanc && abonos.length === 1)) {
          sincronizados += 1;
        }
      }
      resultado.abonosSincronizados = sincronizados;
      resultado.tieneCancelacion = (sincronizados >= abonos.length);
    }

    return resultado;
  }

  /**
   * Reúne todos los recibos de todos los clientes y años del usuario activo,
   * aplica los filtros solicitados y calcula los totales emitidos, cobrados y pendientes.
   * Parámetros:
   *   - usuario (object): Usuario activo.
   *   - filtros (object): { fechaDesde, fechaHasta, anio, mes, clienteId, estado, busqueda }.
   * Devuelve:
   *   - (object): { items, aniosDisponibles, totalEmitido, totalCobrado, totalPendiente,
   *                 cantidadTotal, cantidadCobrados, cantidadPendientes }.
   */
  function obtenerRecibosGlobalesFiltrados(usuario, filtros) {
    var f = filtros || {};
    var estadoFiltro = f.estado || 'todos';
    var busqueda = String(f.busqueda || '').trim().toLowerCase();
    var items = [];
    var aniosMap = {};

    var totalEmitido = 0;
    var totalCobrado = 0;
    var totalPendiente = 0;
    var cantidadCobrados = 0;
    var cantidadPendientes = 0;

    if (usuario && Array.isArray(usuario.clientes)) {
      for (var c = 0; c < usuario.clientes.length; c++) {
        var cli = usuario.clientes[c];
        var anios = Object.keys(cli.anios || {});
        for (var a = 0; a < anios.length; a++) {
          var anioCarpeta = anios[a];
          aniosMap[anioCarpeta] = true;
          var recibos = (cli.anios[anioCarpeta] && cli.anios[anioCarpeta].recibos) || [];

          for (var r = 0; r < recibos.length; r++) {
            var rec = recibos[r];
            var fechaRec = String(rec.fecha || '');
            var anioRec = fechaRec.slice(0, 4);
            var mesRec = fechaRec.slice(5, 7);

            // Filtrar por cliente específico
            if (f.clienteId && cli.id !== f.clienteId) {
              continue;
            }
            // Filtrar por año (carpeta o fecha del recibo)
            if (f.anio && anioCarpeta !== f.anio && anioRec !== f.anio) {
              continue;
            }
            // Filtrar por mes (01..12)
            if (f.mes && mesRec !== f.mes) {
              continue;
            }
            // Filtrar por rango de fechas
            if (f.fechaDesde && fechaRec < f.fechaDesde) {
              continue;
            }
            if (f.fechaHasta && fechaRec > f.fechaHasta) {
              continue;
            }
            // Filtrar por estado: todos / pendiente / parcial / por_cobrar / cancelado
            var resRec = utilsRef.calcularResumenPagoRecibo(rec);
            if (estadoFiltro === 'cancelado' && resRec.estado !== 'cancelado') {
              continue;
            }
            if (estadoFiltro === 'pendiente' && resRec.estado !== 'pendiente') {
              continue;
            }
            if (estadoFiltro === 'parcial' && resRec.estado !== 'parcial') {
              continue;
            }
            if (estadoFiltro === 'por_cobrar' && resRec.estado === 'cancelado') {
              continue;
            }
            // Filtrar por texto libre en cliente, NIT, concepto, número o boleta
            if (busqueda) {
              var docsAbonos = (resRec.abonos || []).map(function (ab) { return ab.docPago || ''; }).join(' ');
              var pajar = (
                cli.nombre + ' ' +
                (cli.nit || '') + ' ' +
                rec.concepto + ' ' +
                utilsRef.formatearNumeroRecibo(rec.numero) + ' ' +
                (rec.numeroFactura || '') + ' ' +
                (rec.tipoDocumento || '') + ' ' +
                (rec.docPago || '') + ' ' +
                docsAbonos
              ).toLowerCase();
              if (pajar.indexOf(busqueda) === -1) {
                continue;
              }
            }

            totalEmitido = Math.round((totalEmitido + resRec.monto) * 100) / 100;
            totalCobrado = Math.round((totalCobrado + resRec.totalAbonado) * 100) / 100;
            totalPendiente = Math.round((totalPendiente + resRec.saldoPendiente) * 100) / 100;
            if (resRec.estado === 'cancelado') {
              cantidadCobrados += 1;
            } else {
              cantidadPendientes += 1;
            }

            items.push({
              clienteId: cli.id,
              clienteNombre: cli.nombre,
              clienteNit: cli.nit || '',
              anio: anioCarpeta,
              recibo: rec
            });
          }
        }
      }
    }

    // Ordenar del más reciente al más antiguo
    items.sort(function (x, y) {
      var fx = String(x.recibo.fecha || '');
      var fy = String(y.recibo.fecha || '');
      if (fx > fy) { return -1; }
      if (fx < fy) { return 1; }
      return (y.recibo.numero || 0) - (x.recibo.numero || 0);
    });

    var aniosDisponibles = Object.keys(aniosMap).sort(function (a, b) {
      return Number(b) - Number(a);
    });

    return {
      items: items,
      aniosDisponibles: aniosDisponibles,
      totalEmitido: totalEmitido,
      totalCobrado: totalCobrado,
      totalPendiente: totalPendiente,
      cantidadTotal: items.length,
      cantidadCobrados: cantidadCobrados,
      cantidadPendientes: cantidadPendientes
    };
  }

  /**
   * Calcula un resumen rápido del usuario para mostrar en el panel izquierdo y
   * tarjetas de inicio de sesión.
   * Parámetros:
   *   - usuario (object): Usuario a resumir.
   * Devuelve:
   *   - (object): { totalClientes, totalRecibos, totalPendientes, montoPendiente }.
   */
  function obtenerResumenUsuario(usuario) {
    var totalClientes = 0;
    var totalRecibos = 0;
    var totalPendientes = 0;
    var montoPendiente = 0;

    if (usuario && Array.isArray(usuario.clientes)) {
      totalClientes = usuario.clientes.length;
      for (var c = 0; c < usuario.clientes.length; c++) {
        var cli = usuario.clientes[c];
        var anios = Object.keys(cli.anios || {});
        for (var a = 0; a < anios.length; a++) {
          var recs = (cli.anios[anios[a]] && cli.anios[anios[a]].recibos) || [];
          for (var r = 0; r < recs.length; r++) {
            totalRecibos += 1;
            var resR = utilsRef.calcularResumenPagoRecibo(recs[r]);
            if (resR.estado !== 'cancelado') {
              totalPendientes += 1;
              montoPendiente = Math.round((montoPendiente + resR.saldoPendiente) * 100) / 100;
            }
          }
        }
      }
    }

    return {
      totalClientes: totalClientes,
      totalRecibos: totalRecibos,
      totalPendientes: totalPendientes,
      montoPendiente: montoPendiente
    };
  }

  var api = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    crearEstadoInicial: crearEstadoInicial,
    validarYNormalizarEstado: validarYNormalizarEstado,
    autenticarUsuario: autenticarUsuario,
    obtenerUsuarioPorId: obtenerUsuarioPorId,
    crearUsuario: crearUsuario,
    cambiarPasswordUsuario: cambiarPasswordUsuario,
    obtenerClientePorId: obtenerClientePorId,
    crearCliente: crearCliente,
    editarCliente: editarCliente,
    eliminarCliente: eliminarCliente,
    agregarAnioCliente: agregarAnioCliente,
    eliminarAnioCliente: eliminarAnioCliente,
    obtenerSiguienteNumeroRecibo: obtenerSiguienteNumeroRecibo,
    obtenerReciboPorId: obtenerReciboPorId,
    crearRecibo: crearRecibo,
    actualizarRecibo: actualizarRecibo,
    eliminarRecibo: eliminarRecibo,
    recalcularEstadoRecibo: recalcularEstadoRecibo,
    registrarAbonoRecibo: registrarAbonoRecibo,
    editarAbonoRecibo: editarAbonoRecibo,
    eliminarAbonoRecibo: eliminarAbonoRecibo,
    marcarReciboCancelado: marcarReciboCancelado,
    revertirCancelacionRecibo: revertirCancelacionRecibo,
    prepararDuplicadoRecibo: prepararDuplicadoRecibo,
    calcularSaldosMovimientos: calcularSaldosMovimientos,
    sincronizarReciboConEstadoCuenta: sincronizarReciboConEstadoCuenta,
    obtenerRecibosPendientesCliente: obtenerRecibosPendientesCliente,
    agregarMovimientoManual: agregarMovimientoManual,
    editarMovimiento: editarMovimiento,
    eliminarMovimiento: eliminarMovimiento,
    consultarVinculoEstadoCuenta: consultarVinculoEstadoCuenta,
    obtenerRecibosGlobalesFiltrados: obtenerRecibosGlobalesFiltrados,
    obtenerResumenUsuario: obtenerResumenUsuario
  };

  globalScope.RecibosData = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
