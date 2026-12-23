"""Assistente diagnostico locale per il client desktop EquaAI.

Esegue controlli non invasivi. L'analisi IA è facoltativa e invia soltanto
un riepilogo tecnico minimizzato al backend già configurato dall'utente.
Non applica modifiche al sistema o ai file.
"""
import json
import platform
import tkinter as tk
from tkinter import ttk, messagebox
from urllib.request import Request, urlopen
from urllib.error import URLError, HTTPError
from urllib.parse import urlparse


def open_doctor(app):
    window = tk.Toplevel(app.root)
    window.title("EquaAI Doctor — Diagnostica assistita")
    window.geometry("680x560")
    window.minsize(520, 420)
    window.configure(bg="#101611")

    style = ttk.Style(window)
    style.configure("Doctor.TFrame", background="#111c2e")
    style.configure("Doctor.TLabel", background="#111c2e", foreground="#e8eef8")
    style.configure("Doctor.Title.TLabel", background="#101611", foreground="#7ee5aa",
                    font=("Segoe UI", 15, "bold"))

    shell = ttk.Frame(window, padding=14)
    shell.pack(fill="both", expand=True)
    ttk.Label(shell, text="EQUAAI DOCTOR", style="Doctor.Title.TLabel").pack(anchor="w")
    ttk.Label(shell, text="Diagnosi locale e suggerimenti: nessuna riparazione viene applicata senza conferma.",
              wraplength=620).pack(anchor="w", pady=(4, 12))

    card = ttk.Frame(shell, style="Doctor.TFrame", padding=12)
    card.pack(fill="both", expand=True)
    results = tk.Text(card, wrap="word", bg="#0d1728", fg="#e8eef8",
                      insertbackground="white", font=("Segoe UI", 10),
                      relief="flat", padx=10, pady=10)
    results.pack(fill="both", expand=True)

    def collect():
        mode = app.backend.get()
        endpoint = app.url.get().strip()
        parsed = urlparse(endpoint)
        checks = [
            ("Python", True, platform.python_version()),
            ("Sistema", True, platform.system() + " " + platform.release()),
            ("Modalità backend", mode in ("local", "gateway", "remote"), mode),
            ("Indirizzo server", parsed.scheme in ("http", "https") and bool(parsed.netloc),
             "URL valido" if parsed.scheme in ("http", "https") and parsed.netloc else "URL non valido"),
            ("Modello", bool(app.model.get().strip()), "Selezionato" if app.model.get().strip() else "Non selezionato"),
            ("Token", mode == "local" or bool(app.key.get().strip()),
             "Presente (valore nascosto)" if app.key.get().strip() else "Non configurato; non serve per tutti i backend locali"),
            ("Consenso remoto", mode == "local" or bool(app.cloud_consent.get()),
             "Attivo" if app.cloud_consent.get() else "Non attivo"),
        ]
        return checks

    def render():
        checks = collect()
        results.configure(state="normal")
        results.delete("1.0", "end")
        for name, ok, detail in checks:
            results.insert("end", ("[OK] " if ok else "[DA CONTROLLARE] ") + name + ": " + detail + "\n")
        results.insert("end", "\nSuggerimenti sicuri:\n")
        for name, ok, _detail in checks:
            if not ok:
                advice = {
                    "Modalità backend": "Scegli local, gateway o remote in base al servizio effettivamente disponibile.",
                    "Indirizzo server": "Controlla URL, porta e protocollo. Sul telefono localhost non indica il PC.",
                    "Modello": "Seleziona un modello installato o disponibile sul provider.",
                    "Token": "Inserisci solo il token previsto dal Gateway; mai una chiave provider in chat.",
                    "Consenso remoto": "Attiva il consenso solo se vuoi inviare messaggi a un servizio esterno.",
                }.get(name, "Controlla la configurazione e riprova.")
                results.insert("end", "- " + advice + "\n")
        results.insert("end", "\nNessun file o impostazione è stato modificato.\n")
        results.configure(state="disabled")
        return checks

    def ask_ai():
        checks = collect()
        if app.backend.get() in ("gateway", "remote") and not app.cloud_consent.get():
            messagebox.showwarning("Consenso richiesto",
                                   "Attiva il consenso remoto prima di inviare il riepilogo tecnico.", parent=window)
            return
        mode = app.backend.get()
        endpoint = app.url.get().strip().rstrip("/")
        token = app.key.get().strip()
        if mode in ("gateway", "remote") and not token:
            messagebox.showwarning("Token mancante", "Configura il token previsto dal backend.", parent=window)
            return
        if mode == "local" and not messagebox.askyesno(
                "Analisi locale", "Vuoi inviare il riepilogo tecnico al modello locale configurato?", parent=window):
            return
        summary = "\n".join(("OK" if ok else "ATTENZIONE") + " — " + name + ": " + detail
                             for name, ok, detail in checks)
        if not messagebox.askyesno(
                "Conferma invio", "Inviare al modello soltanto il riepilogo tecnico qui sotto?\n\n"
                + summary[:1400], parent=window):
            return
        try:
            if mode == "local":
                url = endpoint + "/api/chat"
                payload = {"model": app.model.get().strip(), "stream": False,
                           "messages": [{"role": "system", "content": "Sei EquaAI Doctor. Analizza solo dati tecnici minimizzati. Distingui fatti e ipotesi. Non fingere di aver eseguito riparazioni. Suggerisci passaggi reversibili e chiedi conferma prima di ogni modifica. Rispondi in italiano."},
                                        {"role": "user", "content": "Analizza questi controlli locali EquaAI:\n" + summary}]}
            else:
                url = endpoint + ("/v1/chat/completions" if mode == "gateway" else "/chat/completions")
                payload = {"model": "auto" if mode == "gateway" else app.model.get().strip(),
                           "stream": False,
                           "messages": [{"role": "system", "content": "Sei EquaAI Doctor. Analizza solo dati tecnici minimizzati. Distingui fatti e ipotesi. Non fingere di aver eseguito riparazioni. Suggerisci passaggi reversibili e chiedi conferma prima di ogni modifica. Rispondi in italiano."},
                                        {"role": "user", "content": "Analizza questi controlli locali EquaAI:\n" + summary}]}
            headers = {"Content-Type": "application/json"}
            if mode in ("gateway", "remote") and token:
                headers["Authorization"] = "Bearer " + token
            req = Request(url, data=json.dumps(payload).encode("utf-8"),
                          headers=headers, method="POST")
            with urlopen(req, timeout=60) as response:
                data = json.loads(response.read().decode("utf-8"))
            answer = (data.get("message", {}).get("content", "") if mode == "local"
                      else data.get("choices", [{}])[0].get("message", {}).get("content", ""))
            if not answer:
                raise RuntimeError("Il modello non ha restituito una risposta.")
            results.configure(state="normal")
            results.insert("end", "\nANALISI IA — PROPOSTA, NON RIPARAZIONE\n" + answer + "\n")
            results.configure(state="disabled")
        except (HTTPError, URLError, TimeoutError, ValueError, RuntimeError, KeyError, IndexError) as exc:
            messagebox.showerror("Analisi non riuscita", str(exc), parent=window)

    actions = ttk.Frame(shell)
    actions.pack(fill="x", pady=(10, 0))
    ttk.Button(actions, text="Esegui controlli", command=render).pack(side="left")
    ttk.Button(actions, text="Analizza con IA…", command=ask_ai).pack(side="left", padx=8)
    ttk.Button(actions, text="Chiudi", command=window.destroy).pack(side="right")
    render()
