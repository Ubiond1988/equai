const OWNER = "Ubiond1988";
const REPOSITORY = "equai";
const API = "https://api.github.com";
const MAX_BODY_BYTES = 100_000;
const MAX_FILES = 8;
const MAX_FILE_BYTES = 20_000;
const ALLOWED_PATH_PREFIXES = ["mobile/", "docs/", "cloudflare/"];

function json(data, status = 200, origin = "") {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "vary": "Origin"
  };
  if (origin) {
    headers["access-control-allow-origin"] = origin;
    headers["access-control-allow-headers"] = "Authorization, Content-Type";
    headers["access-control-allow-methods"] = "GET, POST, OPTIONS";
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function base64url(value) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function derLength(length) {
  if (length < 128) return Uint8Array.of(length);
  const bytes = [];
  let value = length;
  while (value > 0) { bytes.unshift(value & 255); value >>>= 8; }
  return Uint8Array.of(0x80 | bytes.length, ...bytes);
}

function pemBytes(pem) {
  const text = String(pem || "");
  const isPkcs1 = text.includes("BEGIN RSA PRIVATE KEY");
  const body = text.replace(/-----BEGIN (?:RSA )?PRIVATE KEY-----|-----END (?:RSA )?PRIVATE KEY-----|\s/g, "");
  if (!body) throw new Error("missing_app_private_key");
  const binary = atob(body);
  const raw = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  if (!isPkcs1) return raw;

  // GitHub downloads PKCS#1 RSA keys. WebCrypto expects PKCS#8, so wrap
  // the RSA private-key sequence in a PrivateKeyInfo structure.
  const algorithm = Uint8Array.from([0x30,0x0d,0x06,0x09,0x2a,0x86,0x48,0x86,0xf7,0x0d,0x01,0x01,0x01,0x05,0x00]);
  const version = Uint8Array.from([0x02,0x01,0x00]);
  const octetLength = derLength(raw.length);
  const octetHeader = Uint8Array.from([0x04, ...octetLength]);
  const inner = new Uint8Array(version.length + algorithm.length + octetHeader.length + raw.length);
  inner.set(version, 0);
  inner.set(algorithm, version.length);
  inner.set(octetHeader, version.length + algorithm.length);
  inner.set(raw, version.length + algorithm.length + octetHeader.length);
  const sequenceLength = derLength(inner.length);
  const result = new Uint8Array(1 + sequenceLength.length + inner.length);
  result[0] = 0x30;
  result.set(sequenceLength, 1);
  result.set(inner, 1 + sequenceLength.length);
  return result;
}

async function createAppJwt(env) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64url(JSON.stringify({ iat: now - 60, exp: now + 540, iss: String(env.GITHUB_APP_ID) }));
  const unsigned = header + "." + payload;
  const key = await crypto.subtle.importKey(
    "pkcs8", pemBytes(env.GITHUB_APP_PRIVATE_KEY),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));
  return unsigned + "." + base64url(new Uint8Array(signature));
}

async function githubRequest(path, token, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {})
    },
    signal: AbortSignal.timeout(15000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error("github_api_error");
    error.status = response.status;
    error.code = data?.errors?.[0]?.code || data?.message || "github_api_error";
    throw error;
  }
  return data;
}

async function installationToken(env) {
  const jwt = await createAppJwt(env);
  const result = await githubRequest(
    "/app/installations/" + encodeURIComponent(env.GITHUB_APP_INSTALLATION_ID) + "/access_tokens",
    jwt,
    { method: "POST" }
  );
  if (!result.token) throw new Error("installation_token_unavailable");
  return result.token;
}

function validPath(path) {
  return typeof path === "string" &&
    ALLOWED_PATH_PREFIXES.some((prefix) => path.startsWith(prefix)) &&
    !path.includes("..") && !path.startsWith("/") &&
    !/(^|\/)(\.env|secrets?\.|.*\.(pem|key))$/i.test(path) &&
    !path.startsWith(".github/");
}

async function readBody(request) {
  const length = Number(request.headers.get("Content-Length") || 0);
  if (length > MAX_BODY_BYTES) throw new Error("payload_too_large");
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) throw new Error("payload_too_large");
  return JSON.parse(text);
}

function constantTimeEqual(a, b) {
  const left = new TextEncoder().encode(String(a));
  const right = new TextEncoder().encode(String(b));
  let diff = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) diff |= (left[i] || 0) ^ (right[i] || 0);
  return diff === 0;
}

function validatePayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return "invalid_payload";
  if (typeof payload.title !== "string" || payload.title.trim().length < 8 || payload.title.length > 120) return "invalid_title";
  if (typeof payload.body !== "string" || payload.body.length > 5000) return "invalid_body";
  if (!Array.isArray(payload.changes) || payload.changes.length < 1 || payload.changes.length > MAX_FILES) return "invalid_changes";
  let total = 0;
  const seen = new Set();
  for (const change of payload.changes) {
    if (!change || !validPath(change.path) || typeof change.content !== "string" || !change.content.length) return "invalid_file_change";
    if (seen.has(change.path)) return "duplicate_file_path";
    seen.add(change.path);
    const size = new TextEncoder().encode(change.content).byteLength;
    if (size > MAX_FILE_BYTES) return "file_too_large";
    total += size;
  }
  return total <= 75_000 ? "" : "changes_too_large";
}

const pmRequests = new Map();

function projectManagerRateLimited(ip) {
  const now = Date.now();
  const recent = (pmRequests.get(ip) || []).filter((time) => now - time < 60_000);
  if (recent.length >= 5) { pmRequests.set(ip, recent); return true; }
  recent.push(now);
  pmRequests.set(ip, recent);
  if (pmRequests.size > 1000) {
    for (const [key, values] of pmRequests) {
      if (!values.length || now - values[values.length - 1] >= 60_000) pmRequests.delete(key);
    }
  }
  return false;
}

export async function handleProjectManagerRequest(request, env, origin = "") {
  const url = new URL(request.url);
  if (url.pathname !== "/v1/project-manager/draft-pr") return null;
  if (request.method !== "POST") return json({ error: { code: "method_not_allowed" } }, 405, origin);
  const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
  if (projectManagerRateLimited(clientIp)) {
    return json({ error: { code: "rate_limited", message: "Troppe richieste Project Manager. Riprova tra un minuto." } }, 429, origin);
  }

  // The write API stays disabled until all server-side secrets are configured.
  if (!env.EQUAAI_PM_TOKEN || String(env.EQUAAI_PM_TOKEN).length < 32 ||
      !env.GITHUB_APP_ID || !env.GITHUB_APP_INSTALLATION_ID || !env.GITHUB_APP_PRIVATE_KEY) {
    return json({
      error: {
        code: "project_manager_not_configured",
        message: "Project Manager scrittura non configurato. Servono i secret server-side della GitHub App e il token PM."
      }
    }, 503, origin);
  }

  const authorization = request.headers.get("Authorization") || "";
  const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!constantTimeEqual(supplied, env.EQUAAI_PM_TOKEN)) {
    return json({ error: { code: "unauthorized", message: "Autorizzazione Project Manager non valida." } }, 401, origin);
  }

  let payload;
  try {
    payload = await readBody(request);
  } catch (error) {
    const tooLarge = error?.message === "payload_too_large";
    return json({ error: { code: tooLarge ? "payload_too_large" : "invalid_json" } }, tooLarge ? 413 : 400, origin);
  }
  const validationError = validatePayload(payload);
  if (validationError) return json({ error: { code: validationError } }, 400, origin);

  try {
    const token = await installationToken(env);
    const ref = await githubRequest("/repos/" + OWNER + "/" + REPOSITORY + "/git/ref/heads/main", token);
    const baseSha = ref.object?.sha;
    if (!baseSha) throw new Error("base_branch_unavailable");
    const baseCommit = await githubRequest("/repos/" + OWNER + "/" + REPOSITORY + "/git/commits/" + baseSha, token);

    const blobs = await Promise.all(payload.changes.map((change) =>
      githubRequest("/repos/" + OWNER + "/" + REPOSITORY + "/git/blobs", token, {
        method: "POST",
        body: JSON.stringify({ content: change.content, encoding: "utf-8" })
      })
    ));
    const tree = await githubRequest("/repos/" + OWNER + "/" + REPOSITORY + "/git/trees", token, {
      method: "POST",
      body: JSON.stringify({
        base_tree: baseCommit.tree.sha,
        tree: payload.changes.map((change, index) => ({
          path: change.path, mode: "100644", type: "blob", sha: blobs[index].sha
        }))
      })
    });
    const commit = await githubRequest("/repos/" + OWNER + "/" + REPOSITORY + "/git/commits", token, {
      method: "POST",
      body: JSON.stringify({
        message: "feat(project-manager): " + payload.title.trim(),
        tree: tree.sha,
        parents: [baseSha]
      })
    });
    const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15);
    const branch = "pm/" + stamp + "-" + crypto.randomUUID().slice(0, 8);
    await githubRequest("/repos/" + OWNER + "/" + REPOSITORY + "/git/refs", token, {
      method: "POST",
      body: JSON.stringify({ ref: "refs/heads/" + branch, sha: commit.sha })
    });
    const pr = await githubRequest("/repos/" + OWNER + "/" + REPOSITORY + "/pulls", token, {
      method: "POST",
      body: JSON.stringify({
        title: payload.title.trim(),
        body: payload.body + "\n\n---\n**EquaAI Project Manager**: PR creata su branch isolato. Nessun merge o deploy automatico.",
        head: branch,
        base: "main",
        draft: true
      })
    });
    return json({
      ok: true,
      branch,
      commit: commit.sha,
      pull_request: { number: pr.number, url: pr.html_url, title: pr.title, draft: pr.draft },
      changed_files: payload.changes.map((change) => change.path),
      approval_required: true,
      merged: false,
      deployed: false
    }, 201, origin);
  } catch (error) {
    const status = error?.status === 401 || error?.status === 403 ? 502 : 502;
    return json({
      error: {
        code: "project_manager_github_write_failed",
        message: "Non è stato possibile preparare la PR. Verifica permessi e installazione della GitHub App.",
        upstream_status: Number.isInteger(error?.status) ? error.status : undefined
      }
    }, status, origin);
  }
}
