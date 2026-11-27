# Tokenizer desktop strip (Windows, first version)

A black strip that floats by the message box in the Claude desktop app and shows an
estimated token count as you type. It is a separate program; it does not modify Claude.

## Run

Needs Windows and Node.js 20 or later. From the repository folder, in PowerShell:

```powershell
powershell -NoProfile -STA -ExecutionPolicy Bypass -File .\desktop\overlay.ps1
```

Started this way, keep that terminal open. To stop, right-click the Tokenizer tray icon (it may be in the
hidden-icons area) and choose **Quit Tokenizer strip**, or close the terminal.

`-ExecutionPolicy Bypass` lets this one run execute the script without changing your
system setting. `-Seconds 25` quits automatically, `-Trace` prints position and counts
(never the text), and `-SelfTest` checks the counting helper.

## Double-click shortcut

Run this once to put **Tokenizer strip** on your Windows desktop (run it again if you
move the folder):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .desktopcreate-shortcut.ps1
```

Double-click the shortcut to start the strip. No terminal window opens; stop it from
its tray icon. If a copy is already running, the new one exits. Start, stop and error
events (never draft text) are logged to `%LOCALAPPDATA%\TokenizerStrip\strip.log`.

## How it works

While a Claude window is in front, it uses Windows UI Automation (what screen readers
use) to find the message editor, read its text and position the strip above its box.
Counting runs in a local Node process (`count.js`) with the shared
`../src/estimator.js`. The program does not save or send the text.

It reads edit boxes whose class contains `ProseMirror`, preferring the focused one. That
is the message box in the screens tested; another editor in Claude built the same way
could be picked up too.

## Limits

- It floats **over** the app and cannot push content aside. On the new-chat screen it
  goes below the controls row under the message box. Where that row is not found or the
  full strip does not fit under it, as in reply views, it goes just above the box and
  covers the bottom of what is there. Clicks pass through to Claude.
- It may lag while the window moves, scrolls or resizes.
- A Claude update could change what it looks for and stop it working.
- It is hidden when Claude is not the front window, and clicks pass through it.
- The dark style does not follow a light theme.
- The count is a local estimate of the typed text only; its accuracy is unmeasured.
- It does not start with Windows and has no installer.
