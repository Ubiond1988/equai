"""EquaAI desktop client with compact, responsive Windows layout."""
import json
import threading
import tkinter as tk
from tkinter import ttk
from urllib.request import Request, urlopen
from urllib.error import URLError, HTTPError
from pathlib import Path
from i18n import LANGUAGES, detect_language, tr
from doctor import open_doctor

ROOT = Path(__file__).resolve().parent
MODELS = json.loads((ROOT / "models.json").read_text(encoding="utf-8"))["models"]
SETTINGS_DIR = Path.home() / ".equai"
SETTINGS_FILE = SETTINGS_DIR / "desktop_settings.json"


class App:
    def __init__(self, root):
        self.root = root
        self.lang = detect_language()
        self.history = []
        self.request_in_flight = False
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
        bg, card, text, muted, accent = "#050b08", "#0b1a11", "#eaffef", "#9ab9a3", "#70f39a"
        style.configure("TFrame", background=bg)
        style.configure("Card.TFrame", background=card)
        style.configure("TLabel", background=bg, foreground=text, font=("Segoe UI", 10))
        style.configure("Title.TLabel", background=bg, foreground="#f2fff5", font=("Segoe UI", 22, "bold"))
        style.configure("Sub.TLabel", background=bg, foreground=muted, font=("Segoe UI", 9))
        style.configure("Card.TLabel", background=card, foreground=text, font=("Segoe UI", 10))
        style.configure("Section.TLabel", background=card, foreground=accent, font=("Segoe UI", 10, "bold"))
        style.configure("TButton", font=("Segoe UI", 10, "bold"), padding=(11, 8),
                        background="#143321", foreground=text, borderwidth=0)
        style.map("TButton", background=[("active", "#205333")])
        style.configure("Accent.TButton", font=("Segoe UI", 10, "bold"), padding=(15, 9),
                        background=accent, foreground="#062010")
        style.map("Accent.TButton", background=[("active", "#a0ffb8")])

        self.backend = tk.StringVar(value="local")
        self.url = tk.StringVar(value="http://localhost:11434")
        self.model = tk.StringVar(value="qwen2.5:1.5b")
        self.key = tk.StringVar()
        self.cloud_consent = tk.BooleanVar(value=False)
        shell = ttk.Frame(self.root, padding=(18, 12, 18, 14))
        shell.pack(fill="both", expand=True)
        top = ttk.Frame(shell)
        top.pack(fill="x")
        ttk.Label(top, text="EquaAI", style="Title.TLabel").pack(side="left")
        ttk.Label(top, text="La tua intelligenza artificiale", style="Sub.TLabel").pack(
            side="left", padx=(12, 0), pady=(8, 0))
        tools = ttk.Frame(top)
        tools.pack(side="right")
        self.save_status = tk.StringVar(value="Pronta")
        ttk.Label(tools, textvariable=self.save_status, style="Sub.TLabel").pack(side="left", padx=8)
        ttk.Button(tools, text="⚙ Configura", command=self._open_settings).pack(side="left", padx=4)
        ttk.Button(tools, text="✚ Doctor", command=lambda: open_doctor(self)).pack(side="left", padx=4)

        stage = tk.Frame(shell, bg=bg, highlightthickness=1, highlightbackground="#1d5b35")
        stage.pack(fill="both", expand=True, pady=(12, 10))
        self.avatar_canvas = tk.Canvas(stage, height=260, bg=bg, highlightthickness=0)
        self.avatar_canvas.pack(fill="both", expand=True)
        self.avatar_canvas.bind("<Configure>", self._draw_avatar)
        self._avatar_phase = 0
        self._draw_avatar()
        self._animate_avatar()

        self.chat = tk.Text(shell, height=5, wrap="word", bg="#09150d", fg=text,
                            insertbackground="white", font=("Segoe UI", 10), state="disabled",
                            padx=12, pady=9, relief="flat", highlightthickness=1,
                            highlightbackground="#245b39")
        self.chat.pack(fill="both", expand=False)
        composer = ttk.Frame(shell, style="Card.TFrame", padding=8)
        composer.pack(fill="x", pady=(9, 0))
        self.prompt = tk.Text(composer, height=2, wrap="word", font=("Segoe UI", 11),
                              bg="#eefaf0", fg="#102317", insertbackground="#102317",
                              relief="flat", padx=10, pady=8)
        self.prompt.pack(side="left", fill="x", expand=True)
        self.send_button = ttk.Button(composer, text="Invia  ➤", command=self.send,
                                      style="Accent.TButton")
        self.send_button.pack(side="left", padx=(9, 0), fill="y")
        self.prompt.bind("<Control-Return>", lambda _event: (self.send(), "break"))
        self._append("Ciao! Sono EquaAI. Scrivimi per iniziare una conversazione.")

    def _draw_avatar(self, _event=None):
        canvas = getattr(self, "avatar_canvas", None)
        if canvas is None:
            return
        canvas.delete("all")
        width = max(canvas.winfo_width(), 360)
        height = max(canvas.winfo_height(), 220)
        cx, cy = width / 2, height / 2 - 4
        phase = getattr(self, "_avatar_phase", 0)
        pulse = 5 * (1 + __import__("math").sin(phase))
        for radius, color in ((min(height * .43, 175) + pulse, "#174c2c"),
                              (min(height * .34, 138) + pulse / 2, "#22683b")):
            canvas.create_oval(cx-radius, cy-radius, cx+radius, cy+radius,
                               outline=color, width=2)
        canvas.create_oval(cx-68, cy-88, cx+68, cy+88,
                           fill="#0c2515", outline="#78f39a", width=3)
        canvas.create_arc(cx-78, cy-108, cx+78, cy+42, start=0, extent=180,
                          style="arc", outline="#8affaa", width=10)
        eye_y = cy - 15
        canvas.create_arc(cx-49, eye_y-12, cx-8, eye_y+12, start=190, extent=160,
                          style="arc", outline="#baffcc", width=4)
        canvas.create_arc(cx+8, eye_y-12, cx+49, eye_y+12, start=190, extent=160,
                          style="arc", outline="#baffcc", width=4)
        canvas.create_line(cx, cy-3, cx-7, cy+26, cx+6, cy+29,
                           fill="#8affaa", width=2, smooth=True)
        mouth = 7 + 2 * __import__("math").sin(phase * 1.7)
        canvas.create_arc(cx-25, cy+38-mouth, cx+25, cy+57+mouth,
                          start=205, extent=130, style="arc",
                          outline="#d4ffe0", width=3)
        canvas.create_text(cx, height-22, text="EQUAAI  ·  PRONTA AD ASCOLTARTI",
                           fill="#9deeb2", font=("Segoe UI", 9, "bold"))

    def _animate_avatar(self):
        if not self.root.winfo_exists():
            return
        self._avatar_phase = (self._avatar_phase + .18) % 6.28
        self._draw_avatar()
        self.root.after(120, self._animate_avatar)

    def _open_settings(self):
        dialog = tk.Toplevel(self.root)
        dialog.title("Configurazioni EquaAI")
        dialog.configure(bg="#0b1a11")
        dialog.transient(self.root)
        dialog.grab_set()
        dialog.resizable(False, False)
        panel = ttk.Frame(dialog, style="Card.TFrame", padding=18)
        panel.pack(fill="both", expand=True, padx=12, pady=12)
        ttk.Label(panel, text="CONFIGURAZIONI", style="Section.TLabel").pack(anchor="w", pady=(0, 10))
        ttk.Label(panel, text="Modalità", style="Card.TLabel").pack(anchor="w")
        backend_box = ttk.Combobox(panel, textvariable=self.backend, values=["local", "gateway", "remote"],
                                    state="readonly", width=34)
        backend_box.pack(fill="x", pady=(3, 8))
        backend_box.bind("<<ComboboxSelected>>", self._backend_changed)
        ttk.Label(panel, text="Indirizzo server", style="Card.TLabel").pack(anchor="w")
        ttk.Entry(panel, textvariable=self.url, width=42).pack(fill="x", pady=(3, 8))
        ttk.Label(panel, text="Modello AI", style="Card.TLabel").pack(anchor="w")
        ttk.Combobox(panel, textvariable=self.model, values=["qwen2.5:1.5b"] + [m["id"] for m in MODELS],
                     width=34).pack(fill="x", pady=(3, 8))
        ttk.Label(panel, text="Token Gateway / API (non viene salvato)", style="Card.TLabel").pack(anchor="w")
        ttk.Entry(panel, textvariable=self.key, show="•", width=42).pack(fill="x", pady=(3, 8))
        ttk.Checkbutton(panel, text="Autorizzo l'invio dei messaggi al servizio remoto",
                        variable=self.cloud_consent).pack(anchor="w", pady=6)
        buttons = ttk.Frame(panel, style="Card.TFrame")
        buttons.pack(fill="x", pady=(10, 0))
        ttk.Button(buttons, text="Salva", command=lambda: (self.save_settings(), dialog.destroy()),
                   style="Accent.TButton").pack(side="right")
        ttk.Button(buttons, text="Chiudi", command=dialog.destroy).pack(side="right", padx=8)
        dialog.update_idletasks()
        x = self.root.winfo_rootx() + (self.root.winfo_width()-dialog.winfo_width())//2
        y = self.root.winfo_rooty() + (self.root.winfo_height()-dialog.winfo_height())//2
        dialog.geometry(f"+{max(0,x)}+{max(0,y)}")
    def _load_settings(self):
        try:
            settings = json.loads(SETTINGS_FILE.read_text(encoding="utf-8"))
            self.backend.set(settings.get("mode", "local"))
            self.url.set(settings.get("url", "http://localhost:11434"))
            self.model.set(settings.get("model", "qwen2.5:1.5b"))
            # Remote consent is deliberately never restored from disk.
            self.cloud_consent.set(False)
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
        self.chat.insert("end", text + "\n\n")
        self.chat.see("end")
        self.chat.configure(state="disabled")

    def send(self):
        if self.request_in_flight:
            return
        prompt = self.prompt.get("1.0", "end").strip()
        if not prompt:
            return
        mode = self.backend.get()
        if mode in ("gateway", "remote") and not self.cloud_consent.get():
            self._append("Consenso richiesto: abilita l'invio remoto prima di usare questa modalità.")
            return
        # Consent applies to this submission only; it is not stored or reused.
        if mode in ("gateway", "remote"):
            self.cloud_consent.set(False)
        self.prompt.delete("1.0", "end")
        self._append("Tu: " + prompt)
        self.history.append({"role": "user", "content": prompt})
        config = {"mode": mode, "url": self.url.get().strip().rstrip("/"),
                  "model": self.model.get().strip(), "token": self.key.get().strip()}
        # Serialize requests so concurrent worker threads cannot append answers
        # to a shared conversation history out of order.
        self.request_in_flight = True
        self.send_button.configure(state="disabled")
        self.prompt.configure(state="disabled")
        threading.Thread(target=self._request, args=(list(self.history), config), daemon=True).start()

    def _request(self, messages, config):
        try:
            mode = config["mode"]
            if mode == "local":
                endpoint = config["url"] + "/api/chat"
                payload = {"model": config["model"], "messages": messages, "stream": False}
            elif mode == "gateway":
                endpoint = config["url"] + "/v1/chat/completions"
                payload = {"model": "auto", "messages": messages, "stream": False, "allow_remote": True}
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
                label = f"\n[Instradata automaticamente: {routing.get('provider', 'provider')} / {routing.get('model', 'modello')} · {routing.get('pricing_class', 'n/d')}]"
            self.root.after(0, lambda: self._complete_request(answer=answer, label=label))
        except (HTTPError, URLError, TimeoutError, ValueError, RuntimeError, KeyError, IndexError) as exc:
            detail = getattr(exc, "code", None)
            message = f"{self.t('error')}: {detail or str(exc)}"
            self.root.after(0, lambda: self._complete_request(error=message))

    def _complete_request(self, answer=None, label="", error=None):
        """Apply the result on Tk's UI thread and unlock the composer."""
        if error:
            self._append(error)
            if not self.prompt.get("1.0", "end").strip():
                self.prompt.configure(state="normal")
                # The failed request stays visible in the transcript and is
                # restored to the input so the user can retry it.
                last_user = next(
                    (item["content"] for item in reversed(self.history)
                     if item.get("role") == "user"),
                    ""
                )
                self.prompt.insert("1.0", last_user)
        else:
            self.history.append({"role": "assistant", "content": answer})
            self._append("EquaAI: " + answer + label)
        self.request_in_flight = False
        self.prompt.configure(state="normal")
        self.send_button.configure(state="normal")
        self.prompt.focus_set()


if __name__ == "__main__":
    window = tk.Tk()
    App(window)
    window.mainloop()
