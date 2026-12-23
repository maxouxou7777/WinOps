[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$PackageFamilies,

    [string]$AllowedList = '',

    [switch]$DryRun,

    [ValidateSet('en', 'fr')]
    [string]$Language = 'en'
)

function T {
    param([string]$En, [string]$Fr)
    if ($Language -eq 'fr') { return $Fr }
    return $En
}

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }

function Split-List {
    param([string]$Value)
    if ([string]::IsNullOrWhiteSpace($Value)) { return @() }
    return @($Value -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
}

$requested = @(Split-List -Value $PackageFamilies)
$allowed = @(Split-List -Value $AllowedList)

# Fail closed: when no allowlist is supplied, load it from config/tweaks.json.
if ($allowed.Count -eq 0) {
    $configPath = Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'config\tweaks.json'
    if (Test-Path -LiteralPath $configPath) {
        $config = Get-Content -LiteralPath $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
        $allowed = @($config.appxAllowlist | ForEach-Object { [string]$_.packageFamily })
    }
}

$removed = New-Object System.Collections.ArrayList
$errors = New-Object System.Collections.ArrayList

if ($requested.Count -eq 0) {
    [void]$errors.Add((T 'No package requested.' 'Aucun package demandé.'))
}

foreach ($family in $requested) {
    if ($allowed -notcontains $family) {
        [void]$errors.Add((T "Package outside allowlist: $family" "Package hors allowlist : $family"))
        continue
    }

    if ($DryRun) {
        [void]$removed.Add([pscustomobject]@{
            packageFamily = $family
            fullName      = $null
            provisioned   = $false
            dryRun        = $true
        })
        continue
    }

    try {
        $packageName = ($family -split '_')[0]

        $installed = @(Get-AppxPackage -AllUsers -PackageFamilyName $family -ErrorAction SilentlyContinue)
        foreach ($pkg in $installed) {
            Remove-AppxPackage -Package $pkg.PackageFullName -AllUsers -ErrorAction Stop
            [void]$removed.Add([pscustomobject]@{
                packageFamily = $family
                fullName      = [string]$pkg.PackageFullName
                provisioned   = $false
                dryRun        = $false
            })
        }

        $provisioned = @(Get-AppxProvisionedPackage -Online -ErrorAction SilentlyContinue | Where-Object { $_.PackageName -like ($packageName + '_*') })
        foreach ($pkg in $provisioned) {
            Remove-AppxProvisionedPackage -Online -PackageName $pkg.PackageName -ErrorAction Stop | Out-Null
            [void]$removed.Add([pscustomobject]@{
                packageFamily = $family
                fullName      = [string]$pkg.PackageName
                provisioned   = $true
                dryRun        = $false
            })
        }
    } catch {
        [void]$errors.Add("${family} : $($_.Exception.Message)")
    }
}

$result = [pscustomobject]@{
    ok      = ($errors.Count -eq 0)
    dryRun  = [bool]$DryRun
    removed = @($removed.ToArray())
    errors  = @($errors.ToArray())
}

[Console]::Out.WriteLine(($result | ConvertTo-Json -Depth 6 -Compress))
