# Tokenizer desktop strip (Windows): a black strip floating by Claude's message box.
#
# It reads ONLY Claude's message editor (through Windows UI Automation, as a screen reader
# would), counts on this computer, and does not save or send the text. It does not modify
# the Claude app. Quit from the tray icon.
#
#   -Seconds N   quit by itself after N seconds (for testing)
#   -Trace       print the strip's position and counts when they change (never the text)
#   -SelfTest    check the local counting helper, then quit
param([int]$Seconds = 0, [switch]$Trace, [switch]$SelfTest)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 1.0

# Start, stop and error events only (never draft text), to explain a strip that vanishes.
$logFile = Join-Path $env:LOCALAPPDATA 'TokenizerStripstrip.log'
function Write-StripLog([string]$message) {
  try {
    [void](New-Item -ItemType Directory -Force (Split-Path $logFile))
    if ((Test-Path $logFile) -and (Get-Item $logFile).Length -gt 200KB) { Remove-Item $logFile }
    Add-Content -Path $logFile -Encoding utf8 -Value "$((Get-Date).ToString('yyyy-MM-dd HH:mm:ss')) pid=$PID $message"
  } catch { }
}
trap { Write-StripLog "fatal: $($_.Exception.Message) at line $($_.InvocationInfo.ScriptLineNumber)"; break }

Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, PresentationFramework, PresentationCore, WindowsBase, System.Windows.Forms, System.Drawing
Add-Type -Namespace Tokenizer -Name Native -MemberDefinition @'
[DllImport("user32.dll")] public static extern System.IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr hWnd, out uint processId);
[DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(System.IntPtr value);
[DllImport("user32.dll")] public static extern uint GetDpiForWindow(System.IntPtr hWnd);
[DllImport("user32.dll")] public static extern bool SetWindowPos(System.IntPtr hWnd, System.IntPtr after, int x, int y, int cx, int cy, uint flags);
[DllImport("user32.dll")] public static extern int GetWindowLong(System.IntPtr hWnd, int index);
[DllImport("user32.dll")] public static extern int SetWindowLong(System.IntPtr hWnd, int index, int value);
'@

# --- local counting helper -------------------------------------------------------------
$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { throw 'Node.js was not found. Install Node.js 20 or later.' }

$start = New-Object System.Diagnostics.ProcessStartInfo
$start.FileName = $node
$start.Arguments = '"' + (Join-Path $PSScriptRoot 'count.js') + '"'
$start.UseShellExecute = $false
$start.CreateNoWindow = $true
$start.RedirectStandardInput = $true
$start.RedirectStandardOutput = $true
$counter = [System.Diagnostics.Process]::Start($start)

function Get-DraftCounts([string]$text) {
  # Base64 keeps non-English text intact whatever the console code page is.
  $counter.StandardInput.WriteLine([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($text)))
  $counter.StandardInput.Flush()
  $counter.StandardOutput.ReadLine() | ConvertFrom-Json
}

if ($SelfTest) {
  try {
    foreach ($sample in @('', "`n", 'can we create a tool', "$([char]0x4F60)$([char]0x597D)$([char]0x4E16)$([char]0x754C)")) {
      $r = Get-DraftCounts $sample
      "chars_in=$($sample.Length) tokens=$($r.tokens) words=$($r.words) chars=$($r.chars)"
    }
  } finally { $counter.Kill() }
  return
}

$created = $false
$mutex = New-Object System.Threading.Mutex($true, $(if ($Trace) { 'Local\TokenizerDesktopStripTrace' } else { 'Local\TokenizerDesktopStrip' }), [ref]$created)
if (-not $created) { Write-StripLog 'exit: another copy is already running'; $counter.Kill(); throw 'The Tokenizer strip is already running.' }

# Work in physical pixels, the same units UI Automation reports.
[void][Tokenizer.Native]::SetProcessDpiAwarenessContext([IntPtr](-4))

# --- the strip -------------------------------------------------------------------------
[xml]$xaml = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="Tokenizer strip" WindowStyle="None" ResizeMode="NoResize" ShowInTaskbar="False"
        ShowActivated="False" Topmost="True" AllowsTransparency="True" Background="Transparent"
        Width="600" Height="28">
  <Border Background="#17171C" BorderBrush="#2C2C35" BorderThickness="1" CornerRadius="8" Padding="12,0">
    <Grid TextElement.FontFamily="Consolas" TextElement.FontSize="11" TextElement.Foreground="#8B8B96">
      <Grid.ColumnDefinitions>
        <ColumnDefinition Width="Auto"/><ColumnDefinition Width="*"/><ColumnDefinition Width="Auto"/>
      </Grid.ColumnDefinitions>
      <StackPanel Orientation="Horizontal" VerticalAlignment="Center">
        <Ellipse Width="6" Height="6" Fill="#4CC3FF" VerticalAlignment="Center"/>
        <TextBlock Text="tokenizer" Foreground="White" Margin="10,0,0,0" VerticalAlignment="Center"/>
        <TextBlock Text="DRAFT" Margin="10,0,0,0" VerticalAlignment="Center"/>
        <TextBlock x:Name="Tokens" Text="~0" Foreground="White" FontFamily="Cambria" FontStyle="Italic" FontSize="15" Margin="10,0,0,0" VerticalAlignment="Center"/>
        <TextBlock Text="tokens" Margin="10,0,0,0" VerticalAlignment="Center"/>
      </StackPanel>
      <Grid x:Name="Track" Grid.Column="1" Height="3" Margin="10,0" VerticalAlignment="Center">
        <Border Background="#33333D" CornerRadius="2"/>
        <Border x:Name="Fill" Background="#3B6CFF" CornerRadius="2" HorizontalAlignment="Left" Width="0"/>
      </Grid>
      <StackPanel x:Name="Extra" Grid.Column="2" Orientation="Horizontal" VerticalAlignment="Center">
        <TextBlock x:Name="Share" Text="0% of 200k"/>
        <TextBlock x:Name="Words" Text="0 words" Margin="10,0,0,0"/>
        <TextBlock x:Name="Chars" Text="0 chars" Margin="10,0,0,0"/>
      </StackPanel>
    </Grid>
  </Border>
</Window>
'@
$window = [Windows.Markup.XamlReader]::Load((New-Object System.Xml.XmlNodeReader $xaml))
$ui = @{}
foreach ($name in 'Tokens', 'Track', 'Fill', 'Extra', 'Share', 'Words', 'Chars') { $ui[$name] = $window.FindName($name) }

$helper = New-Object System.Windows.Interop.WindowInteropHelper($window)
$handle = $helper.EnsureHandle()
# No focus (0x08000000), no Alt-Tab entry (0x80), and clicks pass through (0x20).
$style = [Tokenizer.Native]::GetWindowLong($handle, -20)
[void][Tokenizer.Native]::SetWindowLong($handle, -20, ($style -bor 0x08000000 -bor 0x80 -bor 0x20))

# --- finding Claude's message box ------------------------------------------------------
$auto = [System.Windows.Automation.AutomationElement]
$isEdit = New-Object System.Windows.Automation.PropertyCondition($auto::ControlTypeProperty, [System.Windows.Automation.ControlType]::Edit)
$walker = [System.Windows.Automation.TreeWalker]::RawViewWalker
$state = @{ Window = [IntPtr]::Zero; Editor = $null; Card = $null; Dock = $null; LastError = ''; SearchedAt = [datetime]::MinValue; Text = $null; Trace = '' }

function Test-Usable($element) {
  if ($null -eq $element) { return $false }
  $c = $element.Current
  (-not $c.IsOffscreen) -and ($c.BoundingRectangle.Width -gt 0) -and ($c.BoundingRectangle.Height -gt 0)
}

function Find-Editor($root) {
  $first = $null
  foreach ($box in $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $isEdit)) {
    # Only the message editor. Other text boxes are never read.
    if ($box.Current.ClassName -notmatch 'ProseMirror') { continue }
    if (-not (Test-Usable $box)) { continue }
    if ($box.Current.HasKeyboardFocus) { return $box }
    if ($null -eq $first) { $first = $box }
  }
  $first
}

# The visible box around the editor. Falls back to $null if Claude's markup changes.
function Find-Card($editor) {
  $element = $editor
  foreach ($level in 1..6) {
    $element = $walker.GetParent($element)
    if ($null -eq $element) { break }
    if ($element.Current.ClassName -match '(^|\s)bg-surface') { return $element }
  }
  $null
}

# The wrapper that also holds the controls row under the box, where there is one: the
# tallest ancestor of the same width that is at most 90 pixels taller than the box.
function Find-Dock($card) {
  if ($null -eq $card) { return $null }
  $outer = $card.Current.BoundingRectangle
  $dock = $card
  $element = $card
  foreach ($level in 1..4) {
    $element = $walker.GetParent($element)
    if ($null -eq $element) { break }
    $r = $element.Current.BoundingRectangle
    if ([math]::Abs($r.Width - $outer.Width) -gt 2 -or $r.Height -gt $outer.Height + 90) { break }
    if ($r.Bottom -gt $dock.Current.BoundingRectangle.Bottom) { $dock = $element }
  }
  $dock
}

function Hide-Strip([string]$reason) {
  if ($window.IsVisible) { $window.Hide() }
  if ($Trace -and "hidden: $reason" -ne $state.Trace) {
    $state.Trace = "hidden: $reason"
    [Console]::WriteLine($state.Trace)
  }
}

function Update-Strip {
  $foreground = [Tokenizer.Native]::GetForegroundWindow()
  [uint32]$processId = 0
  [void][Tokenizer.Native]::GetWindowThreadProcessId($foreground, [ref]$processId)
  $process = Get-Process -Id $processId -ErrorAction SilentlyContinue
  if (-not $process -or $process.ProcessName -ne 'claude') { Hide-Strip "front window is '$($process.ProcessName)', not claude"; return }

  # Searching the whole window is slow, so reuse the editor and re-search now and then.
  $stale = ((Get-Date) - $state.SearchedAt).TotalMilliseconds -gt 1500
  if ($foreground -ne $state.Window -or $stale -or -not (Test-Usable $state.Editor)) {
    $state.Window = $foreground
    $state.SearchedAt = Get-Date
    $state.Editor = Find-Editor ($auto::FromHandle($foreground))
    $state.Card = if ($state.Editor) { Find-Card $state.Editor } else { $null }
    $state.Dock = Find-Dock $state.Card
  }
  if (-not (Test-Usable $state.Editor)) { Hide-Strip 'no message editor found'; return }

  $scale = [Tokenizer.Native]::GetDpiForWindow($foreground) / 96.0
  if ($scale -le 0) { $scale = 1.0 }
  if (Test-Usable $state.Card) {
    $box = $state.Card.Current.BoundingRectangle
    $left = $box.X; $width = $box.Width; $boxTop = $box.Top; $boxBottom = $box.Bottom
    $dockBottom = if (Test-Usable $state.Dock) { $state.Dock.Current.BoundingRectangle.Bottom } else { $boxBottom }
  } else {
    $box = $state.Editor.Current.BoundingRectangle
    $left = $box.X - 14 * $scale; $width = $box.Width + 28 * $scale
    $boxTop = $box.Top - 12 * $scale; $boxBottom = $box.Bottom + 52 * $scale; $dockBottom = $boxBottom
  }

  $pattern = $null
  if (-not $state.Editor.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern, [ref]$pattern)) { Hide-Strip 'editor text not readable'; return }
  $text = $pattern.DocumentRange.GetText(100000)
  if ($text -cne $state.Text) {
    $state.Text = $text
    $counts = Get-DraftCounts $text
    $percent = $counts.tokens / 200000 * 100
    $ui.Tokens.Text = '~' + $counts.tokens.ToString('N0')
    $ui.Share.Text = if ($counts.tokens -gt 0 -and $percent -lt 0.1) { '<0.1% of 200k' } else { "$([math]::Round($percent, 1))% of 200k" }
    $ui.Words.Text = $counts.words.ToString('N0') + $(if ($counts.words -eq 1) { ' word' } else { ' words' })
    $ui.Chars.Text = $counts.chars.ToString('N0') + $(if ($counts.chars -eq 1) { ' char' } else { ' chars' })
    $ui.Fill.Width = $ui.Track.ActualWidth * [math]::Min($percent / 100, 1)
  }

  $ui.Extra.Visibility = if ($width / $scale -lt 480) { 'Collapsed' } else { 'Visible' }
  $height = [int](28 * $scale)
  # Below the controls row only when that row was found and the full strip fits under it
  # (the new-chat screen). Otherwise, as in reply views, go above the box so the controls
  # are never covered.
  # A maximized window reaches a few pixels past the taskbar edge, so respect both.
  $limit = [math]::Min($auto::FromHandle($foreground).Current.BoundingRectangle.Bottom,
    [System.Windows.Forms.Screen]::FromHandle($foreground).WorkingArea.Bottom)
  $y = [int]($dockBottom + 4 * $scale)
  if ($dockBottom -gt $boxBottom + 2 -and $y + $height -le $limit) {
    $placed = 'under-controls'
  } else {
    $placed = 'above-box'
    $y = [int]($boxTop - $height - 6 * $scale)
  }
  if ($y -lt 0 -or $y + $height -gt $limit) { Hide-Strip "no room: y=$y height=$height limit=$([int]$limit) boxTop=$([int]$boxTop) boxBottom=$([int]$boxBottom)"; return }
  if (-not $window.IsVisible) { $window.Show() }
  # HWND_TOPMOST, without activating the strip.
  [void][Tokenizer.Native]::SetWindowPos($handle, [IntPtr](-1), [int]$left, $y, [int]$width, $height, 0x0010)

  if ($Trace) {
    $line = "strip x=$([int]$left) y=$y width=$([int]$width) height=$height card=$([bool]$state.Card) $placed boxBottom=$([int]$boxBottom) dockBottom=$([int]$dockBottom) limit=$([int]$limit) $($ui.Tokens.Text) | $($ui.Words.Text) | $($ui.Chars.Text)"
    if ($line -ne $state.Trace) { $state.Trace = $line; [Console]::WriteLine($line) }
  }
}

# --- run -------------------------------------------------------------------------------
$tray = New-Object System.Windows.Forms.NotifyIcon
$tray.Icon = [System.Drawing.SystemIcons]::Information
$tray.Text = 'Tokenizer strip'
$menu = New-Object System.Windows.Forms.ContextMenuStrip
$quit = $menu.Items.Add('Quit Tokenizer strip')
$quit.add_Click({ Write-StripLog 'quit chosen from tray'; [System.Windows.Threading.Dispatcher]::CurrentDispatcher.InvokeShutdown() })
$tray.ContextMenuStrip = $menu
$tray.Visible = $true

$started = Get-Date
$timer = New-Object System.Windows.Threading.DispatcherTimer
$timer.Interval = [TimeSpan]::FromMilliseconds(200)
$timer.add_Tick({
  if ($Seconds -gt 0 -and ((Get-Date) - $started).TotalSeconds -ge $Seconds) {
    [System.Windows.Threading.Dispatcher]::CurrentDispatcher.InvokeShutdown()
    return
  }
  try { Update-Strip }
  catch {
    # Claude's page can change mid-read; drop the cached elements and try again.
    $state.Editor = $null
    Hide-Strip 'error while reading'
    if ($state.LastError -ne $_.Exception.Message) {
      $state.LastError = $_.Exception.Message
      Write-StripLog "read error: $($state.LastError) at line $($_.InvocationInfo.ScriptLineNumber)"
    }
    if ($Trace) { [Console]::WriteLine("retry: $($_.Exception.Message)") }
  }
})

try {
  $timer.Start()
  Write-StripLog 'running'
  [System.Windows.Threading.Dispatcher]::Run()
  Write-StripLog 'stopped normally'
} finally {
  Write-StripLog "ending (counter exited=$($counter.HasExited))"
  $timer.Stop()
  $tray.Visible = $false
  $tray.Dispose()
  if (-not $counter.HasExited) { $counter.Kill() }
  $mutex.ReleaseMutex()
}
