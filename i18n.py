"""Small translation layer for the EquaAI starter client."""
import locale

LANGUAGES = {
    "it": "Italiano", "en": "English", "es": "Español",
    "fr": "Français", "de": "Deutsch", "pt": "Português",
    "ar": "العربية", "zh": "中文", "hi": "हिन्दी",
}

TEXT = {
 "it": {"title":"EquaAI","backend":"Motore","local":"Ollama locale","remote":"API compatibile OpenAI","url":"URL servizio","model":"Modello","key":"Chiave API","send":"Invia","new":"Nuova chat","ready":"Pronto. Seleziona un modello e scrivi un messaggio.","error":"Errore"},
 "en": {"title":"EquaAI","backend":"Backend","local":"Local Ollama","remote":"OpenAI-compatible API","url":"Service URL","model":"Model","key":"API key","send":"Send","new":"New chat","ready":"Ready. Select a model and enter a message.","error":"Error"},
 "es": {"title":"EquaAI","backend":"Motor","local":"Ollama local","remote":"API compatible con OpenAI","url":"URL del servicio","model":"Modelo","key":"Clave API","send":"Enviar","new":"Nuevo chat","ready":"Listo. Selecciona un modelo y escribe un mensaje.","error":"Error"},
 "fr": {"title":"EquaAI","backend":"Moteur","local":"Ollama local","remote":"API compatible OpenAI","url":"URL du service","model":"Modèle","key":"Clé API","send":"Envoyer","new":"Nouvelle discussion","ready":"Prêt. Choisissez un modèle et écrivez un message.","error":"Erreur"},
 "de": {"title":"EquaAI","backend":"Backend","local":"Lokales Ollama","remote":"OpenAI-kompatible API","url":"Dienst-URL","model":"Modell","key":"API-Schlüssel","send":"Senden","new":"Neuer Chat","ready":"Bereit. Modell auswählen und Nachricht eingeben.","error":"Fehler"},
 "pt": {"title":"EquaAI","backend":"Motor","local":"Ollama local","remote":"API compatível com OpenAI","url":"URL do serviço","model":"Modelo","key":"Chave API","send":"Enviar","new":"Nova conversa","ready":"Pronto. Escolha um modelo e escreva uma mensagem.","error":"Erro"},
 "ar": {"title":"EquaAI","backend":"المحرك","local":"Ollama محلي","remote":"واجهة متوافقة مع OpenAI","url":"رابط الخدمة","model":"النموذج","key":"مفتاح API","send":"إرسال","new":"محادثة جديدة","ready":"جاهز. اختر نموذجاً واكتب رسالة.","error":"خطأ"},
 "zh": {"title":"EquaAI","backend":"后端","local":"本地 Ollama","remote":"兼容 OpenAI 的 API","url":"服务地址","model":"模型","key":"API 密钥","send":"发送","new":"新对话","ready":"已就绪。请选择模型并输入消息。","error":"错误"},
 "hi": {"title":"EquaAI","backend":"बैकएंड","local":"स्थानीय Ollama","remote":"OpenAI-संगत API","url":"सेवा URL","model":"मॉडल","key":"API कुंजी","send":"भेजें","new":"नई चैट","ready":"तैयार। मॉडल चुनें और संदेश लिखें।","error":"त्रुटि"},
}

def detect_language():
    try:
        lang = (locale.getlocale()[0] or "en").split("_")[0].split("-")[0].lower()
        return lang if lang in LANGUAGES else "en"
    except (ValueError, TypeError):
        return "en"

def tr(language, key):
    return TEXT.get(language, TEXT["en"]).get(key, TEXT["en"].get(key, key))
