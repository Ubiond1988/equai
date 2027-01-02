import { Capacitor } from "@capacitor/core";
import { SpeechRecognition } from "@capacitor-community/speech-recognition";
import { TextToSpeech } from "@capacitor-community/text-to-speech";

// Native implementations are used by the Android APK. The ordinary web app
// keeps its browser-based fallback and does not request microphone permission.
export const isNative = Capacitor.isNativePlatform();
export { SpeechRecognition, TextToSpeech };
