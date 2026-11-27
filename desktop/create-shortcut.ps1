# Puts a "Tokenizer strip" shortcut on your Windows desktop. Double-clicking it starts
# overlay.ps1 with no terminal window. Stop it from its tray icon. It does not start
# anything with Windows.
# Run again if you move this folder.
$ErrorActionPreference = 'Stop'

$script = Join-Path $PSScriptRoot 'overlay.ps1'
$path = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Tokenizer strip.lnk'

$shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($path)
# A headless console host keeps any terminal (such as Windows Terminal) from opening,
# taking focus, or being closed by accident.
$shell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$shortcut.TargetPath = Join-Path $env:SystemRoot 'System32\conhost.exe'
# Bypass applies to this run only; the system's script policy is not changed.
$shortcut.Arguments = '--headless "' + $shell + '" -NoProfile -STA -ExecutionPolicy Bypass -File "' + $script + '"'
$shortcut.WorkingDirectory = Split-Path $PSScriptRoot
$shortcut.WindowStyle = 7   # minimized
$shortcut.Description = 'Start the Tokenizer strip for Claude'
$shortcut.Save()

"Created $path"
