const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

export function resolveApiUrl(path) {
  if (!path) return "";
  if (path.startsWith("data:") || path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  if (API_BASE.startsWith("http")) {
    const origin = API_BASE.replace(/\/api$/, "");
    return path.startsWith("/") ? `${origin}${path}` : `${origin}/${path}`;
  }
  return path.startsWith("/") ? path : `/${path}`;
}

async function parseJsonOrThrow(res) {
  const contentType = res.headers.get("content-type") || "";
  let payload = null;
  if (contentType.includes("application/json")) {
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }
  }
  if (!res.ok) {
    const message = payload?.error || `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  if (!payload || typeof payload !== "object") {
    throw new Error(
      "Backend API unreachable (non-JSON response). Ensure Flask is running or set VITE_API_BASE_URL."
    );
  }
  return payload;
}

export async function checkHealth() {
  const res = await fetch(`${API_BASE}/health`);
  return parseJsonOrThrow(res);
}

export async function analyzeImage(file, elaQuality = 90) {
  const form = new FormData();
  form.append("image", file);
  form.append("ela_quality", String(elaQuality));
  const res = await fetch(`${API_BASE}/analyze`, {
    method: "POST",
    body: form,
  });
  return parseJsonOrThrow(res);
}

/**
 * Upload and analyze an image while reporting genuine XHR upload progress
 * and honest backend processing state (no fabricated intermediate percentages).
 */
export function analyzeImageWithLifecycle(file, elaQuality = 90, onStageChange) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE}/analyze`, true);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onStageChange) {
        const pct = Math.round((evt.loaded / evt.total) * 100);
        onStageChange({ phase: "uploading", uploadPercent: pct });
      }
    };

    xhr.upload.onload = () => {
      if (onStageChange) {
        onStageChange({ phase: "processing", uploadPercent: 100 });
      }
    };

    xhr.onload = () => {
      let payload = null;
      try {
        payload = JSON.parse(xhr.responseText);
      } catch {
        payload = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && payload) {
        if (onStageChange) {
          onStageChange({ phase: "done", uploadPercent: 100 });
        }
        resolve(payload);
      } else {
        reject(new Error(payload?.error || `Analysis failed with status ${xhr.status}`));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error while communicating with forensic API."));
    };

    const form = new FormData();
    form.append("image", file);
    form.append("ela_quality", String(elaQuality));
    xhr.send(form);
  });
}

export async function extractMetadataOnly(file) {
  const form = new FormData();
  form.append("image", file);
  const res = await fetch(`${API_BASE}/metadata`, {
    method: "POST",
    body: form,
  });
  return parseJsonOrThrow(res);
}

export async function runElaOnly(file, quality = 90) {
  const form = new FormData();
  form.append("image", file);
  form.append("quality", String(quality));
  const res = await fetch(`${API_BASE}/ela`, {
    method: "POST",
    body: form,
  });
  return parseJsonOrThrow(res);
}

export async function compareImages(fileA, fileB) {
  const form = new FormData();
  form.append("image_a", fileA);
  form.append("image_b", fileB);
  const res = await fetch(`${API_BASE}/compare`, {
    method: "POST",
    body: form,
  });
  return parseJsonOrThrow(res);
}

export async function fetchHistory(limit = 100) {
  const res = await fetch(`${API_BASE}/history?limit=${limit}`);
  return parseJsonOrThrow(res);
}

export async function fetchAnalysisById(id) {
  const res = await fetch(`${API_BASE}/history/${encodeURIComponent(id)}`);
  return parseJsonOrThrow(res);
}

export async function deleteAnalysis(id) {
  const res = await fetch(`${API_BASE}/history/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  return parseJsonOrThrow(res);
}

export async function fetchSamples() {
  const res = await fetch(`${API_BASE}/samples`);
  return parseJsonOrThrow(res);
}

export function getReportDownloadUrl(id) {
  return `${API_BASE}/report/${encodeURIComponent(id)}`;
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
