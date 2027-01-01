<#
  ============================================================================
  Archivo: recibos-contables/scripts/generar-lanzador.ps1
  Propósito: Genera el logotipo oficial de la aplicación en PNG (256x256) e
             ícono multi-resolución ICO (16, 32, 48, 64 y 256 px) usando
             System.Drawing (cuando no existen o si se indica -RegenerarIcono),
             y crea o actualiza el acceso directo de Windows
             "Recibos Contables.lnk" con la ruta actual de la carpeta, logo
             oficial y ventana negra de consola visible para ver los logs.
             Opcionalmente crea también una copia en el Escritorio de Windows
             (-CrearEnEscritorio) para facilitar el traslado a otra PC.
  Conexiones:
    - Escribe en: recibos-contables/assets/logo-recibos.png
    - Escribe en: recibos-contables/assets/logo-recibos.ico
    - Escribe en: recibos-contables/Recibos Contables.lnk
    - Opcional:   [Escritorio del usuario]/Recibos Contables.lnk
    - Apunta a:   recibos-contables/Iniciar-Recibos.bat
  ============================================================================
#>
param(
  [switch]$CrearEnEscritorio,
  [switch]$RegenerarIcono
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Drawing

<#
  Crea una ruta geométrica de rectángulo con esquinas redondeadas.
  Parámetros:
    - $x, $y, $ancho, $alto (float): Posición y dimensiones.
    - $radio (float): Radio de esquina.
  Devuelve:
    - [System.Drawing.Drawing2D.GraphicsPath]: Ruta lista para rellenar o trazar.
#>
function New-RectanguloRedondeado {
  param(
    [float]$x,
    [float]$y,
    [float]$ancho,
    [float]$alto,
    [float]$radio
  )

  $diametro = $radio * 2
  $ruta = New-Object System.Drawing.Drawing2D.GraphicsPath
  $ruta.AddArc($x, $y, $diametro, $diametro, 180, 90)
  $ruta.AddArc($x + $ancho - $diametro, $y, $diametro, $diametro, 270, 90)
  $ruta.AddArc($x + $ancho - $diametro, $y + $alto - $diametro, $diametro, $diametro, 0, 90)
  $ruta.AddArc($x, $y + $alto - $diametro, $diametro, $diametro, 90, 90)
  $ruta.CloseFigure()
  return $ruta
}

<#
  Dibuja el logotipo de Recibos Contables (carpeta amarilla Windows, hoja de
  recibo blanca e insignia azul con la letra Q de Quetzales) en un Bitmap cuadrado
  y devuelve sus bytes en formato PNG.
  Parámetros:
    - $tamano (int): Ancho y alto en píxeles (ej. 16, 32, 48, 64 o 256).
  Devuelve:
    - [byte[]]: Contenido PNG del icono renderizado.
#>
function New-LogoPngBytes {
  param(
    [int]$tamano
  )

  $bitmap = New-Object System.Drawing.Bitmap($tamano, $tamano, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graficos = [System.Drawing.Graphics]::FromImage($bitmap)
  $rutaFondo = $null
  $brochaFondo = $null
  $lapizBorde = $null
  $rutaPestana = $null
  $brochaCarpetaOscura = $null
  $rutaAtras = $null
  $rutaHoja = $null
  $brochaHoja = $null
  $lapizHoja = $null
  $rutaFrente = $null
  $brochaCarpetaClara = $null
  $lapizBrillo = $null
  $brochaSello = $null
  $lapizSello = $null
  $fuenteQ = $null
  $formato = $null
  try {
    $graficos.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graficos.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graficos.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graficos.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $graficos.Clear([System.Drawing.Color]::Transparent)

    # Normalizar coordenadas a un lienzo virtual de 256x256 para escalado nítido
    $escala = [float]$tamano / 256.0
    $graficos.ScaleTransform($escala, $escala)

    # 1. Fondo azul contable redondeado
    $rutaFondo = New-RectanguloRedondeado -x 8 -y 8 -ancho 240 -alto 240 -radio 44
    $brochaFondo = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
      (New-Object System.Drawing.PointF(0, 8)),
      (New-Object System.Drawing.PointF(0, 248)),
      [System.Drawing.Color]::FromArgb(255, 30, 58, 138),
      [System.Drawing.Color]::FromArgb(255, 15, 34, 88)
    )
    $graficos.FillPath($brochaFondo, $rutaFondo)

    # Borde sutil claro para que destaque en barra de tareas clara u oscura
    $lapizBorde = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(110, 255, 255, 255), 5)
    $graficos.DrawPath($lapizBorde, $rutaFondo)

    # 2. Pestaña trasera de la carpeta amarilla estilo Windows
    $rutaPestana = New-RectanguloRedondeado -x 38 -y 58 -ancho 86 -alto 36 -radio 10
    $brochaCarpetaOscura = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 217, 154, 4))
    $graficos.FillPath($brochaCarpetaOscura, $rutaPestana)

    $rutaAtras = New-RectanguloRedondeado -x 38 -y 72 -ancho 180 -alto 122 -radio 16
    $graficos.FillPath($brochaCarpetaOscura, $rutaAtras)

    # 3. Hoja blanca de recibo sobresaliendo de la carpeta
    $rutaHoja = New-RectanguloRedondeado -x 62 -y 38 -ancho 132 -alto 116 -radio 10
    $brochaHoja = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 255, 255))
    $graficos.FillPath($brochaHoja, $rutaHoja)
    $lapizHoja = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 203, 213, 225), 3)
    $graficos.DrawPath($lapizHoja, $rutaHoja)

    # Líneas decorativas tipo recibo (se omiten en 16px para mantener limpieza visual)
    if ($tamano -ge 32) {
      $lapizEnc = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 29, 78, 216), 8)
      $lapizEnc.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
      $lapizEnc.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
      $graficos.DrawLine($lapizEnc, 82, 62, 148, 62)

      $lapizRenglon = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 148, 163, 184), 6)
      $lapizRenglon.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
      $lapizRenglon.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
      $graficos.DrawLine($lapizRenglon, 82, 82, 174, 82)
      $graficos.DrawLine($lapizRenglon, 82, 98, 160, 98)

      $lapizEnc.Dispose()
      $lapizRenglon.Dispose()
    }

    # 4. Frente brillante de la carpeta amarilla
    $rutaFrente = New-RectanguloRedondeado -x 34 -y 106 -ancho 188 -alto 106 -radio 16
    $brochaCarpetaClara = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
      (New-Object System.Drawing.PointF(0, 106)),
      (New-Object System.Drawing.PointF(0, 212)),
      [System.Drawing.Color]::FromArgb(255, 253, 216, 85),
      [System.Drawing.Color]::FromArgb(255, 245, 184, 24)
    )
    $graficos.FillPath($brochaCarpetaClara, $rutaFrente)

    # Franja superior clara para dar volumen
    $lapizBrillo = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(180, 254, 243, 199), 4)
    $graficos.DrawLine($lapizBrillo, 48, 111, 208, 111)

    # 5. Insignia circular verde con la letra "Q" (Quetzales de Guatemala)
    $brochaSello = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 21, 128, 61))
    $lapizSello = New-Object System.Drawing.Pen([System.Drawing.Color]::White, 8)
    $graficos.FillEllipse($brochaSello, 128, 126, 98, 98)
    $graficos.DrawEllipse($lapizSello, 128, 126, 98, 98)

    $fuenteQ = New-Object System.Drawing.Font('Segoe UI', 58, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $formato = New-Object System.Drawing.StringFormat
    $formato.Alignment = [System.Drawing.StringAlignment]::Center
    $formato.LineAlignment = [System.Drawing.StringAlignment]::Center
    $rectQ = New-Object System.Drawing.RectangleF(128, 123, 98, 98)
    $graficos.DrawString('Q', $fuenteQ, [System.Drawing.Brushes]::White, $rectQ, $formato)

    # Serializar el bitmap resultante a PNG en memoria
    $memoria = New-Object System.IO.MemoryStream
    try {
      $bitmap.Save($memoria, [System.Drawing.Imaging.ImageFormat]::Png)
      return $memoria.ToArray()
    } finally {
      $memoria.Dispose()
    }
  } finally {
    if ($fuenteQ) { $fuenteQ.Dispose() }
    if ($formato) { $formato.Dispose() }
    if ($brochaSello) { $brochaSello.Dispose() }
    if ($lapizSello) { $lapizSello.Dispose() }
    if ($lapizBrillo) { $lapizBrillo.Dispose() }
    if ($brochaCarpetaClara) { $brochaCarpetaClara.Dispose() }
    if ($rutaFrente) { $rutaFrente.Dispose() }
    if ($lapizHoja) { $lapizHoja.Dispose() }
    if ($brochaHoja) { $brochaHoja.Dispose() }
    if ($rutaHoja) { $rutaHoja.Dispose() }
    if ($rutaAtras) { $rutaAtras.Dispose() }
    if ($brochaCarpetaOscura) { $brochaCarpetaOscura.Dispose() }
    if ($rutaPestana) { $rutaPestana.Dispose() }
    if ($lapizBorde) { $lapizBorde.Dispose() }
    if ($brochaFondo) { $brochaFondo.Dispose() }
    if ($rutaFondo) { $rutaFondo.Dispose() }
    $graficos.Dispose()
    $bitmap.Dispose()
  }
}

<#
  Empaqueta múltiples imágenes PNG en un archivo .ico estándar de Windows
  (cabecera ICONDIR de 6 bytes + entradas ICONDIRENTRY de 16 bytes + datos PNG).
  Parámetros:
    - $imagenes (hashtable[]): Lista ordenada de @{ Tamano = [int]; Bytes = [byte[]] }.
    - $rutaSalida (string): Ruta absoluta del archivo .ico destino.
  Devuelve:
    - (void)
#>
function Write-ArchivoIco {
  param(
    [array]$imagenes,
    [string]$rutaSalida
  )

  $flujo = New-Object System.IO.FileStream($rutaSalida, [System.IO.FileMode]::Create, [System.IO.FileAccess]::Write)
  $escritor = New-Object System.IO.BinaryWriter($flujo)
  try {
    $cantidad = $imagenes.Count
    # Cabecera ICONDIR: reservado (0), tipo (1 = icono), cantidad de imágenes
    $escritor.Write([uint16]0)
    $escritor.Write([uint16]1)
    $escritor.Write([uint16]$cantidad)

    # Los datos PNG empiezan justo después de cabecera (6) + tabla de entradas (16 * cantidad)
    [uint32]$offset = 6 + (16 * $cantidad)

    foreach ($img in $imagenes) {
      # En formato ICO, 256 px se codifica como byte 0
      [byte]$dimByte = if ($img.Tamano -ge 256) { 0 } else { [byte]$img.Tamano }
      [uint32]$tamBytes = $img.Bytes.Length

      $escritor.Write($dimByte)            # Ancho
      $escritor.Write($dimByte)            # Alto
      $escritor.Write([byte]0)             # Paleta de colores (0 = sin paleta)
      $escritor.Write([byte]0)             # Reservado
      $escritor.Write([uint16]1)           # Planos de color
      $escritor.Write([uint16]32)          # Bits por píxel (RGBA)
      $escritor.Write($tamBytes)           # Tamaño del bloque PNG
      $escritor.Write($offset)             # Desplazamiento dentro del archivo

      $offset += $tamBytes
    }

    # Escribir los bloques PNG en el mismo orden declarado en el directorio
    foreach ($img in $imagenes) {
      $escritor.Write([byte[]]$img.Bytes)
    }
  } finally {
    $escritor.Dispose()
    $flujo.Dispose()
  }
}

<#
  Crea o actualiza un archivo de acceso directo (.lnk) de Windows apuntando a
  Iniciar-Recibos.bat con el icono oficial y consola de logs visible.
  Parámetros:
    - $rutaDestinoLnk (string): Ruta completa del archivo .lnk a crear.
    - $rutaBat (string): Ruta absoluta de Iniciar-Recibos.bat.
    - $carpetaTrabajo (string): Directorio raíz del proyecto.
    - $rutaIco (string): Ruta absoluta de assets\logo-recibos.ico.
  Devuelve:
    - (void)
#>
function New-AccesoDirectoRecibos {
  param(
    [string]$rutaDestinoLnk,
    [string]$rutaBat,
    [string]$carpetaTrabajo,
    [string]$rutaIco
  )

  $shell = New-Object -ComObject WScript.Shell
  $accesoDirecto = $shell.CreateShortcut($rutaDestinoLnk)
  $accesoDirecto.TargetPath = $rutaBat
  $accesoDirecto.WorkingDirectory = $carpetaTrabajo
  $accesoDirecto.IconLocation = "$rutaIco,0"
  $accesoDirecto.WindowStyle = 1
  $accesoDirecto.Description = 'Iniciar Recibos Contables Guatemala (consola de logs visible)'
  $accesoDirecto.Save()
}

# --- Flujo principal: detectar carpeta actual, asegurar iconos y crear acceso directo ---
$carpetaScripts = Split-Path -Parent $MyInvocation.MyCommand.Path
$carpetaProyecto = Split-Path -Parent $carpetaScripts
$carpetaAssets = Join-Path $carpetaProyecto 'assets'

if (-not (Test-Path $carpetaAssets)) {
  New-Item -ItemType Directory -Path $carpetaAssets -Force | Out-Null
}

$rutaPng = Join-Path $carpetaAssets 'logo-recibos.png'
$rutaIco = Join-Path $carpetaAssets 'logo-recibos.ico'
$rutaIcon192 = Join-Path $carpetaAssets 'icon-192.png'
$rutaIcon512 = Join-Path $carpetaAssets 'icon-512.png'

# Generar PNG, ICO e iconos PWA (192 y 512) si faltan o si se solicitó regenerarlos
if ($RegenerarIcono -or -not (Test-Path $rutaPng) -or -not (Test-Path $rutaIco) -or -not (Test-Path $rutaIcon192) -or -not (Test-Path $rutaIcon512)) {
  $resoluciones = @(16, 32, 48, 64, 256)
  $listaImagenes = @()
  $bytes256 = $null

  foreach ($res in $resoluciones) {
    $bytes = New-LogoPngBytes -tamano $res
    $listaImagenes += @{ Tamano = $res; Bytes = $bytes }
    if ($res -eq 256) {
      $bytes256 = $bytes
    }
  }

  [System.IO.File]::WriteAllBytes($rutaPng, $bytes256)
  Write-ArchivoIco -imagenes $listaImagenes -rutaSalida $rutaIco
  [System.IO.File]::WriteAllBytes($rutaIcon192, (New-LogoPngBytes -tamano 192))
  [System.IO.File]::WriteAllBytes($rutaIcon512, (New-LogoPngBytes -tamano 512))
  Write-Output "PNG generado: $rutaPng"
  Write-Output "ICO generado: $rutaIco"
  Write-Output "Iconos PWA generados: $rutaIcon192 y $rutaIcon512"
} else {
  Write-Output "Iconos existentes verificados: $rutaIco"
}

# Crear o actualizar el acceso directo dentro de la carpeta del proyecto
$rutaBat = Join-Path $carpetaProyecto 'Iniciar-Recibos.bat'
$rutaLnk = Join-Path $carpetaProyecto 'Recibos Contables.lnk'
New-AccesoDirectoRecibos -rutaDestinoLnk $rutaLnk -rutaBat $rutaBat -carpetaTrabajo $carpetaProyecto -rutaIco $rutaIco
Write-Output "Acceso directo actualizado: $rutaLnk"

# Si se ejecutó desde el instalador portable, crear también el icono en el Escritorio
if ($CrearEnEscritorio) {
  $escritorio = [Environment]::GetFolderPath('Desktop')
  if ($escritorio -and (Test-Path $escritorio)) {
    $rutaLnkEscritorio = Join-Path $escritorio 'Recibos Contables.lnk'
    New-AccesoDirectoRecibos -rutaDestinoLnk $rutaLnkEscritorio -rutaBat $rutaBat -carpetaTrabajo $carpetaProyecto -rutaIco $rutaIco
    Write-Output "Acceso directo creado en el Escritorio: $rutaLnkEscritorio"
  } else {
    Write-Warning "No se pudo localizar la carpeta del Escritorio para crear la copia del acceso directo."
  }
}
