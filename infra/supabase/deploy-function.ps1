# Deploys the Edge Function "api" to Supabase and sets its secrets from your user environment
# variables. Nothing secret is written to a file or committed.
#
#   powershell -ExecutionPolicy Bypass -File infra\supabase\deploy-function.ps1            # secrets + deploy
#   powershell -ExecutionPolicy Bypass -File infra\supabase\deploy-function.ps1 -SkipSecrets
#
# Needs (user environment variables, set once in your own terminal):
#   SUPABASE_ACCESS_TOKEN    a scoped personal access token for this project
#                            (supabase.com > Account > Access Tokens; permissions: Edge Functions write,
#                            Secrets write, on project vrdwcgzcgukzmyzyuedm only)
#   SMTP_USER, SMTP_PASSWORD optional (or KINETRA_SMTP_PASSWORD with KINETRA_SMTP_USER in
#                            infra\public\.env.public). A Gmail address and a Google app password (Google Account >
#                            Security > 2-Step Verification > App passwords). Email then goes out
#                            through Gmail, and accounts must confirm their email with a code (D58).
#   RESEND_API_KEY           optional, instead of SMTP. Resend > API Keys, "Sending access", with a
#                            sender domain verified in Resend. Without either, email is disabled.
#   KINETRA_JWT_SECRET       the same secret as the Python API, so existing sign-ins stay valid
#   KINETRA_APP_DB_PASSWORD  the kinetra_app database password (created by apply-security.ps1)
# Node.js (npx) runs a pinned Supabase CLI; Docker is not needed for a deploy.

param(
    [string]$ProjectRef = 'vrdwcgzcgukzmyzyuedm',
    [string]$EmailFrom = '',   # default: KINETRA_EMAIL_FROM from infra\supabase\.env.supabase (not committed)
    [string]$ConsentPageUrl = 'https://georgemahari.github.io/Kinetra/consent/',
    # Comma-separated, no quotes: Windows PowerShell 5.1 strips quotes from CLI arguments.
    [string]$CorsOrigins = 'https://georgemahari.github.io',
    [string]$ClientIpHeader = 'x-forwarded-for',   # verify with probe-client-ip.ps1 after each deploy
    [switch]$SkipSecrets
)

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path "$PSScriptRoot\..\..").Path
$Cli = 'supabase@3.1.0'

function Get-Secret([string]$Name) {
    $v = [Environment]::GetEnvironmentVariable($Name, 'Process')
    if (-not $v) { $v = [Environment]::GetEnvironmentVariable($Name, 'User') }
    if (-not $v) { throw "User environment variable $Name is not set." }
    return $v
}

# Email is optional. Without SMTP or RESEND_API_KEY the function runs with KINETRA_EMAIL_BACKEND=disabled:
# the app works, and verification codes, password reset and parental consent answer 503
# email_unavailable. Setting the key later and deploying again turns email on.
function Get-Optional([string]$Name) {
    $v = [Environment]::GetEnvironmentVariable($Name, 'Process')
    if (-not $v) { $v = [Environment]::GetEnvironmentVariable($Name, 'User') }
    return $v
}
$resendKey = Get-Optional 'RESEND_API_KEY'
$smtpUser = Get-Optional 'SMTP_USER'
$smtpPassword = Get-Optional 'SMTP_PASSWORD'
# The names the Python backend used: the app password in KINETRA_SMTP_PASSWORD (user environment) and
# the address in infra\public\.env.public (KINETRA_SMTP_USER).
if (-not $smtpPassword) { $smtpPassword = Get-Optional 'KINETRA_SMTP_PASSWORD' }
if ($smtpPassword -and -not $smtpUser) {
    $smtpUser = Get-Optional 'KINETRA_SMTP_USER'
    $publicEnv = Join-Path $Root 'infra\public\.env.public'
    if (-not $smtpUser -and (Test-Path $publicEnv)) {
        $line = Select-String -Path $publicEnv -Pattern '^KINETRA_SMTP_USER=(.+)$' | Select-Object -First 1
        if ($line) { $smtpUser = $line.Matches[0].Groups[1].Value.Trim() }
    }
}
if ($smtpUser -and $smtpPassword) {
    # Gmail sends only as the signed-in account, so the sender is that address.
    if ($smtpUser -notmatch '^[^@\s<>]+@[^@\s<>]+$') { throw "SMTP_USER '$smtpUser' is not an email address." }
    $emailSecrets = [ordered]@{
        KINETRA_EMAIL_BACKEND              = 'smtp'
        SMTP_USER                          = $smtpUser
        SMTP_PASSWORD                      = $smtpPassword
        KINETRA_EMAIL_FROM                 = "Kinetra <$smtpUser>"
        KINETRA_REQUIRE_EMAIL_VERIFICATION = 'true'
    }
    Write-Host "Email through Gmail SMTP as $smtpUser; accounts must confirm their email."
} elseif ($resendKey) {
    if (-not $EmailFrom) {
        . "$PSScriptRoot\common.ps1"
        $EmailFrom = (Get-SupabaseSettings)['KINETRA_EMAIL_FROM']
        if (-not $EmailFrom) { throw 'Pass -EmailFrom or set KINETRA_EMAIL_FROM in infra\supabase\.env.supabase' }
    }
    # Resend sends only from a domain verified in its dashboard, and nobody can verify a free mailbox
    # domain. Without this check the deploy would succeed and every email would be refused (403).
    $fromDomain = ([regex]::Match($EmailFrom, '@([^>\s]+)')).Groups[1].Value.ToLower()
    if (-not $fromDomain) { throw "The sender '$EmailFrom' has no domain." }
    if ($fromDomain -in 'gmail.com', 'googlemail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'live.com', 'icloud.com', 'proton.me', 'protonmail.com') {
        throw "Resend cannot send from $fromDomain. Pass -EmailFrom 'Kinetra <no-reply@your-domain>' with a domain verified in Resend."
    }
    $emailSecrets = [ordered]@{
        KINETRA_EMAIL_BACKEND = 'resend'; RESEND_API_KEY = $resendKey; KINETRA_EMAIL_FROM = $EmailFrom
        KINETRA_REQUIRE_EMAIL_VERIFICATION = 'true'
    }
} else {
    Write-Host 'No SMTP_USER/SMTP_PASSWORD or RESEND_API_KEY: deploying with email disabled.'
    $emailSecrets = [ordered]@{ KINETRA_EMAIL_BACKEND = 'disabled'; KINETRA_REQUIRE_EMAIL_VERIFICATION = 'false' }
}
# The token from the environment wins; without it the CLI uses the login saved by `supabase login`.
$token = [Environment]::GetEnvironmentVariable('SUPABASE_ACCESS_TOKEN', 'User')
if ($token) { $env:SUPABASE_ACCESS_TOKEN = $token } else { Write-Host 'Using the Supabase CLI login.' }
Push-Location $Root
try {
    if (-not $SkipSecrets) {
        $secrets = [ordered]@{
            KINETRA_ENVIRONMENT                   = 'production'
            KINETRA_JWT_SECRET                    = Get-Secret 'KINETRA_JWT_SECRET'
            KINETRA_DB_HOST                       = 'aws-0-eu-west-1.pooler.supabase.com'
            KINETRA_DB_PORT                       = '6543'   # transaction pooler: short-lived invocations
            KINETRA_DB_NAME                       = 'postgres'
            KINETRA_DB_USER                       = "kinetra_app.$ProjectRef"
            KINETRA_DB_PASSWORD                   = Get-Secret 'KINETRA_APP_DB_PASSWORD'
            KINETRA_DB_SSLMODE                    = 'require'
            KINETRA_PUBLIC_BASE_URL              = "https://$ProjectRef.supabase.co/functions/v1/api"
            KINETRA_CONSENT_PAGE_URL              = $ConsentPageUrl
            KINETRA_CORS_ORIGINS                  = $CorsOrigins
            KINETRA_CLIENT_IP_HEADER              = $ClientIpHeader
        }
        foreach ($k in $emailSecrets.Keys) { $secrets[$k] = $emailSecrets[$k] }
        # One call; values go to the CLI as arguments (never to a file) and Supabase stores them encrypted.
        $pairs = foreach ($k in $secrets.Keys) { if ($secrets[$k] -ne '') { "$k=$($secrets[$k])" } }
        npx --yes $Cli secrets set --remote=$ProjectRef --yes @pairs | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'Setting the function secrets failed.' }
        Write-Host "Secrets set: $($secrets.Keys -join ', ')"
    }
    npx --yes $Cli functions deploy api --remote=$ProjectRef --no-verify-jwt --use-api --yes
    if ($LASTEXITCODE -ne 0) { throw 'Deploy failed.' }
    $url = "https://$ProjectRef.supabase.co/functions/v1/api/api/v1/health/ready"
    Write-Host "Deployed. Readiness: $url"
    (Invoke-WebRequest -UseBasicParsing $url -TimeoutSec 60).Content
} finally {
    Pop-Location
    Remove-Item Env:SUPABASE_ACCESS_TOKEN -ErrorAction SilentlyContinue
}
