# Recibos Contables Guatemala

Aplicación web sencilla, legible y de alto contraste (ideal para adultos mayores) para gestionar **recibos contables** y **estados de cuenta corrientes** en **Quetzales (Q)**.

## Cómo abrir la aplicación (Recomendado)

1. Haga doble clic en el acceso directo **`Recibos Contables.lnk`** (tiene el logo oficial con la carpeta amarilla y la `Q` verde; puede copiarlo al Escritorio si lo desea).
   - También puede iniciar directamente con **`Iniciar-Recibos.bat`**.
   - Por el momento la **ventana negra de consola se mantiene visible** para que pueda ver los logs en vivo del servidor (requiere tener Node.js instalado).
2. Se abrirá automáticamente su navegador en `http://localhost:3456` (use **Microsoft Edge** o **Google Chrome**).
3. Al abrirlo por esa dirección podrá elegir una **carpeta real de Windows** (en Documentos, un disco externo o OneDrive) donde se guardarán todos sus recibos de forma automática.

> **Nota:** También puede abrir `index.html` directamente, pero en ese caso el navegador funciona solo en **Modo Local** (IndexedDB + localStorage) sin permiso para escribir en carpetas de Windows.

## Cómo pasar la aplicación a otra computadora (portable)

Toda la aplicación (`index.html`, `css/`, `js/`, `assets/`, `server.js` e `Iniciar-Recibos.bat`) usa **rutas relativas**, por lo que funciona en cualquier carpeta o computadora. Lo único que Windows guarda con ruta fija es el archivo de acceso directo (`.lnk`).

Al copiar la carpeta **`recibos-contables`** a otra computadora (por ejemplo, por USB o OneDrive):

1. Asegúrese de tener instalado **Node.js** (versión LTS gratuita en `https://nodejs.org/`).
2. Haga doble clic **una sola vez** en **`Instalar-Acceso-Directo.bat`**.
   - Esto ajusta automáticamente `Recibos Contables.lnk` a la nueva ruta de esa computadora y coloca el ícono con el logo oficial directamente en el **Escritorio**.
3. Si ya tenía recibos guardados en una carpeta vinculada (o en un respaldo `.json`), cópiela también a la nueva computadora y selecciónela con **📁 Elegir carpeta donde guardar mis recibos** (o restáurela desde **Configuración**).

## Usuarios de prueba iniciales

| Usuario | Nombre | Contraseña |
| :--- | :--- | :--- |
| `abel` | Abel Ramírez | `1234` |
| `aron` | Arón Méndez | `1234` |

En la pantalla de acceso puede tocar directamente la tarjeta de su nombre para llenar el usuario, y luego escribir su contraseña. Puede cambiar la contraseña o crear nuevos usuarios en cualquier momento.

## Funciones principales

- **Vinculación de carpeta de datos:**
  - Al iniciar puede elegir una carpeta real (guarda `datos_recibos.json` y subcarpetas `/[Usuario]/Clientes/[Cliente]/[Año]/` con recibos `.html` y `Estado_de_Cuenta_[Año].csv`).
  - Si recarga la página, recuerda la carpeta y ofrece el botón rápido **🔌 Reconectar carpeta**.
  - En la barra superior siempre verá `🟢 Guardando en: [Carpeta]` o `🟡 Modo local (sin carpeta vinculada)`.
- **Navegación tipo Explorador de Archivos de Windows:**
  - Barra superior con botón **⬅ Atrás** y ruta clickable (`Inicio > Usuario > Cliente > Año`).
  - Panel izquierdo fijo: **Mis Clientes**, **Recibos por Fecha (Todos)** y **Configuración**.
  - Alternancia entre **Íconos Grandes** y **Lista**.
- **Recibo contable guatemalteco exacto:**
  - Formato `Q 1,600.00` (coma para miles, punto decimal y 2 decimales).
  - Conversión **automática** del monto a letras (`Doscientos quetzales exactos.`).
  - Sello opcional de pago: `CANCELADO EL DD/MM/YYYY T#...` o `PENDIENTE DE PAGO`.
  - Botones grandes para **Imprimir / PDF**, **Marcar como Cancelado**, **Duplicar Recibo** (avanza el mes automáticamente), y **Descargar** (imagen PNG lista para WhatsApp).
- **Estado de Cuenta Corriente [Año]:**
  - Tabla tipo Excel (`Fecha`, `Concepto`, `Doc. Pago`, `Debe`, `Haber`, `Saldo` automático).
  - Opción marcada por defecto para registrar automáticamente los recibos nuevos o cancelados.
  - Exportación a **CSV compatible con Excel** e impresión limpia.
- **Respaldo manual:**
  - En **Configuración** puede **Descargar Respaldo (.json)** y **Restaurar desde Respaldo**.
