[CmdletBinding()]
param(
    [string]$Repo = 'YOUR_GITHUB_USER/winops',
    [string]$Version = 'latest',
    [string]$InstallDir = (Join-Path $env:LOCALAPPDATA 'Programs\WinOps'),
    [switch]$NoLaunch
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
} catch { }

if ($Repo -eq 'YOUR_GITHUB_USER/winops' -and $env:WINOPS_REPO) { $Repo = $env:WINOPS_REPO.Trim() }
if ([string]::IsNullOrWhiteSpace($Version) -or $Version -eq 'latest') {
    if ($env:WINOPS_VERSION) { $Version = $env:WINOPS_VERSION.Trim() }
}
if ([string]::IsNullOrWhiteSpace($Repo) -or $Repo -like 'YOUR_GITHUB_USER/*') {
    throw "Dépôt non configuré. Définissez `$env:WINOPS_REPO = 'votre-compte/winops' ou modifiez `$Repo dans bootstrap.ps1."
}
if ($Repo -notmatch '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$') {
    throw "Format de dépôt invalide : '$Repo'. Attendu : compte/dépôt."
}
if ([string]::IsNullOrWhiteSpace($InstallDir)) {
    throw 'InstallDir ne peut pas être vide.'
}

$assetName = 'winops-windows-x64.exe'
$sumsName = 'SHA256SUMS.txt'
$headers = @{ 'User-Agent' = 'WinOps-Bootstrap/0.1'; 'Accept' = 'application/vnd.github+json' }

Write-Host ''
Write-Host 'WinOps - Bootstrap securise' -ForegroundColor White
Write-Host "  Depot    : $Repo"

if ($Version -eq 'latest') {
    try {
        $release = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/latest" -Headers $headers
        $tag = [string]$release.tag_name
        $exeAsset = @($release.assets | Where-Object { $_.name -eq $assetName } | Select-Object -First 1)
        $sumAsset = @($release.assets | Where-Object { $_.name -eq $sumsName } | Select-Object -First 1)
        if ($exeAsset.Count -eq 0 -or $sumAsset.Count -eq 0) {
            throw "La release $tag ne contient pas $assetName et $sumsName."
        }
        $exeUrl = [string]$exeAsset[0].browser_download_url
        $sumUrl = [string]$sumAsset[0].browser_download_url
    } catch {
        Write-Warning "API GitHub indisponible ($($_.Exception.Message)). Bascule vers /releases/latest/download/."
        $tag = 'latest'
        $base = "https://github.com/$Repo/releases/latest/download"
        $exeUrl = "$base/$assetName"
        $sumUrl = "$base/$sumsName"
    }
} else {
    $tag = $Version
    if ($tag -notmatch '^v') { $tag = "v$tag" }
    $base = "https://github.com/$Repo/releases/download/$tag"
    $exeUrl = "$base/$assetName"
    $sumUrl = "$base/$sumsName"
}

Write-Host "  Version  : $tag"
if (-not (Test-Path -LiteralPath $InstallDir)) {
    New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
}

$targetPath = Join-Path $InstallDir $assetName
$downloadPath = Join-Path $InstallDir ($assetName + '.download')
$sumsPath = Join-Path $InstallDir ($sumsName + '.download')

try {
    Write-Host "  Telechargement de $sumsName..."
    Invoke-WebRequest -UseBasicParsing -Uri $sumUrl -OutFile $sumsPath -Headers $headers

    $expectedHash = $null
    foreach ($line in (Get-Content -LiteralPath $sumsPath -Encoding UTF8)) {
        if ($line -match '^([0-9a-fA-F]{64})\s+\*?(.+?)\s*$') {
            if ($Matches[2].Trim() -ieq $assetName) {
                $expectedHash = $Matches[1].ToLowerInvariant()
                break
            }
        }
    }
    if (-not $expectedHash) {
        throw "$sumsName ne contient aucune empreinte SHA-256 valide pour $assetName."
    }

    Write-Host "  Telechargement de $assetName..."
    Invoke-WebRequest -UseBasicParsing -Uri $exeUrl -OutFile $downloadPath -Headers $headers

    $actualHash = (Get-FileHash -LiteralPath $downloadPath -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actualHash -ne $expectedHash) {
        Write-Host '  ECHEC : empreinte SHA-256 differente. Execution bloquee.' -ForegroundColor Red
        Write-Host "  Attendu : $expectedHash"
        Write-Host "  Obtenu  : $actualHash"
        throw "SHA-256 mismatch pour $assetName. Le binaire telecharge a ete supprime et n'a pas ete execute."
    }
    Write-Host '  SHA-256  : OK' -ForegroundColor Green

    Move-Item -LiteralPath $downloadPath -Destination $targetPath -Force
    $finalHash = (Get-FileHash -LiteralPath $targetPath -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($finalHash -ne $expectedHash) {
        Remove-Item -LiteralPath $targetPath -Force -ErrorAction SilentlyContinue
        throw "Le binaire installe ne correspond plus a l'empreinte attendue. Installation annulee."
    }

    # Le fichier est verifie : on retire la marque de zone telechargee avant le lancement.
    try { Unblock-File -LiteralPath $targetPath -ErrorAction SilentlyContinue } catch { }

    Write-Host "  Installe : $targetPath"
    if ($NoLaunch) {
        Write-Host '  Lancement ignore (-NoLaunch).'
    } else {
        Write-Host '  Demande d elevation (UAC) et lancement de WinOps...'
        Start-Process -FilePath $targetPath -Verb RunAs
    }
} finally {
    Remove-Item -LiteralPath $downloadPath -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $sumsPath -Force -ErrorAction SilentlyContinue
}
