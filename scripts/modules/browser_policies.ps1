[CmdletBinding()]
param(
    [ValidateSet('preview', 'apply', 'revert')]
    [string]$Action = 'preview',

    [string]$Targets = 'firefox,chrome,brave,edge',

    [switch]$KeepTelemetry,
    [switch]$KeepSuggestions,

    [string]$Extensions = 'ublock-origin,bitwarden',

    [string]$BackupPath = (Join-Path $env:LOCALAPPDATA 'WinOps\browser-policy-backup.json')
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }

function Split-List {
    param([string]$Value)
    if ([string]::IsNullOrWhiteSpace($Value)) { return @() }
    return @($Value -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
}

function Test-IsAdmin {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($identity)
    return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$browsersConfigPath = Join-Path $root 'config\browsers.json'
if (-not (Test-Path -LiteralPath $browsersConfigPath)) { throw "Configuration introuvable : $browsersConfigPath" }
$browsersConfig = Get-Content -LiteralPath $browsersConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json

$targetsRequested = @(Split-List -Value $Targets)
$validTargets = @('firefox', 'chrome', 'brave', 'edge')
foreach ($t in $targetsRequested) {
    if ($validTargets -notcontains $t) { throw "Cible inconnue : $t (valeurs : firefox, chrome, brave, edge)" }
}
$extensionIds = @(Split-List -Value $Extensions)
$selectedExtensions = @($browsersConfig.extensions | Where-Object { $extensionIds -contains [string]$_.id })
$disableTelemetry = -not $KeepTelemetry
$disableSuggestions = -not $KeepSuggestions

$chromiumRegistry = [ordered]@{
    chrome = @{ Label = 'Google Chrome'; Key = 'SOFTWARE\Policies\Google\Chrome' }
    brave  = @{ Label = 'Brave'; Key = 'SOFTWARE\Policies\BraveSoftware\Brave' }
    edge   = @{ Label = 'Microsoft Edge'; Key = 'SOFTWARE\Policies\Microsoft\Edge' }
}

function Get-FirefoxPolicyJson {
    $policies = [ordered]@{}

    if ($disableTelemetry) {
        $policies['DisableTelemetry'] = $true
        $policies['DisableFirefoxStudies'] = $true
        $policies['DisablePocket'] = $true
    }

    if ($disableSuggestions) {
        $policies['SearchSuggestEnabled'] = $false
        $policies['UserMessaging'] = [ordered]@{
            ExtensionRecommendations = $false
            FeatureRecommendations   = $false
            UrlbarInterventions      = $false
            SkipOnboarding           = $true
            MoreFromMozilla          = $false
            WhatsNew                 = $false
            Locked                   = $true
        }
        $policies['FirefoxHome'] = [ordered]@{
            Search             = $true
            TopSites           = $true
            SponsoredTopSites  = $false
            Pocket             = $false
            SponsoredPocket    = $false
            Highlights         = $false
            Locked             = $true
        }
    }

    if ($selectedExtensions.Count -gt 0) {
        $settings = [ordered]@{}
        foreach ($ext in $selectedExtensions) {
            $settings[[string]$ext.firefox.id] = [ordered]@{
                installation_mode = 'force_installed'
                install_url       = [string]$ext.firefox.url
            }
        }
        $policies['ExtensionSettings'] = $settings
    }

    $document = [ordered]@{ policies = $policies }
    return ($document | ConvertTo-Json -Depth 10)
}

function Get-ChromiumPolicyValues {
    $values = [ordered]@{}
    if ($disableTelemetry) {
        $values['MetricsReportingEnabled'] = 0
        $values['UrlKeyedAnonymizedDataCollectionEnabled'] = 0
    }
    if ($disableSuggestions) {
        $values['SearchSuggestEnabled'] = 0
    }
    if ($selectedExtensions.Count -gt 0) {
        $list = @()
        foreach ($ext in $selectedExtensions) {
            $list += ('{0};{1}' -f $ext.chromium.id, $ext.chromium.updateUrl)
        }
        $values['ExtensionInstallForcelist'] = [string[]]$list
    }
    return $values
}

function Get-FirefoxPolicyPath {
    $candidates = @(
        (Join-Path $env:ProgramFiles 'Mozilla Firefox'),
        (Join-Path ${env:ProgramFiles(x86)} 'Mozilla Firefox')
    )
    foreach ($dir in $candidates) {
        if ($dir -and (Test-Path -LiteralPath $dir)) {
            return (Join-Path $dir 'distribution\policies.json')
        }
    }
    return $null
}

if ($Action -eq 'preview') {
    $preview = [ordered]@{}
    if ($targetsRequested -contains 'firefox') {
        $preview['firefox'] = (Get-FirefoxPolicyJson | ConvertFrom-Json)
    }
    if ($targetsRequested | Where-Object { $_ -ne 'firefox' }) {
        $chromium = [ordered]@{}
        foreach ($target in $targetsRequested) {
            if ($target -eq 'firefox') { continue }
            $chromium[$chromiumRegistry[$target].Key] = (Get-ChromiumPolicyValues)
        }
        $preview['chromium'] = $chromium
    }
    [Console]::Out.WriteLine(($preview | ConvertTo-Json -Depth 12))
    return
}

if (-not (Test-IsAdmin)) {
    throw 'Droits administrateur requis pour appliquer ou restaurer les policies.'
}

$backupDir = Split-Path -Parent $BackupPath
if (-not (Test-Path -LiteralPath $backupDir)) { New-Item -ItemType Directory -Force -Path $backupDir | Out-Null }

if ($Action -eq 'apply') {
    $backup = [ordered]@{
        createdAt = (Get-Date).ToString('yyyy-MM-ddTHH:mm:ssK')
        firefox   = $null
        registry  = @()
    }
    if (Test-Path -LiteralPath $BackupPath) {
        $existing = Get-Content -LiteralPath $BackupPath -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($existing.firefox) {
            $backup.firefox = @{ path = [string]$existing.firefox.path; existed = [bool]$existing.firefox.existed; original = $existing.firefox.original }
        }
        $backup.registry = @($existing.registry)
    }

    $written = @()

    if ($targetsRequested -contains 'firefox') {
        $firefoxPath = Get-FirefoxPolicyPath
        if (-not $firefoxPath) {
            Write-Warning 'Firefox introuvable : policies.json ignoré (Chrome, Brave et Edge restent applicables).'
        } else {
            if (-not $backup.firefox) {
                $existed = Test-Path -LiteralPath $firefoxPath
                $original = $null
                if ($existed) { $original = [IO.File]::ReadAllText($firefoxPath, [Text.Encoding]::UTF8) }
                $backup.firefox = @{ path = $firefoxPath; existed = $existed; original = $original }
            }
            $distDir = Split-Path -Parent $firefoxPath
            if (-not (Test-Path -LiteralPath $distDir)) { New-Item -ItemType Directory -Force -Path $distDir | Out-Null }
            $json = Get-FirefoxPolicyJson
            [IO.File]::WriteAllText($firefoxPath, $json + [Environment]::NewLine, (New-Object System.Text.UTF8Encoding($false)))
            $written += "Firefox -> $firefoxPath"
        }
    }

    $chromiumValues = Get-ChromiumPolicyValues
    foreach ($target in ($targetsRequested | Where-Object { $_ -ne 'firefox' })) {
        $keyPath = [string]$chromiumRegistry[$target].Key
        $key = [Microsoft.Win32.Registry]::LocalMachine.CreateSubKey($keyPath)
        try {
            foreach ($name in $chromiumValues.Keys) {
                $alreadyBackedUp = @($backup.registry | Where-Object { $_.key -eq $keyPath -and $_.name -eq $name }).Count -gt 0
                if (-not $alreadyBackedUp) {
                    $entry = [ordered]@{ key = $keyPath; name = $name; existed = $false; kind = $null; original = $null }
                    if ($key.GetValueNames() -contains $name) {
                        $entry.existed = $true
                        $entry.kind = $key.GetValueKind($name).ToString()
                        $entry.original = $key.GetValue($name, $null, [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)
                    }
                    $backup.registry = @($backup.registry) + @([pscustomobject]$entry)
                }

                $value = $chromiumValues[$name]
                if ($value -is [array]) {
                    $key.SetValue($name, [string[]]$value, [Microsoft.Win32.RegistryValueKind]::MultiString)
                } else {
                    $key.SetValue($name, [int]$value, [Microsoft.Win32.RegistryValueKind]::DWord)
                }
            }
            $written += "$($chromiumRegistry[$target].Label) -> HKLM\$keyPath"
        } finally {
            $key.Close()
        }
    }

    [IO.File]::WriteAllText($BackupPath, ($backup | ConvertTo-Json -Depth 10), (New-Object System.Text.UTF8Encoding($false)))
    [Console]::Out.WriteLine(([ordered]@{ ok = $true; action = 'apply'; written = @($written); backupPath = $BackupPath } | ConvertTo-Json -Depth 5))
    return
}

# --- Revert -----------------------------------------------------------------
if (-not (Test-Path -LiteralPath $BackupPath)) {
    [Console]::Out.WriteLine(([ordered]@{ ok = $true; action = 'revert'; message = 'Aucune sauvegarde disponible.' } | ConvertTo-Json -Depth 5))
    return
}

$backup = Get-Content -LiteralPath $BackupPath -Raw -Encoding UTF8 | ConvertFrom-Json
$restored = @()

if ($backup.firefox) {
    $firefoxPath = [string]$backup.firefox.path
    if ([bool]$backup.firefox.existed) {
        $distDir = Split-Path -Parent $firefoxPath
        if (-not (Test-Path -LiteralPath $distDir)) { New-Item -ItemType Directory -Force -Path $distDir | Out-Null }
        [IO.File]::WriteAllText($firefoxPath, [string]$backup.firefox.original, (New-Object System.Text.UTF8Encoding($false)))
    } elseif (Test-Path -LiteralPath $firefoxPath) {
        Remove-Item -LiteralPath $firefoxPath -Force
    }
    $restored += "Firefox -> $firefoxPath"
}

foreach ($entry in @($backup.registry)) {
    $key = [Microsoft.Win32.Registry]::LocalMachine.CreateSubKey([string]$entry.key)
    try {
        if ([bool]$entry.existed) {
            $kind = [Microsoft.Win32.RegistryValueKind]([string]$entry.kind)
            $value = $entry.original
            if ($kind -eq [Microsoft.Win32.RegistryValueKind]::MultiString) { $value = [string[]]@($value) }
            if ($kind -eq [Microsoft.Win32.RegistryValueKind]::DWord) { $value = [int]$value }
            $key.SetValue([string]$entry.name, $value, $kind)
        } else {
            $key.DeleteValue([string]$entry.name, $false)
        }
        $restored += "HKLM\$($entry.key)\$($entry.name)"
    } finally {
        $key.Close()
    }
}

Remove-Item -LiteralPath $BackupPath -Force
[Console]::Out.WriteLine(([ordered]@{ ok = $true; action = 'revert'; restored = @($restored); backupPath = $BackupPath } | ConvertTo-Json -Depth 5))
