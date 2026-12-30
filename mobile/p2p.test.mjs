import test from "node:test";
import assert from "node:assert/strict";
import {
  createPeerIdentity,
  fingerprintPublicJwk,
  formatFingerprint,
  encodeSignalCode,
  decodeSignalCode,
  signChatPayload,
  verifyChatPacket
} from "./p2p.mjs";

function sampleSignal(identity, now = Date.now()) {
  return {
    protocol: "equai-p2p-v1",
    kind: "offer",
    createdAt: now,
    expiresAt: now + 10 * 60 * 1000,
    description: {
      type: "offer",
      sdp: "v=0\r\na=fingerprint:sha-256 AA:BB:CC\r\na=ice-ufrag:demo\r\n"
    },
    identity: { publicKey: identity.publicKey, fingerprint: identity.fingerprint }
  };
}

test("peer identity fingerprint is stable and formatted", async () => {
  const identity = await createPeerIdentity();
  assert.equal(await fingerprintPublicJwk(identity.publicKey), identity.fingerprint);
  assert.match(identity.fingerprint, /^[a-f0-9]{64}$/);
  assert.equal(formatFingerprint(identity.fingerprint).replaceAll(" ", ""), identity.fingerprint.toUpperCase());
});

test("offer code round-trips with bounded, versioned data", async () => {
  const identity = await createPeerIdentity();
  const code = encodeSignalCode(sampleSignal(identity));
  const decoded = decodeSignalCode(code);
  assert.equal(decoded.protocol, "equai-p2p-v1");
  assert.equal(decoded.kind, "offer");
  assert.equal(decoded.identity.fingerprint, identity.fingerprint);
  assert.ok(code.length < 100000);
});

test("invalid and expired invitation codes are rejected", async () => {
  const identity = await createPeerIdentity();
  assert.throws(() => decodeSignalCode("not-a-valid-code"), /codice|invito/i);
  const expired = sampleSignal(identity, Date.now() - 20 * 60 * 1000);
  expired.expiresAt = Date.now() - 10 * 60 * 1000;
  assert.throws(() => encodeSignalCode(expired), /scaduto|data/i);
});

test("message signatures verify and replay is rejected", async () => {
  const alice = await createPeerIdentity();
  const seen = new Set();
  const packet = await signChatPayload(alice, "Ciao dal peer");
  const remoteKey = await crypto.subtle.importKey(
    "jwk",
    { ...alice.publicKey, key_ops: ["verify"], ext: true },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"]
  );
  const verified = await verifyChatPacket(packet, remoteKey, seen);
  assert.equal(verified.text, "Ciao dal peer");
  await assert.rejects(() => verifyChatPacket(packet, remoteKey, seen), /ripetuto/i);
});

test("tampered messages and oversized text are rejected", async () => {
  const alice = await createPeerIdentity();
  const packet = await signChatPayload(alice, "messaggio integro");
  const remoteKey = await crypto.subtle.importKey(
    "jwk",
    { ...alice.publicKey, key_ops: ["verify"], ext: true },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"]
  );
  const tampered = JSON.parse(packet);
  tampered.payload.text = "messaggio alterato";
  await assert.rejects(
    () => verifyChatPacket(JSON.stringify(tampered), remoteKey),
    /firma/i
  );
  await assert.rejects(() => signChatPayload(alice, "x".repeat(4001)), /4.000/i);
});
