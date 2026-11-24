# Stops what start-dev.ps1 started: Metro, the local API and the emulator. The database container
# keeps running (it is light; `docker compose stop db` stops it).

param([int]$ApiPort = 8010, [int]$MetroPort = 8096)

$Adb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'

foreach ($port in $MetroPort, $ApiPort) {
    Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty OwningProcess -Unique |
        ForEach-Object {
            # Only the processes start-dev.ps1 starts on these ports (Deno for the API, Node for Metro).
            $p = Get-Process -Id $_ -ErrorAction SilentlyContinue
            if ($p -and $p.ProcessName -in 'deno', 'node') {
                Stop-Process -Id $p.Id -Force
                Write-Host "stopped $($p.ProcessName) on port $port"
            }
        }
}
if ((& $Adb devices) -match 'emulator-\d+\s+device') {
    & $Adb emu kill | Out-Null
    Write-Host 'emulator closed'
}
Write-Host 'Done. The API and Metro windows can be closed.'
