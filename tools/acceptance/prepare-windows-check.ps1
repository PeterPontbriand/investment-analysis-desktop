<#
.SYNOPSIS
Prepares a Windows PC for the manual release acceptance check, or removes what it prepared.

.DESCRIPTION
Run it as administrator from your own Windows account. It creates the local user "acceptance-test" when it does not
exist, turns off the first-use screens of Windows and Edge that a policy can turn off, and puts the folder
"Acceptance check" on the desktop of every user of the PC. The folder holds everything that the tester needs: the
published suite installer, checked against the checksum that GitHub gives for it, the Windows test guide as a page that
opens in a browser, the document for the test results, and an empty folder for pictures. The test user can change the
files in the folder.

The installer file is marked as downloaded from the internet, as a browser marks it, so that Windows shows the same
SmartScreen warning.

.PARAMETER Ref
The branch, tag or commit of the Desktop repository to take the guide and the results document from.

.PARAMETER Remove
Copies the test results to the folder "Acceptance results" in your Documents. Then signs the user "acceptance-test" out
and removes that user with its files, the folder, and the policies that this script set. It also finishes a removal that
stopped halfway, for example when the user is already deleted but its files are not.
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

# Copies what the tester wrote to the Documents of the person who runs the script.
function Save-Results {
    if (-not (Test-Path $kit)) { return }
    $files = @(Get-ChildItem $kit | Where-Object { $_.Name -ne $installer -and $_.Extension -ne '.html' })
    if (-not $files) { return }
    $folder = Join-Path ([Environment]::GetFolderPath('MyDocuments')) "Acceptance results\$(Get-Date -Format 'yyyy-MM-dd HHmmss')"
    New-Item -ItemType Directory -Force $folder | Out-Null
    $files | Copy-Item -Destination $folder -Recurse
    Write-Host "The test results are in $folder"
}

if ($Remove) {
    Save-Results
    $usersFolder = Split-Path $env:PUBLIC
    # Windows adds a suffix to the folder name when an older folder of the same user is still there.
    $isTestFolder = "^$([regex]::Escape((Join-Path $usersFolder $user)))(\.[^\\]+)?$"
    $account = Get-CimInstance Win32_UserAccount -Filter "LocalAccount=True AND Name='$user'"
    $profiles = @(Get-CimInstance Win32_UserProfile | Where-Object { $_.LocalPath -match $isTestFolder })
    $sids = @(@($profiles.SID) + @($account.SID) | Where-Object { $_ } | Select-Object -Unique)

    # Open programs of the test user keep its files in use, so sign it out and end what is left. The owner is read from
    # the program's token, because the usual commands name no owner once the user is deleted.
    Add-Type -Namespace Acceptance -Name Token -MemberDefinition @'
[DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr OpenProcess(int access, bool inherit, int id);
[DllImport("advapi32.dll", SetLastError = true)] static extern bool OpenProcessToken(IntPtr process, int access, out IntPtr token);
[DllImport("advapi32.dll", SetLastError = true)] static extern bool GetTokenInformation(IntPtr token, int kind, IntPtr data, int size, out int needed);
[DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
public static string OwnerSid(int id) {
    IntPtr process = OpenProcess(0x1000, false, id), token;
    if (process == IntPtr.Zero) return null;
    try {
        if (!OpenProcessToken(process, 8, out token)) return null;
        IntPtr data = System.Runtime.InteropServices.Marshal.AllocHGlobal(256);
        try {
            int needed;
            if (!GetTokenInformation(token, 1, data, 256, out needed)) return null;
            return new System.Security.Principal.SecurityIdentifier(System.Runtime.InteropServices.Marshal.ReadIntPtr(data)).Value;
        } finally { System.Runtime.InteropServices.Marshal.FreeHGlobal(data); CloseHandle(token); }
    } finally { CloseHandle(process); }
}
'@
    function Get-TestUserProcess { Get-Process | Where-Object { $sids -contains [Acceptance.Token]::OwnerSid($_.Id) } }
    if ($sids) {
        $ownSession = (Get-Process -Id $PID).SessionId
        $sessions = @(Get-TestUserProcess | ForEach-Object SessionId | Sort-Object -Unique |
                Where-Object { $_ -ne 0 -and $_ -ne $ownSession })
        foreach ($session in $sessions) {
            Write-Host "Signing $user out."
            logoff $session
        }
        for ($try = 0; $try -lt 15 -and $sessions -and (Get-TestUserProcess); $try++) { Start-Sleep 2 }
        Get-TestUserProcess | ForEach-Object { Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue }
        Start-Sleep 2
    }

    foreach ($userProfile in $profiles) {
        try { $userProfile | Remove-CimInstance } catch { Write-Host "Windows did not remove the profile at once: $($_.Exception.Message)" }
    }
    if ($account) {
        net user $user /delete | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "Windows did not delete the user $user." }
    }
    $folders = @(Get-ChildItem $usersFolder -Directory -Force | Where-Object { $_.FullName -match $isTestFolder })
    foreach ($folder in $folders) {
        # rd does not follow the links that a profile folder contains.
        for ($try = 0; $try -lt 5 -and (Test-Path $folder.FullName); $try++) {
            cmd /c "rd /s /q `"$($folder.FullName)`" >nul 2>&1"
            if (Test-Path $folder.FullName) { Start-Sleep 2 }
        }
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

    $left = @($folders | Where-Object { Test-Path $_.FullName })
    if ($left) {
        Write-Host "Windows still uses files in $($left.FullName -join ', '). Restart the PC, then run this again."
        exit 1
    }
    Write-Host 'Removed the test user with its files, the folder and the settings.'
    return
}

[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
function New-Client {
    $client = New-Object Net.WebClient
    $client.Headers['User-Agent'] = 'windows-check-kit'
    $client.Encoding = [Text.Encoding]::UTF8
    $client
}

# Results of an earlier round are kept before the folder is made again.
Save-Results
if (Test-Path $kit) { Remove-Item -Recurse -Force $kit }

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
$source = "https://raw.githubusercontent.com/PeterPontbriand/investment-analysis-desktop/$Ref"
$guide = (New-Client).DownloadData("$source/docs/project/ACCEPTANCE_WINDOWS_GUIDE.md")
$client = New-Client
$client.Headers['Content-Type'] = 'text/plain'
$body = [Text.Encoding]::UTF8.GetString($client.UploadData('https://api.github.com/markdown/raw', $guide))
$page = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Windows test guide</title>' +
    '<style>body{font:17px/1.5 Segoe UI,sans-serif;max-width:50rem;margin:2rem auto;padding:0 1rem}code{background:#eee}</style>' +
    "</head><body>$body</body></html>"
[IO.File]::WriteAllText((Join-Path $kit 'Windows test guide.html'), $page, (New-Object Text.UTF8Encoding $false))

# The document for the results, with the installer version filled in, and the folder for pictures.
$results = (New-Client).DownloadString("$source/tools/acceptance/windows-test-results.txt")
$results = $results.Replace('@INSTALLER_VERSION@', $release.tag_name.TrimStart('v')) -replace "`r?`n", "`r`n"
[IO.File]::WriteAllText((Join-Path $kit 'Test results.txt'), $results, (New-Object Text.UTF8Encoding $true))
New-Item -ItemType Directory -Force (Join-Path $kit 'Pictures') | Out-Null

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

# Without this, a standard user cannot save the results in a folder on the shared desktop.
$sid = (Get-CimInstance Win32_UserAccount -Filter "LocalAccount=True AND Name='$user'").SID
icacls $kit /grant "*${sid}:(OI)(CI)M" /T /Q | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Windows did not let $user change the files in $kit." }

Write-Host "Ready. The desktop of $user has the folder 'Acceptance check' with:"
Write-Host "  $installer (release $($release.tag_name), checksum correct)"
Write-Host '  Windows test guide.html'
Write-Host '  Test results.txt'
Write-Host '  Pictures (empty)'
