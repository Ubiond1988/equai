"""EquaAI starter desktop client. Python 3.10+, standard library only."""
import json
import threading
import tkinter as tk
from tkinter import ttk, messagebox
from urllib.request import Request, urlopen
from urllib.error import URLError, HTTPError
from pathlib import Path
from i18n import LANGUAGES, detect_language, tr

ROOT = Path(__file__).resolve().parent
MODELS = json.loads((ROOT / "models.json").read_text(encoding="utf-8"))["models"]

class App:
    def __init__(self, root):
        self.root = root
        self.lang = detect_language()
        self.history = []
        self.root.title("EquaAI")
        self.root.geometry("940x700")
        self.root.minsize(720, 540)
        self.root.configure(bg="#101611")
        self._ui()

    def t(self, key): return tr(self.lang, key)

    def _ui(self):
        style = ttk.Style()
        style.theme_use("clam")
        style.configure("TFrame", background="#101611")
        style.configure("TLabel", background="#101611", foreground="#e7f0e9")
        style.configure("TButton", padding=8)
        style.configure("TCombobox", padding=5)
        top = ttk.Frame(self.root, padding=14); top.pack(fill="x")
        ttk.Label(top, text="EquaAI", font=("Segoe UI", 22, "bold"), foreground="#80e090").pack(side="left")
        self.lang_var = tk.StringVar(value=LANGUAGES[self.lang])
        langbox = ttk.Combobox(top, textvariable=self.lang_var, values=list(LANGUAGES.values()), state="readonly", width=14)
        langbox.pack(side="right"); langbox.bind("<<ComboboxSelected>>", self._language)
        panel = ttk.Frame(self.root, padding=(14, 0, 14, 10)); panel.pack(fill="x")
        self.backend = tk.StringVar(value="local")
        ttk.Label(panel, text=self.t("backend")).grid(row=0,column=0,sticky="w")
        ttk.Combobox(panel,textvariable=self.backend,values=["local","remote"],state="readonly",width=12).grid(row=0,column=1,padx=6)
        self.url = tk.StringVar(value="http://localhost:11434")
        ttk.Label(panel,text=self.t("url")).grid(row=0,column=2,padx=(12,4))
        ttk.Entry(panel,textvariable=self.url,width=34).grid(row=0,column=3,sticky="ew")
        ttk.Label(panel,text=self.t("model")).grid(row=1,column=0,sticky="w",pady=8)
        self.model = tk.StringVar(value=MODELS[-1]["id"])
        ttk.Combobox(panel,textvariable=self.model,values=[m["id"] for m in MODELS],width=34).grid(row=1,column=1,columnspan=2,sticky="ew",padx=6)
        self.key = tk.StringVar()
        ttk.Label(panel,text=self.t("key")).grid(row=1,column=3,sticky="w")
        ttk.Entry(panel,textvariable=self.key,show="•").grid(row=2,column=3,sticky="ew")
        panel.columnconfigure(3,weight=1)
        self.chat = tk.Text(self.root,wrap="word",bg="#17221a",fg="#e7f0e9",insertbackground="white",font=("Segoe UI",11),state="disabled",padx=12,pady=12)
        self.chat.pack(fill="both",expand=True,padx=14,pady=6)
        bottom = ttk.Frame(self.root,padding=14); bottom.pack(fill="x")
        self.prompt = tk.Text(bottom,height=4,wrap="word",font=("Segoe UI",11)); self.prompt.pack(side="left",fill="x",expand=True)
        ttk.Button(bottom,text=self.t("send"),command=self.send).pack(side="left",padx=(8,0))
        self._append(self.t("ready"))

    def _language(self, _event=None):
        label=self.lang_var.get()
        self.lang=next((k for k,v in LANGUAGES.items() if v==label),"en")
        self.root.title("EquaAI")

    def _append(self, text):
        self.chat.configure(state="normal"); self.chat.insert("end",text+"\n\n"); self.chat.see("end"); self.chat.configure(state="disabled")

    def send(self):
        prompt=self.prompt.get("1.0","end").strip()
        if not prompt: return
        self.prompt.delete("1.0","end")
        self._append("You: "+prompt)
        self.history.append({"role":"user","content":prompt})
        threading.Thread(target=self._request,args=(list(self.history),),daemon=True).start()

    def _request(self, messages):
        try:
            base=self.url.get().strip().rstrip("/")
            model=self.model.get().strip()
            if self.backend.get()=="local":
                endpoint=base+"/api/chat"
                payload={"model":model,"messages":messages,"stream":False}
            else:
                endpoint=base+"/chat/completions"
                payload={"model":model,"messages":messages,"stream":False}
            headers={"Content-Type":"application/json"}
            if self.backend.get()=="remote" and self.key.get().strip():
                headers["Authorization"]="Bearer "+self.key.get().strip()
            req=Request(endpoint,data=json.dumps(payload).encode(),headers=headers,method="POST")
            with urlopen(req,timeout=600) as response: data=json.loads(response.read().decode("utf-8"))
            answer=(data.get("message",{}).get("content","") if self.backend.get()=="local" else data.get("choices",[{}])[0].get("message",{}).get("content",""))
            if not answer: raise RuntimeError("Empty response")
            self.history.append({"role":"assistant","content":answer})
            self.root.after(0,lambda:self._append("EquaAI: "+answer))
        except (HTTPError,URLError,TimeoutError,ValueError,RuntimeError,KeyError,IndexError) as exc:
            self.root.after(0,lambda:self._append(self.t("error")+": "+str(exc)))

if __name__=="__main__":
    window=tk.Tk()
    App(window)
    window.mainloop()
