/* EquaAI privacy-first PostHog instrumentation.
 * Analytics is opt-in and independent from cloud-chat consent.
 * Never send message text, audio, URLs with query strings, tokens, or identifiers.
 */
const PROJECT_TOKEN = "phc_nUQs7DmDRFUuzyHxiBfhMsD4fagq746hc8oLJoC3qM8m";
const API_HOST = "https://eu.i.posthog.com";
const CONSENT_KEY = "equai.analyticsConsent";
let initialized = false;
let loading = null;

function consentEnabled() {
  try { return localStorage.getItem(CONSENT_KEY) === "yes"; }
  catch { return false; }
}

function loadPostHog() {
  if (initialized && window.posthog?.__loaded) return Promise.resolve(window.posthog);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const posthog = window.posthog = window.posthog || [];
    if (!posthog.init) {
      posthog.init = function(token, config, name) {
        const target = name ? (posthog[name] = []) : posthog;
        target._i = target._i || [];
        target.init = posthog.init;
        target.toString = () => "posthog (stub)";
        target.people = target.people || [];
        const methods = "capture identify alias people.set people.set_once people.unset people.increment people.append people.remove people.union reset opt_out_capturing opt_in_capturing".split(" ");
        methods.forEach(method => {
          target[method] = function() { target.push([method, ...arguments]); };
        });
        posthog._i.push([token, config, name]);
      };
    }
    const script = document.createElement("script");
    script.async = true;
    script.crossOrigin = "anonymous";
    script.src = API_HOST.replace(".i.posthog.com", "-assets.i.posthog.com") + "/static/array.js";
    script.onload = () => {
      try {
        posthog.init(PROJECT_TOKEN, {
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
            initialized = true;
            resolve(client);
          }
        });
        // Some SDK versions don't call loaded immediately after init.
        window.setTimeout(() => {
          if (window.posthog && !initialized) {
            initialized = true;
            resolve(window.posthog);
          }
        }, 1500);
      } catch (error) { reject(error); }
    };
    script.onerror = () => reject(new Error("PostHog SDK non disponibile"));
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
  client.capture("equai_pwa_open", { app_area: "mobile_pwa" });
}

window.EquaAIMetrics = {
  capture(event, properties = {}) {
    if (!consentEnabled()) return;
    void loadPostHog().then(client => {
      if (!client || !consentEnabled()) return;
      const allowed = ["chat_sent", "chat_response", "chat_error", "local_command", "voice_start", "voice_stop", "gateway_check"];
      if (allowed.includes(event)) client.capture("equai_" + event, { app_area: "mobile_pwa", ...properties });
    });
  },
  setConsent(enabled) {
    try {
      localStorage.setItem(CONSENT_KEY, enabled ? "yes" : "no");
      if (enabled) void startIfConsented();
      else if (window.posthog?.opt_out_capturing) {
        window.posthog.opt_out_capturing();
        window.posthog.reset?.();
      }
    } catch { /* Analytics remains disabled if storage is unavailable. */ }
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
