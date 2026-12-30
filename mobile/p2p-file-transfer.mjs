const PROTOCOL = "equai-p2p-file-v1";
export const FILE_TRANSFER_LIMITS = Object.freeze({
  maxFileBytes: 10 * 1024 * 1024,
  chunkBytes: 16 * 1024,
  maxChunks: 640
});
const encoder = new TextEncoder();

function bytes(value) {
  if (!(value instanceof Uint8Array)) throw new TypeError("Il contenuto deve essere Uint8Array.");
  return value;
}
function safeName(value) {
  if (typeof value !== "string" || !value.trim() || value.length > 180) {
    throw new TypeError("Nome file non valido.");
  }
  const name = value.trim();
  // Character checks avoid escaping ambiguities in regex literals across tooling.
  for (const character of name) {
    const code = character.codePointAt(0);
    if (character === "/" || character === "\\" || code <= 0x1f || code === 0x7f) {
      throw new TypeError("Nome file non valido.");
    }
  }
  if (name === "." || name === "..") throw new TypeError("Nome file non valido.");
  return name;
}
async function sha256(data, cryptoApi = globalThis.crypto) {
  if (!cryptoApi?.subtle) throw new Error("WebCrypto non è disponibile.");
  const digest = new Uint8Array(await cryptoApi.subtle.digest("SHA-256", data));
  return [...digest].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function assertManifest(manifest) {
  if (!manifest || manifest.protocol !== PROTOCOL || typeof manifest.id !== "string" ||
      !/^[0-9a-f-]{36}$/i.test(manifest.id) || !Number.isSafeInteger(manifest.size) ||
      manifest.size < 0 || manifest.size > FILE_TRANSFER_LIMITS.maxFileBytes ||
      !Number.isInteger(manifest.chunkSize) || manifest.chunkSize !== FILE_TRANSFER_LIMITS.chunkBytes ||
      !Number.isInteger(manifest.chunkCount) || manifest.chunkCount < 1 ||
      manifest.chunkCount > FILE_TRANSFER_LIMITS.maxChunks ||
      manifest.chunkCount !== Math.max(1, Math.ceil(manifest.size / manifest.chunkSize)) ||
      !/^[a-f0-9]{64}$/i.test(manifest.sha256) ||
      !Number.isFinite(manifest.createdAt) || !Number.isFinite(manifest.expiresAt) ||
      manifest.expiresAt <= manifest.createdAt || manifest.expiresAt - manifest.createdAt > 10 * 60 * 1000) {
    throw new TypeError("Manifest di trasferimento non valido.");
  }
  safeName(manifest.name);
  return manifest;
}

/** Creates a bounded manifest; the caller must obtain explicit peer consent before sending. */
export async function createFileTransferManifest(file, { cryptoApi = globalThis.crypto, now = Date.now() } = {}) {
  const data = bytes(file?.data);
  const name = safeName(file?.name);
  if (data.byteLength > FILE_TRANSFER_LIMITS.maxFileBytes) throw new RangeError("File oltre il limite di 10 MiB.");
  const chunkCount = Math.max(1, Math.ceil(data.byteLength / FILE_TRANSFER_LIMITS.chunkBytes));
  return assertManifest({
    protocol: PROTOCOL,
    id: cryptoApi.randomUUID(),
    name,
    size: data.byteLength,
    type: typeof file.type === "string" ? file.type.slice(0, 120) : "application/octet-stream",
    chunkSize: FILE_TRANSFER_LIMITS.chunkBytes,
    chunkCount,
    sha256: await sha256(data, cryptoApi),
    createdAt: now,
    expiresAt: now + 10 * 60 * 1000
  });
}

export async function createFileChunks(manifest, input, cryptoApi = globalThis.crypto) {
  assertManifest(manifest);
  const data = bytes(input);
  if (data.byteLength !== manifest.size || await sha256(data, cryptoApi) !== manifest.sha256) {
    throw new TypeError("Il contenuto non corrisponde al manifest.");
  }
  const chunks = [];
  for (let index = 0; index < manifest.chunkCount; index++) {
    const start = index * manifest.chunkSize;
    const payload = data.slice(start, Math.min(start + manifest.chunkSize, data.byteLength));
    chunks.push({ protocol: PROTOCOL, transferId: manifest.id, index, total: manifest.chunkCount,
      data: payload, sha256: await sha256(payload, cryptoApi) });
  }
  return chunks;
}

/** Reassembles only a complete, ordered, hash-verified transfer in memory. */
export async function assembleFileChunks(manifest, chunks, { cryptoApi = globalThis.crypto, now = Date.now() } = {}) {
  assertManifest(manifest);
  if (manifest.expiresAt <= now) throw new TypeError("Trasferimento scaduto.");
  if (!Array.isArray(chunks) || chunks.length !== manifest.chunkCount) throw new TypeError("Trasferimento incompleto.");
  const parts = [];
  let total = 0;
  for (let index = 0; index < chunks.length; index++) {
    const chunk = chunks[index];
    if (!chunk || chunk.protocol !== PROTOCOL || chunk.transferId !== manifest.id ||
        chunk.index !== index || chunk.total !== manifest.chunkCount || !(chunk.data instanceof Uint8Array) ||
        !/^[a-f0-9]{64}$/i.test(chunk.sha256) || await sha256(chunk.data, cryptoApi) !== chunk.sha256) {
      throw new TypeError("Chunk mancante, duplicato, fuori ordine o alterato.");
    }
    const expected = index === manifest.chunkCount - 1
      ? manifest.size - index * manifest.chunkSize : manifest.chunkSize;
    if (chunk.data.byteLength !== expected) throw new TypeError("Dimensione chunk non valida.");
    total += chunk.data.byteLength;
    if (total > FILE_TRANSFER_LIMITS.maxFileBytes) throw new RangeError("Quota trasferimento superata.");
    parts.push(chunk.data);
  }
  const result = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) { result.set(part, offset); offset += part.byteLength; }
  if (await sha256(result, cryptoApi) !== manifest.sha256) throw new TypeError("Hash finale non corrispondente.");
  return { name: safeName(manifest.name), type: manifest.type, data: result, sha256: manifest.sha256 };
}
