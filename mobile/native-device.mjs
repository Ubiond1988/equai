import { Capacitor, registerPlugin } from "@capacitor/core";
import { createNativeDeviceFacade } from "./native-device-facade.mjs";

const nativePlugin = registerPlugin("EquaAIDevice");
const nativeDevice = createNativeDeviceFacade(Capacitor, nativePlugin);

if (typeof window !== "undefined") {
  window.EquaAINativeDevice = nativeDevice;
}

export default nativeDevice;
export { nativeDevice };
