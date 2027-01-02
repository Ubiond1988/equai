import test from "node:test";
import assert from "node:assert/strict";
import { createFileTransferManifest, createFileChunks, assembleFileChunks, FILE_TRANSFER_LIMITS } from "./p2p-file-transfer.mjs";

const sample = (size = FILE_TRANSFER_LIMITS.chunkBytes * 2 + 17) =>
  Uint8Array.from({ length: size }, (_, i) => (i * 31) % 256);

test("manifest, chunking and reassembly preserve bytes and verify end-to-end hash", async () => {
  const data = sample();
  const manifest = await createFileTransferManifest({ name: "foto.bin", type: "application/octet-stream", data });
  const chunks = await createFileChunks(manifest, data);
  const result = await assembleFileChunks(manifest, chunks);
  assert.equal(result.name, "foto.bin");
  assert.deepEqual(result.data, data);
  assert.equal(result.sha256, manifest.sha256);
});

test("rejects unsafe names, oversized files and mismatched source data", async () => {
  await assert.rejects(() => createFileTransferManifest({ name: "../segreto", data: sample(2) }), /Nome file/);
  await assert.rejects(() => createFileTransferManifest({ name: "huge.bin", data: sample(FILE_TRANSFER_LIMITS.maxFileBytes + 1) }), /10 MiB/);
  const manifest = await createFileTransferManifest({ name: "ok.bin", data: sample(10) });
  await assert.rejects(() => createFileChunks(manifest, sample(11)), /manifest/);
});

test("rejects missing, reordered, duplicated and tampered chunks", async () => {
  const data = sample();
  const manifest = await createFileTransferManifest({ name: "test.bin", data });
  const chunks = await createFileChunks(manifest, data);
  await assert.rejects(() => assembleFileChunks(manifest, chunks.slice(1)), /incompleto/);
  const reordered = [...chunks]; [reordered[0], reordered[1]] = [reordered[1], reordered[0]];
  await assert.rejects(() => assembleFileChunks(manifest, reordered), /alterato|fuori ordine/);
  const tampered = chunks.map((chunk) => ({ ...chunk, data: chunk.data.slice() }));
  tampered[0].data[0] ^= 0xff;
  await assert.rejects(() => assembleFileChunks(manifest, tampered), /alterato/);
});

test("rejects expired transfers and path traversal in received metadata", async () => {
  const data = sample(3);
  const manifest = await createFileTransferManifest({ name: "ok.bin", data }, { now: 1000 });
  const chunks = await createFileChunks(manifest, data);
  await assert.rejects(() => assembleFileChunks(manifest, chunks, { now: manifest.expiresAt }), /scaduto/);
  const unsafe = { ...manifest, name: "../../x" };
  await assert.rejects(() => assembleFileChunks(unsafe, chunks), /Nome file/);
});

test("accepts ordinary filenames and rejects separators and control characters", async () => {
  for (const name of ["foto.bin", "immagine-01.jpg", "report 2026.pdf", "a_b-c.txt"]) {
    const manifest = await createFileTransferManifest({ name, data: sample(1) });
    assert.equal(manifest.name, name);
  }
  for (const name of ["../segreto", "folder\\\\file.txt", "bad\\nname.txt", "bad\\u0000name"]) {
    await assert.rejects(() => createFileTransferManifest({ name, data: sample(1) }), /Nome file/);
  }
});
