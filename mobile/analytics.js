/* EquaAI privacy-first PostHog instrumentation.
 * Analytics is opt-in and independent from cloud-chat consent.
 * Never send message text, audio, URLs, tokens, or user identifiers.
 */
const PROJECT_TOKEN = "phc_nUQs7DmDRFUuzyHxiBfhMsD4fagq746hc8oLJoC3qM8m";
const API_HOST = "https://eu.i.posthog.com";
const CONSENT_KEY = "equai.analyticsConsent";
let loading = null;

const ALLOWED_EVENTS = new Set([
  "chat_sent",
  "chat_response",
  "chat_error",
  "local_chat_sent",
  "local_command",
  "local_exact_arithmetic",
  "voice_start",
  "voice_stop",
  "gateway_check"
]);

function consentEnabled() {
  try { return localStorage.getItem(CONSENT_KEY) === "yes"; }
  catch { return false; }
}

function loadPostHog() {
  if (window.posthog?.__loaded) return Promise.resolve(window.posthog);
  if (loading) return loading;

  loading = new Promise((resolve, reject) => {
    // Queue calls BEFORE loading array.js so the SDK can replay init reliably.
    const ph = window.posthog = window.posthog || [];
    if (!ph.init || !ph.__equaiStub) {
      const methods = "capture identify alias people.set people.set_once people.unset people.increment people.append people.remove people.union reset opt_out_capturing opt_in_capturing".split(" ");
      ph._i = ph._i || [];
      ph.init = function(token, config, name) {
        const target = name ? (ph[name] = []) : ph;
        target._i = target._i || [];
        methods.forEach(method => {
          target[method] = function() { target.push([method, ...arguments]); };
        });
        target.people = target.people || [];
        ph._i.push([token, config, name]);
      };
      ph.__equaiStub = true;
    }

    const timer = window.setTimeout(() => reject(new Error("Timeout caricamento SDK PostHog")), 10000);
    ph.init(PROJECT_TOKEN, {
      api_host: API_HOST,
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      capture_exceptions: false,
      disable_session_recording: true,
      disable_surveys: true,
      person_profiles: "never",
      persistence: "localStorage",
      respect_dnt: true,
      ip: false,
      loaded: client => {
        window.clearTimeout(timer);
        resolve(client);
      }
    });

    const script = document.createElement("script");
    script.async = true;
    script.crossOrigin = "anonymous";
    script.src = "https://eu-assets.i.posthog.com/static/array.js";
    script.onload = () => {
      // The SDK's loaded callback normally resolves this. Do not treat the
      // queue stub as an initialized client if the callback never fires.
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error("SDK PostHog non disponibile"));
    };
    document.head.appendChild(script);
  }).catch(error => {
    loading = null;
    console.warn("EquaAI analytics non disponibile:", error.message);
    return null;
  });
  return loading;
}

async function startIfConsented() {
  if (!consentEnabled()) return;
  const client = await loadPostHog();
  if (!client || !consentEnabled()) return;
  client.opt_in_capturing?.();
  client.capture("equai_pwa_open", { app_area: "mobile_pwa" });
}

window.EquaAIMetrics = {
  capture(event) {
    if (!consentEnabled()) return;
    if (!ALLOWED_EVENTS.has(event)) return;
    void loadPostHog().then(client => {
      if (client && consentEnabled()) client.capture("equai_" + event, { app_area: "mobile_pwa" });
    });
  },
  setConsent(enabled) {
    try {
      localStorage.setItem(CONSENT_KEY, enabled ? "yes" : "no");
      if (enabled) {
        void startIfConsented();
      } else if (window.posthog?.opt_out_capturing) {
        window.posthog.opt_out_capturing();
        window.posthog.reset?.();
      }
    } catch {
      // If storage is unavailable, analytics stays disabled.
    }
  }
};

const analyticsCheckbox = document.getElementById("analyticsConsent");
if (analyticsCheckbox) {
  analyticsCheckbox.checked = consentEnabled();
  analyticsCheckbox.addEventListener("change", () => {
    window.EquaAIMetrics.setConsent(analyticsCheckbox.checked);
  });
}
if (consentEnabled()) void startIfConsented();

document.getElementById("dictate")?.addEventListener("click", () => window.EquaAIMetrics.capture("voice_start"));
document.getElementById("stopSpeech")?.addEventListener("click", () => window.EquaAIMetrics.capture("voice_stop"));
