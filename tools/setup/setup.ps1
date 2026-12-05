<#
.SYNOPSIS
Sets up a Windows computer for development of Investment Analysis Desktop.

.DESCRIPTION
Installs what is missing (Git, fnm, Rust, uv, the C++ build tools), selects the Node version pinned in
.node-version, installs the pnpm version pinned in package.json, installs the repository's dependencies, fetches the
pinned uv that Tauri bundles, and installs the engine (IAN) from a checkout beside this repository so that
`pnpm tauri dev` finds `ian`. It is safe to run again: every step checks first and skips what is done.

Run it from the repository root with:
  powershell -NoProfile -ExecutionPolicy Bypass -File tools\setup\setup.ps1

.PARAMETER EnginePath
The folder of the engine checkout. Default: the folder investment-analysis-engine beside this repository, which the
script clones when it does not exist.

.PARAMETER SkipEngine
Leaves the engine out. Use it when `ian` is already installed.
#>
[CmdletBinding()]
param(
    [string]$EnginePath = '',
    [switch]$SkipEngine
)

$ErrorActionPreference = 'Stop'
$repositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$engineRepository = 'https://github.com/PeterPontbriand/investment-analysis-engine.git'
if ($EnginePath -eq '') {
    $EnginePath = Join-Path (Split-Path $repositoryRoot -Parent) 'investment-analysis-engine'
}

function Write-Step([string]$Text) { Write-Host "`n== $Text" -ForegroundColor Cyan }
function Write-Done([string]$Text) { Write-Host "   $Text" -ForegroundColor Green }

# Stops the script when the last native command failed.
function Assert-Ok([string]$What) {
    if ($LASTEXITCODE -ne 0) { throw "$What failed (exit code $LASTEXITCODE)." }
}

function Test-Command([string]$Name) {
    return [bool](Get-Command $Name -ErrorAction SilentlyContinue)
}

# New installs change PATH for the whole system; this makes the current window see them.
function Update-SessionPath {
    $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $user = [Environment]::GetEnvironmentVariable('Path', 'User')
    $env:Path = "$machine;$user"
}

function Install-WithWinget([string]$Id, [string[]]$ExtraArguments = @()) {
    winget install --id $Id --exact --silent --accept-package-agreements --accept-source-agreements @ExtraArguments
    # 0x8A150061 means the package is already installed and up to date.
    if ($LASTEXITCODE -ne 0 -and $LASTEXITCODE -ne -1978335189) { throw "winget could not install $Id (exit code $LASTEXITCODE)." }
    Update-SessionPath
}

function Test-BuildTools {
    $vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
    if (-not (Test-Path $vswhere)) { return $false }
    $found = & $vswhere -products * -latest -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
    return [bool]$found
}

if ([Environment]::OSVersion.Platform -ne 'Win32NT') { throw 'This script is for Windows.' }
if (-not (Test-Command 'winget')) {
    throw 'winget was not found. Install "App Installer" from the Microsoft Store, open a new PowerShell and run this script again.'
}

Write-Step 'Git'
if (-not (Test-Command 'git')) { Install-WithWinget 'Git.Git' }
Write-Done (git --version)

Write-Step 'C++ build tools (needed to compile the Tauri shell)'
if (Test-BuildTools) {
    Write-Done 'MSVC build tools are installed.'
} else {
    Write-Host '   Installing Visual Studio Build Tools. This is large, asks for administrator approval and can take several minutes.'
    Install-WithWinget 'Microsoft.VisualStudio.2022.BuildTools' @('--override', '--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended')
    if (-not (Test-BuildTools)) { throw 'The C++ build tools are still missing. Install the "Desktop development with C++" workload with the Visual Studio Installer and run this script again.' }
    Write-Done 'MSVC build tools installed.'
}

Write-Step 'Rust (rustup)'
if (-not (Test-Command 'rustup')) { Install-WithWinget 'Rustlang.Rustup' }
Write-Done (rustup --version | Select-Object -First 1)

Write-Step 'uv'
if (-not (Test-Command 'uv')) { Install-WithWinget 'astral-sh.uv' }
Write-Done (uv --version)

Write-Step 'Node (fnm)'
if (-not (Test-Command 'fnm')) { Install-WithWinget 'Schniz.fnm' }
$fnmLine = 'fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression'
if (-not (Test-Path $PROFILE)) { New-Item -ItemType File -Path $PROFILE -Force | Out-Null }
if (-not (Select-String -Path $PROFILE -SimpleMatch 'fnm env' -Quiet)) {
    Add-Content -Path $PROFILE -Value $fnmLine
    Write-Done "Added fnm to your PowerShell profile ($PROFILE)."
}
Invoke-Expression (fnm env --use-on-cd --shell powershell | Out-String)
Push-Location $repositoryRoot
try {
    fnm install; Assert-Ok 'fnm install'
    fnm use; Assert-Ok 'fnm use'
    $pinnedNode = (Get-Content (Join-Path $repositoryRoot '.node-version') -Raw).Trim()
    $activeNode = (node --version).TrimStart('v')
    if ($activeNode -ne $pinnedNode) { throw "Node $activeNode is active but .node-version pins $pinnedNode." }
    Write-Done "Node $activeNode"

    Write-Step 'pnpm'
    $packageJson = Get-Content (Join-Path $repositoryRoot 'package.json') -Raw | ConvertFrom-Json
    $pnpmVersion = $packageJson.packageManager -replace '^pnpm@', ''
    $current = if (Test-Command 'pnpm') { (pnpm --version).Trim() } else { '' }
    if ($current -ne $pnpmVersion) {
        npm install --global "pnpm@$pnpmVersion"; Assert-Ok 'npm install of pnpm'
    }
    Write-Done "pnpm $((pnpm --version).Trim())"

    Write-Step 'Dependencies'
    pnpm install --frozen-lockfile; Assert-Ok 'pnpm install'
    pnpm uv:fetch; Assert-Ok 'pnpm uv:fetch'

    Write-Step 'Rust toolchain pinned by rust-toolchain.toml (downloads on first use)'
    cargo --version; Assert-Ok 'cargo'
    $host_ = (rustc -vV | Select-String '^host:').ToString()
    if ($host_ -notmatch 'msvc') { throw "Rust uses '$host_'. The MSVC host is needed: run 'rustup set default-host x86_64-pc-windows-msvc' (or aarch64-pc-windows-msvc on an Arm computer) and run this script again." }
    Write-Done $host_
} finally {
    Pop-Location
}

if ($SkipEngine) {
    Write-Step 'Engine'
    Write-Done 'Skipped (-SkipEngine).'
} else {
    Write-Step 'Engine (IAN)'
    if (-not (Test-Path (Join-Path $EnginePath 'pyproject.toml'))) {
        git clone $engineRepository $EnginePath; Assert-Ok 'git clone of the engine'
    }
    Push-Location $EnginePath
    try {
        uv sync --frozen; Assert-Ok 'uv sync'
        uv run python -m scripts.install_command; Assert-Ok 'installing the ian command'
    } finally {
        Pop-Location
    }
    Update-SessionPath
    $bin = (uv tool dir --bin).Trim()
    if (($env:Path -split ';') -notcontains $bin) { $env:Path = "$bin;$env:Path" }
    ian about; Assert-Ok 'ian about'
}

Write-Host "`nSetup finished." -ForegroundColor Green
Write-Host 'Open a new PowerShell so every change takes effect, change to the repository and run:'
Write-Host '  pnpm sandbox'
Write-Host 'It starts the application on a throwaway database, which confirms that everything works together.'
