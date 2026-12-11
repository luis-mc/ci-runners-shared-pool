<#
  Builds crsp-windows-<amd64|arm64>.msi (operations R5.7) with WiX v5.

    pwsh installer/controller/build.ps1 -Arch x64 -Exe out/crsp.exe -Version 0.1.0 -Out installer/controller/out

  -Version is the release version the build workflow knows: "1.2.3" or "v1.2.3-rc1"
  (stamped as 1.2.3.0), or "edge-<sha>" (stamped <EdgeBase>.<Build>, the next
  patch after the latest stable release; Windows Installer compares the first
  three fields only, so a later edge build replaces an earlier one). -ProductVersion
  overrides the mapping.

  -Also builds more MSIs from the same exe in the same run (LOOK252): each entry is a version, or
  "<version>:fail" for a build with -FailAfterInstall. Each one goes to its own folder next to -Out,
  <parent of -Out>/v<version>. The licence page, the art, the dotnet tool restore and the WiX extensions
  are set up once, then all the MSIs build in parallel. Without -Also the script builds one MSI as before.
  -SkipSetup leaves out the tool restore and the extension adds, for a caller that already ran them.
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory)][ValidateSet('x64', 'arm64')][string]$Arch,
  [Parameter(Mandatory)][string]$Exe,
  [Parameter(Mandatory)][string]$Version,
  [string]$Out = (Join-Path $PSScriptRoot 'out'),
  [string]$EdgeBase = '0.1.0',
  [int]$Build = 0,
  [string]$ProductVersion = '',
  [switch]$FailAfterInstall,
  [string[]]$Also = @(),
  [switch]$SkipSetup
)
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$repo = Split-Path (Split-Path $here -Parent) -Parent

function Get-ProductVersion([string]$Version, [string]$Override) {
  $pv = $Override
  if (-not $pv) {
    if ($Version -match '^v?(\d+)\.(\d+)\.(\d+)') {
      $pv = "$($Matches[1]).$($Matches[2]).$($Matches[3]).0"
    } elseif ($Version -like 'edge*') {
      $pv = "$EdgeBase.$Build"
    } else {
      throw "Cannot map version '$Version' to an MSI ProductVersion; pass -ProductVersion."
    }
  }
  if ($pv -notmatch '^\d{1,5}\.\d{1,5}\.\d{1,5}(\.\d{1,5})?$') { throw "Bad ProductVersion '$pv'." }
  return $pv
}
$ProductVersion = Get-ProductVersion $Version $ProductVersion
# The extra builds (-Also): the version, the folder and whether the build fails after the install.
$jobs = @([pscustomobject]@{ Version = $Version; ProductVersion = $ProductVersion; Out = $null; Fail = [bool]$FailAfterInstall })
foreach ($entry in $Also) {
  $v, $flag = $entry -split ':', 2
  if ($flag -and $flag -ne 'fail') { throw "Bad -Also entry '$entry'; use <version> or <version>:fail." }
  $jobs += [pscustomobject]@{ Version = $v; ProductVersion = (Get-ProductVersion $v ''); Out = $null; Fail = ($flag -eq 'fail') }
}

$Exe = (Resolve-Path $Exe).Path
New-Item -ItemType Directory -Force -Path $Out | Out-Null
$Out = (Resolve-Path $Out).Path
$work = Join-Path $Out "work-$Arch"
New-Item -ItemType Directory -Force -Path $work | Out-Null

# The licence page: the Apache 2.0 text from LICENSE as RTF.
$lic = (Get-Content -Raw (Join-Path $repo 'LICENSE')) -replace '\\', '\\' -replace '\{', '\{' -replace '\}', '\}'
$lic = ($lic -replace "`r?`n", "\par`n")
$rtf = Join-Path $work 'license.rtf'
Set-Content -Path $rtf -Encoding ASCII -Value ("{\rtf1\ansi\deff0{\fonttbl{\f0 Segoe UI;}}\f0\fs20 " + $lic + "}")

# The installer art (TRAY5 D12, D17): banner and dialog bitmaps drawn from the design tokens.
$art = Join-Path $work 'art'
go run ./apps/controller/internal/updatewindow/genart -tokens (Join-Path $repo 'packages/ui/src/tokens.css') -bmp $art
if ($LASTEXITCODE -ne 0) { throw 'installer art failed' }

# The file name uses the Go architecture name, like the release zips: crsp-windows-amd64.msi.
$goarch = if ($Arch -eq 'x64') { 'amd64' } else { 'arm64' }
$outRoot = Split-Path $Out -Parent
$jobs[0].Out = $Out
for ($i = 1; $i -lt $jobs.Count; $i++) { $jobs[$i].Out = Join-Path $outRoot "v$($jobs[$i].Version)" }

Push-Location $here
try {
  if (-not $SkipSetup) {
    dotnet tool restore | Out-Host
    if ($LASTEXITCODE -ne 0) { throw 'dotnet tool restore failed' }
    foreach ($ext in 'WixToolset.UI.wixext', 'WixToolset.Util.wixext', 'WixToolset.Firewall.wixext') {
      dotnet wix extension add "$ext/5.0.2" | Out-Host
      if ($LASTEXITCODE -ne 0) { throw "wix extension add $ext failed" }
    }
  }
  $icon = Join-Path $repo 'apps/controller/cmd/crsp/winres/crsp.ico'
  $banner = Join-Path $art 'banner.bmp'
  $dialog = Join-Path $art 'dialog.bmp'
  # One MSI: its own output folder and its own output text, so parallel builds do not mix their lines.
  $buildOne = {
    param($j, $here, $arch, $goarch, $exe, $rtf, $banner, $dialog, $icon)
    $ErrorActionPreference = 'Stop'
    New-Item -ItemType Directory -Force -Path $j.Out | Out-Null
    $msi = Join-Path (Resolve-Path $j.Out).Path "crsp-windows-$goarch.msi"
    Set-Location $here
    $wixArgs = @('wix', 'build', 'crsp.wxs', '-arch', $arch,
      '-ext', 'WixToolset.UI.wixext', '-ext', 'WixToolset.Util.wixext', '-ext', 'WixToolset.Firewall.wixext',
      '-d', "ProductVersion=$($j.ProductVersion)", '-d', "CrspExe=$exe", '-d', "LicenseRtf=$rtf",
      '-d', "BannerBmp=$banner", '-d', "DialogBmp=$dialog", '-d', "CrspIcon=$icon")
    if ($j.Fail) { $wixArgs += @('-d', 'FailAfterInstall=1') }
    $wixArgs += @('-o', $msi)
    $text = & dotnet @wixArgs 2>&1 | Out-String
    [pscustomobject]@{ Version = $j.Version; ProductVersion = $j.ProductVersion; Msi = $msi; Ok = ($LASTEXITCODE -eq 0); Text = $text }
  }
  if ($jobs.Count -eq 1) {
    $results = @(& $buildOne $jobs[0] $here $Arch $goarch $Exe $rtf $banner $dialog $icon)
  } else {
    $text = $buildOne.ToString()
    $results = @($jobs | ForEach-Object -ThrottleLimit $jobs.Count -Parallel {
      $sb = [scriptblock]::Create($using:text)
      & $sb $_ $using:here $using:Arch $using:goarch $using:Exe $using:rtf $using:banner $using:dialog $using:icon
    })
  }
  foreach ($r in $results) { Write-Host $r.Text }
  $failed = @($results | Where-Object { -not $_.Ok })
  if ($failed) { throw "wix build failed for $(($failed | ForEach-Object { $_.Version }) -join ', ')" }
} finally { Pop-Location }
Remove-Item -Recurse -Force $work
foreach ($r in $results) { Write-Host "Built $($r.Msi) (ProductVersion $($r.ProductVersion))" }
