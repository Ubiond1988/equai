"""EquaAI desktop client with compact, responsive Windows layout."""
import json
import threading
import tkinter as tk
from tkinter import ttk
from urllib.request import Request, urlopen
from urllib.error import URLError, HTTPError
from pathlib import Path
from i18n import LANGUAGES, detect_language, tr

ROOT = Path(__file__).resolve().parent
MODELS = json.loads((ROOT / "models.json").read_text(encoding="utf-8"))["models"]
SETTINGS_DIR = Path.home() / ".equai"
SETTINGS_FILE = SETTINGS_DIR / "desktop_settings.json"


class App:
    def __init__(self, root):
        self.root = root
        self.lang = detect_language()
        self.history = []
        self.root.title("EquaAI")
        self._fit_window()
        self.root.configure(bg="#101611")
        self._ui()
        self._load_settings()

    def _fit_window(self):
        # Start compact and keep the window inside the usable screen area.
        screen_w = self.root.winfo_screenwidth()
        screen_h = self.root.winfo_screenheight()
        width = min(860, max(620, screen_w - 80))
        height = min(650, max(460, screen_h - 100))
        self.root.geometry(f"{width}x{height}+{max(0, (screen_w-width)//2)}+{max(0, (screen_h-height)//2)}")
        self.root.minsize(min(620, screen_w), min(460, screen_h))
        self.root.resizable(True, True)

    def t(self, key):
        return tr(self.lang, key)

    def _ui(self):
        style = ttk.Style()
        style.theme_use("clam")
        style.configure("TFrame", background="#101611")
        style.configure("TLabel", background="#101611", foreground="#e7f0e9")
        style.configure("TButton", padding=(7, 4))
        style.configure("TCombobox", padding=3)
        style.configure("TCheckbutton", background="#101611", foreground="#e7f0e9")

        top = ttk.Frame(self.root, padding=(10, 7, 10, 4))
        top.pack(fill="x")
        ttk.Label(top, text="EquaAI", font=("Segoe UI", 19, "bold"),
                  foreground="#80e090").pack(side="left")
        self.save_status = tk.StringVar(value="")
        ttk.Label(top, textvariable=self.save_status, foreground="#80e090").pack(side="right", padx=8)
        self.lang_var = tk.StringVar(value=LANGUAGES[self.lang])
        langbox = ttk.Combobox(top, textvariable=self.lang_var,
                               values=list(LANGUAGES.values()), state="readonly", width=12)
        langbox.pack(side="right", padx=(4, 6))
        langbox.bind("<<ComboboxSelected>>", self._language)

        panel = ttk.Frame(self.root, padding=(10, 2, 10, 5))
        panel.pack(fill="x")
        panel.columnconfigure(1, weight=1)
        panel.columnconfigure(3, weight=2)

        self.backend = tk.StringVar(value="local")
        ttk.Label(panel, text="Modalità").grid(row=0, column=0, sticky="w", padx=(0, 5), pady=3)
        backend_box = ttk.Combobox(panel, textvariable=self.backend,
                                   values=["local", "gateway", "remote"], state="readonly", width=11)
        backend_box.grid(row=0, column=1, sticky="ew", padx=(0, 10), pady=3)
        backend_box.bind("<<ComboboxSelected>>", self._backend_changed)

        self.url = tk.StringVar(value="http://localhost:11434")
        ttk.Label(panel, text="URL servizio").grid(row=0, column=2, sticky="w", padx=(0, 5), pady=3)
        ttk.Entry(panel, textvariable=self.url).grid(row=0, column=3, sticky="ew", pady=3)

        self.model = tk.StringVar(value=MODELS[-1]["id"])
        ttk.Label(panel, text="Modello").grid(row=1, column=0, sticky="w", padx=(0, 5), pady=3)
        ttk.Combobox(panel, textvariable=self.model, values=[m["id"] for m in MODELS]).grid(
            row=1, column=1, sticky="ew", padx=(0, 10), pady=3)

        self.key = tk.StringVar()
        ttk.Label(panel, text="Token Gateway / API").grid(row=1, column=2, sticky="w", padx=(0, 5), pady=3)
        ttk.Entry(panel, textvariable=self.key, show="•").grid(row=1, column=3, sticky="ew", pady=3)

        self.cloud_consent = tk.BooleanVar(value=False)
        ttk.Checkbutton(panel, text="Autorizzo l'invio dei messaggi al servizio remoto",
                        variable=self.cloud_consent).grid(row=2, column=0, columnspan=3,
                                                          sticky="w", pady=(3, 2))
        actions = ttk.Frame(panel)
        actions.grid(row=2, column=3, sticky="e", pady=(3, 2))
        ttk.Button(actions, text="Salva impostazioni", command=self.save_settings).pack(side="right")
        ttk.Label(actions, text="Gateway: 127.0.0.1:8787").pack(side="right", padx=(0, 10))

        self.chat = tk.Text(self.root, wrap="word", bg="#17221a", fg="#e7f0e9",
                            insertbackground="white", font=("Segoe UI", 10),
                            state="disabled", padx=10, pady=9, relief="flat")
        self.chat.pack(fill="both", expand=True, padx=10, pady=(2, 5))

        bottom = ttk.Frame(self.root, padding=(10, 4, 10, 8))
        bottom.pack(fill="x")
        self.prompt = tk.Text(bottom, height=3, wrap="word", font=("Segoe UI", 10),
                              bg="#f4f7f4", fg="#17221a", relief="solid", bd=1)
        self.prompt.pack(side="left", fill="x", expand=True)
        ttk.Button(bottom, text=self.t("send"), command=self.send).pack(side="left", padx=(8, 0), ipadx=8, ipady=5)
        self._append("EquaAI pronta. La modalità locale non invia messaggi al cloud.")

    def _load_settings(self):
        try:
            settings = json.loads(SETTINGS_FILE.read_text(encoding="utf-8"))
            self.backend.set(settings.get("mode", "local"))
            self.url.set(settings.get("url", "http://localhost:11434"))
            self.model.set(settings.get("model", MODELS[-1]["id"]))
            self.cloud_consent.set(bool(settings.get("cloud_consent", False)))
            self._backend_changed()
            self.save_status.set("Impostazioni caricate")
        except (OSError, ValueError, TypeError):
            pass

    def save_settings(self):
        # Secrets are deliberately excluded; the Gateway token stays in memory only.
        settings = {
            "mode": self.backend.get(),
            "url": self.url.get().strip(),
            "model": self.model.get().strip(),
            "cloud_consent": self.cloud_consent.get(),
        }
        try:
            SETTINGS_DIR.mkdir(parents=True, exist_ok=True)
            SETTINGS_FILE.write_text(json.dumps(settings, indent=2), encoding="utf-8")
            self.save_status.set("Impostazioni salvate (token non salvato)")
        except OSError as exc:
            self.save_status.set(f"Errore salvataggio: {exc}")

    def _backend_changed(self, _event=None):
        current = self.url.get().strip().rstrip("/")
        defaults = {"http://localhost:11434", "http://127.0.0.1:8787"}
        if current in defaults:
            self.url.set("http://127.0.0.1:8787" if self.backend.get() == "gateway"
                         else "http://localhost:11434")

    def _language(self, _event=None):
        label = self.lang_var.get()
        self.lang = next((k for k, v in LANGUAGES.items() if v == label), "en")
        self.root.title("EquaAI")

    def _append(self, text):
        self.chat.configure(state="normal")
        self.chat.insert("end", text + "\\n\\n")
        self.chat.see("end")
        self.chat.configure(state="disabled")

    def send(self):
        prompt = self.prompt.get("1.0", "end").strip()
        if not prompt:
            return
        mode = self.backend.get()
        if mode in ("gateway", "remote") and not self.cloud_consent.get():
            self._append("Consenso richiesto: abilita l'invio remoto prima di usare questa modalità.")
            return
        self.prompt.delete("1.0", "end")
        self._append("Tu: " + prompt)
        self.history.append({"role": "user", "content": prompt})
        config = {"mode": mode, "url": self.url.get().strip().rstrip("/"),
                  "model": self.model.get().strip(), "token": self.key.get().strip()}
        threading.Thread(target=self._request, args=(list(self.history), config), daemon=True).start()

    def _request(self, messages, config):
        try:
            mode = config["mode"]
            if mode == "local":
                endpoint = config["url"] + "/api/chat"
                payload = {"model": config["model"], "messages": messages, "stream": False}
            elif mode == "gateway":
                endpoint = config["url"] + "/v1/chat/completions"
                payload = {"model": "auto", "messages": messages, "stream": False}
            else:
                endpoint = config["url"] + "/chat/completions"
                payload = {"model": config["model"], "messages": messages, "stream": False}
            headers = {"Content-Type": "application/json"}
            if mode in ("gateway", "remote") and config["token"]:
                headers["Authorization"] = "Bearer " + config["token"]
            req = Request(endpoint, data=json.dumps(payload).encode("utf-8"),
                          headers=headers, method="POST")
            with urlopen(req, timeout=120 if mode != "local" else 600) as response:
                data = json.loads(response.read().decode("utf-8"))
            answer = (data.get("message", {}).get("content", "") if mode == "local"
                      else data.get("choices", [{}])[0].get("message", {}).get("content", ""))
            if not answer:
                raise RuntimeError("Risposta vuota dal servizio")
            routing = data.get("equai_routing", {})
            label = ""
            if routing:
                label = f"\\n[Instradata automaticamente: {routing.get('provider', 'provider')} / {routing.get('model', 'modello')} · {routing.get('pricing_class', 'n/d')}]"
            self.history.append({"role": "assistant", "content": answer})
            self.root.after(0, lambda: self._append("EquaAI: " + answer + label))
        except (HTTPError, URLError, TimeoutError, ValueError, RuntimeError, KeyError, IndexError) as exc:
            detail = getattr(exc, "code", None)
            message = f"{self.t('error')}: {detail or str(exc)}"
            self.root.after(0, lambda: self._append(message))


if __name__ == "__main__":
    window = tk.Tk()
    App(window)
    window.mainloop()
