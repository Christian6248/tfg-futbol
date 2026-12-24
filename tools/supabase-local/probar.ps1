param([switch]$Recrear)

$ErrorActionPreference = 'Stop'
$raiz = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$directorio = Join-Path $raiz '.supabase-local'
$config = Join-Path $directorio 'supabase\config.jsonc'
$contenedor = 'supabase_db_supabase-local'
$red = 'tfg-futbol-supabase-local'
$archivos = [ordered]@{
  esquema = Join-Path $raiz 'tools\supabase-local\schema.sql'
  social = Join-Path $raiz 'supabase\migrations\20261216210226_perfiles_y_actividad_social.sql'
  seguridad = Join-Path $raiz 'supabase\migrations\20261224102937_proteger_accesos.sql'
}
$hashes = [ordered]@{}
foreach ($nombre in $archivos.Keys) { $hashes[$nombre] = (Get-FileHash -LiteralPath $archivos[$nombre] -Algorithm SHA256).Hash }
$huellas = $hashes | ConvertTo-Json -Compress

function Invoke-SupabaseLocal([string[]]$Argumentos) {
  $salida = & npm.cmd exec --yes --package=supabase@3.6.0 -- supabase --workdir $directorio @Argumentos 2>&1
  if ($LASTEXITCODE -ne 0) {
    $errores = $salida | Where-Object { "$_" -match 'error|failed|unable' } | Select-Object -First 4
    throw "Falló Supabase local. $($errores -join ' ')"
  }
  return $salida
}

function Confirmar-ContenedorPropio {
  $propietario = & docker inspect --format '{{ index .Config.Labels "com.supabase.cli.workdir" }}' $contenedor 2>$null
  if ($LASTEXITCODE -ne 0) { return $false }
  if ([System.IO.Path]::GetFullPath("$propietario".Trim()) -ne $directorio) {
    throw 'El identificador de Supabase pertenece a otro proyecto. No se modificará.'
  }
  return $true
}

function Invoke-SqlLocal([string]$Sql) {
  $resultado = & docker exec $contenedor psql -X -U postgres -d postgres -At -v ON_ERROR_STOP=1 -c $Sql
  if ($LASTEXITCODE -ne 0) { throw 'Falló la consulta al PostgreSQL local.' }
  return ($resultado | Out-String).Trim()
}

function Importar-SqlLocal([string]$Archivo, [bool]$Transaccion) {
  $opciones = @('exec', '-i', $contenedor, 'psql', '-X', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1')
  if ($Transaccion) { $opciones += '-1' }
  $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
  Get-Content -LiteralPath $Archivo -Raw -Encoding utf8 | & docker @opciones | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Falló la carga local de $Archivo. Usa -Recrear para reconstruir las pruebas." }
}

& docker version --format '{{.Server.Version}}' 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Inicia Docker Desktop antes de ejecutar la prueba.' }
New-Item -ItemType Directory -Path (Split-Path $config) -Force | Out-Null
if (-not (Test-Path -LiteralPath $config)) {
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'config.jsonc') -Destination $config
}

function Invoke-PruebasLocales {
$iniciadoAqui = $false
try {
$existe = Confirmar-ContenedorPropio
$opcionesRed = & docker network inspect --format '{{ index .Options "com.docker.network.bridge.host_binding_ipv4" }}' $red 2>$null
if ($LASTEXITCODE -ne 0) {
  & docker network create --driver bridge --opt 'com.docker.network.bridge.host_binding_ipv4=127.0.0.1' $red | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear la red local.' }
} elseif ("$opcionesRed".Trim() -ne '127.0.0.1') {
  throw 'La red existente no está limitada a 127.0.0.1. No se utilizará.'
}

if ($existe) {
  $redes = & docker inspect --format '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}' $contenedor
  if ($redes -notmatch [regex]::Escape($red)) {
    Invoke-SupabaseLocal @('stop') | Out-Null
    $existe = $false
  }
}
if (-not $existe) {
  Write-Warning 'Docker Desktop puede publicar los puertos en otras interfaces. Usa una red de confianza.'
  Write-Output 'Iniciando Supabase local para las pruebas.'
  $iniciadoAqui = $true
  Invoke-SupabaseLocal @('--network-id', $red, 'start', '--exclude', 'realtime,storage-api,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor') | Out-Null
  if (-not (Confirmar-ContenedorPropio)) { throw 'No se pudo verificar el contenedor local.' }
}
if ($Recrear) {
  Write-Output 'Reconstruyendo la base ficticia local de este proyecto.'
  $iniciadoAqui = $true
  Invoke-SupabaseLocal @('stop', '--project-id', 'supabase-local', '--no-backup') | Out-Null
  Invoke-SupabaseLocal @('--network-id', $red, 'start', '--exclude', 'realtime,storage-api,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor') | Out-Null
  if (-not (Confirmar-ContenedorPropio)) { throw 'No se pudo verificar el contenedor local.' }
}

# Docker Desktop puede ignorar la dirección de enlace de la red puente.
foreach ($servicio in @('supabase_kong_supabase-local', $contenedor, 'supabase_inbucket_supabase-local')) {
  $puertos = & docker inspect --format '{{json .NetworkSettings.Ports}}' $servicio | ConvertFrom-Json
  if ($LASTEXITCODE -ne 0) { throw 'No se pudieron comprobar los puertos locales.' }
  $publicos = $puertos.PSObject.Properties | ForEach-Object { $_.Value } |
    Where-Object { $_.HostIp -and $_.HostIp -notin @('127.0.0.1', '::1') }
  if ($publicos) { Write-Warning "Docker publica puertos de $servicio en otras interfaces durante la prueba." }
}

$estadoRuta = Join-Path $directorio 'estado.json'
$hayEsquema = (Invoke-SqlLocal "select to_regclass('public.equipo') is not null") -eq 't'
if ($hayEsquema) {
  if (-not (Test-Path -LiteralPath $estadoRuta) -or ([System.IO.File]::ReadAllText($estadoRuta).Trim() -ne $huellas)) {
    throw 'El esquema local no coincide con los archivos actuales. Repite con -Recrear para reemplazar únicamente la base ficticia local.'
  }
} else {
  foreach ($nombre in $archivos.Keys) {
    Write-Output "Aplicando $nombre en PostgreSQL local."
    Importar-SqlLocal $archivos[$nombre] ($nombre -eq 'esquema')
  }
  [System.IO.File]::WriteAllText($estadoRuta, $huellas, [System.Text.UTF8Encoding]::new($false))
}

$json = & npm.cmd exec --yes --package=supabase@3.6.0 -- supabase --workdir $directorio status --output json 2>$null | Out-String
if ($LASTEXITCODE -ne 0) { throw 'No se pudo consultar el estado de Supabase local.' }
$estado = $json | ConvertFrom-Json
if ($estado.API_URL -notmatch '^http://(127\.0\.0\.1|localhost):54321/?$') { throw 'La API de pruebas debe ser local.' }
$anteriores = @{}
foreach ($nombre in @('SUPABASE_URL', 'SUPABASE_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'MAILPIT_URL')) {
  $anteriores[$nombre] = [Environment]::GetEnvironmentVariable($nombre, 'Process')
}
try {
  $env:SUPABASE_URL = $estado.API_URL
  $env:SUPABASE_KEY = $estado.PUBLISHABLE_KEY
  $env:SUPABASE_SERVICE_ROLE_KEY = $estado.SERVICE_ROLE_KEY
  $env:MAILPIT_URL = $estado.MAILPIT_URL
  & node (Join-Path $raiz 'backend\tests\supabase-local.integration.cjs')
  if ($LASTEXITCODE -ne 0) { throw 'Fallaron las pruebas de integración locales.' }
} finally {
  foreach ($nombre in $anteriores.Keys) { [Environment]::SetEnvironmentVariable($nombre, $anteriores[$nombre], 'Process') }
}
} finally {
  if ($iniciadoAqui) {
    try {
      if (Confirmar-ContenedorPropio) {
        Invoke-SupabaseLocal @('stop') | Out-Null
        Write-Output 'Supabase local detenido al finalizar las pruebas.'
      }
    } catch { Write-Warning "No se pudo detener Supabase local. Revisa Docker. $($_.Exception.Message)" }
  }
}
}

Invoke-PruebasLocales
