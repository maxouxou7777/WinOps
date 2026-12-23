[CmdletBinding()]
param(
    [ValidateSet('audit', 'licenses')]
    [string]$Mode = 'audit',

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

function Get-RegValue {
    param([string]$Path, [string]$Name)
    try {
        $item = Get-ItemProperty -Path $Path -Name $Name -ErrorAction Stop
        return $item.$Name
    } catch {
        return $null
    }
}

function Convert-LicenseStatus {
    param([int]$Code)
    switch ($Code) {
        1 { return (T 'Activated' 'Activé') }
        0 { return (T 'Not activated' 'Non activé') }
        2 { return (T 'Grace period' 'Période de grâce') }
        3 { return (T 'Grace period' 'Période de grâce') }
        4 { return (T 'Grace period' 'Période de grâce') }
        5 { return (T 'Notification' 'Notification') }
        6 { return (T 'Extended grace' 'Grâce étendue') }
        default { return (T "Status $Code" "Statut $Code") }
    }
}

function Convert-LicenseChannel {
    param([string]$Channel, [string]$Description)
    $raw = $Channel
    if ([string]::IsNullOrWhiteSpace($raw)) { $raw = $Description }
    if ([string]::IsNullOrWhiteSpace($raw)) { return (T 'Unknown' 'Inconnu') }
    $upper = $raw.ToUpperInvariant()
    if ($upper -match 'VOLUME') { return 'Volume' }
    if ($upper -match 'OEM') { return 'OEM' }
    if ($upper -match 'RETAIL') { return 'Retail' }
    return (T 'Unknown' 'Inconnu')
}

function Get-MemoryTypeName {
    param([int]$Code)
    switch ($Code) {
        20 { return 'DDR' }
        21 { return 'DDR2' }
        24 { return 'DDR3' }
        26 { return 'DDR4' }
        34 { return 'DDR5' }
        default { return '' }
    }
}

function Get-LicensingSnapshot {
    $winAppId = '55c92734-d682-4d71-983e-d6ec3f16059f'
    $officeAppId = '0ff1ce15-a989-479d-af46-f275c6370663'

    $sppProducts = @()
    try {
        $sppProducts = @(Get-CimInstance -ClassName SoftwareLicensingProduct -Filter "PartialProductKey IS NOT NULL" -ErrorAction Stop)
    } catch {
        try { $sppProducts = @(Get-CimInstance -ClassName SoftwareLicensingProduct -ErrorAction Stop | Where-Object { $_.PartialProductKey }) } catch { $sppProducts = @() }
    }

    $winProduct = @($sppProducts | Where-Object { [string]$_.ApplicationId -eq $winAppId -and $_.PartialProductKey })
    $winActive = @($winProduct | Where-Object { [int]$_.LicenseStatus -eq 1 } | Select-Object -First 1)
    if ($winActive.Count -eq 0) { $winActive = @($winProduct | Select-Object -First 1) }

    if ($winActive.Count -gt 0) {
        $w = $winActive[0]
        $statusCode = [int]$w.LicenseStatus
        $windows = [pscustomobject]@{
            status       = (Convert-LicenseStatus $statusCode)
            statusCode   = $statusCode
            isActive     = ($statusCode -eq 1)
            channel      = (Convert-LicenseChannel ([string]$w.ProductKeyChannel) ([string]$w.Description))
            partialKey   = [string]$w.PartialProductKey
            productName  = [string]$w.Name
            description  = [string]$w.Description
        }
    } else {
        $windows = [pscustomobject]@{
            status       = (T 'Not detected' 'Non détecté')
            statusCode   = -1
            isActive     = $false
            channel      = (T 'Unknown' 'Inconnu')
            partialKey   = ''
            productName  = ''
            description  = ''
        }
    }

    $clickToRun = 'HKLM:\SOFTWARE\Microsoft\Office\ClickToRun\Configuration'
    $officeInstalled = Test-Path $clickToRun
    $productReleaseIds = [string](Get-RegValue $clickToRun 'ProductReleaseIds')
    $officeVersion = [string](Get-RegValue $clickToRun 'VersionToReport')
    if ([string]::IsNullOrWhiteSpace($officeVersion)) { $officeVersion = [string](Get-RegValue $clickToRun 'ClientVersionToReport') }
    $officePlatform = [string](Get-RegValue $clickToRun 'Platform')

    $productNames = @()
    if ($officeInstalled) {
        if (-not [string]::IsNullOrWhiteSpace($productReleaseIds)) {
            $productNames = @($productReleaseIds -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
        } else {
            $productNames = @('Office (Click-to-Run)')
        }
    }

    $officeEntries = @()
    $officeRaw = @($sppProducts | Where-Object { [string]$_.ApplicationId -eq $officeAppId -and $_.PartialProductKey })
    foreach ($o in $officeRaw) {
        $officeEntries += [pscustomobject]@{
            name        = [string]$o.Name
            description = [string]$o.Description
            status      = (Convert-LicenseStatus ([int]$o.LicenseStatus))
            partialKey  = [string]$o.PartialProductKey
            channel     = (Convert-LicenseChannel ([string]$o.ProductKeyChannel) ([string]$o.Description))
        }
    }

    $officeActiveStatus = Convert-LicenseStatus 1
    $officeActive = @($officeEntries | Where-Object { $_.status -eq $officeActiveStatus }).Count -gt 0
    if (-not $officeInstalled -and $officeEntries.Count -eq 0) {
        $officeStatus = 'not_installed'
        $officeSummary = T 'Office not detected' 'Office non détecté'
    } elseif ($officeActive) {
        $officeStatus = 'licensed'
        $officeSummary = T 'Office license active' 'Licence Office active'
    } elseif ($officeEntries.Count -gt 0) {
        $officeStatus = 'unlicensed'
        $officeSummary = T 'Office installed, license not active' 'Office installé, licence non active'
    } else {
        $officeStatus = 'unknown'
        $officeSummary = T 'Office installed — subscription or account license (not readable via SPP)' 'Office installé — licence par abonnement ou compte (non lisible via SPP)'
    }

    $office = [pscustomobject]@{
        installed    = [bool]$officeInstalled
        status       = $officeStatus
        summary      = $officeSummary
        productNames = @($productNames)
        version      = $officeVersion
        platform     = $officePlatform
        licenses     = @($officeEntries)
    }

    return [pscustomobject]@{
        windows = $windows
        office  = $office
    }
}

if ($Mode -eq 'licenses') {
    $licensesOnly = Get-LicensingSnapshot
    [Console]::Out.WriteLine(($licensesOnly | ConvertTo-Json -Depth 8 -Compress))
    return
}

# --- Matériel ---------------------------------------------------------------
$os = Get-CimInstance -ClassName Win32_OperatingSystem -ErrorAction Stop
$cs = Get-CimInstance -ClassName Win32_ComputerSystem -ErrorAction Stop
$cpus = @(Get-CimInstance -ClassName Win32_Processor -ErrorAction SilentlyContinue)
$modules = @(Get-CimInstance -ClassName Win32_PhysicalMemory -ErrorAction SilentlyContinue)
$gpusRaw = @(Get-CimInstance -ClassName Win32_VideoController -ErrorAction SilentlyContinue)
$disksRaw = @(Get-CimInstance -ClassName Win32_LogicalDisk -Filter "DriveType=3" -ErrorAction SilentlyContinue)

$cpuObj = [pscustomobject]@{
    name         = ''
    manufacturer = ''
    cores        = 0
    threads      = 0
    maxClockMhz  = 0
}
if ($cpus.Count -gt 0) {
    $cpuName = (($cpus | ForEach-Object { [string]$_.Name }) -join ' ').Trim()
    $cpuObj = [pscustomobject]@{
        name         = ($cpuName -replace '\s+', ' ')
        manufacturer = ([string]$cpus[0].Manufacturer).Trim()
        cores        = [int](($cpus | Measure-Object -Property NumberOfCores -Sum).Sum)
        threads      = [int](($cpus | Measure-Object -Property NumberOfLogicalProcessors -Sum).Sum)
        maxClockMhz  = [int](($cpus | Measure-Object -Property MaxClockSpeed -Maximum).Maximum)
    }
}

$moduleObjs = @()
foreach ($m in $modules) {
    $speed = 0
    if ($m.ConfiguredClockSpeed) { $speed = [int]$m.ConfiguredClockSpeed } elseif ($m.Speed) { $speed = [int]$m.Speed }
    $moduleObjs += [pscustomobject]@{
        capacityBytes = [int64]$m.Capacity
        speedMhz      = $speed
        manufacturer  = ([string]$m.Manufacturer).Trim()
        partNumber    = ([string]$m.PartNumber).Trim()
        memoryType    = (Get-MemoryTypeName ([int]$m.SMBIOSMemoryType))
    }
}

$ramSpeed = 0
$ramType = ''
if ($moduleObjs.Count -gt 0) {
    $maxSpeed = ($moduleObjs | Measure-Object -Property speedMhz -Maximum).Maximum
    if ($maxSpeed) { $ramSpeed = [int]$maxSpeed }
    $ramType = [string]$moduleObjs[0].memoryType
}
$ramTotal = [int64]$cs.TotalPhysicalMemory
if ($ramTotal -le 0) {
    $ramTotal = [int64](($moduleObjs | Measure-Object -Property capacityBytes -Sum).Sum)
}

$ramObj = [pscustomobject]@{
    totalBytes  = $ramTotal
    speedMhz    = $ramSpeed
    memoryType  = $ramType
    moduleCount = $moduleObjs.Count
    modules     = @($moduleObjs)
}

$gpuObjs = @()
foreach ($g in $gpusRaw) {
    if ([string]::IsNullOrWhiteSpace([string]$g.Name)) { continue }
    $driverDate = $null
    if ($g.DriverDate) {
        try { $driverDate = ([datetime]$g.DriverDate).ToString('yyyy-MM-dd') } catch { $driverDate = $null }
    }
    $gpuObjs += [pscustomobject]@{
        name          = ([string]$g.Name).Trim()
        driverVersion = [string]$g.DriverVersion
        driverDate    = $driverDate
        vramBytes     = [int64]$g.AdapterRAM
    }
}

$diskObjs = @()
foreach ($d in $disksRaw) {
    $diskObjs += [pscustomobject]@{
        deviceId   = [string]$d.DeviceID
        volumeName = [string]$d.VolumeName
        fileSystem = [string]$d.FileSystem
        sizeBytes  = [int64]$d.Size
        freeBytes  = [int64]$d.FreeSpace
    }
}

# --- Système & Windows Update ----------------------------------------------
$cv = Get-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion' -ErrorAction SilentlyContinue
$displayVersion = [string]$cv.DisplayVersion
if ([string]::IsNullOrWhiteSpace($displayVersion)) { $displayVersion = [string]$cv.ReleaseId }
$currentBuild = [string]$cv.CurrentBuild
if ([string]::IsNullOrWhiteSpace($currentBuild)) { $currentBuild = [string]$cv.CurrentBuildNumber }
$ubr = 0
if ($cv -and $cv.UBR) { $ubr = [int]$cv.UBR }
$buildNumber = $currentBuild
if ($ubr -gt 0) { $buildNumber = "$currentBuild.$ubr" }

$bootTime = $os.LastBootUpTime
$uptimeSeconds = [int64]((Get-Date) - $bootTime).TotalSeconds
if ($uptimeSeconds -lt 0) { $uptimeSeconds = 0 }
$installDate = $null
if ($os.InstallDate) { try { $installDate = ([datetime]$os.InstallDate).ToString('yyyy-MM-dd') } catch { $installDate = $null } }

$wuSvc = Get-Service -Name wuauserv -ErrorAction SilentlyContinue
$serviceState = 'Unknown'
if ($wuSvc) { $serviceState = [string]$wuSvc.Status }
$wuStartValue = Get-RegValue 'HKLM:\SYSTEM\CurrentControlSet\Services\wuauserv' 'Start'
$startType = 'Unknown'
if ($null -ne $wuStartValue) {
    switch ([int]$wuStartValue) {
        2 { $startType = 'Automatic' }
        3 { $startType = 'Manual' }
        4 { $startType = 'Disabled' }
        default { $startType = "Start=$wuStartValue" }
    }
}
$auPolicy = Get-RegValue 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU' 'NoAutoUpdate'
$autoUpdateDisabled = (($null -ne $auPolicy -and [int]$auPolicy -eq 1) -or $startType -eq 'Disabled')

$pendingReboot = $false
if (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootPending') { $pendingReboot = $true }
if (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update\RebootRequired') { $pendingReboot = $true }
if (-not $pendingReboot) {
    $pfro = Get-RegValue 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager' 'PendingFileRenameOperations'
    if ($pfro) { $pendingReboot = $true }
}

$lastHotfixId = ''
$lastHotfixDate = $null
try {
    $hotfix = @(Get-HotFix -ErrorAction Stop | Where-Object { $_.InstalledOn } | Sort-Object InstalledOn -Descending | Select-Object -First 1)
    if ($hotfix.Count -gt 0) {
        $lastHotfixId = [string]$hotfix[0].HotFixID
        $lastHotfixDate = ([datetime]$hotfix[0].InstalledOn).ToString('yyyy-MM-dd')
    }
} catch { }

$updateTone = 'ok'
if ($autoUpdateDisabled) {
    $updateStatus = T 'Automatic updates disabled' 'Mises à jour automatiques désactivées'
    $updateTone = 'error'
} elseif ($pendingReboot) {
    $updateStatus = T 'Restart required to finish updates' 'Redémarrage requis pour finaliser les mises à jour'
    $updateTone = 'warning'
} elseif ($serviceState -eq 'Running') {
    $updateStatus = T 'Windows Update service running' 'Service Windows Update actif'
    $updateTone = 'ok'
} else {
    $updateStatus = T 'Windows Update service stopped' 'Service Windows Update arrêté'
    $updateTone = 'warning'
}

$updateObj = [pscustomobject]@{
    status             = $updateStatus
    tone               = $updateTone
    serviceState       = $serviceState
    startType          = $startType
    autoUpdateDisabled = $autoUpdateDisabled
    pendingReboot      = $pendingReboot
    lastHotfixId       = $lastHotfixId
    lastHotfixDate     = $lastHotfixDate
}

$systemObj = [pscustomobject]@{
    windowsProductName = (([string]$os.Caption) -replace '^Microsoft\s+', '').Trim()
    windowsVersion     = $displayVersion
    buildNumber        = $buildNumber
    architecture       = [string]$os.OSArchitecture
    hostname           = [string]$cs.Name
    username           = [string]$env:USERNAME
    uptimeSeconds      = $uptimeSeconds
    installDate        = $installDate
    manufacturer       = ([string]$cs.Manufacturer).Trim()
    model              = ([string]$cs.Model).Trim()
    update             = $updateObj
}

$licensesObj = Get-LicensingSnapshot

$report = [pscustomobject]@{
    generatedAt = (Get-Date).ToString('yyyy-MM-ddTHH:mm:ssK')
    hardware    = [pscustomobject]@{
        cpu = $cpuObj
        ram = $ramObj
        gpus = @($gpuObjs)
    }
    disks       = @($diskObjs)
    system      = $systemObj
    licenses    = $licensesObj
}

[Console]::Out.WriteLine(($report | ConvertTo-Json -Depth 10 -Compress))
