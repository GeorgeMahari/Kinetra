# Shared helpers for the Supabase scripts. Dot-source it: . "$PSScriptRoot\common.ps1"
# Reads non-secret settings from infra/supabase/.env.supabase and secrets from user environment
# variables only. Nothing here writes a secret to disk.

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path "$PSScriptRoot\..\..").Path

function Get-SupabaseSettings {
    $file = Join-Path $PSScriptRoot '.env.supabase'
    if (-not (Test-Path $file)) {
        throw "Missing $file. Copy infra\supabase\supabase.env.example to infra\supabase\.env.supabase and fill it in."
    }
    $settings = @{}
    foreach ($line in Get-Content $file) {
        $t = $line.Trim()
        if (-not $t -or $t.StartsWith('#')) { continue }
        $i = $t.IndexOf('=')
        if ($i -lt 1) { continue }
        $settings[$t.Substring(0, $i).Trim()] = $t.Substring($i + 1).Trim()
    }
    return $settings
}

function Get-UserSecret([string]$Name) {
    $value = [Environment]::GetEnvironmentVariable($Name, 'Process')
    if (-not $value) { $value = [Environment]::GetEnvironmentVariable($Name, 'User') }
    return $value
}
