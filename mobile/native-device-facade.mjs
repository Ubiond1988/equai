const METHODS = [
  "getCapabilities",
  "getDeviceProfile",
  "sampleSensor",
  "getCurrentLocation",
  "testTorch",
  "testVibration",
  "scanBluetoothLe",
  "stopBluetoothLeScan",
  "startNfcScan",
  "stopNfcScan",
  "authenticateBiometric",
  "getBiometricStatus",
  "openAppSettings"
];

export function createNativeDeviceFacade(capacitor, plugin) {
  const isAvailable = () => {
    try {
      return capacitor?.isNativePlatform?.() === true &&
        capacitor?.getPlatform?.() === "android";
    } catch {
      return false;
    }
  };

  const invoke = async (method, options = {}) => {
    if (!isAvailable()) {
      throw new Error("La funzione richiede l'app Android EquaAI installata.");
    }
    const fn = plugin?.[method];
    if (typeof fn !== "function") {
      throw new Error("La funzione nativa " + method + " non è disponibile in questa build.");
    }
    return fn.call(plugin, options);
  };

  const facade = {
    isAvailable,
    ...Object.fromEntries(METHODS.map(method => [method, options => invoke(method, options)])),
    async addListener(eventName, listener) {
      if (!isAvailable()) throw new Error("Gli eventi nativi sono disponibili solo nell'APK Android.");
      if (typeof plugin?.addListener !== "function") {
        throw new Error("Gli eventi nativi non sono disponibili in questa build.");
      }
      return plugin.addListener(eventName, listener);
    }
  };
  return Object.freeze(facade);
}
