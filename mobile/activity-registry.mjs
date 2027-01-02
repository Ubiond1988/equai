const CATEGORIES = Object.freeze([
  { id: "create", label: "Creazione" },
  { id: "work", label: "Lavoro e organizzazione" },
  { id: "research", label: "Ricerca e studio" },
  { id: "communicate", label: "Comunicazione e accessibilità" },
  { id: "build", label: "Sviluppo" },
  { id: "automate", label: "Automazione" },
  { id: "connect", label: "Dispositivi e connessioni" }
]);

const REGISTRY = Object.freeze([
  {
    id: "assistant.chat", category: "communicate", title: "Chat EquaAI",
    description: "Parla o scrivi. Il modello locale resta prioritario; l'eventuale fallback remoto richiede il consenso previsto.",
    integration: "built-in", availability: "available", action: "open-chat",
    actionLabel: "Apri chat", platforms: ["web", "android"]
  },
  {
    id: "research.web", category: "research", title: "Ricerca web",
    description: "Prepara una ricerca dalla chat. La query parte soltanto quando la scrivi e la invii.",
    integration: "built-in", availability: "available", action: "open-research",
    actionLabel: "Apri ricerca", platforms: ["web", "android"]
  },
  {
    id: "documents.open-pdf", category: "work", title: "Apri un PDF locale",
    description: "Seleziona un PDF dal dispositivo e aprilo nel visualizzatore disponibile. EquaAI non carica il file.",
    integration: "built-in", availability: "available", action: "open-pdf",
    actionLabel: "Scegli PDF", platforms: ["web", "android"]
  },
  {
    id: "media.external-tools", category: "create", title: "Strumenti creativi",
    description: "Consulta i collegamenti a servizi esterni per immagini, grafica, video e audio. L'elaborazione avviene fuori da EquaAI.",
    integration: "external-handoff", availability: "available", action: "open-media",
    actionLabel: "Mostra strumenti", platforms: ["web", "android"]
  },
  {
    id: "development.projects", category: "build", title: "Project Manager",
    description: "Pannello di sviluppo GitHub. Le operazioni di scrittura richiedono la configurazione server-side e restano separate da merge e deploy.",
    integration: "account-connector", availability: "needs-configuration", action: "open-project-manager",
    actionLabel: "Apri Project Manager", platforms: ["web", "android"]
  },
  {
    id: "device.capabilities", category: "connect", title: "Dispositivi e sensori",
    description: "Visualizza le capacità esposte dal browser o dal bridge Android. Ogni permesso viene richiesto soltanto quando avvii una prova.",
    integration: "device-adapter", availability: "available", action: "open-device",
    actionLabel: "Apri controlli", platforms: ["web", "android"]
  },
  {
    id: "automation.workflows", category: "automate", title: "Automazioni",
    description: "Workspace per comporre flussi locali o collegati con approvazioni, limiti, stop e revoca.",
    integration: "planned", availability: "planned", action: null,
    actionLabel: "In sviluppo", platforms: ["web", "android", "ios", "windows", "linux", "macos"]
  },
  {
    id: "create.documents", category: "create", title: "Documenti, presentazioni e fogli",
    description: "Workspace nativi con file modificabili, esportazione e formati portabili: non ancora integrato in questa versione.",
    integration: "planned", availability: "planned", action: null,
    actionLabel: "In sviluppo", platforms: ["web", "android", "ios", "windows", "linux", "macos"]
  }
]);

const INTEGRATION_LABELS = Object.freeze({
  "built-in": "Integrato in EquaAI",
  "device-adapter": "Adattatore dispositivo",
  "account-connector": "Connettore account",
  "external-handoff": "Servizio esterno · handoff",
  planned: "Non ancora disponibile"
});

const AVAILABILITY_LABELS = Object.freeze({
  available: "Disponibile",
  "needs-configuration": "Configurazione richiesta",
  planned: "In sviluppo",
  unavailable: "Non disponibile"
});

const EXECUTION_PRIORITY = Object.freeze([
  "deterministic-local",
  "local-model",
  "native-device",
  "private-lan",
  "remote-api",
  "external-handoff"
]);

function includesKey(collection, key) {
  if (!key || !collection) return false;
  if (collection instanceof Set) return collection.has(key);
  return Array.isArray(collection) && collection.includes(key);
}

function copyActivity(activity) {
  return { ...activity, platforms: [...activity.platforms] };
}

export function getActivityCategories() {
  return CATEGORIES.map(category => ({ ...category }));
}

export function listActivities(options = {}) {
  const {
    platform = "web",
    category = "",
    query = "",
    includePlanned = true,
    availability = ""
  } = options || {};
  const platformFilter = String(platform || "").trim().toLowerCase();
  const categoryFilter = String(category || "").trim().toLowerCase();
  const availabilityFilter = String(availability || "").trim().toLowerCase();
  const search = String(query || "").trim().toLocaleLowerCase();

  return REGISTRY.filter(activity => {
    if (platformFilter && !activity.platforms.includes(platformFilter)) return false;
    if (categoryFilter && activity.category !== categoryFilter) return false;
    if (!includePlanned && activity.availability === "planned") return false;
    if (availabilityFilter && activity.availability !== availabilityFilter) return false;
    if (search) {
      const haystack = [
        activity.id,
        activity.title,
        activity.description,
        activity.category,
        INTEGRATION_LABELS[activity.integration]
      ].join(" ").toLocaleLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  }).map(copyActivity);
}

export function getActivity(id) {
  const activity = REGISTRY.find(item => item.id === String(id || ""));
  return activity ? copyActivity(activity) : null;
}

export function getActivityIntegrationLabel(integration) {
  return INTEGRATION_LABELS[String(integration || "")] || "Integrazione non classificata";
}

export function getActivityAvailabilityLabel(availability) {
  return AVAILABILITY_LABELS[String(availability || "")] || "Stato non verificato";
}

export function resolveActivity(id, options = {}) {
  const activity = getActivity(id);
  if (!activity) return { status: "unknown", activity: null, reason: "Attività non registrata." };

  const platform = String(options.platform || "web").trim().toLowerCase();
  if (platform && !activity.platforms.includes(platform)) {
    return { status: "unsupported", activity, reason: "Questa piattaforma non è dichiarata compatibile." };
  }
  if (activity.availability === "planned") {
    return { status: "planned", activity, reason: "La funzione è pianificata e non può ancora essere avviata." };
  }
  if (activity.availability === "unavailable") {
    return { status: "unavailable", activity, reason: "La funzione non è disponibile in questo momento." };
  }
  if (activity.availability === "needs-configuration" && options.configuration?.[activity.id] !== true) {
    return { status: "needs-configuration", activity, reason: "La configurazione del connettore non è stata completata." };
  }
  return {
    status: "ready",
    activity,
    reason: activity.integration === "external-handoff"
      ? "Disponibile come apertura manuale di un servizio esterno."
      : "Attività disponibile.",
    requiresManualHandoff: activity.integration === "external-handoff"
  };
}

/**
 * Selects an eligible route without executing it.
 * Remote, LAN, paid, native-device and external routes are never silently invoked.
 */
export function selectExecutionRoute(implementations, policy = {}) {
  if (!Array.isArray(implementations) || implementations.length === 0) {
    return { status: "unavailable", route: null, reason: "Nessuna implementazione proposta." };
  }

  const candidates = [];
  const blockedReasons = [];
  for (let index = 0; index < implementations.length; index += 1) {
    const candidate = implementations[index];
    if (!candidate || typeof candidate !== "object") continue;
    if (!EXECUTION_PRIORITY.includes(candidate.execution)) continue;
    if (candidate.available === false || candidate.enabled === false) continue;

    const consentKey = String(candidate.consentKey || "");
    if (candidate.execution === "private-lan") {
      if (!includesKey(policy.privateLanConsentKeys, consentKey) || policy.userGesture !== true) {
        blockedReasons.push("lan-consent-required");
        continue;
      }
    }
    if (candidate.execution === "remote-api") {
      if (policy.allowRemote !== true || !includesKey(policy.remoteConsentKeys, consentKey)) {
        blockedReasons.push("remote-consent-required");
        continue;
      }
    }
    if (candidate.execution === "native-device" && policy.userGesture !== true) {
      blockedReasons.push("user-action-required");
      continue;
    }
    if (candidate.execution === "external-handoff" && policy.userGesture !== true) {
      blockedReasons.push("user-action-required");
      continue;
    }
    if (candidate.costClass === "paid") {
      if (!consentKey ||
          !includesKey(policy.paidConsentKeys, consentKey) ||
          !includesKey(policy.budgetConfirmedKeys, consentKey)) {
        blockedReasons.push("paid-budget-confirmation-required");
        continue;
      }
    }
    candidates.push({ candidate, index });
  }

  candidates.sort((left, right) => {
    const priority = EXECUTION_PRIORITY.indexOf(left.candidate.execution) -
      EXECUTION_PRIORITY.indexOf(right.candidate.execution);
    return priority || left.index - right.index;
  });

  if (candidates.length) {
    const selected = { ...candidates[0].candidate };
    return {
      status: "ready",
      route: selected,
      reason: "Implementazione idonea secondo la policy corrente.",
      requiresUserAction: [
        "native-device", "private-lan", "remote-api", "external-handoff"
      ].includes(selected.execution) || selected.costClass === "paid"
    };
  }
  if (blockedReasons.includes("paid-budget-confirmation-required")) {
    return { status: "needs-consent", route: null, reason: "paid-budget-confirmation-required" };
  }
  if (blockedReasons.includes("remote-consent-required")) {
    return { status: "needs-consent", route: null, reason: "remote-consent-required" };
  }
  if (blockedReasons.includes("lan-consent-required")) {
    return { status: "needs-consent", route: null, reason: "lan-consent-required" };
  }
  if (blockedReasons.includes("user-action-required")) {
    return { status: "needs-user-action", route: null, reason: "user-action-required" };
  }
  return { status: "unavailable", route: null, reason: "Nessuna implementazione disponibile e autorizzata." };
}
