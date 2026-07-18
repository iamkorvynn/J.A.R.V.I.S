# J.A.R.V.I.S Command Core

A fully local, Stark-inspired command room interface backed by a real desktop bridge. Experience an immersive 3D environment with hands-free voice control, interactive 3D scenes, and seamless Windows desktop integration.

![JavaScript](https://img.shields.io/badge/JavaScript-66.8%25-F7DF1E?style=flat-square)
![HTML](https://img.shields.io/badge/HTML-19.5%25-E34C26?style=flat-square)
![CSS](https://img.shields.io/badge/CSS-13%25-1572B6?style=flat-square)

---

## ✨ Features

### 3D Visualization
- **Hero Sentinel Chamber** – Mark 50-inspired central armor chamber with revolving Iron Man suit display
- **Arc Reactor & Hologram** – Animated 3D arc reactor and Iron Man holographic helmet with dynamic glow effects
- **Interactive Repulsor Arm** – Fully rigged robotic arm that responds to mouse movement with an "ouch" reaction on impact
- **Reference Pods** – Multiple themed environments (corridor grids, signal blooms, display spines, archive orbs)
- **Dynamic Lighting** – Cinematic lighting rigs with color-coded modes (combat, stealth, analysis, advisory)

### Voice & Audio
- **Hands-free Voice Commands** – Web Speech API integration with natural voice recognition
- **Spoken Responses** – Browser speech synthesis with optional native Windows voice integration
- **Recommended Voice Commands** (see section below)

### Desktop Bridge (Windows)
- Launch applications and URLs
- Read and write clipboard contents
- Capture desktop screenshots
- Scan active system processes
- Search local files and directories
- Lock the workstation

### Media & Capture
- **Live Camera Preview** – Real-time webcam feed with browser permissions
- **Archival Snapshots** – Persistent capture history with timestamped saves
- **Local Ollama Integration** – Auto-detect and connect to local LLMs for intelligent prompts

### Persistence
- **Notes** – Create and manage persistent notes
- **Protocols** – Save custom command sequences and workflows
- **Capture History** – Browse and manage screenshot archives

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** (for running the local bridge server)
- **Modern browser** (Chrome or Edge recommended for best results)
- **Microphone & Camera** (optional, but required for voice and camera features)
- **Windows OS** (for desktop bridge features)

### Installation & Launch

**Option 1: Using npm**
```bash
npm install
npm start
```

Then open your browser to:
```
http://127.0.0.1:4317
```

**Option 2: Using PowerShell (Full Stack)**
```powershell
.\launch-jarvis.ps1
```

To stop the server:
```powershell
.\stop-jarvis.ps1
```

### First Time Setup
1. Allow microphone access when prompted
2. Allow camera access when prompted
3. **Hard refresh the page** (Ctrl+Shift+R) to load all 3D modules cleanly
4. Use Chrome or Edge for optimal performance

---

## 🎤 Voice Commands

Start any command with **"Jarvis, "** followed by one of these:

| Command | Action |
|---------|--------|
| `run diagnostics` | Initialize system diagnostics scan |
| `desktop bridge` | Show desktop bridge control panel |
| `suit up` | Activate armor visualization |
| `analysis mode` | Enter data analysis mode with accent lighting |
| `note prep the prototype demo` | Create a note with custom text |
| `read clipboard` | Speak clipboard contents aloud |
| `take screenshot` | Capture and save current desktop |
| `show processes` | List active system processes |
| `search files for [query]` | Search local files by name or content |
| `open [app name]` | Launch application (e.g., "open notepad") |
| `open [url]` | Open URL in browser (e.g., "open github") |
| `camera on` | Enable live camera feed |
| `capture snapshot` | Save camera snapshot |
| `native voice say [text]` | Use native Windows text-to-speech |
| `create protocol named [name] open [url]` | Save a reusable protocol |
| `mission summary` | Display current system summary |

---

## 🎮 Interactive Elements

### 3D Scenes
- **Central Hero Sentinel** – Click or move the mouse to interact; the armor responds to pointer movement
- **Repulsor Arm** – Move your mouse to track the arm's movement; click to trigger impact effects
- **Revolving Suit Vault** – Auto-rotating display of the Mark 50 suit
- **Reference Installations** – Multiple themed 3D environments with mode-aware coloring

### Controls
- **Mouse Movement** – Controls camera and arm tracking
- **Mouse Click** – Triggers arm impact / repulsor discharge
- **Voice Input** – Activate by saying "Jarvis, [command]"

---

## 🗂️ Project Structure

```
J.A.R.V.I.S/
├── index.html              # Main entry point
├── server.js               # Local bridge server (Node.js)
├── jarvis3d.js             # Three.js 3D engine and scene modules
├── app.js                  # Client-side application logic
├── styles.css              # UI styling
├── launch-jarvis.ps1       # Windows launch script
├── stop-jarvis.ps1         # Windows stop script
├── package.json            # Dependencies (Three.js)
├── captures/               # Directory for saved screenshots & snapshots
└── assets/
    └── references/         # Design reference moodboard
        ├── NEXBOT - robot character concept
        ├── CyberMannequin
        ├── Voice Interaction Animation
        ├── Tech-Inspired 3D Assets - AI ROBO
        └── Gridcorp
```

### Key Files

**`jarvis3d.js`** – Core 3D rendering engine
- `initJarvis3D()` – Initialize all 3D scenes and systems
- `createHeroSentinelScene()` – Mark 50 armor chamber with interactive elements
- `createSuitVaultScene()` – Revolving suit display
- `createArmLabScene()` – Mechanical arm with inverse kinematics
- `createReferencePodScene()` – Multi-variant reference installation environments
- Scene utilities and material definitions

**`server.js`** – Local Node.js bridge server
- Serves static files (HTML, CSS, JS)
- Listens on port `4317`
- Provides API endpoints for desktop operations

**`app.js`** – Client application orchestration
- Voice recognition and command parsing
- Scene management and mode switching
- Integration with desktop bridge

**`index.html`** – UI layout
- Canvas elements for 3D rendering (hero, corridor, vault, arm, gallery)
- Control panels and display elements
- Voice command overlay

---

## 🔌 Configuration

### Server Port
Default: `4317`  
To change, edit `server.js` and restart.

### Camera & Microphone
- Permissions are requested by the browser on first use
- Grant access for voice control and camera preview to function
- If denied, you can enable permissions in browser settings

### Ollama Integration
- If Ollama is running locally on default port (`11434`), it will be detected automatically
- Use the **Ollama Link** panel in the UI to submit prompts
- Or use the voice command: `Jarvis, local ai summarize current system posture`

### Output Directories
- **Screenshots & Snapshots** → `./captures/`
- **Logs & Debug Info** → Browser console (F12)

---

## 🎨 Visual Modes

The system automatically adapts its lighting and accent colors based on mode:

| Mode | Accent Color | Use Case |
|------|--------------|----------|
| **Advisory** | Cyan (#7CF7FF) | Default / Neutral state |
| **Analysis** | Deep Cyan (#1EC7FF) | Data analysis mode |
| **Combat** | Gold (#F8B55D) | High-alert / Performance mode |
| **Stealth** | Light Cyan (#A9F3FF) | Low-profile mode |

---

## 📁 Standalone Arm Viewer

A dedicated interactive robotic arm viewer is available:

**Local File:**
```
C:\Users\[YourUsername]\Downloads\interactive-arm.html
```

**Served Copy:**
```
http://127.0.0.1:4317/interactive-arm-local.html
```

Use the same mouse controls as the main app: move to track, click to grip.

---

## 🤖 Local AI (Ollama)

If you have [Ollama](https://ollama.ai) running locally:

1. Start Ollama (default port: `11434`)
2. The dashboard will auto-detect it
3. Submit prompts via the **Ollama Link** panel
4. Or use: `Jarvis, local ai [your prompt]`

Example:
```
Jarvis, local ai summarize current system posture
```

---

## 🔧 Troubleshooting

### Server Won't Start
- Check Node.js is installed: `node --version`
- Ensure port 4317 is not in use: `netstat -ano | findstr :4317`
- Run as Administrator (Windows)

### 3D Scenes Not Rendering
- Hard refresh the page: **Ctrl+Shift+R** (Windows/Linux) or **Cmd+Shift+R** (Mac)
- Clear browser cache
- Use Chrome or Edge for best compatibility

### Voice Commands Not Working
1. Grant microphone permission in browser settings
2. Check browser console for errors (F12 → Console)
3. Ensure your microphone is working and unmuted
4. Speak clearly and wait for recognition

### Camera Not Appearing
- Grant camera permission in browser settings
- Check that no other app is using the camera
- Restart the browser

### Desktop Bridge Commands Failing (Windows)
- Ensure running on Windows OS
- Check UAC (User Account Control) settings
- Verify the app has permission to interact with the desktop
- Restart the server with Administrator privileges

---

## 📊 Technical Stack

| Component | Technology |
|-----------|------------|
| **3D Rendering** | Three.js v0.183.2 |
| **Voice Recognition** | Web Speech API |
| **Speech Synthesis** | Web Speech API + Native Windows (optional) |
| **Server** | Node.js |
| **Frontend** | Vanilla JavaScript, HTML5 Canvas |
| **Styling** | CSS3 with custom properties |

---

## 📝 Notes

- **Desktop bridge** listens on port `4317` by default
- **Captures** are stored in the `./captures/` directory
- **Browser speech recognition** depends on Web Speech API (Chromium-based browsers recommended)
- **Spoken responses** use browser speech synthesis by default, with optional native Windows voice integration through the bridge
- For best performance, use **Chrome 90+** or **Edge 90+**

---

## 📄 License

This project is provided as-is. Visual design references are from the Spline moodboard and used for inspiration only; 3D models are built locally with Three.js.

---

## 🎯 Next Steps

- Experiment with voice commands
- Try different operational modes (combat, stealth, analysis)
- Create custom protocols for workflows
- Integrate with your favorite local LLM via Ollama
- Explore the interactive 3D environments

**Welcome to the Command Core, Sir or Madam.**
