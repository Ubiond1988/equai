import {
  listActivities,
  getActivityCategories,
  getActivityIntegrationLabel,
  getActivityAvailabilityLabel,
  resolveActivity
} from "./activity-registry.mjs";

const CATEGORY_LABELS = new Map(getActivityCategories().map(item => [item.id, item.label]));

function byId(id) {
  return document.getElementById(id);
}

function selectHubTab(tabName) {
  const tab = document.querySelector('[data-hub-tab="' + tabName + '"]');
  tab?.click();
}

function closeHub() {
  byId("deviceHubDrawer")?.querySelector("[data-close-drawer]")?.click();
}

function openChat(forResearch = false) {
  closeHub();
  const input = byId("chatInput");
  if (forResearch) {
    input?.setAttribute("placeholder", "Scrivi cosa vuoi cercare sul web…");
    const status = byId("chatStatus");
    if (status) status.textContent = "Ricerca pronta: scrivi la query e premi invio. Nessuna ricerca è partita automaticamente.";
  }
  input?.focus();
}

function runActivityAction(action) {
  switch (action) {
    case "open-chat":
      openChat(false);
      break;
    case "open-research":
      openChat(true);
      break;
    case "open-device":
      selectHubTab("sensors");
      byId("deviceHubSensors")?.scrollIntoView({ behavior: "smooth", block: "start" });
      break;
    case "open-media":
      selectHubTab("media");
      byId("deviceHubMedia")?.scrollIntoView({ behavior: "smooth", block: "start" });
      break;
    case "open-pdf":
      selectHubTab("media");
      byId("deviceHubOpenPdf")?.click();
      break;
    case "open-project-manager":
      closeHub();
      byId("openProjectManager")?.click();
      break;
    default:
      break;
  }
}

function createActivityCard(activity) {
  const article = document.createElement("article");
  article.className = "hub-card activity-card";
  article.dataset.activityId = activity.id;
  article.setAttribute("role", "listitem");

  const category = document.createElement("span");
  category.className = "hub-kicker";
  category.textContent = CATEGORY_LABELS.get(activity.category) || activity.category;

  const title = document.createElement("h3");
  title.textContent = activity.title;

  const description = document.createElement("p");
  description.textContent = activity.description;

  const integration = document.createElement("span");
  integration.className = "hub-status is-limited";
  integration.textContent = getActivityIntegrationLabel(activity.integration);

  const state = document.createElement("small");
  state.className = "activity-state";
  state.textContent = getActivityAvailabilityLabel(activity.availability);

  const button = document.createElement("button");
  button.type = "button";
  button.className = "secondary hub-action";
  button.textContent = activity.actionLabel || "Apri";
  button.disabled = activity.availability === "planned";
  button.addEventListener("click", () => {
    const result = resolveActivity(activity.id, { platform: "web" });
    if (result.status === "planned" || result.status === "unsupported" || result.status === "unavailable") {
      state.textContent = result.reason;
      return;
    }
    runActivityAction(activity.action);
  });

  article.append(category, title, description, integration, state, button);
  return article;
}

function initActivityHub() {
  const root = byId("activityCards");
  if (!root) return;
  const activities = listActivities({ platform: "web", includePlanned: true });
  const fragment = document.createDocumentFragment();
  for (const activity of activities) fragment.append(createActivityCard(activity));
  root.replaceChildren(fragment);
}

if (typeof document !== "undefined") initActivityHub();
