const { spawn, execFile } = require("child_process");
const fs = require("fs");
const path = require("path");

const APP_ALIASES = {
  calculator: { kind: "app", target: "calc.exe", label: "Calculator" },
  calendar: { kind: "url", target: "https://calendar.google.com", label: "Google Calendar" },
  chrome: { kind: "app", target: "chrome.exe", label: "Google Chrome" },
  code: { kind: "app", target: "code", label: "Visual Studio Code" },
  edge: { kind: "app", target: "msedge.exe", label: "Microsoft Edge" },
  explorer: { kind: "app", target: "explorer.exe", label: "File Explorer" },
  github: { kind: "url", target: "https://github.com", label: "GitHub" },
  gmail: { kind: "url", target: "https://mail.google.com", label: "Gmail" },
  music: { kind: "url", target: "https://music.youtube.com", label: "YouTube Music" },
  notepad: { kind: "app", target: "notepad.exe", label: "Notepad" },
  settings: { kind: "app", target: "ms-settings:", label: "Windows Settings" },
  spotify: { kind: "url", target: "https://open.spotify.com", label: "Spotify" },
  taskmanager: { kind: "app", target: "taskmgr.exe", label: "Task Manager" },
  terminal: { kind: "app", target: "wt.exe", label: "Windows Terminal" },
  youtube: { kind: "url", target: "https://youtube.com", label: "YouTube" },
};

function psLiteral(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function runPowerShell(script, options = {}) {
  const { expectJson = false, timeoutMs = 20000 } = options;

  return new Promise((resolve, reject) => {
    const child = spawn(
      "powershell.exe",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script],
      {
        windowsHide: true,
      }
    );

    let stdout = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) {
        return;
      }

      settled = true;
      child.kill();
      reject(new Error("PowerShell command timed out."));
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      reject(error);
    });

    child.on("close", (code) => {
      if (settled) {
        return;
      }

      settled = true;
      clearTimeout(timer);

      if (code !== 0) {
        reject(new Error(stderr.trim() || `PowerShell exited with code ${code}.`));
        return;
      }

      const trimmed = stdout.trim();
      if (!expectJson) {
        resolve(trimmed);
        return;
      }

      if (!trimmed) {
        resolve([]);
        return;
      }

      try {
        resolve(JSON.parse(trimmed));
      } catch (error) {
        reject(
          new Error(`Failed to parse PowerShell JSON output: ${error.message}\n${trimmed}`)
        );
      }
    });
  });
}

function resolveOpenTarget(rawTarget) {
  const target = String(rawTarget || "").trim();
  const normalized = target.toLowerCase().replace(/^open\s+/, "");

  if (APP_ALIASES[normalized]) {
    return APP_ALIASES[normalized];
  }

  if (/^https?:\/\//i.test(target)) {
    return { kind: "url", target, label: target };
  }

  if (/^www\./i.test(target)) {
    return { kind: "url", target: `https://${target}`, label: target };
  }

  if (fs.existsSync(target)) {
    return { kind: "path", target: path.resolve(target), label: path.basename(target) };
  }

  if (/^[a-z]+:$/i.test(target) || target.endsWith(".exe")) {
    return { kind: "app", target, label: target };
  }

  return { kind: "app", target, label: target };
}

async function openTarget(rawTarget) {
  const resolved = resolveOpenTarget(rawTarget);
  const script = `Start-Process -FilePath ${psLiteral(resolved.target)}`;
  await runPowerShell(script);
  return resolved;
}

async function readClipboard() {
  const text = await runPowerShell("Get-Clipboard -Raw");
  return { text };
}

async function writeClipboard(text) {
  const script = `Set-Clipboard -Value ${psLiteral(text)}`;
  await runPowerShell(script);
  return { ok: true };
}

async function captureScreenshot(outputPath) {
  const targetPath = path.resolve(outputPath);
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });

  const script = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
$bitmap = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
$bitmap.Save(${psLiteral(targetPath)}, [System.Drawing.Imaging.ImageFormat]::Png)
$graphics.Dispose()
$bitmap.Dispose()
Write-Output ${psLiteral(targetPath)}
`;

  const savedPath = await runPowerShell(script, { timeoutMs: 30000 });
  return { path: savedPath || targetPath };
}

async function listProcesses(limit = 12) {
  const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(50, limit)) : 12;
  const script = `
Get-Process |
  Sort-Object CPU -Descending |
  Select-Object -First ${safeLimit} `
  + `@{Name='name';Expression={$_.ProcessName}}, `
  + `@{Name='pid';Expression={$_.Id}}, `
  + `@{Name='cpuSeconds';Expression={[Math]::Round(($_.CPU -as [double]),2)}}, `
  + `@{Name='memoryMB';Expression={[Math]::Round($_.WorkingSet64 / 1MB,1)}}, `
  + `@{Name='window';Expression={$_.MainWindowTitle}} |
ConvertTo-Json -Depth 3 -Compress`;

  const result = await runPowerShell(script, { expectJson: true });
  return Array.isArray(result) ? result : result ? [result] : [];
}

async function terminateProcess(input) {
  const numericPid = Number(input);
  let script = "";

  if (Number.isInteger(numericPid) && numericPid > 0) {
    script = `Stop-Process -Id ${numericPid} -Force`;
  } else {
    script = `Get-Process -Name ${psLiteral(String(input).replace(/\.exe$/i, ""))} -ErrorAction Stop | Stop-Process -Force`;
  }

  await runPowerShell(script);
  return { ok: true };
}

async function speakNative(text) {
  const script = `
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.Rate = 0
$synth.Volume = 100
$synth.Speak(${psLiteral(text)})
$synth.Dispose()
`;

  await runPowerShell(script, { timeoutMs: 60000 });
  return { ok: true };
}

async function lockWorkstation() {
  await new Promise((resolve, reject) => {
    execFile(
      "rundll32.exe",
      ["user32.dll,LockWorkStation"],
      { windowsHide: true },
      (error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      }
    );
  });

  return { ok: true };
}

module.exports = {
  APP_ALIASES,
  captureScreenshot,
  listProcesses,
  lockWorkstation,
  openTarget,
  readClipboard,
  speakNative,
  terminateProcess,
  writeClipboard,
};
