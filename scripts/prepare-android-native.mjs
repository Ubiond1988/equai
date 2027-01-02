import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(SCRIPT_DIR, "..");

const PERMISSIONS = `
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-permission android:name="android.permission.BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation" />
    <uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.NFC" />
    <uses-permission android:name="android.permission.USE_BIOMETRIC" />
    <uses-permission android:name="android.permission.VIBRATE" />
    <uses-permission android:name="android.permission.ACTIVITY_RECOGNITION" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />`;

const OPTIONAL_FEATURES = `
    <uses-feature android:name="android.hardware.camera.flash" android:required="false" />
    <uses-feature android:name="android.hardware.bluetooth_le" android:required="false" />
    <uses-feature android:name="android.hardware.nfc" android:required="false" />
    <uses-feature android:name="android.hardware.consumerir" android:required="false" />
    <uses-feature android:name="android.hardware.uwb" android:required="false" />
    <uses-feature android:name="android.hardware.usb.host" android:required="false" />
    <uses-feature android:name="android.hardware.telephony" android:required="false" />
    <uses-feature android:name="android.hardware.location.gps" android:required="false" />
    <uses-feature android:name="android.hardware.location.network" android:required="false" />`;

export function patchAndroidManifest(source) {
  if (!/<manifest\b[^>]*>/.test(source)) {
    throw new Error("Generated AndroidManifest.xml has no manifest root.");
  }
  let output = source;
  const additions = [
    ...PERMISSIONS.matchAll(/<uses-permission\b[^>]*android:name="([^"]+)"[^>]*\/>/g)
  ].map(match => match[0]);
  const missingPermissions = additions.filter(tag => {
    const name = tag.match(/android:name="([^"]+)"/)?.[1];
    return name && !new RegExp(`<uses-permission\\b[^>]*android:name="${name.replaceAll(".", "\\.")}"`).test(output);
  });
  const features = [
    ...OPTIONAL_FEATURES.matchAll(/<uses-feature\b[^>]*android:name="([^"]+)"[^>]*\/>/g)
  ].map(match => match[0]);
  const missingFeatures = features.filter(tag => {
    const name = tag.match(/android:name="([^"]+)"/)?.[1];
    return name && !new RegExp(`<uses-feature\\b[^>]*android:name="${name.replaceAll(".", "\\.")}"`).test(output);
  });
  const block = [...missingPermissions, ...missingFeatures].join("\n");
  if (block) output = output.replace(/(<manifest\b[^>]*>)/, `$1\n${block}`);
  return output;
}

export function patchMainActivity(source) {
  if (!/extends\s+BridgeActivity/.test(source)) {
    throw new Error("Generated MainActivity does not extend Capacitor BridgeActivity.");
  }
  const pluginImport = "import org.equai.mobile.plugins.EquaAIDevicePlugin;";
  const bundleImport = "import android.os.Bundle;";
  if (!source.includes(pluginImport)) {
    const bridgeImport = "import com.getcapacitor.BridgeActivity;";
    if (!source.includes(bridgeImport)) throw new Error("BridgeActivity import not found.");
    source = source.replace(bridgeImport, source.includes(bundleImport)
      ? `${bridgeImport}\n${pluginImport}`
      : `${bridgeImport}\n${bundleImport}\n${pluginImport}`);
  } else if (!source.includes(bundleImport)) {
    source = source.replace(/(package\s+[^;]+;)/, `$1\n${bundleImport}`);
  }

  if (/registerPlugin\(EquaAIDevicePlugin\.class\)/.test(source)) return source;
  const onCreate = /(@Override\s*)?public\s+void\s+onCreate\s*\(\s*Bundle\s+savedInstanceState\s*\)\s*\{/;
  if (onCreate.test(source)) {
    source = source.replace(onCreate, match => `${match}\n        registerPlugin(EquaAIDevicePlugin.class);`);
    return source;
  }

  const classOpening = /(public\s+class\s+MainActivity\s+extends\s+BridgeActivity\s*\{)/;
  if (!classOpening.test(source)) throw new Error("Could not locate MainActivity class declaration.");
  source = source.replace(classOpening, `$1
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(EquaAIDevicePlugin.class);
        super.onCreate(savedInstanceState);
    }
`);
  return source;
}

export async function prepareAndroidProject({ repoRoot = DEFAULT_ROOT, androidRoot = path.join(repoRoot, "android") } = {}) {
  const pluginSource = path.join(repoRoot, "native", "android", "EquaAIDevicePlugin.java");
  const javaTarget = path.join(androidRoot, "app", "src", "main", "java", "org", "equai", "mobile", "plugins", "EquaAIDevicePlugin.java");
  const manifestPath = path.join(androidRoot, "app", "src", "main", "AndroidManifest.xml");
  const activityPath = path.join(androidRoot, "app", "src", "main", "java", "org", "equai", "mobile", "MainActivity.java");

  await mkdir(path.dirname(javaTarget), { recursive: true });
  await cp(pluginSource, javaTarget);

  const manifest = await readFile(manifestPath, "utf8");
  await writeFile(manifestPath, patchAndroidManifest(manifest), "utf8");

  const activity = await readFile(activityPath, "utf8");
  await writeFile(activityPath, patchMainActivity(activity), "utf8");

  return { plugin: javaTarget, manifest: manifestPath, activity: activityPath };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  prepareAndroidProject()
    .then(result => {
      process.stdout.write("EquaAI native Android bridge prepared.\n");
      process.stdout.write(`Plugin: ${result.plugin}\n`);
    })
    .catch(error => {
      process.stderr.write(`Android native preparation failed: ${error.message}\n`);
      process.exitCode = 1;
    });
}
