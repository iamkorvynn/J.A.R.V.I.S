# J.A.R.V.I.S Command Core

An immersive Stark-style command room backed by a real local desktop bridge.

## What It Does

- fully local Three.js 3D bay with:
  - Mark 50-inspired central armor chamber
  - revolving Iron Man suit display
  - interactive repulsor arm rig with an `ouch` reaction
- animated 3D arc reactor and Iron Man holographic helmet
- hands-free voice commands with spoken responses
- Windows desktop bridge for:
  - launching apps and URLs
  - reading and writing the clipboard
  - taking desktop screenshots
  - scanning active processes
  - searching local files
  - locking the workstation
- live camera preview with archival snapshots
- local Ollama detection and prompt panel
- persistent notes, protocols, and capture history

## Local 3D References Used

I selected the strongest references from your Spline list and localized them as a moodboard under [assets/references](./assets/references):

- `NEXBOT - robot character concept`
- `CyberMannequin`
- `Voice Interaction Animation`
- `Tech-Inspired 3D Assets - AI ROBO`
- `Gridcorp`

These are used as visual design references only. The actual 3D experience is built locally in [jarvis3d.js](./jarvis3d.js) with no Spline embed.

## Launch

Start the local bridge:

```bash
npm start
```

Then open:

```text
http://127.0.0.1:4317
```

Or on Windows, launch the full stack with:

```powershell
.\launch-jarvis.ps1
```

To stop the local bridge later:

```powershell
.\stop-jarvis.ps1
```

For the best results, use Chrome or Edge and allow microphone and camera access.

After the latest update, hard refresh the page once so the new 3D modules load cleanly.

## Recommended Voice Commands

- `Jarvis, run diagnostics`
- `Jarvis, desktop bridge`
- `Jarvis, suit up`
- `Jarvis, analysis mode`
- `Jarvis, note prep the prototype demo`
- `Jarvis, read clipboard`
- `Jarvis, take screenshot`
- `Jarvis, show processes`
- `Jarvis, search files for invoice`
- `Jarvis, open notepad`
- `Jarvis, open github`
- `Jarvis, camera on`
- `Jarvis, capture snapshot`
- `Jarvis, native voice say good evening`
- `Jarvis, create protocol named night watch open https://calendar.google.com`
- `Jarvis, mission summary`

## Standalone Arm

A standalone local arm viewer is available at:

```text
C:\Users\numaa\Downloads\interactive-arm.html
```

There is also a server-hosted copy at:

```text
http://127.0.0.1:4317/interactive-arm-local.html
```

## Local AI

If Ollama is already running locally, the dashboard will detect it automatically. You can then submit prompts through the `Ollama Link` panel or say:

```text
Jarvis, local ai summarize current system posture
```

## Notes

- The desktop bridge listens on port `4317` by default.
- Captures are stored under [captures](./captures).
- Browser speech recognition still depends on the Web Speech API.
- Spoken responses use browser speech synthesis by default, with optional native Windows speech commands through the bridge.
