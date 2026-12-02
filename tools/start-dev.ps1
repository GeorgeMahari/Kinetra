# Opens Kinetra on the Android emulator with one command (or a double-click on start-dev.cmd):
#   1. the PostgreSQL container;
#   2. the API (the Edge Function code, run locally with Deno) on port 8010, on kinetra_test;
#   3. the emulator, if it is not running yet;
#   4. Metro, then the app opened straight in Expo Go.
# The API and Metro each get their own window: close those windows (or run stop-dev.cmd) to stop.
# Port 8000 is never used: on this PC it belongs to the old Python API, wired to production.

param(
    [string]$Avd = 'Medium_Phone_API_37.0',
    [int]$ApiPort = 8010,
    [int]$MetroPort = 8096
)

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path "$PSScriptRoot\..").Path
$Sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
$Adb = Join-Path $Sdk 'platform-tools\adb.exe'
$Emulator = Join-Path $Sdk 'emulator\emulator.exe'

function Step([string]$Text) { Write-Host "`n== $Text" -ForegroundColor Green }
function PortListening([int]$Port) {
    return [bool](Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue)
}

$password = [Environment]::GetEnvironmentVariable('POSTGRES_PASSWORD', 'User')
if (-not $password) { throw 'The POSTGRES_PASSWORD user environment variable is not set (see README).' }

# 1. Database
Step 'Database (Docker)'
Push-Location $Root
try {
    $env:POSTGRES_PASSWORD = $password
    docker compose up -d db | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'docker compose failed: is Docker Desktop running?' }
} finally { Pop-Location }
$deadline = (Get-Date).AddSeconds(60)
while ($true) {
    docker exec kinetra-db-1 pg_isready -U kinetra -d kinetra_test 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { break }
    if ((Get-Date) -gt $deadline) { throw 'The database did not become ready.' }
    Start-Sleep -Seconds 2
}
# The test suite rebuilds kinetra_test, so it is normally migrated. If it is empty, migrate it.
$version = docker exec kinetra-db-1 psql -U kinetra -d kinetra_test -tAc "select to_regclass('public.alembic_version') is not null" 2>$null
if ("$version".Trim() -ne 't') {
    Write-Host 'kinetra_test is empty: applying db/sql migrations.'
    Get-ChildItem (Join-Path $Root 'db\sql') -Filter '0*.sql' | Sort-Object Name | ForEach-Object {
        Get-Content $_.FullName -Raw | docker exec -i kinetra-db-1 psql -U kinetra -d kinetra_test -q -v ON_ERROR_STOP=1 | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "Migration $($_.Name) failed." }
    }
}
Write-Host 'ready'

# 2. API
Step "API on port $ApiPort"
if (PortListening $ApiPort) {
    Write-Host 'already running'
} else {
    $api = Join-Path $Root 'supabase\functions\api'
    $cmd = "`$host.UI.RawUI.WindowTitle = 'Kinetra API ($ApiPort)'; " +
        "`$env:POSTGRES_PASSWORD = [Environment]::GetEnvironmentVariable('POSTGRES_PASSWORD','User'); " +
        "`$env:KINETRA_DB_NAME = 'kinetra_test'; `$env:PORT = '$ApiPort'; " +
        "Set-Location '$api'; deno run -A index.ts"
    Start-Process powershell -ArgumentList '-NoExit', '-Command', $cmd | Out-Null
    $deadline = (Get-Date).AddSeconds(60)
    while (-not (PortListening $ApiPort)) {
        if ((Get-Date) -gt $deadline) { throw 'The API did not start (see its window).' }
        Start-Sleep -Seconds 1
    }
    Write-Host 'started (own window)'
}

# 3. Emulator
Step 'Android emulator'
if ((& $Adb devices) -match 'emulator-\d+\s+device') {
    Write-Host 'already running'
} else {
    Start-Process $Emulator -ArgumentList '-avd', $Avd, '-no-snapshot-load' | Out-Null
    Write-Host 'booting (about a minute)...'
    & $Adb wait-for-device
    $deadline = (Get-Date).AddMinutes(4)
    while ((& $Adb shell getprop sys.boot_completed 2>$null) -notmatch '1') {
        if ((Get-Date) -gt $deadline) { throw 'The emulator did not finish booting.' }
        Start-Sleep -Seconds 3
    }
    Write-Host 'booted'
}
& $Adb reverse "tcp:$ApiPort" "tcp:$ApiPort" | Out-Null
& $Adb reverse "tcp:$MetroPort" "tcp:$MetroPort" | Out-Null

# 4. Metro, then the app opened straight in Expo Go (an exp:// link: no "which app?" page)
Step "App (Metro on port $MetroPort, Expo Go)"
if (PortListening $MetroPort) {
    Write-Host 'Metro already running'
} else {
    $mobile = Join-Path $Root 'mobile'
    $cmd = "`$host.UI.RawUI.WindowTitle = 'Kinetra app (Metro $MetroPort)'; " +
        "`$env:EXPO_PUBLIC_API_URL = 'http://localhost:$ApiPort'; " +
        "Set-Location '$mobile'; npx expo start --go --port $MetroPort"
    Start-Process powershell -ArgumentList '-NoExit', '-Command', $cmd | Out-Null
    $deadline = (Get-Date).AddSeconds(120)
    while (-not (PortListening $MetroPort)) {
        if ((Get-Date) -gt $deadline) { throw 'Metro did not start (see its window).' }
        Start-Sleep -Seconds 2
    }
    Write-Host 'Metro started (own window)'
}
& $Adb shell am start -a android.intent.action.VIEW -d "exp://127.0.0.1:$MetroPort" host.exp.exponent | Out-Null
Write-Host 'opening the app in Expo Go (the first load takes about a minute)'

Write-Host "`nKinetra is starting on the emulator. To stop everything: tools\stop-dev.cmd" -ForegroundColor Green
