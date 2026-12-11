# OPS69: builds the packages one Windows lifecycle lane needs and sets LC_PKG, LC_PREV_PKG, LC_BROKEN_PKG, LC_OLDER_PKG.
#   pwsh scripts/lifecycle/fetch-packages.ps1 -Arch x64|arm64
# The MSIs come from this branch (never from a release), except the previous one, which is the newest
# published release. Names are Crsp-<version>-win-<arch>.msi, the release names (the older release names
# are tried second, for the one transition release).
[CmdletBinding()]
param([Parameter(Mandatory)][ValidateSet('x64', 'arm64')][string]$Arch)
$ErrorActionPreference = 'Stop'
$repo = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$out = Join-Path $repo 'installer/controller/out/lifecycle'
New-Item -ItemType Directory -Force -Path $out | Out-Null
$goarch = if ($Arch -eq 'x64') { 'amd64' } else { 'arm64' }

$env:GOOS = 'windows'; $env:GOARCH = $goarch; $env:CGO_ENABLED = '0'
go build -trimpath -ldflags '-s -w -X main.version=0.9.0' -o (Join-Path $out 'crsp.exe') ./apps/controller/cmd/crsp
if ($LASTEXITCODE -ne 0) { throw 'go build failed' }
Remove-Item Env:GOOS, Env:GOARCH, Env:CGO_ENABLED

# The previous release (the newest published release MSI for this architecture, new name first, old name second)
# downloads while the MSIs build: one thread job, started now, collected after the build (LOOK252).
$prevDir = Join-Path $out 'previous'
New-Item -ItemType Directory -Force -Path $prevDir | Out-Null
$download = Start-ThreadJob -ArgumentList $prevDir, $Arch, $goarch -ScriptBlock {
  param($prevDir, $Arch, $goarch)
  $tags = @(gh release list --repo $env:GITHUB_REPOSITORY --exclude-pre-releases --limit 10 --json tagName --jq '.[].tagName')
  foreach ($tag in $tags) {
    foreach ($pattern in "Crsp-*-win-$Arch.msi", "crsp-windows-$goarch*.msi") {
      gh release download $tag --repo $env:GITHUB_REPOSITORY --pattern $pattern --dir $prevDir --clobber 2>$null
      $f = Get-ChildItem $prevDir -Filter '*.msi' -ErrorAction SilentlyContinue | Select-Object -First 1
      if ($LASTEXITCODE -eq 0 -and $f) { return @{ Path = $f.FullName; Text = "previous release: $tag ($($f.Name))" } }
    }
  }
  return $null
}

# The three MSIs build in one call: the licence page, the art, the tool restore and the WiX extensions are set up
# once, then the builds run in parallel, each into out/v<version>.
$exe = Join-Path $out 'crsp.exe'
& (Join-Path $repo 'installer/controller/build.ps1') -Arch $Arch -Exe $exe -Version '0.9.0' -Out (Join-Path $out 'v0.9.0') `
  -Also '0.9.1:fail', '0.0.9' | Out-Host   # 0.9.1: a newer build that fails after its files are in, must roll back; 0.0.9: older than this build, must be refused

function Get-Msi([string]$version) {
  $dir = Join-Path $out "v$version"
  $built = Join-Path $dir "crsp-windows-$goarch.msi"
  $named = Join-Path $dir "Crsp-$version-win-$Arch.msi"
  Copy-Item $built $named -Force
  return (Resolve-Path $named).Path
}
$pkg = Get-Msi '0.9.0'      # this build
$broken = Get-Msi '0.9.1'   # a newer build that fails after its files are in: must roll back
$older = Get-Msi '0.0.9'    # older than this build: must be refused

$found = Receive-Job $download -Wait -AutoRemoveJob
if (-not $found) { throw 'no previous release MSI could be downloaded' }
$prev = $found.Path
Write-Host $found.Text

foreach ($kv in @{ LC_PKG = $pkg; LC_PREV_PKG = $prev; LC_BROKEN_PKG = $broken; LC_OLDER_PKG = $older }.GetEnumerator()) {
  "$($kv.Key)=$($kv.Value)" | Out-File -FilePath $env:GITHUB_ENV -Append -Encoding utf8
  Write-Host "$($kv.Key)=$($kv.Value)"
}
