import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  getActivity,
  getActivityCategories,
  getActivityAvailabilityLabel,
  getActivityIntegrationLabel,
  listActivities,
  resolveActivity,
  selectExecutionRoute
} from "./activity-registry.mjs";

const ids = items => items.map(item => item.id);

test("activity registry has unique stable IDs and valid categories", () => {
  const activities = listActivities({ platform: "" });
  assert.equal(new Set(ids(activities)).size, activities.length);
  const categories = new Set(getActivityCategories().map(item => item.id));
  for (const activity of activities) {
    assert.ok(categories.has(activity.category), activity.id);
    assert.ok(activity.title.length > 0);
    assert.ok(activity.description.length > 0);
    assert.ok(activity.platforms.length > 0);
  }
});

test("catalog distinguishes built-in functions from external handoffs and planned work", () => {
  assert.equal(getActivity("documents.open-pdf").integration, "built-in");
  assert.equal(getActivity("media.external-tools").integration, "external-handoff");
  assert.equal(getActivity("automation.workflows").availability, "planned");
  assert.match(getActivityIntegrationLabel("external-handoff"), /esterno/);
  assert.match(getActivityAvailabilityLabel("planned"), /sviluppo/i);
});

test("catalog filters by supported platform", () => {
  assert.ok(listActivities({ platform: "android" }).length > 0);
  assert.equal(listActivities({ platform: "ios" }).length, 2);
  assert.equal(listActivities({ platform: "unknown-os" }).length, 0);
});

test("catalog filters by category, status and case-insensitive query", () => {
  assert.deepEqual(ids(listActivities({ platform: "", category: "create" })), [
    "media.external-tools", "create.documents"
  ]);
  assert.deepEqual(ids(listActivities({ platform: "", availability: "needs-configuration" })), [
    "development.projects"
  ]);
  assert.deepEqual(ids(listActivities({ platform: "", query: "PDF" })), [
    "documents.open-pdf"
  ]);
});

test("planned activities can be hidden without hiding available tools", () => {
  const all = listActivities({ platform: "", includePlanned: true });
  const current = listActivities({ platform: "", includePlanned: false });
  assert.ok(all.length > current.length);
  assert.ok(!ids(current).includes("automation.workflows"));
  assert.ok(ids(current).includes("documents.open-pdf"));
});

test("unknown activity is rejected explicitly", () => {
  assert.equal(getActivity("missing.activity"), null);
  assert.equal(resolveActivity("missing.activity").status, "unknown");
});

test("platform mismatch prevents activity launch", () => {
  assert.equal(resolveActivity("documents.open-pdf", { platform: "ios" }).status, "unsupported");
});

test("planned activity never resolves as runnable", () => {
  const result = resolveActivity("automation.workflows", { platform: "android" });
  assert.equal(result.status, "planned");
  assert.match(result.reason, /pianificata/);
});

test("account connector remains gated until its own configuration is present", () => {
  assert.equal(resolveActivity("development.projects").status, "needs-configuration");
  assert.equal(resolveActivity("development.projects", {
    configuration: { "development.projects": true }
  }).status, "ready");
});

test("external handoff is clearly identified as manual", () => {
  const result = resolveActivity("media.external-tools");
  assert.equal(result.status, "ready");
  assert.equal(result.requiresManualHandoff, true);
});

test("returned catalog items cannot mutate the internal registry", () => {
  const activity = getActivity("assistant.chat");
  activity.platforms.push("made-up-platform");
  activity.title = "Altered";
  assert.equal(getActivity("assistant.chat").title, "Chat EquaAI");
  assert.ok(!getActivity("assistant.chat").platforms.includes("made-up-platform"));
});

test("deterministic local implementation wins over slower or remote alternatives", () => {
  const result = selectExecutionRoute([
    { id: "remote", execution: "remote-api", consentKey: "provider:task", available: true },
    { id: "local", execution: "deterministic-local", available: true },
    { id: "model", execution: "local-model", available: true }
  ]);
  assert.equal(result.status, "ready");
  assert.equal(result.route.id, "local");
});

test("local model is selected when no deterministic local implementation exists", () => {
  const result = selectExecutionRoute([
    { id: "model", execution: "local-model", available: true },
    { id: "remote", execution: "remote-api", consentKey: "provider:task", available: true }
  ]);
  assert.equal(result.route.id, "model");
});

test("remote API is not eligible without explicit remote consent", () => {
  const result = selectExecutionRoute([
    { id: "remote", execution: "remote-api", consentKey: "provider:task", available: true }
  ], { allowRemote: true });
  assert.equal(result.status, "needs-consent");
  assert.equal(result.route, null);
  assert.equal(result.reason, "remote-consent-required");
});

test("remote API requires both global remote enablement and task-specific consent", () => {
  const implementation = [
    { id: "remote", execution: "remote-api", consentKey: "provider:transcription", available: true }
  ];
  assert.equal(selectExecutionRoute(implementation, {
    remoteConsentKeys: ["provider:transcription"]
  }).status, "needs-consent");
  const approved = selectExecutionRoute(implementation, {
    allowRemote: true, remoteConsentKeys: ["provider:transcription"]
  });
  assert.equal(approved.status, "ready");
  assert.equal(approved.route.id, "remote");
  assert.equal(approved.requiresUserAction, true);
});

test("paid routes require task consent and an explicit budget confirmation", () => {
  const implementation = [{
    id: "paid", execution: "remote-api", costClass: "paid",
    consentKey: "provider:image-generation", available: true
  }];
  const noBudget = selectExecutionRoute(implementation, {
    allowRemote: true,
    remoteConsentKeys: ["provider:image-generation"],
    paidConsentKeys: ["provider:image-generation"]
  });
  assert.equal(noBudget.status, "needs-consent");
  assert.equal(noBudget.reason, "paid-budget-confirmation-required");
  const approved = selectExecutionRoute(implementation, {
    allowRemote: true,
    remoteConsentKeys: ["provider:image-generation"],
    paidConsentKeys: ["provider:image-generation"],
    budgetConfirmedKeys: ["provider:image-generation"]
  });
  assert.equal(approved.status, "ready");
  assert.equal(approved.requiresUserAction, true);
});

test("paid route cannot bypass budget confirmation through remote consent alone", () => {
  const result = selectExecutionRoute([{
    id: "paid", execution: "remote-api", costClass: "paid",
    consentKey: "provider:task", available: true
  }], {
    allowRemote: true, remoteConsentKeys: ["provider:task"]
  });
  assert.equal(result.status, "needs-consent");
  assert.equal(result.reason, "paid-budget-confirmation-required");
});

test("private LAN route requires matching consent and a user gesture", () => {
  const implementation = [{
    id: "lan", execution: "private-lan", consentKey: "home-gateway:task", available: true
  }];
  assert.equal(selectExecutionRoute(implementation, {
    privateLanConsentKeys: ["home-gateway:task"], userGesture: false
  }).status, "needs-consent");
  assert.equal(selectExecutionRoute(implementation, {
    privateLanConsentKeys: ["home-gateway:task"], userGesture: true
  }).route.id, "lan");
});

test("native device access requires an explicit user gesture", () => {
  const implementation = [{ id: "sensor", execution: "native-device", available: true }];
  assert.equal(selectExecutionRoute(implementation).status, "needs-user-action");
  assert.equal(selectExecutionRoute(implementation, { userGesture: true }).route.id, "sensor");
});

test("external handoff never opens automatically", () => {
  const implementation = [{ id: "external", execution: "external-handoff", available: true }];
  assert.equal(selectExecutionRoute(implementation).status, "needs-user-action");
  const approved = selectExecutionRoute(implementation, { userGesture: true });
  assert.equal(approved.status, "ready");
  assert.equal(approved.route.id, "external");
  assert.equal(approved.requiresUserAction, true);
});

test("unavailable implementations are never selected", () => {
  const result = selectExecutionRoute([
    { id: "broken", execution: "deterministic-local", available: false },
    { id: "disabled", execution: "local-model", enabled: false }
  ]);
  assert.equal(result.status, "unavailable");
  assert.equal(result.route, null);
});

test("route priority is deterministic when two implementations have equal priority", () => {
  const result = selectExecutionRoute([
    { id: "first", execution: "local-model", available: true },
    { id: "second", execution: "local-model", available: true }
  ]);
  assert.equal(result.route.id, "first");
});

test("invalid route collections fail closed", () => {
  assert.equal(selectExecutionRoute(null).status, "unavailable");
  assert.equal(selectExecutionRoute([null, "bad", { execution: "unknown" }]).status, "unavailable");
});

test("PWA markup loads the activity launcher and labels it accessibly", async () => {
  const html = await readFile(new URL("./index.html", import.meta.url), "utf8");
  assert.match(html, /id="activityCards"/);
  assert.match(html, /activity-hub\.mjs/);
  assert.match(html, /aria-label="Avvia attività"/);
});
