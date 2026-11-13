# PixelParfait uninstaller for Windows. Settings > Apps > PixelParfait > Uninstall runs it.
# It removes the program, its shortcuts and its Settings > Apps entry. Photos and videos are never
# touched. Settings, favorites, albums and mods are kept unless you say otherwise, and items still
# in Hidden are always kept, so they can never be lost by uninstalling.
#
# Keep this file plain ASCII: Windows PowerShell reads scripts without a BOM as ANSI.

$ErrorActionPreference = 'Continue'
$Dest = Join-Path $env:LOCALAPPDATA 'PixelPret'
$Config = Join-Path $env:APPDATA 'PixelPret'
Set-Location -LiteralPath $env:TEMP          # never stand inside the folder being removed
try { $Host.UI.RawUI.WindowTitle = 'Uninstall PixelParfait' } catch {}

function Say([string]$text) { Write-Host $text }
function Head([string]$text) { Write-Host ''; Write-Host $text -ForegroundColor Cyan }
function Done([string]$text) {
    Write-Host ''
    Write-Host $text
    Write-Host ''
    Read-Host 'Press Enter to close' | Out-Null
    exit 0
}
function AskNo([string]$question) {           # Enter means no
    while ($true) {
        $a = ([string](Read-Host "$question [y/N]")).Trim()
        if ($a -eq '' -or $a -match '^(n|no)$') { return $false }
        if ($a -match '^(y|yes)$') { return $true }
    }
}
function Test-Running {
    $lock = Join-Path $Config 'running.json'
    if (-not (Test-Path -LiteralPath $lock)) { return $false }
    try {
        $info = Get-Content -LiteralPath $lock -Raw -ErrorAction Stop | ConvertFrom-Json
        $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 -Uri ('http://127.0.0.1:{0}/api/ping' -f $info.port) -ErrorAction Stop
        return ($r.Content -match 'pixel-pret')
    } catch { return $false }
}
function Remove-Quietly([string]$path) {
    if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Recurse -Force -ErrorAction SilentlyContinue }
}

Write-Host ''
Write-Host '  Uninstall PixelParfait' -ForegroundColor Cyan
Say '  Your photos and videos are never touched.'
Write-Host ''
if (-not (AskNo 'Remove PixelParfait from this computer?')) { Done 'Nothing was changed.' }

while (Test-Running) {
    Head 'PixelParfait is open.'
    Read-Host 'Close its window, wait a few seconds, then press Enter' | Out-Null
    Start-Sleep -Seconds 2
}

# --- Shortcuts, Settings > Apps entry and the .ppmod file type ----------------------------------
foreach ($d in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
    foreach ($n in @('PixelParfait.lnk', 'PixelParfait (without mods).lnk', 'Pixel Pret.lnk', 'PixelNest.lnk')) {
        Remove-Quietly (Join-Path $d $n)
    }
}
Remove-Quietly 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\PixelParfait'
$ext = 'HKCU:\Software\Classes\.ppmod'
if ((Test-Path -LiteralPath $ext) -and ((Get-Item -LiteralPath $ext).GetValue('') -eq 'PixelParfait.Mod')) { Remove-Quietly $ext }
Remove-Quietly 'HKCU:\Software\Classes\PixelParfait.Mod'
try {
    Add-Type -Namespace PixelParfait -Name Shell -ErrorAction Stop -MemberDefinition @'
[DllImport("shell32.dll")] public static extern void SHChangeNotify(int eventId, int flags, System.IntPtr item1, System.IntPtr item2);
'@
    [PixelParfait.Shell]::SHChangeNotify(0x08000000, 0, [IntPtr]::Zero, [IntPtr]::Zero)
} catch {}

# --- The program itself -------------------------------------------------------------------------
Remove-Quietly (Join-Path $Dest 'app')
foreach ($f in @('README.txt', 'MODDING.txt', 'AI-MOD-PROMPT.txt', 'LICENSE.txt')) { Remove-Quietly (Join-Path $Dest $f) }
Head 'PixelParfait has been removed.'

# --- Your settings (kept unless you say so) ------------------------------------------------------
Write-Host ''
Say 'Your settings, favorites, albums, mods and photo previews are still kept, so they come'
Say 'back if you install PixelParfait again.'
$hidden = 0
$vaultFiles = Join-Path $Config 'vault\files'
if (Test-Path -LiteralPath $vaultFiles) { $hidden = @(Get-ChildItem -LiteralPath $vaultFiles -File -Force -ErrorAction SilentlyContinue).Count }
if (AskNo 'Remove those too?') {
    Remove-Quietly (Join-Path $Dest 'cache')
    if ($hidden -gt 0) {
        # Hidden items live only in the vault folder: never delete them.
        Get-ChildItem -LiteralPath $Config -Force -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -ne 'vault' } |
            ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue }
        Head "Hidden still has $hidden item(s), so they were kept, in:"
        Say "  $Config\vault"
        Say 'To get them back, install PixelParfait again, open Hidden with your code and unhide them.'
    } else {
        Remove-Quietly $Config
        Say 'Removed.'
    }
} elseif ($hidden -gt 0) {
    Say "Your $hidden Hidden item(s) are kept too."
}

# --- This uninstaller, last ----------------------------------------------------------------------
Remove-Quietly (Join-Path $Dest 'uninstall.ps1')
if ((Test-Path -LiteralPath $Dest) -and -not (Get-ChildItem -LiteralPath $Dest -Force -ErrorAction SilentlyContinue)) {
    Remove-Quietly $Dest
}
Done 'Thank you for using PixelParfait.'
