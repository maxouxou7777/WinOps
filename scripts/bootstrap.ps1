[CmdletBinding()]
param(
    [string]$Repo = 'maxouxou7777/WinOps',
    [string]$Version = 'latest',
    [string]$InstallDir = (Join-Path $env:LOCALAPPDATA 'Programs\WinOps'),
    [switch]$NoLaunch
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
} catch { }

if ($env:WINOPS_REPO) { $Repo = $env:WINOPS_REPO.Trim() }
if ([string]::IsNullOrWhiteSpace($Version) -or $Version -eq 'latest') {
    if ($env:WINOPS_VERSION) { $Version = $env:WINOPS_VERSION.Trim() }
}
if ([string]::IsNullOrWhiteSpace($Repo) -or $Repo -notmatch '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$') {
    throw "Invalid repository format: '$Repo'. Expected: owner/repo."
}
if ([string]::IsNullOrWhiteSpace($InstallDir)) {
    throw 'InstallDir cannot be empty.'
}

$assetName = 'winops-windows-x64.exe'
$sumsName = 'SHA256SUMS.txt'
$headers = @{ 'User-Agent' = 'WinOps-Bootstrap/0.1'; 'Accept' = 'application/vnd.github+json' }

Write-Host ''
Write-Host 'WinOps - Secure bootstrap' -ForegroundColor White
Write-Host "  Repo     : $Repo"

if ($Version -eq 'latest') {
    try {
        $release = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/latest" -Headers $headers
        $tag = [string]$release.tag_name
        $exeAsset = @($release.assets | Where-Object { $_.name -eq $assetName } | Select-Object -First 1)
        $sumAsset = @($release.assets | Where-Object { $_.name -eq $sumsName } | Select-Object -First 1)
        if ($exeAsset.Count -eq 0 -or $sumAsset.Count -eq 0) {
            throw "Release $tag does not contain $assetName and $sumsName."
        }
        $exeUrl = [string]$exeAsset[0].browser_download_url
        $sumUrl = [string]$sumAsset[0].browser_download_url
    } catch {
        Write-Warning "GitHub API unavailable ($($_.Exception.Message)). Falling back to /releases/latest/download/."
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
    Write-Host "  Downloading $sumsName..."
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
        throw "$sumsName does not contain any valid SHA-256 checksum for $assetName."
    }

    Write-Host "  Downloading $assetName..."
    Invoke-WebRequest -UseBasicParsing -Uri $exeUrl -OutFile $downloadPath -Headers $headers

    $actualHash = (Get-FileHash -LiteralPath $downloadPath -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actualHash -ne $expectedHash) {
        Write-Host '  FAILED: SHA-256 checksum mismatch. Execution blocked.' -ForegroundColor Red
        Write-Host "  Expected: $expectedHash"
        Write-Host "  Actual  : $actualHash"
        throw "SHA-256 mismatch for $assetName. The downloaded binary was removed and was not executed."
    }
    Write-Host '  SHA-256  : OK' -ForegroundColor Green

    Move-Item -LiteralPath $downloadPath -Destination $targetPath -Force
    $finalHash = (Get-FileHash -LiteralPath $targetPath -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($finalHash -ne $expectedHash) {
        Remove-Item -LiteralPath $targetPath -Force -ErrorAction SilentlyContinue
        throw "The installed binary no longer matches the expected checksum. Installation cancelled."
    }

    # The file is verified: remove the mark of the web before launching.
    try { Unblock-File -LiteralPath $targetPath -ErrorAction SilentlyContinue } catch { }

    Write-Host "  Installed: $targetPath"
    if ($NoLaunch) {
        Write-Host '  Launch skipped (-NoLaunch).'
    } else {
        Write-Host '  Requesting elevation (UAC) and launching WinOps...'
        Start-Process -FilePath $targetPath -Verb RunAs
    }
} finally {
    Remove-Item -LiteralPath $downloadPath -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $sumsPath -Force -ErrorAction SilentlyContinue
}
