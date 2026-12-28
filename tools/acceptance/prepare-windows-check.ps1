<#
.SYNOPSIS
Prepares a Windows PC for the manual release acceptance check, or removes what it prepared.

.DESCRIPTION
Run it as administrator from your own Windows account. It creates the local user "acceptance-test" when it does not
exist, turns off the first-use screens of Windows and Edge that a policy can turn off, and puts the folder
"Acceptance check" on the desktop of every user of the PC. The folder holds the published suite installer, checked
against the checksum that GitHub gives for it, and the Windows check guide as a page that opens in a browser.

The installer file is marked as downloaded from the internet, as a browser marks it, so that Windows shows the same
SmartScreen warning.

.PARAMETER Ref
The branch or tag of the Desktop repository to take the guide from.

.PARAMETER Remove
Removes the folder, the two policies that this script set, and the user "acceptance-test" with its files.
#>
param([string]$Ref = 'main', [switch]$Remove)

$ErrorActionPreference = 'Stop'
$user = 'acceptance-test'
$kit = Join-Path ([Environment]::GetFolderPath('CommonDesktopDirectory')) 'Acceptance check'
$state = Join-Path $env:ProgramData 'investment-analysis-acceptance-policies.txt'
$installer = 'Investment-Analysis-Suite-Installer-windows-x86_64-setup.exe'
$policies = @(
    @{ Path = 'HKLM:\SOFTWARE\Policies\Microsoft\Edge'; Name = 'HideFirstRunExperience' },
    @{ Path = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\OOBE'; Name = 'DisablePrivacyExperience' }
)

$principal = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Run this script in Terminal (Admin).'
}

if ($Remove) {
    $account = Get-CimInstance Win32_UserAccount -Filter "LocalAccount=True AND Name='$user'"
    if ($account) {
        $userProfile = Get-CimInstance Win32_UserProfile -Filter "SID='$($account.SID)'"
        if ($userProfile -and $userProfile.Loaded) { throw "Sign out of $user first, then run this again." }
        if ($userProfile) { $userProfile | Remove-CimInstance }
        net user $user /delete | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "Windows did not delete the user $user." }
    }
    if (Test-Path $state) {
        $added = @(Get-Content $state)
        foreach ($policy in $policies) {
            if ($added -contains $policy.Name) {
                Remove-ItemProperty -Path $policy.Path -Name $policy.Name -ErrorAction SilentlyContinue
            }
        }
        Remove-Item $state
    }
    if (Test-Path $kit) { Remove-Item -Recurse -Force $kit }
    Write-Host 'Removed the test user, the folder and the settings.'
    return
}

[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
function New-Client {
    $client = New-Object Net.WebClient
    $client.Headers['User-Agent'] = 'windows-check-kit'
    $client.Encoding = [Text.Encoding]::UTF8
    $client
}

# The published installer, checked against the checksum of the release.
New-Item -ItemType Directory -Force $kit | Out-Null
$release = (New-Client).DownloadString('https://api.github.com/repos/PeterPontbriand/investment-analysis-suite/releases/latest') | ConvertFrom-Json
$asset = $release.assets | Where-Object { $_.name -eq $installer }
if (-not $asset) { throw "The release $($release.tag_name) has no file $installer." }
$target = Join-Path $kit $installer
(New-Client).DownloadFile($asset.browser_download_url, $target)
$hash = 'sha256:' + (Get-FileHash $target -Algorithm SHA256).Hash.ToLowerInvariant()
if ($hash -ne $asset.digest) {
    Remove-Item $target
    throw "The downloaded installer does not match its checksum. It was deleted."
}
Set-Content -Path $target -Stream Zone.Identifier -Value "[ZoneTransfer]`r`nZoneId=3"

# The guide, turned into a page by GitHub.
$guide = (New-Client).DownloadData("https://raw.githubusercontent.com/PeterPontbriand/investment-analysis-desktop/$Ref/docs/project/ACCEPTANCE_WINDOWS_GUIDE.md")
$client = New-Client
$client.Headers['Content-Type'] = 'text/plain'
$body = [Text.Encoding]::UTF8.GetString($client.UploadData('https://api.github.com/markdown/raw', $guide))
$page = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Windows check guide</title>' +
    '<base href="https://github.com/PeterPontbriand/investment-analysis-desktop/blob/main/docs/project/">' +
    '<style>body{font:17px/1.5 Segoe UI,sans-serif;max-width:50rem;margin:2rem auto;padding:0 1rem}pre,code{background:#eee}pre{padding:.7rem}</style>' +
    "</head><body>$body</body></html>"
[IO.File]::WriteAllText((Join-Path $kit 'Windows check guide.html'), $page, (New-Object Text.UTF8Encoding $false))

# The first-use screens. A value that is already set stays as it is, and -Remove does not touch it.
foreach ($policy in $policies) {
    if (-not (Test-Path $policy.Path)) { New-Item -Path $policy.Path -Force | Out-Null }
    if ($null -eq (Get-ItemProperty -Path $policy.Path -Name $policy.Name -ErrorAction SilentlyContinue)) {
        New-ItemProperty -Path $policy.Path -Name $policy.Name -Value 1 -PropertyType DWord | Out-Null
        Add-Content -Path $state -Value $policy.Name
    }
}

if (-not (Get-CimInstance Win32_UserAccount -Filter "LocalAccount=True AND Name='$user'")) {
    net user $user /add | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Windows did not create the user $user." }
}

Write-Host "Ready. The desktop of $user has the folder 'Acceptance check' with:"
Write-Host "  $installer (release $($release.tag_name), checksum correct)"
Write-Host '  Windows check guide.html'
