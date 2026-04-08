const http = require("http");
const fs = require("fs");
const fsp = require("fs/promises");
const os = require("os");
const path = require("path");
const { URL } = require("url");
const {
  APP_ALIASES,
  captureScreenshot,
  listProcesses,
  lockWorkstation,
  openTarget,
  readClipboard,
  speakNative,
  terminateProcess,
  writeClipboard,
} = require("./windowsAutomation");

const PORT = Number(process.env.PORT || 4317);
const ROOT = __dirname;
const CAPTURE_ROOT = path.join(ROOT, "captures");
const SCREENSHOT_ROOT = path.join(CAPTURE_ROOT, "screenshots");
const CAMERA_ROOT = path.join(CAPTURE_ROOT, "camera");

const CONTENT_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};

ensureDirectories();

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host || `localhost:${PORT}`}`);

    if (url.pathname.startsWith("/api/")) {
      await handleApi(request, response, url);
      return;
    }

    await serveStatic(response, url.pathname);
  } catch (error) {
    sendJson(response, 500, {
      ok: false,
      error: error.message || "Unexpected server error.",
    });
  }
});

server.listen(PORT, () => {
  console.log(`JARVIS desktop bridge online at http://localhost:${PORT}`);
});

async function handleApi(request, response, url) {
  if (request.method === "GET" && url.pathname === "/api/health") {
    sendJson(response, 200, {
      ok: true,
      bridge: "online",
      time: new Date().toISOString(),
    });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/system/overview") {
    sendJson(response, 200, {
      ok: true,
      overview: await getSystemOverview(),
    });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/processes") {
    const limit = Number(url.searchParams.get("limit") || 12);
    sendJson(response, 200, {
      ok: true,
      processes: await listProcesses(limit),
    });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/captures") {
    const limit = Number(url.searchParams.get("limit") || 12);
    sendJson(response, 200, {
      ok: true,
      captures: await listCaptures(limit),
    });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/apps") {
    sendJson(response, 200, {
      ok: true,
      apps: Object.entries(APP_ALIASES).map(([key, value]) => ({
        id: key,
        ...value,
      })),
    });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/ollama/status") {
    sendJson(response, 200, await getOllamaStatus());
    return;
  }

  const body = await parseJsonBody(request);

  if (request.method === "POST" && url.pathname === "/api/open") {
    const launched = await openTarget(body.target || "");
    sendJson(response, 200, { ok: true, launched });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/clipboard/read") {
    sendJson(response, 200, { ok: true, ...(await readClipboard()) });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/clipboard/write") {
    sendJson(response, 200, { ok: true, ...(await writeClipboard(body.text || "")) });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/screenshot") {
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const filename = `screenshot-${timestamp}.png`;
    const saved = await captureScreenshot(path.join(SCREENSHOT_ROOT, filename));
    sendJson(response, 200, {
      ok: true,
      capture: toCaptureRecord(saved.path, "screenshot"),
    });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/camera/snapshot") {
    const saved = await saveCameraSnapshot(body.imageDataUrl || "");
    sendJson(response, 200, {
      ok: true,
      capture: saved,
    });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/files/search") {
    const query = String(body.query || "").trim();
    const root = String(body.root || ROOT).trim();
    sendJson(response, 200, {
      ok: true,
      results: await searchFiles(query, root),
    });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/processes/terminate") {
    sendJson(response, 200, {
      ok: true,
      ...(await terminateProcess(body.target || body.pid || body.name || "")),
    });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/system/lock") {
    sendJson(response, 200, {
      ok: true,
      ...(await lockWorkstation()),
    });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/tts") {
    sendJson(response, 200, {
      ok: true,
      ...(await speakNative(String(body.text || "").slice(0, 500))),
    });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/ollama/chat") {
    const result = await askOllama(body.model, body.prompt);
    sendJson(response, 200, result);
    return;
  }

  sendJson(response, 404, {
    ok: false,
    error: "Route not found.",
  });
}

async function serveStatic(response, rawPathname) {
  const pathname = rawPathname === "/" ? "/index.html" : rawPathname;
  const decoded = decodeURIComponent(pathname);
  const candidate = path.normalize(path.join(ROOT, decoded));

  if (!candidate.startsWith(ROOT)) {
    sendJson(response, 403, {
      ok: false,
      error: "Forbidden path.",
    });
    return;
  }

  let stat;
  try {
    stat = await fsp.stat(candidate);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found.");
    return;
  }

  const finalPath = stat.isDirectory() ? path.join(candidate, "index.html") : candidate;
  const ext = path.extname(finalPath).toLowerCase();
  const type = CONTENT_TYPES[ext] || "application/octet-stream";
  response.writeHead(200, { "Content-Type": type });
  fs.createReadStream(finalPath).pipe(response);
}

async function parseJsonBody(request) {
  if (request.method === "GET" || request.method === "HEAD") {
    return {};
  }

  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }

  if (!chunks.length) {
    return {};
  }

  const raw = Buffer.concat(chunks).toString("utf8").trim();
  return raw ? JSON.parse(raw) : {};
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(payload));
}

function ensureDirectories() {
  fs.mkdirSync(SCREENSHOT_ROOT, { recursive: true });
  fs.mkdirSync(CAMERA_ROOT, { recursive: true });
}

async function getSystemOverview() {
  const interfaces = os.networkInterfaces();
  const localIps = [];

  Object.values(interfaces).forEach((group) => {
    (group || []).forEach((entry) => {
      if (entry.family === "IPv4" && !entry.internal) {
        localIps.push(entry.address);
      }
    });
  });

  const captures = await listCaptures(6);

  return {
    hostname: os.hostname(),
    platform: `${os.platform()} ${os.release()}`,
    arch: os.arch(),
    uptimeMinutes: Math.round(os.uptime() / 60),
    totalMemoryGB: roundNumber(os.totalmem() / 1024 / 1024 / 1024),
    freeMemoryGB: roundNumber(os.freemem() / 1024 / 1024 / 1024),
    cpuModel: os.cpus()[0]?.model || "Unknown",
    cpuCores: os.cpus().length,
    user: os.userInfo().username,
    ips: localIps,
    captureCount: captures.length,
    cwd: ROOT,
  };
}

async function listCaptures(limit = 12) {
  const screenshotFiles = await listFilesInDirectory(SCREENSHOT_ROOT, "screenshot");
  const cameraFiles = await listFilesInDirectory(CAMERA_ROOT, "camera");

  return [...screenshotFiles, ...cameraFiles]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, Math.max(1, Math.min(50, limit)));
}

async function listFilesInDirectory(directory, kind) {
  const entries = await fsp.readdir(directory, { withFileTypes: true });
  const records = await Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const absolutePath = path.join(directory, entry.name);
        const stat = await fsp.stat(absolutePath);
        return toCaptureRecord(absolutePath, kind, stat.birthtime.toISOString());
      })
  );
  return records;
}

function toCaptureRecord(absolutePath, kind, createdAt = new Date().toISOString()) {
  const relative = path.relative(ROOT, absolutePath).replaceAll("\\", "/");
  return {
    kind,
    name: path.basename(absolutePath),
    path: absolutePath,
    url: `/${relative}`,
    createdAt,
  };
}

async function saveCameraSnapshot(imageDataUrl) {
  const match = String(imageDataUrl || "").match(/^data:image\/png;base64,(.+)$/);
  if (!match) {
    throw new Error("Camera snapshot did not contain a valid PNG payload.");
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const absolutePath = path.join(CAMERA_ROOT, `camera-${timestamp}.png`);
  await fsp.writeFile(absolutePath, Buffer.from(match[1], "base64"));
  return toCaptureRecord(absolutePath, "camera");
}

async function searchFiles(query, rootDirectory) {
  if (!query) {
    return [];
  }

  const resolvedRoot = path.resolve(rootDirectory || ROOT);
  const results = [];
  const queue = [resolvedRoot];
  const maxResults = 40;
  const maxDirectories = 1500;
  let visitedDirectories = 0;

  while (queue.length && results.length < maxResults && visitedDirectories < maxDirectories) {
    const currentDirectory = queue.shift();
    visitedDirectories += 1;

    let entries = [];
    try {
      entries = await fsp.readdir(currentDirectory, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (entry.name.startsWith(".") || entry.name === "node_modules") {
        continue;
      }

      const absolutePath = path.join(currentDirectory, entry.name);

      if (entry.isDirectory()) {
        queue.push(absolutePath);
        continue;
      }

      if (entry.name.toLowerCase().includes(query.toLowerCase())) {
        results.push({
          name: entry.name,
          path: absolutePath,
        });
      }

      if (results.length >= maxResults) {
        break;
      }
    }
  }

  return results;
}

async function getOllamaStatus() {
  try {
    const response = await fetch("http://127.0.0.1:11434/api/tags", {
      method: "GET",
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      throw new Error(`Ollama returned ${response.status}`);
    }

    const data = await response.json();
    return {
      ok: true,
      available: true,
      models: (data.models || []).map((model) => model.name),
    };
  } catch {
    return {
      ok: true,
      available: false,
      models: [],
    };
  }
}

async function askOllama(model, prompt) {
  const chosenModel = String(model || "").trim() || "llama3.2";
  const requestPrompt = String(prompt || "").trim();

  if (!requestPrompt) {
    return {
      ok: false,
      error: "Prompt required.",
    };
  }

  try {
    const response = await fetch("http://127.0.0.1:11434/api/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: chosenModel,
        prompt: requestPrompt,
        stream: false,
      }),
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `Ollama request failed with ${response.status}.`,
      };
    }

    const data = await response.json();
    return {
      ok: true,
      response: data.response || "",
      model: chosenModel,
    };
  } catch {
    return {
      ok: false,
      error: "Local Ollama runtime is unavailable.",
    };
  }
}

function roundNumber(value) {
  return Math.round(value * 10) / 10;
}
