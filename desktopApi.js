async function apiFetch(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.ok === false) {
    throw new Error(data.error || `Request failed with ${response.status}.`);
  }

  return data;
}

export function getBridgeHealth() {
  return apiFetch("/api/health");
}

export function getSystemOverview() {
  return apiFetch("/api/system/overview");
}

export function getProcesses(limit = 12) {
  return apiFetch(`/api/processes?limit=${limit}`);
}

export function getCaptures(limit = 12) {
  return apiFetch(`/api/captures?limit=${limit}`);
}

export function getAppAliases() {
  return apiFetch("/api/apps");
}

export function launchTarget(target) {
  return apiFetch("/api/open", {
    method: "POST",
    body: JSON.stringify({ target }),
  });
}

export function readClipboardText() {
  return apiFetch("/api/clipboard/read", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function writeClipboardText(text) {
  return apiFetch("/api/clipboard/write", {
    method: "POST",
    body: JSON.stringify({ text }),
  });
}

export function takeScreenshot() {
  return apiFetch("/api/screenshot", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function searchFiles(query, root) {
  return apiFetch("/api/files/search", {
    method: "POST",
    body: JSON.stringify({ query, root }),
  });
}

export function terminateDesktopProcess(target) {
  return apiFetch("/api/processes/terminate", {
    method: "POST",
    body: JSON.stringify({ target }),
  });
}

export function lockDesktop() {
  return apiFetch("/api/system/lock", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function speakWithWindows(text) {
  return apiFetch("/api/tts", {
    method: "POST",
    body: JSON.stringify({ text }),
  });
}

export function saveCameraSnapshot(imageDataUrl) {
  return apiFetch("/api/camera/snapshot", {
    method: "POST",
    body: JSON.stringify({ imageDataUrl }),
  });
}

export function getOllamaStatus() {
  return apiFetch("/api/ollama/status");
}

export function askOllama(model, prompt) {
  return apiFetch("/api/ollama/chat", {
    method: "POST",
    body: JSON.stringify({ model, prompt }),
  });
}
