import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  patchAndroidManifest,
  patchMainActivity,
  prepareAndroidProject
} from "./prepare-android-native.mjs";

test("manifest adds optional features and just-in-time permission declarations", () => {
  const original = '<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application /></manifest>';
  const updated = patchAndroidManifest(original);
  assert.match(updated, /android.permission.CAMERA/);
  assert.match(updated, /android.permission.BLUETOOTH_SCAN/);
  assert.match(updated, /android.permission.ACTIVITY_RECOGNITION/);
  assert.match(updated, /android.permission.VIBRATE/);
  assert.match(updated, /neverForLocation/);
  assert.match(updated, /android.hardware.uwb" android:required="false"/);
  assert.match(updated, /android.hardware.nfc" android:required="false"/);
});

test("manifest patch is idempotent and preserves existing declarations", () => {
  const original = '<manifest xmlns:android="http://schemas.android.com/apk/res/android"><uses-permission android:name="android.permission.CAMERA" /><application /></manifest>';
  const once = patchAndroidManifest(original);
  const twice = patchAndroidManifest(once);
  assert.equal((twice.match(/android.permission.CAMERA/g) || []).length, 1);
  assert.equal(twice, once);
});

test("MainActivity registers the local plugin before BridgeActivity initialization", () => {
  const source = `package org.equai.mobile;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {}
`;
  const updated = patchMainActivity(source);
  assert.match(updated, /registerPlugin\(EquaAIDevicePlugin.class\);\s*super\.onCreate/);
  assert.match(updated, /import org\.equai\.mobile\.plugins\.EquaAIDevicePlugin;/);
  assert.equal(patchMainActivity(updated), updated);
});

test("MainActivity with an existing onCreate receives a single registration", () => {
  const source = `package org.equai.mobile;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
 @Override public void onCreate(Bundle savedInstanceState) {
   super.onCreate(savedInstanceState);
 }
}
`;
  const updated = patchMainActivity(source);
  assert.equal((updated.match(/registerPlugin\(EquaAIDevicePlugin.class\)/g) || []).length, 1);
  assert.ok(updated.indexOf("registerPlugin(EquaAIDevicePlugin.class)") < updated.indexOf("super.onCreate"));
});

test("preparation copies the plugin and patches the generated Android project", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "equai-native-"));
  try {
    const android = path.join(root, "android");
    const source = path.join(root, "native/android");
    const javaDir = path.join(android, "app/src/main/java/org/equai/mobile");
    await mkdir(source, { recursive: true });
    await mkdir(javaDir, { recursive: true });
    await mkdir(path.join(android, "app/src/main"), { recursive: true });
    await writeFile(path.join(source, "EquaAIDevicePlugin.java"), "package org.equai.mobile.plugins;\n", "utf8");
    await writeFile(path.join(android, "app/src/main/AndroidManifest.xml"), '<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application /></manifest>', "utf8");
    await writeFile(path.join(javaDir, "MainActivity.java"), "package org.equai.mobile;\nimport com.getcapacitor.BridgeActivity;\npublic class MainActivity extends BridgeActivity {}\n", "utf8");
    const result = await prepareAndroidProject({ repoRoot: root, androidRoot: android });
    assert.equal(await readFile(result.plugin, "utf8"), "package org.equai.mobile.plugins;\n");
    assert.match(await readFile(result.manifest, "utf8"), /android.permission.BLUETOOTH_SCAN/);
    assert.match(await readFile(result.activity, "utf8"), /registerPlugin\(EquaAIDevicePlugin.class\)/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
