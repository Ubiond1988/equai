import test from "node:test";
import assert from "node:assert/strict";
import {
  createPeerIdentity,
  fingerprintPublicJwk,
  formatFingerprint,
  encodeSignalCode,
  decodeSignalCode,
  signSignal,
  verifySignalIdentity,
  signChatPayload,
  verifyChatPacket,
  waitForIceGathering,
  recordInboundMessage,
  capRecentMessageIds
} from "./p2p.mjs";

async function sampleSignal(identity, now = Date.now()) {
  return signSignal({
    protocol: "equai-p2p-v2",
    kind: "offer",
    createdAt: now,
    expiresAt: now + 10 * 60 * 1000,
    description: {
      type: "offer",
      sdp: [
        "v=0",
        "a=fingerprint:sha-256 AA:BB:CC",
        "a=ice-ufrag:demo",
        "a=candidate:1 1 UDP 2122252543 192.0.2.10 54321 typ host",
        ""
      ].join("\r\n")
    }
  }, identity);
}

async function importVerifyKey(identity) {
  return crypto.subtle.importKey(
    "jwk",
    { ...identity.publicKey, key_ops: ["verify"], ext: true },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"]
  );
}

test("peer identity fingerprint is stable and formatted", async () => {
  const identity = await createPeerIdentity();
  assert.equal(identity.privateKey.extractable, false, "private P2P signing key must not be exportable");
  assert.equal(await fingerprintPublicJwk(identity.publicKey), identity.fingerprint);
  assert.match(identity.fingerprint, /^[a-f0-9]{64}$/);
  assert.equal(formatFingerprint(identity.fingerprint).replaceAll(" ", ""), identity.fingerprint.toUpperCase());
});

test("signed offer code round-trips and validates the sender", async () => {
  const identity = await createPeerIdentity();
  const code = encodeSignalCode(await sampleSignal(identity));
  const decoded = decodeSignalCode(code);
  assert.equal(decoded.protocol, "equai-p2p-v2");
  assert.equal(decoded.kind, "offer");
  assert.equal(decoded.identity.fingerprint, identity.fingerprint);
  assert.ok(code.length < 100000);
  const verified = await verifySignalIdentity(decoded);
  assert.equal(verified.fingerprint, identity.fingerprint);
});

test("rejects malformed, expired and candidate-free invitation codes", async () => {
  const identity = await createPeerIdentity();
  assert.throws(() => decodeSignalCode("not-a-valid-code"), /codice|invito/i);
  const expired = await sampleSignal(identity, Date.now() - 20 * 60 * 1000);
  expired.expiresAt = Date.now() - 10 * 60 * 1000;
  assert.throws(() => encodeSignalCode(expired), /scaduto|data/i);

  const noCandidate = await sampleSignal(identity);
  noCandidate.description.sdp = noCandidate.description.sdp
    .split("\r\n")
    .filter((line) => !line.startsWith("a=candidate:"))
    .join("\r\n");
  assert.throws(() => encodeSignalCode(noCandidate), /candidati ICE/i);
});

test("signaling signature binds the identity, offer/answer metadata and complete SDP", async () => {
  const alice = await createPeerIdentity();
  const bob = await createPeerIdentity();
  const original = await sampleSignal(alice);

  const changedSdp = {
    ...original,
    description: {
      ...original.description,
      sdp: original.description.sdp.replace("192.0.2.10", "198.51.100.20")
    }
  };
  await assert.rejects(() => verifySignalIdentity(changedSdp), /firma.*alterat/i);

  const substitutedIdentity = {
    ...original,
    identity: { publicKey: bob.publicKey, fingerprint: bob.fingerprint }
  };
  await assert.rejects(() => verifySignalIdentity(substitutedIdentity), /firma.*alterat/i);

  const changedExpiry = { ...original, expiresAt: original.expiresAt - 1000 };
  await assert.rejects(() => verifySignalIdentity(changedExpiry), /firma.*alterat/i);
});

test("ICE gathering waits for completion and never silently accepts a timeout", async () => {
  const completingPeer = new EventTarget();
  completingPeer.iceGatheringState = "gathering";
  const pending = waitForIceGathering(completingPeer, 500);
  setTimeout(() => {
    completingPeer.iceGatheringState = "complete";
    completingPeer.dispatchEvent(new Event("icegatheringstatechange"));
  }, 10);
  assert.equal(await pending, true);

  const stalledPeer = new EventTarget();
  stalledPeer.iceGatheringState = "gathering";
  await assert.rejects(() => waitForIceGathering(stalledPeer, 15), /timeout.*ICE|ICE.*timeout/i);
  const completePeer = { iceGatheringState: "complete" };
  assert.equal(await waitForIceGathering(completePeer), true);
});

test("P2P inbound traffic is rate-limited with a rolling one-minute window", () => {
  const times = [];
  for (let index = 0; index < 60; index++) {
    assert.equal(recordInboundMessage(times, index * 10), true);
  }
  assert.equal(recordInboundMessage(times, 600), false);
  assert.equal(times.length, 60);
  // The oldest timestamp expires after 60 seconds; one slot becomes available.
  assert.equal(recordInboundMessage(times, 60_000), true);
  assert.equal(times.length, 60);
});

test("P2P anti-replay cache keeps only the newest bounded IDs", () => {
  const seen = new Set(["id-1", "id-2", "id-3", "id-4"]);
  assert.equal(capRecentMessageIds(seen, 3), seen);
  assert.deepEqual([...seen], ["id-2", "id-3", "id-4"]);
});

test("message signatures verify, bind to the sender and reject replay", async () => {
  const alice = await createPeerIdentity();
  const bob = await createPeerIdentity();
  const seen = new Set();
  const packet = await signChatPayload(alice, "Ciao dal peer");
  const aliceKey = await importVerifyKey(alice);
  const bobKey = await importVerifyKey(bob);

  const verified = await verifyChatPacket(packet, aliceKey, seen);
  assert.equal(verified.text, "Ciao dal peer");
  await assert.rejects(() => verifyChatPacket(packet, aliceKey, seen), /ripetuto/i);
  await assert.rejects(() => verifyChatPacket(packet, bobKey), /firma/i);
  await assert.rejects(
    () => verifyChatPacket(packet, aliceKey, new Set(), crypto, Date.now() + 6 * 60 * 1000),
    /scaduto/i
  );
});

test("tampered messages, invalid signatures and oversized text are rejected", async () => {
  const alice = await createPeerIdentity();
  const aliceKey = await importVerifyKey(alice);
  const packet = await signChatPayload(alice, "messaggio integro");
  const tampered = JSON.parse(packet);
  tampered.payload.text = "messaggio alterato";
  await assert.rejects(
    () => verifyChatPacket(JSON.stringify(tampered), aliceKey),
    /firma/i
  );
  const invalidSignature = JSON.parse(packet);
  invalidSignature.signature = "!";
  await assert.rejects(
    () => verifyChatPacket(JSON.stringify(invalidSignature), aliceKey)
  );
  await assert.rejects(() => signChatPayload(alice, "x".repeat(4001)), /4.000/i);
  await assert.rejects(() => signChatPayload(alice, "界".repeat(4000)), /troppo grande/i);
});
