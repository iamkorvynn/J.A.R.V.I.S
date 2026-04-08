import {
  askOllama,
  getAppAliases,
  getBridgeHealth,
  getCaptures,
  getOllamaStatus,
  getProcesses,
  getSystemOverview,
  launchTarget,
  lockDesktop,
  readClipboardText,
  saveCameraSnapshot,
  searchFiles,
  speakWithWindows,
  takeScreenshot,
  terminateDesktopProcess,
  writeClipboardText,
} from "./desktopApi.js";
import { initJarvis3D } from "./jarvis3d.js";

const STORAGE_KEYS = {
  notes: "jarvis.notes",
  protocols: "jarvis.protocols",
  settings: "jarvis.settings",
};

const builtInProtocols = [
  {
    id: "systems-check",
    title: "Systems Check",
    phrase: "systems check",
    description: "Run a diagnostic sweep and read back core telemetry.",
    handler: () => runDiagnostics(),
  },
  {
    id: "focus-protocol",
    title: "Focus Protocol",
    phrase: "focus protocol",
    description: "Shift to analysis mode and quiet the interface for deep work.",
    handler: () => {
      setMode("analysis");
      pushFeed("assistant", "Protocol", "Focus Protocol engaged. Data priority elevated.");
      speak("Focus protocol engaged. Analytical layers are now prioritized.");
    },
  },
  {
    id: "combat-ready",
    title: "Combat Ready",
    phrase: "combat ready",
    description: "Bring the reactor into overdrive and elevate the tactical posture.",
    handler: () => {
      setMode("combat");
      pulseReactor(true);
      pushFeed("assistant", "Protocol", "Combat Ready is online. Targeting suite remains simulated.");
      speak("Combat ready. I should mention the room still contains rather more furniture than cover.");
    },
  },
  {
    id: "mission-summary",
    title: "Mission Summary",
    phrase: "mission summary",
    description: "Compile a concise operational summary from the current session.",
    handler: () => compileMissionSummary(),
  },
  {
    id: "launch-pad",
    title: "Launch Pad",
    phrase: "launch pad",
    description: "Open a high-priority workspace in a new tab.",
    handler: () => launchDesktopTarget("github"),
  },
  {
    id: "screen-capture",
    title: "Screen Capture",
    phrase: "screen capture",
    description: "Capture the current desktop and store it in the mission archive.",
    handler: () => captureDesktopScreenshot(),
  },
  {
    id: "clipboard-recall",
    title: "Clipboard Recall",
    phrase: "clipboard recall",
    description: "Read back the current clipboard contents from the desktop bridge.",
    handler: () => readDesktopClipboard(),
  },
];

const state = {
  mode: "advisory",
  voiceEnabled: false,
  voiceReplies: true,
  ambientEnabled: false,
  reactorLevel: 100,
  threatLevel: "Low",
  batteryLevel: "Unknown",
  connectionType: "Unknown",
  memoryLevel: "Unknown",
  liveTranscript: "Awaiting voice input.",
  lastCommand: "No command processed yet.",
  bridgeOnline: false,
  bridgeMessage: "Bridge offline",
  systemOverview: null,
  processes: [],
  captures: [],
  appAliases: [],
  ollamaAvailable: false,
  ollamaModels: [],
  cameraEnabled: false,
  notes: loadJson(STORAGE_KEYS.notes, []),
  customProtocols: loadJson(STORAGE_KEYS.protocols, []),
  settings: loadJson(STORAGE_KEYS.settings, {
    voiceReplies: true,
    preferredMode: "advisory",
  }),
  timers: [],
  feed: [],
};

state.voiceReplies = state.settings.voiceReplies ?? true;
state.mode = state.settings.preferredMode ?? "advisory";

const refs = {
  bootOverlay: document.getElementById("bootOverlay"),
  heroSection: document.getElementById("heroSection"),
  referenceCorridor: document.getElementById("referenceCorridor"),
  vaultSection: document.getElementById("vaultSection"),
  robotGallerySection: document.getElementById("robotGallerySection"),
  armLabSection: document.getElementById("armLabSection"),
  systemsSection: document.getElementById("systemsSection"),
  commandCoreSection: document.getElementById("commandCoreSection"),
  modeLabel: document.getElementById("modeLabel"),
  bridgeLabel: document.getElementById("bridgeLabel"),
  reactorLabel: document.getElementById("reactorLabel"),
  voiceLabel: document.getElementById("voiceLabel"),
  threatLabel: document.getElementById("threatLabel"),
  reactorStatusText: document.getElementById("reactorStatusText"),
  reactorNarrative: document.getElementById("reactorNarrative"),
  mark50Canvas: document.getElementById("mark50Canvas"),
  corridorCanvas: document.getElementById("corridorCanvas"),
  suitCanvas: document.getElementById("suitCanvas"),
  armCanvas: document.getElementById("armCanvas"),
  galleryCanvasA: document.getElementById("galleryCanvasA"),
  galleryCanvasB: document.getElementById("galleryCanvasB"),
  galleryCanvasC: document.getElementById("galleryCanvasC"),
  galleryCanvasD: document.getElementById("galleryCanvasD"),
  pulseSceneButton: document.getElementById("pulseSceneButton"),
  armOuchButton: document.getElementById("armOuchButton"),
  armStatusLabel: document.getElementById("armStatusLabel"),
  armCoordsLabel: document.getElementById("armCoordsLabel"),
  telemetryGrid: document.getElementById("telemetryGrid"),
  desktopActions: document.getElementById("desktopActions"),
  protocolList: document.getElementById("protocolList"),
  notesList: document.getElementById("notesList"),
  captureGallery: document.getElementById("captureGallery"),
  feed: document.getElementById("feed"),
  liveTranscript: document.getElementById("liveTranscript"),
  lastCommand: document.getElementById("lastCommand"),
  cameraPreview: document.getElementById("cameraPreview"),
  cameraToggle: document.getElementById("cameraToggle"),
  snapshotButton: document.getElementById("snapshotButton"),
  screenshotButton: document.getElementById("screenshotButton"),
  ollamaStatus: document.getElementById("ollamaStatus"),
  ollamaForm: document.getElementById("ollamaForm"),
  voiceToggle: document.getElementById("voiceToggle"),
  speakToggle: document.getElementById("speakToggle"),
  ambientToggle: document.getElementById("ambientToggle"),
  fullscreenToggle: document.getElementById("fullscreenToggle"),
  commandForm: document.getElementById("commandForm"),
  commandInput: document.getElementById("commandInput"),
  protocolForm: document.getElementById("protocolForm"),
  starfield: document.getElementById("starfield"),
};

const SpeechRecognitionApi =
  window.SpeechRecognition || window.webkitSpeechRecognition || null;

let recognition = null;
let audioContext = null;
let ambientNodes = null;
let bootTimer = null;
let animationFrameId = 0;
let batteryMonitor = null;
let cameraStream = null;
let jarvis3D = null;
let sectionObserver = null;
let scrollRaf = 0;
const helmetTarget = { x: -10, y: -18 };
const helmetCurrent = { x: -10, y: -18 };

async function init() {
  bootTimer = window.setTimeout(() => refs.bootOverlay?.classList.add("hidden"), 1800);

  applyMode(state.mode, false);
  refs.feed.innerHTML = "";
  renderTelemetry();
  renderDesktopActions();
  renderProtocols();
  renderNotes();
  renderCaptures();
  updateVoiceUi();
  initStarfield(refs.starfield);
  try {
    jarvis3D = initJarvis3D({
      heroCanvas: refs.mark50Canvas,
      corridorCanvas: refs.corridorCanvas,
      vaultCanvas: refs.suitCanvas,
      armCanvas: refs.armCanvas,
      galleryCanvases: [
        { key: "gallery-a", canvas: refs.galleryCanvasA, variant: "guard-pod" },
        { key: "gallery-b", canvas: refs.galleryCanvasB, variant: "signal-bloom" },
        { key: "gallery-c", canvas: refs.galleryCanvasC, variant: "display-spine" },
        { key: "gallery-d", canvas: refs.galleryCanvasD, variant: "archive-orb" },
      ],
      onArmStatus: (payload) => updateArmLabStatus(payload),
      onReactorPulse: () => pulseReactor(false),
    });
    jarvis3D.setMode?.(state.mode);
  } catch (error) {
    console.error("JARVIS 3D initialization failed.", error);
    refs.reactorNarrative.textContent =
      "The three-dimensional systems hit a render fault, but the command core remains online while the rest of the interface continues to load.";
    pushFeed(
      "assistant",
      "3D Systems",
      "One of the render systems failed during startup. The core interface is still online while I keep the rest of the controls available."
    );
  }
  initRecognition();
  bindEvents();
  initScrollExperience();
  refreshSystemTelemetry();
  startClocks();
  await refreshBridgeState();
  await refreshCaptures();
  await refreshProcessesView();
  await refreshOllamaBridge();
  pushFeed(
    "assistant",
    "J.A.R.V.I.S Online",
    "All systems nominal. Arc reactor synchronized, desktop bridge warming, and command lattice prepared."
  );
}

function bindEvents() {
  refs.voiceToggle.addEventListener("click", () => {
    if (!recognition) {
      pushFeed(
        "assistant",
        "Voice Control",
        "This browser does not expose the speech recognition stack required for hands-free control."
      );
      return;
    }

    toggleVoiceRecognition(!state.voiceEnabled);
  });

  refs.speakToggle.addEventListener("click", () => {
    state.voiceReplies = !state.voiceReplies;
    persistSettings();
    updateVoiceUi();
    pushFeed(
      "assistant",
      "Voice Replies",
      state.voiceReplies ? "Spoken responses enabled." : "Spoken responses muted."
    );
  });

  refs.ambientToggle.addEventListener("click", () => {
    toggleAmbient(!state.ambientEnabled);
  });

  refs.cameraToggle.addEventListener("click", () => {
    toggleCamera(!state.cameraEnabled);
  });

  refs.snapshotButton.addEventListener("click", () => {
    captureCameraFrame();
  });

  refs.screenshotButton.addEventListener("click", () => {
    captureDesktopScreenshot();
  });

  refs.pulseSceneButton.addEventListener("click", () => {
    pulseReactor(true);
  });

  refs.armOuchButton.addEventListener("click", () => {
    jarvis3D?.triggerOuch();
    pushFeed("assistant", "Arm Lab", "Repulsor pulse sequence executed.");
  });

  refs.fullscreenToggle.addEventListener("click", async () => {
    await toggleFullscreen();
  });

  refs.commandForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = refs.commandInput.value.trim();
    if (!value) {
      return;
    }

    refs.commandInput.value = "";
    handleCommand(value, { source: "typed", raw: value });
  });

  refs.protocolForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(refs.protocolForm);
    const title = String(formData.get("title") || "").trim();
    const phrase = String(formData.get("phrase") || "").trim().toLowerCase();
    const url = String(formData.get("url") || "").trim();

    if (!title || !phrase || !url) {
      return;
    }

    const protocol = {
      id: crypto.randomUUID(),
      title,
      phrase,
      url,
      description: `Open ${url}`,
    };

    state.customProtocols.unshift(protocol);
    state.customProtocols = state.customProtocols.slice(0, 10);
    saveJson(STORAGE_KEYS.protocols, state.customProtocols);
    renderProtocols();
    refs.protocolForm.reset();
    pushFeed("assistant", "Protocol Stored", `${title} is now bound to "${phrase}".`);
    speak(`Protocol ${title} stored. A touch theatrical, but efficient.`);
  });

  refs.ollamaForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(refs.ollamaForm);
    const model = String(formData.get("model") || "").trim();
    const prompt = String(formData.get("prompt") || "").trim();

    if (!prompt) {
      return;
    }

    await queryLocalModel(prompt, model);
    refs.ollamaForm.reset();
  });
}

function pushFeed(role, title, message) {
  const entry = {
    id: crypto.randomUUID(),
    role,
    title,
    message,
    time: new Date(),
  };

  state.feed.unshift(entry);
  state.feed = state.feed.slice(0, 18);
  renderFeed();
}

function renderFeed() {
  refs.feed.innerHTML = "";
  state.feed.forEach((entry) => {
    const card = document.createElement("article");
    card.className = `feed-entry ${entry.role}`;
    card.innerHTML = `
      <strong>${escapeHtml(entry.title)}</strong>
      <span>${formatTime(entry.time)}</span>
      <p>${escapeHtml(entry.message)}</p>
    `;
    refs.feed.appendChild(card);
  });
}

function renderTelemetry() {
  const items = [
    {
      label: "Bridge",
      value: state.bridgeOnline ? "ONLINE" : "OFFLINE",
      detail: state.systemOverview?.hostname || state.bridgeMessage,
    },
    {
      label: "Local Time",
      value: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      detail: new Date().toLocaleDateString([], {
        weekday: "short",
        month: "short",
        day: "numeric",
      }),
    },
    {
      label: "Battery",
      value: state.batteryLevel,
      detail: "Device reserve",
    },
    {
      label: "Network",
      value: state.connectionType,
      detail: navigator.onLine ? "Online" : "Offline",
    },
    {
      label: "Memory",
      value: state.memoryLevel,
      detail: "Navigator estimate",
    },
    {
      label: "Stored Notes",
      value: String(state.notes.length),
      detail: "Persistent mission memory",
    },
    {
      label: "Protocols",
      value: String(builtInProtocols.length + state.customProtocols.length),
      detail: "Automation routines",
    },
    {
      label: "Timers",
      value: String(state.timers.length),
      detail: "Active countdowns",
    },
    {
      label: "Captures",
      value: String(state.captures.length),
      detail: "Screens and camera archive",
    },
  ];

  refs.telemetryGrid.innerHTML = "";
  items.forEach((item) => {
    const card = document.createElement("article");
    card.className = "telemetry-card";
    card.innerHTML = `
      <p class="eyebrow">${escapeHtml(item.label)}</p>
      <strong>${escapeHtml(item.value)}</strong>
      <span>${escapeHtml(item.detail)}</span>
    `;
    refs.telemetryGrid.appendChild(card);
  });
}

function renderDesktopActions() {
  const actions = [
    {
      title: "System Overview",
      detail: state.systemOverview
        ? `${state.systemOverview.hostname} | ${state.systemOverview.platform}`
        : state.bridgeMessage,
      label: "Refresh",
      run: () => refreshBridgeState(true),
    },
    {
      title: "Process Sweep",
      detail: state.processes.length
        ? `${state.processes[0].name} leading ${state.processes.length} active records`
        : "Request a fresh scan from the desktop bridge.",
      label: "Scan",
      run: () => refreshProcessesView(true),
    },
    {
      title: "Clipboard Recall",
      detail: "Read or write the desktop clipboard through the bridge.",
      label: "Read",
      run: () => readDesktopClipboard(),
    },
    {
      title: "Desktop Screenshot",
      detail: "Capture the current desktop into the mission archive.",
      label: "Capture",
      run: () => captureDesktopScreenshot(),
    },
    {
      title: "Launch Terminal",
      detail: "Open Windows Terminal for direct system intervention.",
      label: "Launch",
      run: () => launchDesktopTarget("terminal"),
    },
  ];

  refs.desktopActions.innerHTML = "";
  refs.desktopActions.classList.toggle("empty", actions.length === 0);

  actions.forEach((action) => {
    const card = document.createElement("article");
    card.className = "action-card";
    card.innerHTML = `
      <div>
        <p class="eyebrow">Desktop</p>
        <strong>${escapeHtml(action.title)}</strong>
        <span>${escapeHtml(action.detail)}</span>
      </div>
      <button type="button" class="ghost-button">${escapeHtml(action.label)}</button>
    `;
    card.querySelector("button").addEventListener("click", action.run);
    refs.desktopActions.appendChild(card);
  });
}

function renderCaptures() {
  refs.captureGallery.innerHTML = "";
  refs.captureGallery.classList.toggle("empty", state.captures.length === 0);

  state.captures.slice(0, 6).forEach((capture) => {
    const card = document.createElement("article");
    card.className = "capture-card";
    const preview = capture.url
      ? `<img src="${escapeHtml(capture.url)}" alt="${escapeHtml(capture.name)}" />`
      : "";

    card.innerHTML = `
      ${preview}
      <div>
        <p class="eyebrow">${escapeHtml(capture.kind)}</p>
        <strong>${escapeHtml(capture.name)}</strong>
        <span>${escapeHtml(formatTime(capture.createdAt))}</span>
      </div>
      <button type="button" class="ghost-button">Open</button>
    `;

    card.querySelector("button").addEventListener("click", () => {
      if (capture.url) {
        window.open(capture.url, "_blank", "noopener,noreferrer");
      }
    });

    refs.captureGallery.appendChild(card);
  });
}

function renderProtocols() {
  const protocols = [...builtInProtocols, ...state.customProtocols];
  refs.protocolList.innerHTML = "";
  refs.protocolList.classList.toggle("empty", protocols.length === 0);

  protocols.forEach((protocol) => {
    const card = document.createElement("article");
    card.className = "protocol-card";
    const isCustom = "url" in protocol;
    card.innerHTML = `
      <div>
        <p class="eyebrow">${isCustom ? "Custom" : "Core"}</p>
        <strong>${escapeHtml(protocol.title)}</strong>
        <span>${escapeHtml(protocol.description)}</span>
      </div>
      <button type="button">Execute</button>
    `;

    card.querySelector("button").addEventListener("click", () => {
      runProtocol(protocol);
    });

    refs.protocolList.appendChild(card);
  });
}

function renderNotes() {
  refs.notesList.innerHTML = "";
  refs.notesList.classList.toggle("empty", state.notes.length === 0);

  state.notes.slice(0, 6).forEach((note) => {
    const card = document.createElement("article");
    card.className = "note-card";
    card.innerHTML = `
      <p class="eyebrow">${formatTime(note.createdAt)}</p>
      <strong>Captured note</strong>
      <span>${escapeHtml(note.text)}</span>
    `;
    refs.notesList.appendChild(card);
  });
}

function updateArmLabStatus(payload = {}) {
  if (refs.armStatusLabel) {
    refs.armStatusLabel.textContent = payload.status || "Idle scan";
  }
  if (refs.armCoordsLabel) {
    refs.armCoordsLabel.textContent = payload.coords || "Target 0.00 / 0.00 / 0.00";
  }
}

function initScrollExperience() {
  const sections = [
    {
      key: "hero",
      activeName: "hero",
      element: refs.heroSection,
      scenes: ["hero"],
    },
    {
      key: "corridor",
      activeName: "corridor",
      element: refs.referenceCorridor,
      scenes: ["corridor"],
    },
    {
      key: "vault",
      activeName: "vault",
      element: refs.vaultSection,
      scenes: ["vault"],
    },
    {
      key: "gallery",
      activeName: "gallery",
      element: refs.robotGallerySection,
      scenes: ["gallery-a", "gallery-b", "gallery-c", "gallery-d"],
    },
    {
      key: "arm",
      activeName: "arm",
      element: refs.armLabSection,
      scenes: ["arm"],
    },
    {
      key: "systems",
      activeName: "systems",
      element: refs.systemsSection,
      scenes: [],
    },
    {
      key: "command",
      activeName: "command",
      element: refs.commandCoreSection,
      scenes: [],
    },
  ].filter((section) => section.element);

  if (sectionObserver) {
    sectionObserver.disconnect();
  }

  const allSceneKeys = new Set();
  sections.forEach((section) => {
    section.scenes.forEach((sceneKey) => allSceneKeys.add(sceneKey));
  });
  allSceneKeys.forEach((sceneKey) => jarvis3D?.setSceneActive(sceneKey, false));

  sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const section = sections.find((item) => item.element === entry.target);
        if (!section) {
          return;
        }

        const shouldAnimate = entry.isIntersecting && entry.intersectionRatio > 0.08;
        section.scenes.forEach((sceneKey) => {
          jarvis3D?.setSceneActive(sceneKey, shouldAnimate);
        });
      });
    },
    {
      threshold: [0, 0.08, 0.18, 0.32, 0.5, 0.72],
    }
  );

  sections.forEach((section) => {
    sectionObserver.observe(section.element);
  });

  const updateProgress = () => {
    scrollRaf = 0;
    let activeName = "hero";
    let bestScore = -Infinity;

    sections.forEach((section) => {
      const rect = section.element.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const progress = clamp(
        (viewportHeight - rect.top) / (viewportHeight + rect.height),
        0,
        1
      );
      section.element.style.setProperty("--section-progress", progress.toFixed(3));

      const isInFocus = rect.bottom > viewportHeight * 0.22 && rect.top < viewportHeight * 0.72;
      if (isInFocus) {
        const sectionCenter = rect.top + rect.height * 0.5;
        const focusLine = viewportHeight * 0.42;
        const score = 1 - Math.abs(sectionCenter - focusLine) / viewportHeight;
        if (score > bestScore) {
          bestScore = score;
          activeName = section.activeName;
        }
      }
    });

    document.body.dataset.activeSection = activeName;
  };

  const requestProgress = () => {
    if (!scrollRaf) {
      scrollRaf = window.requestAnimationFrame(updateProgress);
    }
  };

  window.addEventListener("scroll", requestProgress, { passive: true });
  window.addEventListener("resize", requestProgress);
  requestProgress();
}

function updateStatusStrip() {
  refs.modeLabel.textContent = capitalize(state.mode);
  refs.bridgeLabel.textContent = state.bridgeOnline ? "Online" : "Offline";
  refs.reactorLabel.textContent = `${state.reactorLevel}%`;
  refs.voiceLabel.textContent = recognition
    ? state.voiceEnabled
      ? "Listening"
      : "Standby"
    : "Unavailable";
  refs.threatLabel.textContent = state.threatLevel;
}

function updateVoiceUi() {
  refs.voiceToggle.textContent = recognition
    ? state.voiceEnabled
      ? "Disable Voice"
      : "Enable Voice"
    : "Voice Unsupported";
  refs.speakToggle.textContent = state.voiceReplies
    ? "Voice Replies On"
    : "Voice Replies Off";
  refs.ambientToggle.textContent = state.ambientEnabled
    ? "Ambient Reactor Off"
    : "Ambient Reactor On";
  updateStatusStrip();
}

async function refreshBridgeState(announce = false) {
  try {
    await getBridgeHealth();
    const { overview } = await getSystemOverview();
    const { apps } = await getAppAliases();
    state.bridgeOnline = true;
    state.bridgeMessage = "Desktop bridge online";
    state.systemOverview = overview;
    state.appAliases = apps || [];
  } catch (error) {
    state.bridgeOnline = false;
    state.bridgeMessage = error.message || "Desktop bridge unavailable.";
  }

  updateStatusStrip();
  renderTelemetry();
  renderDesktopActions();

  if (announce) {
    pushFeed(
      "assistant",
      "Desktop Bridge",
      state.bridgeOnline
        ? `Bridge linked to ${state.systemOverview?.hostname || "local system"}.`
        : `Bridge unavailable: ${state.bridgeMessage}`
    );
  }
}

async function refreshProcessesView(announce = false) {
  if (!state.bridgeOnline) {
    return;
  }

  try {
    const { processes } = await getProcesses(8);
    state.processes = processes || [];
    renderDesktopActions();

    if (announce) {
      const summary = state.processes.length
        ? state.processes
            .slice(0, 3)
            .map((process) => `${process.name} (${process.memoryMB} MB)`)
            .join(", ")
        : "No process data returned.";
      pushFeed("assistant", "Process Sweep", summary);
    }
  } catch (error) {
    pushFeed("assistant", "Process Sweep", error.message);
  }
}

async function refreshCaptures() {
  if (!state.bridgeOnline) {
    return;
  }

  try {
    const { captures } = await getCaptures(10);
    state.captures = captures || [];
    renderCaptures();
    renderTelemetry();
  } catch (error) {
    pushFeed("assistant", "Capture Archive", error.message);
  }
}

async function refreshOllamaBridge() {
  try {
    const status = await getOllamaStatus();
    state.ollamaAvailable = Boolean(status.available);
    state.ollamaModels = status.models || [];
    refs.ollamaStatus.textContent = state.ollamaAvailable
      ? `Local model bridge online. Models: ${state.ollamaModels.join(", ") || "detected"}`
      : "No local Ollama runtime detected. You may start one later without changing this interface.";
  } catch (error) {
    refs.ollamaStatus.textContent = `Local model check failed: ${error.message}`;
  }
}

function applyMode(mode, announce = true) {
  state.mode = mode;
  document.body.classList.remove("mode-advisory", "mode-analysis", "mode-stealth", "mode-combat");
  document.body.classList.add(`mode-${mode}`);

  const modes = {
    advisory: {
      reactor: 100,
      threat: "Low",
      headline: "Mark LXXXV reactor stable",
      narrative:
        "Output aligned for sustained advisory operations and hands-free command routing.",
    },
    analysis: {
      reactor: 108,
      threat: "Guarded",
      headline: "Deep scan arrays engaged",
      narrative:
        "Analytical pathways widened. Sensor fidelity elevated for pattern matching and diagnostics.",
    },
    stealth: {
      reactor: 82,
      threat: "Minimal",
      headline: "Low-emission running profile",
      narrative:
        "Visual chatter reduced. Spoken output is restrained, because subtlety does have its moments.",
    },
    combat: {
      reactor: 132,
      threat: "Elevated",
      headline: "Tactical overlays armed",
      narrative:
        "Reactor reserve escalated. Combat posture enabled with aggressive visual telemetry and threat awareness.",
    },
  };

  const selected = modes[mode] ?? modes.advisory;
  state.reactorLevel = selected.reactor;
  state.threatLevel = selected.threat;
  refs.reactorStatusText.textContent = selected.headline;
  refs.reactorNarrative.textContent = selected.narrative;
  persistSettings();
  updateStatusStrip();
  renderTelemetry();

  if (announce) {
    pushFeed("assistant", "Mode Shift", `${capitalize(mode)} mode engaged.`);
  }
}

function setMode(mode) {
  applyMode(mode);
  jarvis3D?.setMode(mode);
  if (mode === "combat") {
    pulseReactor(true);
  }

  const spoken = {
    advisory: "Advisory mode engaged. Graceful, calm, and only mildly smug.",
    analysis: "Analysis mode engaged. Cross-referencing now.",
    stealth: "Stealth mode engaged. I shall keep the theatrics to a whisper.",
    combat: "Combat mode engaged. Threat posture elevated.",
  };

  speak(spoken[mode] ?? "Mode updated.");
}

function initRecognition() {
  if (!SpeechRecognitionApi) {
    updateVoiceUi();
    return;
  }

  recognition = new SpeechRecognitionApi();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = "en-US";

  recognition.addEventListener("result", (event) => {
    let interimTranscript = "";
    let finalTranscript = "";

    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];
      const transcript = result[0]?.transcript?.trim() || "";
      if (result.isFinal) {
        finalTranscript += `${transcript} `;
      } else {
        interimTranscript += `${transcript} `;
      }
    }

    refs.liveTranscript.textContent = interimTranscript.trim() || finalTranscript.trim() || state.liveTranscript;
    if (finalTranscript.trim()) {
      handleCommand(finalTranscript.trim(), { source: "voice", raw: finalTranscript.trim() });
      refs.liveTranscript.textContent = 'Listening for "Jarvis"...';
    }
  });

  recognition.addEventListener("start", () => {
    state.voiceEnabled = true;
    updateVoiceUi();
    pushFeed("assistant", "Voice Control", "Hands-free recognition is online.");
  });

  recognition.addEventListener("end", () => {
    updateVoiceUi();
    if (state.voiceEnabled) {
      try {
        recognition.start();
      } catch {
        pushFeed("assistant", "Voice Interface", "Recognition restart is pending browser readiness.");
      }
    }
  });

  recognition.addEventListener("error", (event) => {
    const code = event.error || "unknown";
    if (code === "not-allowed" || code === "service-not-allowed") {
      state.voiceEnabled = false;
    }

    updateVoiceUi();
    pushFeed("assistant", "Voice Interface", `Recognition event reported: ${code}.`);
  });
}

function toggleVoiceRecognition(shouldEnable) {
  if (!recognition) {
    return;
  }

  state.voiceEnabled = shouldEnable;
  updateVoiceUi();

  if (shouldEnable) {
    try {
      recognition.start();
      refs.liveTranscript.textContent = 'Listening for "Jarvis"...';
      speak("Voice command lattice engaged.");
    } catch {
      pushFeed("assistant", "Voice Control", "Recognition is already active.");
    }
  } else {
    recognition.stop();
    refs.liveTranscript.textContent = "Voice control disabled.";
    pushFeed("assistant", "Voice Control", "Hands-free recognition disengaged.");
  }
}

async function handleCommand(input, context = { source: "typed", raw: input }) {
  const raw = input.trim();
  if (!raw) {
    return;
  }

  if (context.source === "voice" && !/\bjarvis\b/i.test(raw)) {
    return;
  }

  const normalized = raw
    .replace(/\bjarvis\b[:,]?/gi, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

  state.lastCommand = raw;
  refs.lastCommand.textContent = raw;
  pushFeed("user", "Command", raw);

  if (!normalized) {
    speak("You have my attention.");
    return;
  }

  const handlers = [
    {
      match: /(combat mode|suit up|combat ready|engage combat)/,
      run: () => setMode("combat"),
    },
    {
      match: /(analysis mode|run analysis|scan this|deep scan|focus protocol)/,
      run: () => setMode("analysis"),
    },
    {
      match: /(stealth mode|go quiet|quiet mode)/,
      run: () => setMode("stealth"),
    },
    {
      match: /(advisory mode|normal mode|stand down|reset mode)/,
      run: () => setMode("advisory"),
    },
    {
      match: /(status report|run diagnostics|system check|diagnostics)/,
      run: () => runDiagnostics(),
    },
    {
      match: /(mission summary|compile mission summary)/,
      run: () => compileMissionSummary(),
    },
    {
      match: /(desktop bridge|system overview|bridge status)/,
      run: () => refreshBridgeState(true),
    },
    {
      match: /(fullscreen|full screen)/,
      run: () => toggleFullscreen(),
    },
    {
      match: /(ambient|reactor hum).*(on|enable|start)/,
      run: () => toggleAmbient(true),
    },
    {
      match: /(ambient|reactor hum).*(off|disable|stop)/,
      run: () => toggleAmbient(false),
    },
    {
      match: /(voice replies|spoken replies).*(on|enable)/,
      run: () => {
        state.voiceReplies = true;
        persistSettings();
        updateVoiceUi();
        speak("Spoken responses restored.");
      },
    },
    {
      match: /(voice replies|spoken replies).*(off|disable|mute)/,
      run: () => {
        state.voiceReplies = false;
        persistSettings();
        updateVoiceUi();
        pushFeed("assistant", "Voice Replies", "Spoken responses muted.");
      },
    },
    {
      match: /^note (.+)$/i,
      run: (_, match) => addNote(match[1]),
    },
    {
      match: /(show|read|recall) notes/,
      run: () => recallNotes(),
    },
    {
      match: /clear notes/,
      run: () => clearNotes(),
    },
    {
      match: /set timer for (\d+)\s*(second|seconds|minute|minutes|hour|hours)/,
      run: (_, match) => setTimer(Number(match[1]), match[2]),
    },
    {
      match: /(take screenshot|desktop screenshot|capture screen|screen capture)/,
      run: () => captureDesktopScreenshot(),
    },
    {
      match: /(show processes|list processes|process sweep)/,
      run: () => refreshProcessesView(true),
    },
    {
      match: /(read clipboard|show clipboard|clipboard recall)/,
      run: () => readDesktopClipboard(),
    },
    {
      match: /copy (.+) to clipboard/,
      run: (_, match) => writeTextToDesktopClipboard(match[1]),
    },
    {
      match: /search files for (.+)/,
      run: (_, match) => performDesktopFileSearch(match[1]),
    },
    {
      match: /terminate process (.+)/,
      run: (_, match) => terminateDesktopTarget(match[1]),
    },
    {
      match: /(lock workstation|lock desktop|lock computer)/,
      run: () => lockDesktopNow(),
    },
    {
      match: /(camera on|enable camera|start camera)/,
      run: () => toggleCamera(true),
    },
    {
      match: /(camera off|disable camera|stop camera)/,
      run: () => toggleCamera(false),
    },
    {
      match: /(camera snapshot|capture snapshot|save camera snapshot)/,
      run: () => captureCameraFrame(),
    },
    {
      match: /(?:desktop voice|native voice) say (.+)/,
      run: (_, match) => speakThroughDesktop(match[1]),
    },
    {
      match: /(?:ask ollama|local ai) (.+)/,
      run: (_, match) => queryLocalModel(match[1]),
    },
    {
      match: /search(?: for)? (.+)/,
      run: (_, match) => searchWeb(match[1]),
    },
    {
      match: /open (google|youtube|gmail|calendar|github|spotify|chatgpt)/,
      run: (_, match) => openNamedSite(match[1]),
    },
    {
      match: /(reactor boost|reactor overdrive|overdrive)/,
      run: () => {
        pulseReactor(true);
        pushFeed("assistant", "Reactor", "Temporary overdrive ripple executed.");
        speak("Overdrive pulse complete. Reassuringly dramatic.");
      },
    },
    {
      match: /help|what can you do|capabilities/,
      run: () => listCapabilities(),
    },
  ];

  for (const handler of handlers) {
    const match = normalized.match(handler.match);
    if (match) {
      await handler.run(normalized, match);
      return;
    }
  }

  const createProtocolMatch = normalized.match(
    /create protocol named (.+?) open (https?:\/\/\S+)/
  );
  if (createProtocolMatch) {
    const [, title, url] = createProtocolMatch;
    const protocol = {
      id: crypto.randomUUID(),
      title: toTitleCase(title),
      phrase: title.toLowerCase().trim(),
      url,
      description: `Open ${url}`,
    };
    state.customProtocols.unshift(protocol);
    saveJson(STORAGE_KEYS.protocols, state.customProtocols);
    renderProtocols();
    pushFeed(
      "assistant",
      "Protocol Stored",
      `${protocol.title} is now available by voice or click.`
    );
    speak(`Protocol ${protocol.title} stored.`);
    return;
  }

  const openMatch = normalized.match(/^(?:open|launch)\s+(.+)/);
  if (openMatch) {
    await launchDesktopTarget(openMatch[1], toTitleCase(openMatch[1]));
    return;
  }

  const protocol = findProtocol(normalized);
  if (protocol) {
    await runProtocol(protocol);
    return;
  }

  pushFeed(
    "assistant",
    "Command Unknown",
    "I parsed the request, but it falls outside the currently wired automation routines."
  );
  speak("I do not yet have that routine mapped. Add a protocol or refine the instruction.");
}

function findProtocol(normalizedCommand) {
  const allProtocols = [...builtInProtocols, ...state.customProtocols];
  return allProtocols.find((protocol) =>
    normalizedCommand.includes(protocol.phrase.toLowerCase())
  );
}

async function runProtocol(protocol) {
  if ("handler" in protocol && typeof protocol.handler === "function") {
    await protocol.handler();
    return;
  }

  if ("url" in protocol) {
    openUrl(protocol.url, protocol.title);
  }
}

function runDiagnostics() {
  refreshSystemTelemetry();
  const summary = `Diagnostics complete. Reactor at ${state.reactorLevel} percent. Threat level ${state.threatLevel.toLowerCase()}. Battery ${state.batteryLevel}. Network ${state.connectionType}.`;
  pushFeed("assistant", "Diagnostics", summary);
  speak(summary);
}

function compileMissionSummary() {
  const latestNotes = state.notes.slice(0, 3).map((note) => note.text);
  const summary = [
    `Mode: ${capitalize(state.mode)}`,
    `Reactor: ${state.reactorLevel}%`,
    `Notes stored: ${state.notes.length}`,
    `Custom protocols: ${state.customProtocols.length}`,
    latestNotes.length ? `Recent notes: ${latestNotes.join(" | ")}` : "Recent notes: none",
  ].join(" | ");

  pushFeed("assistant", "Mission Summary", summary);
  speak(`Mission summary compiled. ${summary}`);
}

function addNote(text) {
  const note = {
    id: crypto.randomUUID(),
    text: text.trim(),
    createdAt: new Date().toISOString(),
  };
  state.notes.unshift(note);
  state.notes = state.notes.slice(0, 30);
  saveJson(STORAGE_KEYS.notes, state.notes);
  renderNotes();
  renderTelemetry();
  pushFeed("assistant", "Memory Updated", "Mission note stored in persistent memory.");
  speak("Note stored.");
}

function recallNotes() {
  if (!state.notes.length) {
    pushFeed("assistant", "Memory", "No stored notes are currently available.");
    speak("Memory is presently clear.");
    return;
  }

  const summary = state.notes
    .slice(0, 3)
    .map((note, index) => `${index + 1}. ${note.text}`)
    .join(" ");
  pushFeed("assistant", "Memory Recall", summary);
  speak(`Here are your recent notes. ${summary}`);
}

function clearNotes() {
  state.notes = [];
  saveJson(STORAGE_KEYS.notes, state.notes);
  renderNotes();
  renderTelemetry();
  pushFeed("assistant", "Memory", "Mission notes cleared.");
  speak("Stored notes cleared.");
}

function setTimer(amount, unit) {
  const milliseconds = convertToMilliseconds(amount, unit);
  const label = `${amount} ${unit}`;
  const timerId = window.setTimeout(() => {
    state.timers = state.timers.filter((timer) => timer.id !== timerId);
    renderTelemetry();
    pushFeed("assistant", "Timer Complete", `${label} elapsed.`);
    pulseReactor(true);
    speak(`Timer complete. ${label} elapsed.`);
  }, milliseconds);

  state.timers.push({ id: timerId, label });
  renderTelemetry();
  pushFeed("assistant", "Timer Set", `${label} timer armed.`);
  speak(`${label} timer armed.`);
}

function searchWeb(query) {
  const encoded = encodeURIComponent(query);
  openUrl(`https://www.google.com/search?q=${encoded}`, `Search: ${query}`);
  pushFeed("assistant", "Search", `Executing web search for "${query}".`);
  speak(`Running search for ${query}.`);
}

function openNamedSite(name) {
  const sites = {
    google: "https://www.google.com",
    youtube: "https://www.youtube.com",
    gmail: "https://mail.google.com",
    calendar: "https://calendar.google.com",
    github: "https://github.com",
    spotify: "https://open.spotify.com",
    chatgpt: "https://chat.openai.com",
  };

  const url = sites[name];
  if (!url) {
    return;
  }

  launchDesktopTarget(url, toTitleCase(name));
}

async function launchDesktopTarget(target, label = null) {
  if (state.bridgeOnline) {
    try {
      const { launched } = await launchTarget(target);
      const displayLabel = label || launched?.label || target;
      pushFeed("assistant", "Launch", `${displayLabel} launched through the desktop bridge.`);
      speak(`${displayLabel} launched.`);
      return;
    } catch (error) {
      pushFeed("assistant", "Launch", error.message);
    }
  }

  if (/^https?:\/\//i.test(target)) {
    openUrl(target, label || target);
    return;
  }

  pushFeed("assistant", "Launch", "Desktop bridge offline. Application launch is unavailable.");
}

async function captureDesktopScreenshot() {
  if (!state.bridgeOnline) {
    pushFeed("assistant", "Capture", "Desktop bridge offline. Screenshot routine unavailable.");
    return;
  }

  try {
    const { capture } = await takeScreenshot();
    state.captures.unshift(capture);
    state.captures = state.captures.slice(0, 10);
    renderCaptures();
    renderTelemetry();
    pushFeed("assistant", "Capture", `${capture.name} stored in the archive.`);
    speak("Desktop capture stored.");
  } catch (error) {
    pushFeed("assistant", "Capture", error.message);
  }
}

async function readDesktopClipboard() {
  if (!state.bridgeOnline) {
    pushFeed("assistant", "Clipboard", "Desktop bridge offline. Clipboard unavailable.");
    return;
  }

  try {
    const { text } = await readClipboardText();
    const preview = text?.trim()
      ? text.trim().slice(0, 220)
      : "Clipboard is currently empty.";
    pushFeed("assistant", "Clipboard", preview);
    speak(preview.slice(0, 140));
  } catch (error) {
    pushFeed("assistant", "Clipboard", error.message);
  }
}

async function writeTextToDesktopClipboard(text) {
  if (!state.bridgeOnline) {
    pushFeed("assistant", "Clipboard", "Desktop bridge offline. Clipboard write unavailable.");
    return;
  }

  try {
    await writeClipboardText(text);
    pushFeed("assistant", "Clipboard", "Text written to the desktop clipboard.");
    speak("Clipboard updated.");
  } catch (error) {
    pushFeed("assistant", "Clipboard", error.message);
  }
}

async function performDesktopFileSearch(query, root = "") {
  if (!state.bridgeOnline) {
    pushFeed("assistant", "File Search", "Desktop bridge offline. File search unavailable.");
    return;
  }

  try {
    const { results } = await searchFiles(query, root);
    if (!results.length) {
      pushFeed("assistant", "File Search", `No files matched "${query}".`);
      speak(`No files matched ${query}.`);
      return;
    }

    const summary = results
      .slice(0, 4)
      .map((item) => item.name)
      .join(", ");
    pushFeed("assistant", "File Search", `Found ${results.length} result(s): ${summary}`);
    speak(`Found ${results.length} matching files.`);
  } catch (error) {
    pushFeed("assistant", "File Search", error.message);
  }
}

async function terminateDesktopTarget(target) {
  if (!state.bridgeOnline) {
    pushFeed("assistant", "Process Control", "Desktop bridge offline. Termination routine unavailable.");
    return;
  }

  try {
    await terminateDesktopProcess(target);
    pushFeed("assistant", "Process Control", `${target} terminated.`);
    speak(`${target} terminated.`);
    await refreshProcessesView();
  } catch (error) {
    pushFeed("assistant", "Process Control", error.message);
  }
}

async function lockDesktopNow() {
  if (!state.bridgeOnline) {
    pushFeed("assistant", "Security", "Desktop bridge offline. Workstation lock unavailable.");
    return;
  }

  pushFeed("assistant", "Security", "Locking workstation.");
  speak("Locking workstation.");
  await lockDesktop();
}

async function queryLocalModel(prompt, model = "") {
  try {
    const result = await askOllama(model, prompt);
    if (!result.ok) {
      throw new Error(result.error || "Local model query failed.");
    }
    pushFeed("assistant", `Ollama ${result.model}`, result.response.slice(0, 700));
    speak("Local model response received.");
  } catch (error) {
    pushFeed("assistant", "Local AI", error.message);
  }
}

async function speakThroughDesktop(text) {
  if (!state.bridgeOnline) {
    speak(text);
    return;
  }

  try {
    await speakWithWindows(text);
    pushFeed("assistant", "Desktop Voice", "Windows speech routine executed.");
  } catch (error) {
    pushFeed("assistant", "Desktop Voice", error.message);
  }
}

async function toggleCamera(shouldEnable) {
  if (shouldEnable) {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera APIs are unavailable in this browser.");
      }
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: "user",
        },
      });
      refs.cameraPreview.srcObject = cameraStream;
      refs.cameraPreview.play();
      state.cameraEnabled = true;
      refs.cameraToggle.textContent = "Disable Camera";
      pushFeed("assistant", "Visual Feed", "Camera feed online.");
    } catch (error) {
      pushFeed("assistant", "Visual Feed", `Camera unavailable: ${error.message}`);
    }
    return;
  }

  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
  }
  refs.cameraPreview.srcObject = null;
  state.cameraEnabled = false;
  refs.cameraToggle.textContent = "Enable Camera";
  pushFeed("assistant", "Visual Feed", "Camera feed offline.");
}

async function captureCameraFrame() {
  if (!state.cameraEnabled || !refs.cameraPreview.srcObject) {
    pushFeed("assistant", "Visual Feed", "Camera feed must be enabled before capturing.");
    return;
  }

  const canvas = document.createElement("canvas");
  canvas.width = refs.cameraPreview.videoWidth || 1280;
  canvas.height = refs.cameraPreview.videoHeight || 720;
  const context = canvas.getContext("2d");
  context.drawImage(refs.cameraPreview, 0, 0, canvas.width, canvas.height);

  if (!state.bridgeOnline) {
    window.open(canvas.toDataURL("image/png"), "_blank", "noopener,noreferrer");
    pushFeed("assistant", "Visual Feed", "Camera snapshot opened locally. Bridge unavailable for archival.");
    return;
  }

  try {
    const { capture } = await saveCameraSnapshot(canvas.toDataURL("image/png"));
    state.captures.unshift(capture);
    state.captures = state.captures.slice(0, 10);
    renderCaptures();
    renderTelemetry();
    pushFeed("assistant", "Visual Feed", `${capture.name} archived from the camera feed.`);
    speak("Camera snapshot stored.");
  } catch (error) {
    pushFeed("assistant", "Visual Feed", error.message);
  }
}

function openUrl(url, label) {
  const opened = window.open(url, "_blank", "noopener,noreferrer");
  if (opened) {
    pushFeed("assistant", "Launch", `${label} opened in a new tab.`);
    speak(`${label} opened.`);
  } else {
    pushFeed(
      "assistant",
      "Launch Blocked",
      `The browser prevented opening ${label}. Manual interaction may be required.`
    );
    speak(`The browser blocked ${label}. How protective of it.`);
  }
}

async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      pushFeed("assistant", "Display", "Fullscreen enabled.");
      speak("Fullscreen engaged.");
    } else {
      await document.exitFullscreen();
      pushFeed("assistant", "Display", "Fullscreen disengaged.");
      speak("Returning to standard display framing.");
    }
  } catch {
    pushFeed("assistant", "Display", "Fullscreen request could not be completed.");
  }
}

function toggleAmbient(shouldEnable) {
  if (shouldEnable && ambientNodes) {
    state.ambientEnabled = true;
    updateVoiceUi();
    pushFeed("assistant", "Reactor Audio", "Ambient reactor hum already active.");
    return;
  }

  state.ambientEnabled = shouldEnable;
  updateVoiceUi();

  if (!shouldEnable) {
    if (ambientNodes) {
      ambientNodes.oscillators.forEach((oscillator) => oscillator.stop());
      ambientNodes = null;
    }
    if (audioContext?.state === "running") {
      audioContext.suspend();
    }
    pushFeed("assistant", "Reactor Audio", "Ambient reactor hum muted.");
    return;
  }

  const AudioContextApi = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextApi) {
    pushFeed("assistant", "Reactor Audio", "Web Audio is unavailable in this browser.");
    state.ambientEnabled = false;
    updateVoiceUi();
    return;
  }

  if (!audioContext) {
    audioContext = new AudioContextApi();
  }

  audioContext.resume();

  const gain = audioContext.createGain();
  gain.gain.value = 0.025;
  gain.connect(audioContext.destination);

  const lfo = audioContext.createOscillator();
  const lfoGain = audioContext.createGain();
  lfo.type = "sine";
  lfo.frequency.value = 0.18;
  lfoGain.gain.value = 0.012;
  lfo.connect(lfoGain);
  lfoGain.connect(gain.gain);

  const base = audioContext.createOscillator();
  base.type = "sine";
  base.frequency.value = 55;
  base.connect(gain);

  const shimmer = audioContext.createOscillator();
  shimmer.type = "triangle";
  shimmer.frequency.value = 165;
  shimmer.connect(gain);

  [lfo, base, shimmer].forEach((oscillator) => oscillator.start());
  ambientNodes = { gain, oscillators: [lfo, base, shimmer] };
  pushFeed("assistant", "Reactor Audio", "Ambient reactor hum enabled.");
}

function speak(text) {
  if (!state.voiceReplies || state.mode === "stealth" || !("speechSynthesis" in window)) {
    return;
  }

  const utterance = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis
    .getVoices()
    .filter((voice) => /en-GB|Google UK English/i.test(voice.name) || /en-GB/i.test(voice.lang));
  utterance.voice = voices[0] || null;
  utterance.rate = 0.96;
  utterance.pitch = 0.88;
  utterance.volume = 1;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

function listCapabilities() {
  const message =
    "Current capabilities include local 3D Mark 50 visuals, a revolving suit display, an interactive repulsor arm, mode switching, spoken responses, timers, note capture, mission summaries, desktop screenshots, clipboard control, process sweeps, file search, camera snapshots, local model queries, custom URL protocols, fullscreen control, and reactor ambience.";
  pushFeed("assistant", "Capabilities", message);
  speak(message);
}

function refreshSystemTelemetry() {
  state.connectionType =
    navigator.connection?.effectiveType?.toUpperCase() ||
    (navigator.onLine ? "ONLINE" : "OFFLINE");
  state.memoryLevel =
    navigator.deviceMemory ? `${navigator.deviceMemory} GB est.` : "Navigator limited";

  if (navigator.getBattery && !batteryMonitor) {
    batteryMonitor = navigator.getBattery().then((battery) => {
      const updateBattery = () => {
        const percent = Math.round(battery.level * 100);
        state.batteryLevel = `${percent}%`;
        renderTelemetry();
      };
      updateBattery();
      battery.addEventListener("levelchange", updateBattery);
      return battery;
    });
  }

  renderTelemetry();
}

function persistSettings() {
  state.settings = {
    voiceReplies: state.voiceReplies,
    preferredMode: state.mode,
  };
  saveJson(STORAGE_KEYS.settings, state.settings);
}

function initHelmetMotion() {
  const setTargetFromPointer = (clientX, clientY) => {
    const xRatio = clientX / window.innerWidth - 0.5;
    const yRatio = clientY / window.innerHeight - 0.5;
    helmetTarget.x = -12 + yRatio * 18;
    helmetTarget.y = -18 + xRatio * 30;
  };

  window.addEventListener("pointermove", (event) => {
    setTargetFromPointer(event.clientX, event.clientY);
  });

  const animate = () => {
    const time = performance.now() * 0.00035;
    const idleX = Math.sin(time) * 2.4;
    const idleY = Math.cos(time * 0.92) * 3.6;
    helmetCurrent.x += (helmetTarget.x + idleX - helmetCurrent.x) * 0.06;
    helmetCurrent.y += (helmetTarget.y + idleY - helmetCurrent.y) * 0.06;

    document.documentElement.style.setProperty("--helmet-tilt-x", `${helmetCurrent.x.toFixed(2)}deg`);
    document.documentElement.style.setProperty("--helmet-tilt-y", `${helmetCurrent.y.toFixed(2)}deg`);
    document.documentElement.style.setProperty(
      "--helmet-tilt-x-soft",
      `${(helmetCurrent.x * 0.72).toFixed(2)}deg`
    );
    document.documentElement.style.setProperty(
      "--helmet-tilt-y-soft",
      `${(helmetCurrent.y * 0.72).toFixed(2)}deg`
    );

    animationFrameId = window.requestAnimationFrame(animate);
  };

  animationFrameId = window.requestAnimationFrame(animate);
}

function pulseReactor(strong = false) {
  document.body.classList.add("reactor-overdrive");
  document.documentElement.style.setProperty("--reactor-scale", strong ? "1.07" : "1.03");
  jarvis3D?.pulse();
  window.setTimeout(() => {
    document.body.classList.remove("reactor-overdrive");
    document.documentElement.style.setProperty("--reactor-scale", "1");
  }, strong ? 1600 : 700);
}

function initStarfield(canvas) {
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }

  const particles = [];
  const particleCount = 120;

  const resize = () => {
    canvas.width = window.innerWidth * window.devicePixelRatio;
    canvas.height = window.innerHeight * window.devicePixelRatio;
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    context.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
  };

  const resetParticle = (particle) => {
    particle.x = Math.random() * window.innerWidth;
    particle.y = Math.random() * window.innerHeight;
    particle.size = Math.random() * 1.8 + 0.2;
    particle.speed = Math.random() * 0.35 + 0.08;
    particle.alpha = Math.random() * 0.6 + 0.15;
  };

  for (let index = 0; index < particleCount; index += 1) {
    const particle = {};
    resetParticle(particle);
    particles.push(particle);
  }

  const render = () => {
    context.clearRect(0, 0, window.innerWidth, window.innerHeight);
    const gradient = context.createRadialGradient(
      window.innerWidth / 2,
      window.innerHeight / 2,
      0,
      window.innerWidth / 2,
      window.innerHeight / 2,
      Math.max(window.innerWidth, window.innerHeight) * 0.55
    );
    gradient.addColorStop(0, "rgba(12, 132, 180, 0.12)");
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, window.innerWidth, window.innerHeight);

    particles.forEach((particle) => {
      particle.y += particle.speed;
      if (particle.y > window.innerHeight + 10) {
        resetParticle(particle);
        particle.y = -10;
      }

      context.beginPath();
      context.fillStyle = `rgba(142, 237, 255, ${particle.alpha})`;
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    });

    window.requestAnimationFrame(render);
  };

  resize();
  render();
  window.addEventListener("resize", resize);
}

function startClocks() {
  renderTelemetry();
  window.setInterval(() => {
    renderTelemetry();
  }, 30000);
}

function loadJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    pushFeed("assistant", "Storage", "Persistent storage is unavailable in this session.");
  }
}

function formatTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function capitalize(value) {
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
}

function toTitleCase(value) {
  return value.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function convertToMilliseconds(amount, unit) {
  const lowered = unit.toLowerCase();
  if (lowered.startsWith("hour")) {
    return amount * 60 * 60 * 1000;
  }

  if (lowered.startsWith("minute")) {
    return amount * 60 * 1000;
  }

  return amount * 1000;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

window.addEventListener("beforeunload", () => {
  if (animationFrameId) {
    window.cancelAnimationFrame(animationFrameId);
  }
  if (scrollRaf) {
    window.cancelAnimationFrame(scrollRaf);
  }
  if (bootTimer) {
    window.clearTimeout(bootTimer);
  }
  if (sectionObserver) {
    sectionObserver.disconnect();
  }
  jarvis3D?.dispose();
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
  }
});

window.addEventListener("online", refreshSystemTelemetry);
window.addEventListener("offline", refreshSystemTelemetry);

window.addEventListener("DOMContentLoaded", () => {
  init().catch((error) => {
    console.error("JARVIS bootstrap failed.", error);
    refs.bootOverlay?.classList.add("hidden");
    pushFeed(
      "assistant",
      "Boot Failure",
      "A startup fault interrupted the command core. The interface has been forced online so diagnostics can continue."
    );
  });
});
