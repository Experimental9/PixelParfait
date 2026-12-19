# PixelParfait setup for Windows. Start it with install_windows.bat (one folder up).
#
# What it does, all for the current user only (no administrator needed):
#   1. Finds Python 3, or offers to install it with winget (built into Windows 10 and 11).
#   2. Adds Pillow (thumbnails, crop) and, if you want, ffmpeg (video trimming).
#   3. Copies PixelParfait to %LOCALAPPDATA%\PixelPret\app.
#   4. Adds shortcuts, an entry in Settings > Apps (so it can be uninstalled from there),
#      and makes .ppmod mod files open in PixelParfait.
# Your photos, videos, favorites, albums, Hidden and settings are never touched.
#
# Keep this file plain ASCII: Windows PowerShell reads scripts without a BOM as ANSI.

$ErrorActionPreference = 'Continue'
$Version = '2.0'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Root = Split-Path -Parent $Here
$Dest = Join-Path $env:LOCALAPPDATA 'PixelPret'
$AppDir = Join-Path $Dest 'app'
$Config = Join-Path $env:APPDATA 'PixelPret'
try { $Host.UI.RawUI.WindowTitle = 'PixelParfait setup' } catch {}

function Say([string]$text) { Write-Host $text }
function Head([string]$text) { Write-Host ''; Write-Host $text -ForegroundColor Cyan }
function Fail([string]$text) {
    Write-Host ''
    Write-Host $text -ForegroundColor Yellow
    Write-Host ''
    Read-Host 'Press Enter to close' | Out-Null
    exit 1
}
function AskYes([string]$question) {          # Enter means yes
    while ($true) {
        $a = ([string](Read-Host "$question [Y/n]")).Trim()
        if ($a -eq '' -or $a -match '^(y|yes)$') { return $true }
        if ($a -match '^(n|no)$') { return $false }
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
function Test-Python([string]$exe, [string[]]$pre) {
    # The full path of a Python 3.8+ that really runs, or $null. (Windows has a "python" stand-in
    # that only points to the Microsoft Store; it fails here, so it is never picked.)
    try {
        $out = & $exe @pre -c "import sys; print(sys.executable if sys.version_info >= (3, 8) else '')" 2>$null
        if ($LASTEXITCODE -eq 0 -and $out) {
            $path = ([string]($out | Select-Object -Last 1)).Trim()
            if ($path -and (Test-Path -LiteralPath $path)) { return $path }
        }
    } catch {}
    return $null
}
function Find-Python {
    $found = Test-Python 'py' @('-3')
    if (-not $found) { $found = Test-Python 'python' @() }
    if (-not $found) { $found = Test-Python 'python3' @() }
    if ($found) { return $found }
    # Installed but not on the PATH yet (for example just now, by winget).
    foreach ($base in @((Join-Path $env:LOCALAPPDATA 'Programs\Python'), $env:ProgramFiles, ${env:ProgramFiles(x86)})) {
        if (-not $base -or -not (Test-Path -LiteralPath $base)) { continue }
        $dirs = Get-ChildItem -LiteralPath $base -Directory -Filter 'Python3*' -ErrorAction SilentlyContinue |
            Sort-Object { [int](($_.Name -replace '\D', '') + '0') } -Descending
        foreach ($d in $dirs) {
            $exe = Join-Path $d.FullName 'python.exe'
            if (Test-Path -LiteralPath $exe) {
                $found = Test-Python $exe @()
                if ($found) { return $found }
            }
        }
    }
    return $null
}
function Have-Winget { return [bool](Get-Command winget -ErrorAction SilentlyContinue) }
function Find-Ffmpeg {
    if (Get-Command ffmpeg -ErrorAction SilentlyContinue) { return $true }
    $links = @((Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links\ffmpeg.exe'))
    if ($env:ProgramFiles) { $links += (Join-Path $env:ProgramFiles 'WinGet\Links\ffmpeg.exe') }
    foreach ($l in $links) { if (Test-Path -LiteralPath $l) { return $true } }
    $pkgs = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages'
    if (Test-Path -LiteralPath $pkgs) {
        $hit = Get-ChildItem -LiteralPath $pkgs -Directory -Filter 'Gyan.FFmpeg*' -ErrorAction SilentlyContinue |
            ForEach-Object { Get-ChildItem -LiteralPath $_.FullName -Recurse -Filter 'ffmpeg.exe' -ErrorAction SilentlyContinue } |
            Select-Object -First 1
        if ($hit) { return $true }
    }
    return $false
}
function Set-Default([string]$key, [string]$value) {
    if (-not (Test-Path -LiteralPath $key)) { New-Item -Path $key -Force | Out-Null }
    Set-Item -LiteralPath $key -Value $value
}

Write-Host ''
Write-Host '  PixelParfait ' -NoNewline -ForegroundColor Cyan
Write-Host "$Version  by 009Yann"
Write-Host '  A photo and video gallery for Windows and Linux.'

if (-not (Test-Path -LiteralPath (Join-Path $Root 'app\pixelpret.py'))) {
    Fail 'The PixelParfait files are missing. Unzip the whole PixelParfait folder first (right-click the zip > Extract All), then run install_windows.bat from that folder.'
}

# --- PixelParfait must be closed while it is updated -------------------------------------------
$tries = 0
while (Test-Running) {
    $tries++
    if ($tries -gt 3) {
        if (AskYes 'PixelParfait still seems to be running. Install anyway? (Restart it afterwards.)') { break }
        Fail 'Nothing was changed. Close PixelParfait and run the installer again.'
    }
    Head 'PixelParfait is open.'
    Read-Host 'Close its window, wait a few seconds, then press Enter' | Out-Null
    Start-Sleep -Seconds 2
}

# --- Python -------------------------------------------------------------------------------------
Head 'Looking for Python 3...'
$Py = Find-Python
if (-not $Py) {
    Say 'PixelParfait runs on Python 3, a free program that is not installed yet.'
    if (Have-Winget) {
        if (-not (AskYes 'Install Python 3 now? (about 30 MB, from the official Python release)')) {
            Fail 'PixelParfait needs Python 3. Run the installer again when you are ready.'
        }
        Say 'Installing Python 3. This takes a minute or two...'
        & winget install --id Python.Python.3.13 --exact --scope user --silent --accept-package-agreements --accept-source-agreements
        $Py = Find-Python
        if (-not $Py) {
            Say 'Trying again without choosing where it goes...'
            & winget install --id Python.Python.3.13 --exact --silent --accept-package-agreements --accept-source-agreements
            $Py = Find-Python
        }
    }
    if (-not $Py) {
        Start-Process 'https://www.python.org/downloads/windows/'
        Fail ("Python could not be installed automatically. The Python download page is opening now:`n" +
              "  1. Download and run the latest Python 3 installer.`n" +
              "  2. Tick 'Add python.exe to PATH' at the bottom of its first page.`n" +
              "  3. Run install_windows.bat again.")
    }
}
Say "Python: $Py"
$Pyw = Join-Path (Split-Path -Parent $Py) 'pythonw.exe'      # pythonw runs without a black console window
if (-not (Test-Path -LiteralPath $Pyw)) { $Pyw = $Py }

# --- Pillow -------------------------------------------------------------------------------------
& $Py -c "import PIL" 2>$null
if ($LASTEXITCODE -ne 0) {
    Head 'Adding Pillow (fast thumbnails and the crop tool)...'
    & $Py -m pip install --user --quiet --disable-pip-version-check --no-warn-script-location pillow
    & $Py -c "import PIL" 2>$null
    if ($LASTEXITCODE -ne 0) { Say 'Pillow could not be added. PixelParfait still works, without cropping.' }
}

# --- ffmpeg (optional) --------------------------------------------------------------------------
if (-not (Find-Ffmpeg)) {
    Head 'Video trimming'
    Say 'Videos play and show previews as they are. Trimming videos and saving them at another'
    Say 'speed needs ffmpeg, a free video tool (about 90 MB).'
    if ((Have-Winget) -and (AskYes 'Add ffmpeg now?')) {
        Say 'Installing ffmpeg...'
        & winget install --id Gyan.FFmpeg --exact --silent --accept-package-agreements --accept-source-agreements
        if (Find-Ffmpeg) { Say 'ffmpeg added.' } else { Say 'ffmpeg could not be added. You can add it later: winget install Gyan.FFmpeg' }
    } elseif (-not (Have-Winget)) {
        Say 'You can add it later from https://www.gyan.dev/ffmpeg/builds/'
    }
}

# --- Copy PixelParfait --------------------------------------------------------------------------
Head 'Copying PixelParfait...'
New-Item -ItemType Directory -Force -Path $Dest | Out-Null
$src = (Resolve-Path -LiteralPath (Join-Path $Root 'app')).Path
$same = $false
if (Test-Path -LiteralPath $AppDir) { $same = ((Resolve-Path -LiteralPath $AppDir).Path -eq $src) }
if (-not $same) {
    # /MIR makes the app folder an exact copy (old files of earlier versions go). Only the app
    # folder is mirrored: settings, previews and Hidden live elsewhere.
    & robocopy $src $AppDir /MIR /R:3 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
    if ($LASTEXITCODE -ge 8) { Fail 'The files could not be copied. Restart the computer, then run the installer again.' }
}
foreach ($f in @('README.txt', 'MODDING.txt', 'AI-MOD-PROMPT.txt', 'LICENSE.txt')) {
    $p = Join-Path $Root $f
    if ((Test-Path -LiteralPath $p) -and -not $same) { Copy-Item -LiteralPath $p -Destination $Dest -Force }
}
Copy-Item -LiteralPath (Join-Path $Here 'uninstall.ps1') -Destination (Join-Path $Dest 'uninstall.ps1') -Force -ErrorAction SilentlyContinue
$Icon = Join-Path $AppDir 'icon.ico'
$Main = Join-Path $AppDir 'pixelpret.py'

# --- Shortcuts ----------------------------------------------------------------------------------
Head 'Adding shortcuts...'
$shell = New-Object -ComObject WScript.Shell
function Make-Shortcut([string]$path, [string]$arguments, [string]$desc) {
    $s = $shell.CreateShortcut($path)
    $s.TargetPath = $Pyw
    $s.Arguments = $arguments
    $s.WorkingDirectory = $AppDir
    $s.IconLocation = $Icon
    $s.Description = $desc
    $s.Save()
}
$desktop = [Environment]::GetFolderPath('Desktop')
$programs = [Environment]::GetFolderPath('Programs')
foreach ($d in @($desktop, $programs)) {
    foreach ($old in @('Pixel Pret.lnk', 'PixelNest.lnk')) { Remove-Item -LiteralPath (Join-Path $d $old) -ErrorAction SilentlyContinue }
    Make-Shortcut (Join-Path $d 'PixelParfait.lnk') ('"' + $Main + '"') 'PixelParfait by 009Yann, photo and video gallery'
}
Make-Shortcut (Join-Path $programs 'PixelParfait (without mods).lnk') ('"' + $Main + '" --no-mods') 'PixelParfait with mods switched off'

# --- Settings > Apps entry (uninstall) ----------------------------------------------------------
$un = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\PixelParfait'
if (-not (Test-Path -LiteralPath $un)) { New-Item -Path $un -Force | Out-Null }
$psExe = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$unCmd = '"' + $psExe + '" -NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $Dest 'uninstall.ps1') + '"'
$kb = [int](((Get-ChildItem -LiteralPath $AppDir -Recurse -File -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum) / 1KB)
Set-ItemProperty -LiteralPath $un -Name 'DisplayName' -Value 'PixelParfait'
Set-ItemProperty -LiteralPath $un -Name 'DisplayVersion' -Value $Version
Set-ItemProperty -LiteralPath $un -Name 'Publisher' -Value '009Yann'
Set-ItemProperty -LiteralPath $un -Name 'DisplayIcon' -Value $Icon
Set-ItemProperty -LiteralPath $un -Name 'InstallLocation' -Value $Dest
Set-ItemProperty -LiteralPath $un -Name 'InstallDate' -Value (Get-Date -Format 'yyyyMMdd')
Set-ItemProperty -LiteralPath $un -Name 'UninstallString' -Value $unCmd
Set-ItemProperty -LiteralPath $un -Name 'Comments' -Value 'A photo and video gallery for Windows and Linux.'
New-ItemProperty -LiteralPath $un -Name 'NoModify' -Value 1 -PropertyType DWord -Force | Out-Null
New-ItemProperty -LiteralPath $un -Name 'NoRepair' -Value 1 -PropertyType DWord -Force | Out-Null
New-ItemProperty -LiteralPath $un -Name 'EstimatedSize' -Value $kb -PropertyType DWord -Force | Out-Null

# --- .ppmod files open in PixelParfait ----------------------------------------------------------
$cls = 'HKCU:\Software\Classes'
Set-Default "$cls\.ppmod" 'PixelParfait.Mod'
Set-Default "$cls\PixelParfait.Mod" 'PixelParfait mod'
Set-Default "$cls\PixelParfait.Mod\DefaultIcon" $Icon
Set-Default "$cls\PixelParfait.Mod\shell\open\command" ('"' + $Pyw + '" "' + $Main + '" "%1"')
try {
    Add-Type -Namespace PixelParfait -Name Shell -ErrorAction Stop -MemberDefinition @'
[DllImport("shell32.dll")] public static extern void SHChangeNotify(int eventId, int flags, System.IntPtr item1, System.IntPtr item2);
'@
    [PixelParfait.Shell]::SHChangeNotify(0x08000000, 0, [IntPtr]::Zero, [IntPtr]::Zero)   # tell Explorer
} catch {}

Head 'Done.'
Say 'PixelParfait is on your Desktop and in the Start menu.'
Say 'Double-clicking a .ppmod mod file now opens it in PixelParfait.'
Say 'To remove it later: Settings > Apps > PixelParfait > Uninstall.'
Write-Host ''
if (AskYes 'Start PixelParfait now?') { Start-Process -FilePath $Pyw -ArgumentList ('"' + $Main + '"') -WorkingDirectory $AppDir }
