package org.equai.mobile.plugins;

import android.Manifest;
import android.app.Activity;
import android.app.ActivityManager;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.pm.ConfigurationInfo;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.hardware.ConsumerIrManager;
import android.hardware.biometrics.BiometricPrompt;
import android.hardware.fingerprint.FingerprintManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.provider.Settings;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.nfc.tech.Ndef;
import android.hardware.usb.UsbManager;
import android.os.BatteryManager;
import android.os.Build;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.StatFs;
import android.os.SystemClock;
import android.util.DisplayMetrics;
import android.view.WindowManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.Executor;

/**
 * Local-only Android capability bridge.
 *
 * The bridge reports coarse capabilities and short-lived diagnostics. It does
 * not expose serial numbers, MAC addresses, IMEI, SSIDs, biometric material,
 * or raw NFC payloads. Radio/camera actions require a user-triggered call.
 */
@CapacitorPlugin(
    name = "EquaAIDevice",
    permissions = {
        @Permission(alias = "camera", strings = { Manifest.permission.CAMERA }),
        @Permission(alias = "bleScan", strings = { Manifest.permission.BLUETOOTH_SCAN }),
        @Permission(alias = "locationCoarse", strings = { Manifest.permission.ACCESS_COARSE_LOCATION }),
        @Permission(alias = "locationFine", strings = { Manifest.permission.ACCESS_FINE_LOCATION }),
        @Permission(alias = "activityRecognition", strings = { Manifest.permission.ACTIVITY_RECOGNITION })
    }
)
public class EquaAIDevicePlugin extends Plugin implements NfcAdapter.ReaderCallback {
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private NfcAdapter nfcAdapter;
    private boolean nfcScanning = false;

    private BluetoothLeScanner activeBleScanner;
    private ScanCallback activeBleCallback;
    private PluginCall activeBleCall;
    private Runnable activeBleTimeout;
    private final Set<Integer> activeBleDeviceHashes = new HashSet<>();
    private long activeBleStartedAt = 0L;

    private String activeTorchCameraId;
    private PluginCall activeTorchCall;
    private Runnable activeTorchTimeout;

    private PluginCall activeLocationCall;
    private LocationListener activeLocationListener;
    private Runnable activeLocationTimeout;

    private final Set<SensorSession> sensorSessions = new HashSet<>();

    @PluginMethod
    public void getCapabilities(PluginCall call) {
        try {
            Context context = getContext();
            PackageManager pm = context.getPackageManager();
            SensorManager sensorManager = (SensorManager) context.getSystemService(Context.SENSOR_SERVICE);
            List<Sensor> sensors = sensorManager == null
                ? Collections.<Sensor>emptyList()
                : sensorManager.getSensorList(Sensor.TYPE_ALL);

            JSArray sensorArray = new JSArray();
            Set<Integer> seen = new HashSet<>();
            for (Sensor sensor : sensors) {
                if (seen.add(sensor.getType())) {
                    JSObject item = new JSObject();
                    item.put("type", sensor.getType());
                    item.put("name", sensorLabel(sensor.getType()));
                    sensorArray.put(item);
                }
            }

            JSObject permissions = new JSObject();
            for (String alias : Arrays.asList("camera", "bleScan", "locationCoarse", "locationFine", "activityRecognition")) {
                PermissionState state = getPermissionState(alias);
                if ("locationCoarse".equals(alias) || "locationFine".equals(alias)) {
                    permissions.put(alias, state == null ? "unknown" : state.toString().toLowerCase(Locale.ROOT));
                    permissions.put("location", hasLocationPermission() ? "granted" : "not-granted");
                    permissions.put("locationPrecision", hasFineLocationPermission() ? "fine" :
                        (hasLocationPermission() ? "coarse" : "not-granted"));
                } else {
                    permissions.put(alias, state == null ? "unknown" : state.toString().toLowerCase(Locale.ROOT));
                }
            }

            JSObject result = new JSObject();
            result.put("native", true);
            result.put("platform", "android");
            result.put("sdkInt", Build.VERSION.SDK_INT);
            result.put("androidRelease", Build.VERSION.RELEASE);
            result.put("manufacturer", Build.MANUFACTURER);
            result.put("model", Build.MODEL);
            result.put("deviceCode", Build.DEVICE);
            result.put("sensorCount", seen.size());
            result.put("sensors", sensorArray);
            result.put("permissions", permissions);
            result.put("features", new JSObject()
                .put("cameraFlash", pm.hasSystemFeature(PackageManager.FEATURE_CAMERA_FLASH))
                .put("bluetooth", pm.hasSystemFeature(PackageManager.FEATURE_BLUETOOTH))
                .put("bluetoothLe", pm.hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE))
                .put("nfc", pm.hasSystemFeature(PackageManager.FEATURE_NFC))
                .put("uwb", pm.hasSystemFeature("android.hardware.uwb"))
                .put("infrared", pm.hasSystemFeature(PackageManager.FEATURE_CONSUMER_IR))
                .put("usbHost", pm.hasSystemFeature(PackageManager.FEATURE_USB_HOST))
                .put("telephonyHardware", pm.hasSystemFeature(PackageManager.FEATURE_TELEPHONY))
                .put("touchscreen", pm.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN))
                .put("biometricPrompt", Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)
                .put("locationGps", pm.hasSystemFeature(PackageManager.FEATURE_LOCATION_GPS))
                .put("locationNetwork", pm.hasSystemFeature(PackageManager.FEATURE_LOCATION_NETWORK))
                .put("usbAttachedDeviceCount", getUsbDeviceCount(context)));
            ConsumerIrManager irManager = (ConsumerIrManager) context.getSystemService(Context.CONSUMER_IR_SERVICE);
            if (irManager != null && irManager.hasIrEmitter()) {
                JSArray carrierRanges = new JSArray();
                for (ConsumerIrManager.CarrierFrequencyRange range : irManager.getCarrierFrequencies()) {
                    carrierRanges.put(new JSObject().put("minHz", range.getMinFrequency())
                        .put("maxHz", range.getMaxFrequency()));
                }
                result.put("infraredCarrierRanges", carrierRanges);
            }
            call.resolve(result);
        } catch (Exception ex) {
            call.reject("Native capability inventory failed: " + ex.getMessage(), "NATIVE_CAPABILITY_ERROR", ex);
        }
    }

    @PluginMethod
    public void getDeviceProfile(PluginCall call) {
        try {
            Context context = getContext();
            JSObject result = new JSObject();
            result.put("platform", "android");
            result.put("sdkInt", Build.VERSION.SDK_INT);
            result.put("cpuCores", Runtime.getRuntime().availableProcessors());
            result.put("supportedAbis", new JSArray(Build.SUPPORTED_ABIS));

            ActivityManager activityManager = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
            if (activityManager != null) {
                ActivityManager.MemoryInfo memory = new ActivityManager.MemoryInfo();
                activityManager.getMemoryInfo(memory);
                result.put("totalRamBytes", memory.totalMem);
                result.put("availableRamBytes", memory.availMem);
                result.put("lowMemory", memory.lowMemory);
            }

            StatFs storage = new StatFs(context.getFilesDir().getAbsolutePath());
            result.put("appStorageAvailableBytes", storage.getAvailableBytes());

            Intent battery = context.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            if (battery != null) {
                int level = battery.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
                int scale = battery.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
                if (level >= 0 && scale > 0) result.put("batteryPercent", Math.round(level * 100f / scale));
                int status = battery.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
                result.put("charging", status == BatteryManager.BATTERY_STATUS_CHARGING ||
                    status == BatteryManager.BATTERY_STATUS_FULL);
                int tempTenths = battery.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, -1);
                if (tempTenths >= 0) result.put("batteryTemperatureC", tempTenths / 10.0);
            }

            android.os.Vibrator vibrator = (android.os.Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
            result.put("hasVibrator", vibrator != null && vibrator.hasVibrator());
            android.media.AudioManager audioManager = (android.media.AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
            if (audioManager != null) {
                JSArray outputTypes = new JSArray();
                for (android.media.AudioDeviceInfo device : audioManager.getDevices(android.media.AudioManager.GET_DEVICES_OUTPUTS)) {
                    outputTypes.put(audioOutputType(device.getType()));
                }
                result.put("audioOutputTypes", outputTypes);
            }

            PowerManager powerManager = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
            if (powerManager != null) {
                result.put("powerSaveMode", powerManager.isPowerSaveMode());
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    result.put("thermalStatus", thermalLabel(powerManager.getCurrentThermalStatus()));
                } else {
                    result.put("thermalStatus", "not-exposed-before-android-10");
                }
            }

            result.put("connectivity", getConnectivitySnapshot(context));
            ConfigurationInfo config = activityManager == null
                ? null : activityManager.getDeviceConfigurationInfo();
            if (config != null) result.put("openGlesVersion", String.format(Locale.ROOT, "%d.%d",
                (config.reqGlEsVersion >> 16) & 0xffff, config.reqGlEsVersion & 0xffff));

            WindowManager windowManager = (WindowManager) context.getSystemService(Context.WINDOW_SERVICE);
            if (windowManager != null) {
                DisplayMetrics metrics = new DisplayMetrics();
                windowManager.getDefaultDisplay().getRealMetrics(metrics);
                result.put("screenWidthPx", metrics.widthPixels);
                result.put("screenHeightPx", metrics.heightPixels);
                result.put("density", metrics.density);
            }

            call.resolve(result);
        } catch (Exception ex) {
            call.reject("Native device profile failed: " + ex.getMessage(), "NATIVE_PROFILE_ERROR", ex);
        }
    }

    @PluginMethod
    public void sampleSensor(PluginCall call) {
        String requested = call.getString("sensor", "").toLowerCase(Locale.ROOT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
            ("step-counter".equals(requested) || "step-detector".equals(requested)) &&
            getPermissionState("activityRecognition") != PermissionState.GRANTED) {
            requestPermissionForAlias("activityRecognition", call, "activityRecognitionPermissionCallback");
            return;
        }
        startSensorSample(call, requested);
    }

    @PermissionCallback
    private void activityRecognitionPermissionCallback(PluginCall call) {
        if (getPermissionState("activityRecognition") == PermissionState.GRANTED) {
            startSensorSample(call, call.getString("sensor", "").toLowerCase(Locale.ROOT));
        } else {
            call.reject("Physical activity permission was denied. Step data was not read.", "PERMISSION_DENIED");
        }
    }

    private void startSensorSample(PluginCall call, String requested) {
        int sensorType = sensorTypeFor(requested);
        if (sensorType < 0) {
            call.reject("Unsupported sensor name.", "UNSUPPORTED_SENSOR");
            return;
        }
        SensorManager manager = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
        Sensor sensor = manager == null ? null : manager.getDefaultSensor(sensorType);
        if (sensor == null) {
            call.reject("This sensor is not available on this device.", "SENSOR_NOT_PRESENT");
            return;
        }

        SensorSession session = new SensorSession(manager, sensor, call);
        sensorSessions.add(session);
        call.setKeepAlive(true);
        try {
            if (!manager.registerListener(session, sensor, SensorManager.SENSOR_DELAY_NORMAL, mainHandler)) {
                session.fail("Android refused to register this sensor.", "SENSOR_UNAVAILABLE");
                return;
            }
            session.timeout = () -> session.fail("No sensor sample received within 3 seconds.", "SENSOR_TIMEOUT");
            mainHandler.postDelayed(session.timeout, 3000);
        } catch (SecurityException ex) {
            session.fail("Android denied access to this sensor.", "PERMISSION_DENIED");
        } catch (Exception ex) {
            session.fail("Could not start sensor sample: " + ex.getMessage(), "SENSOR_ERROR");
        }
    }

    private boolean hasLocationPermission() {
        return getContext().checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
            hasFineLocationPermission();
    }

    private boolean hasFineLocationPermission() {
        return getContext().checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @PluginMethod
    public void getCurrentLocation(PluginCall call) {
        if (!hasLocationPermission()) {
            requestPermissionForAlias("locationCoarse", call, "locationCoarsePermissionCallback");
            return;
        }
        startOneShotLocation(call);
    }

    @PermissionCallback
    private void locationCoarsePermissionCallback(PluginCall call) {
        if (hasLocationPermission()) {
            startOneShotLocation(call);
        } else {
            call.reject("Location permission was denied. No location was read.", "PERMISSION_DENIED");
        }
    }

    private void startOneShotLocation(PluginCall call) {
        if (activeLocationCall != null) {
            call.reject("A one-shot location request is already active.", "LOCATION_REQUEST_ACTIVE");
            return;
        }
        LocationManager manager = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        if (manager == null) {
            call.reject("Android location service is unavailable.", "LOCATION_UNAVAILABLE");
            return;
        }
        String provider = null;
        try {
            if (hasFineLocationPermission() && manager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                provider = LocationManager.GPS_PROVIDER;
            } else if (manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                provider = LocationManager.NETWORK_PROVIDER;
            }
        } catch (SecurityException ex) {
            call.reject("Android denied access to location providers.", "PERMISSION_DENIED", ex);
            return;
        }
        if (provider == null) {
            call.reject("No location provider is currently enabled.", "LOCATION_DISABLED");
            return;
        }

        activeLocationCall = call;
        call.setKeepAlive(true);
        activeLocationTimeout = () -> finishLocation(null, "Location fix timed out after 15 seconds.", "LOCATION_TIMEOUT");
        mainHandler.postDelayed(activeLocationTimeout, 15000);
        try {
            activeLocationListener = new LocationListener() {
                @Override public void onLocationChanged(Location location) {
                    finishLocation(location, location == null ? "Android did not return a location fix." : null,
                        location == null ? "LOCATION_UNAVAILABLE" : null);
                }
                @Override public void onProviderEnabled(String name) {}
                @Override public void onProviderDisabled(String name) {}
                @Override public void onStatusChanged(String providerName, int status, android.os.Bundle extras) {}
            };
            // requestSingleUpdate is deprecated but remains available on the full Capacitor minSdk range.
            // It is a one-shot foreground request; the listener is removed on success, timeout or pause.
            manager.requestSingleUpdate(provider, activeLocationListener, mainHandler.getLooper());
        } catch (SecurityException ex) {
            finishLocation(null, "Android denied location access: " + ex.getMessage(), "PERMISSION_DENIED");
        } catch (Exception ex) {
            finishLocation(null, "One-shot location failed: " + ex.getMessage(), "LOCATION_ERROR");
        }
    }

    private void finishLocation(Location location, String message, String code) {
        PluginCall call = activeLocationCall;
        if (call == null) return;
        activeLocationCall = null;
        if (activeLocationTimeout != null) mainHandler.removeCallbacks(activeLocationTimeout);
        activeLocationTimeout = null;
        if (activeLocationListener != null) {
            try {
                LocationManager manager = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
                if (manager != null) manager.removeUpdates(activeLocationListener);
            } catch (Exception ignored) {}
        }
        activeLocationListener = null;
        call.setKeepAlive(false);
        if (location != null) {
            call.resolve(new JSObject().put("latitude", location.getLatitude())
                .put("longitude", location.getLongitude())
                .put("accuracyMeters", location.getAccuracy())
                .put("timestampMs", location.getTime())
                .put("oneShot", true)
                .put("notUploaded", true));
        } else {
            call.reject(message == null ? "Location was unavailable." : message, code == null ? "LOCATION_UNAVAILABLE" : code);
        }
    }

    private int getUsbDeviceCount(Context context) {
        UsbManager usbManager = (UsbManager) context.getSystemService(Context.USB_SERVICE);
        return usbManager == null ? 0 : usbManager.getDeviceList().size();
    }

    @PluginMethod
    public void testTorch(PluginCall call) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            requestPermissionForAlias("camera", call, "cameraPermissionCallback");
            return;
        }
        startTorchTest(call);
    }

    @PermissionCallback
    private void cameraPermissionCallback(PluginCall call) {
        if (getPermissionState("camera") == PermissionState.GRANTED) {
            startTorchTest(call);
        } else {
            call.reject("Camera permission was denied. Torch test was not started.", "PERMISSION_DENIED");
        }
    }

    private void startTorchTest(PluginCall call) {
        CameraManager cameraManager = (CameraManager) getContext().getSystemService(Context.CAMERA_SERVICE);
        if (cameraManager == null) {
            call.reject("Camera service is not available.", "CAMERA_UNAVAILABLE");
            return;
        }
        try {
            String selectedId = null;
            for (String cameraId : cameraManager.getCameraIdList()) {
                CameraCharacteristics characteristics = cameraManager.getCameraCharacteristics(cameraId);
                Boolean flash = characteristics.get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
                Integer facing = characteristics.get(CameraCharacteristics.LENS_FACING);
                if (Boolean.TRUE.equals(flash) &&
                    (selectedId == null || (facing != null && facing == CameraCharacteristics.LENS_FACING_BACK))) {
                    selectedId = cameraId;
                    if (facing != null && facing == CameraCharacteristics.LENS_FACING_BACK) break;
                }
            }
            if (selectedId == null) {
                call.reject("No compatible camera flash was found.", "TORCH_UNAVAILABLE");
                return;
            }
            if (activeTorchCall != null) stopTorch("superseded");
            activeTorchCameraId = selectedId;
            activeTorchCall = call;
            call.setKeepAlive(true);
            cameraManager.setTorchMode(selectedId, true);
            activeTorchTimeout = () -> stopTorch("completed");
            mainHandler.postDelayed(activeTorchTimeout, 1800);
        } catch (SecurityException ex) {
            call.setKeepAlive(false);
            call.reject("Android denied camera/torch access.", "PERMISSION_DENIED", ex);
        } catch (Exception ex) {
            call.setKeepAlive(false);
            call.reject("Torch test failed: " + ex.getMessage(), "TORCH_ERROR", ex);
        }
    }

    private void stopTorch(String reason) {
        if (activeTorchTimeout != null) mainHandler.removeCallbacks(activeTorchTimeout);
        try {
            if (activeTorchCameraId != null) {
                CameraManager cameraManager = (CameraManager) getContext().getSystemService(Context.CAMERA_SERVICE);
                if (cameraManager != null) cameraManager.setTorchMode(activeTorchCameraId, false);
            }
        } catch (Exception ignored) {
            // Always clear local state, even if Android already reclaimed the camera.
        }
        PluginCall call = activeTorchCall;
        activeTorchCall = null;
        activeTorchCameraId = null;
        activeTorchTimeout = null;
        if (call != null) {
            call.setKeepAlive(false);
            call.resolve(new JSObject().put("tested", "completed".equals(reason))
                .put("torchOff", true).put("reason", reason));
        }
    }

    @PluginMethod
    public void scanBluetoothLe(PluginCall call) {
        if (activeBleCall != null) {
            call.reject("A Bluetooth LE scan is already running.", "BLE_SCAN_ACTIVE");
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            if (getPermissionState("bleScan") != PermissionState.GRANTED) {
                requestPermissionForAlias("bleScan", call, "bleScanPermissionCallback");
                return;
            }
        } else if (!hasFineLocationPermission()) {
            requestPermissionForAlias("locationFine", call, "legacyBleLocationPermissionCallback");
            return;
        }
        startBleScanInternal(call);
    }

    @PermissionCallback
    private void bleScanPermissionCallback(PluginCall call) {
        if (getPermissionState("bleScan") == PermissionState.GRANTED) startBleScanInternal(call);
        else call.reject("Bluetooth scan permission was denied.", "PERMISSION_DENIED");
    }

    @PermissionCallback
    private void legacyBleLocationPermissionCallback(PluginCall call) {
        if (hasFineLocationPermission()) startBleScanInternal(call);
        else call.reject("Location permission is required for BLE scanning on this Android version.", "PERMISSION_DENIED");
    }

    private void startBleScanInternal(PluginCall call) {
        try {
            BluetoothManager manager = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
            BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
            BluetoothLeScanner scanner = adapter == null ? null : adapter.getBluetoothLeScanner();
            if (scanner == null) {
                call.reject("Bluetooth LE scanner is unavailable or Bluetooth is off.", "BLE_UNAVAILABLE");
                return;
            }
            activeBleDeviceHashes.clear();
            activeBleStartedAt = SystemClock.elapsedRealtime();
            activeBleScanner = scanner;
            activeBleCall = call;
            call.setKeepAlive(true);
            activeBleCallback = new ScanCallback() {
                @Override public void onScanResult(int callbackType, ScanResult result) {
                    if (result != null && result.getDevice() != null) {
                        activeBleDeviceHashes.add(result.getDevice().hashCode());
                    }
                }
                @Override public void onBatchScanResults(List<ScanResult> results) {
                    for (ScanResult result : results) {
                        if (result != null && result.getDevice() != null) {
                            activeBleDeviceHashes.add(result.getDevice().hashCode());
                        }
                    }
                }
                @Override public void onScanFailed(int errorCode) {
                    finishBleScan("scan-error-" + errorCode);
                }
            };
            scanner.startScan(null, new ScanSettings.Builder()
                .setScanMode(ScanSettings.SCAN_MODE_LOW_POWER).build(), activeBleCallback);
            activeBleTimeout = () -> finishBleScan("completed");
            mainHandler.postDelayed(activeBleTimeout, 8000);
        } catch (SecurityException ex) {
            clearBleState();
            call.setKeepAlive(false);
            call.reject("Android denied Bluetooth scan access.", "PERMISSION_DENIED", ex);
        } catch (Exception ex) {
            clearBleState();
            call.setKeepAlive(false);
            call.reject("Bluetooth LE scan failed: " + ex.getMessage(), "BLE_SCAN_ERROR", ex);
        }
    }

    @PluginMethod
    public void stopBluetoothLeScan(PluginCall call) {
        finishBleScan("stopped");
        call.resolve(new JSObject().put("stopped", true));
    }

    private void finishBleScan(String reason) {
        PluginCall original = activeBleCall;
        int found = activeBleDeviceHashes.size();
        long durationMs = activeBleStartedAt > 0L
            ? Math.max(0L, SystemClock.elapsedRealtime() - activeBleStartedAt)
            : 0L;
        if (activeBleTimeout != null) mainHandler.removeCallbacks(activeBleTimeout);
        try {
            if (activeBleScanner != null && activeBleCallback != null) {
                activeBleScanner.stopScan(activeBleCallback);
            }
        } catch (Exception ignored) {}
        clearBleState();
        if (original != null) {
            original.setKeepAlive(false);
            original.resolve(new JSObject().put("uniqueDevicesSeen", found)
                .put("durationMs", durationMs).put("reason", reason)
                .put("scanIdentifiersDiscarded", true));
        }
    }

    private void clearBleState() {
        activeBleCall = null;
        activeBleScanner = null;
        activeBleCallback = null;
        activeBleTimeout = null;
        activeBleDeviceHashes.clear();
        activeBleStartedAt = 0L;
    }

    @PluginMethod
    public void startNfcScan(PluginCall call) {
        if (nfcScanning) {
            call.resolve(new JSObject().put("active", true));
            return;
        }
        nfcAdapter = NfcAdapter.getDefaultAdapter(getContext());
        if (nfcAdapter == null) {
            call.reject("NFC hardware is not available.", "NFC_UNAVAILABLE");
            return;
        }
        if (!nfcAdapter.isEnabled()) {
            call.reject("NFC is switched off in Android settings.", "NFC_DISABLED");
            return;
        }
        try {
            nfcAdapter.enableReaderMode(getActivity(), this,
                NfcAdapter.FLAG_READER_NFC_A | NfcAdapter.FLAG_READER_NFC_B |
                NfcAdapter.FLAG_READER_NFC_F | NfcAdapter.FLAG_READER_NFC_V |
                NfcAdapter.FLAG_READER_NFC_BARCODE | NfcAdapter.FLAG_READER_NO_PLATFORM_SOUNDS,
                null);
            nfcScanning = true;
            call.resolve(new JSObject().put("active", true).put("mode", "read-only"));
            notifyListeners("nfcStatus", new JSObject().put("active", true));
        } catch (Exception ex) {
            nfcScanning = false;
            call.reject("Could not start NFC reader mode: " + ex.getMessage(), "NFC_ERROR", ex);
        }
    }

    @PluginMethod
    public void stopNfcScan(PluginCall call) {
        stopNfcReader();
        call.resolve(new JSObject().put("stopped", true));
    }

    @Override
    public void onTagDiscovered(Tag tag) {
        if (!nfcScanning || tag == null) return;
        List<String> technologies = new ArrayList<>();
        for (String tech : tag.getTechList()) {
            int slash = tech.lastIndexOf('.');
            technologies.add(slash >= 0 ? tech.substring(slash + 1) : tech);
        }
        boolean ndefSupported = Ndef.get(tag) != null;
        JSObject event = new JSObject();
        event.put("ndefSupported", ndefSupported);
        event.put("technologies", new JSArray(technologies));
        event.put("tagIdentifierOmitted", true);
        event.put("payloadNotRead", true);
        notifyListeners("nfcTag", event);
    }

    private void stopNfcReader() {
        if (nfcAdapter != null && nfcScanning && getActivity() != null) {
            try { nfcAdapter.disableReaderMode(getActivity()); } catch (Exception ignored) {}
        }
        nfcScanning = false;
        notifyListeners("nfcStatus", new JSObject().put("active", false));
    }

    @PluginMethod
    public void authenticateBiometric(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
            call.reject("System BiometricPrompt requires Android 9 or later.", "BIOMETRIC_UNAVAILABLE");
            return;
        }
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("No foreground Android activity is available.", "ACTIVITY_UNAVAILABLE");
            return;
        }
        activity.runOnUiThread(() -> {
            try {
                Executor executor = activity.getMainExecutor();
                BiometricPrompt prompt = new BiometricPrompt.Builder(activity)
                    .setTitle("Autenticazione EquaAI")
                    .setSubtitle("Verifica gestita da Android. EquaAI non riceve dati biometrici.")
                    .setDescription("Conferma la tua identità sul dispositivo.")
                    .setNegativeButton("Annulla", executor,
                        (dialog, which) -> call.reject("Biometric authentication was cancelled.", "AUTH_CANCELLED"))
                    .build();
                prompt.authenticate(new CancellationSignal(), executor, new BiometricPrompt.AuthenticationCallback() {
                    @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                        call.resolve(new JSObject().put("authenticated", true)
                            .put("biometricDataReturned", false));
                    }
                    @Override public void onAuthenticationFailed() {
                        // Android keeps the prompt open for another attempt.
                    }
                    @Override public void onAuthenticationError(int code, CharSequence message) {
                        call.reject("Biometric authentication failed: " + message, "AUTH_FAILED");
                    }
                });
            } catch (Exception ex) {
                call.reject("Biometric prompt could not start: " + ex.getMessage(), "AUTH_ERROR", ex);
            }
        });
    }

    @PluginMethod
    public void testVibration(PluginCall call) {
        try {
            android.os.Vibrator vibrator = (android.os.Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
            if (vibrator == null || !vibrator.hasVibrator()) {
                call.resolve(new JSObject().put("available", false).put("played", false));
                return;
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(android.os.VibrationEffect.createOneShot(90, android.os.VibrationEffect.DEFAULT_AMPLITUDE));
            } else {
                vibrator.vibrate(90);
            }
            call.resolve(new JSObject().put("available", true).put("played", true).put("durationMs", 90));
        } catch (SecurityException ex) {
            call.reject("Android denied vibration access.", "VIBRATION_DENIED", ex);
        } catch (Exception ex) {
            call.reject("Vibration test failed: " + ex.getMessage(), "VIBRATION_ERROR", ex);
        }
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve(new JSObject().put("opened", true));
        } catch (Exception ex) {
            call.reject("Could not open EquaAI app settings: " + ex.getMessage(), "SETTINGS_OPEN_FAILED", ex);
        }
    }

    @PluginMethod
    public void getBiometricStatus(PluginCall call) {
        boolean supported = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P;
        boolean enrolled = false;
        String method = "system-prompt";
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            android.hardware.biometrics.BiometricManager manager =
                (android.hardware.biometrics.BiometricManager) getContext()
                    .getSystemService(Context.BIOMETRIC_SERVICE);
            enrolled = manager != null && manager.canAuthenticate(
                android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG
            ) == android.hardware.biometrics.BiometricManager.BIOMETRIC_SUCCESS;
            method = "strong-biometric";
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            android.hardware.biometrics.BiometricManager manager =
                (android.hardware.biometrics.BiometricManager) getContext()
                    .getSystemService(Context.BIOMETRIC_SERVICE);
            enrolled = manager != null && manager.canAuthenticate() ==
                android.hardware.biometrics.BiometricManager.BIOMETRIC_SUCCESS;
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            FingerprintManager manager = (FingerprintManager) getContext()
                .getSystemService(Context.FINGERPRINT_SERVICE);
            enrolled = manager != null && manager.isHardwareDetected() && manager.hasEnrolledFingerprints();
            method = "fingerprint-check";
        }
        call.resolve(new JSObject().put("supported", supported)
            .put("enrolled", enrolled).put("method", method)
            .put("rawBiometricDataAvailable", false));
    }

    private JSObject getConnectivitySnapshot(Context context) throws org.json.JSONException {
        JSObject result = new JSObject();
        ConnectivityManager manager = (ConnectivityManager) context.getSystemService(Context.CONNECTIVITY_SERVICE);
        if (manager == null) return result.put("available", false);
        Network network = manager.getActiveNetwork();
        NetworkCapabilities caps = network == null ? null : manager.getNetworkCapabilities(network);
        result.put("available", caps != null);
        if (caps != null) {
            List<String> transports = new ArrayList<>();
            if (caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) transports.add("wifi");
            if (caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) transports.add("cellular");
            if (caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) transports.add("ethernet");
            if (caps.hasTransport(NetworkCapabilities.TRANSPORT_BLUETOOTH)) transports.add("bluetooth");
            if (caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) transports.add("vpn");
            result.put("transports", new JSArray(transports));
            result.put("metered", manager.isActiveNetworkMetered());
            result.put("internet", caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET));
            result.put("validated", caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED));
        }
        result.put("ssidExposed", false);
        return result;
    }

    private static String audioOutputType(int type) {
        switch (type) {
            case android.media.AudioDeviceInfo.TYPE_BUILTIN_SPEAKER: return "speaker";
            case android.media.AudioDeviceInfo.TYPE_BUILTIN_EARPIECE: return "earpiece";
            case android.media.AudioDeviceInfo.TYPE_WIRED_HEADPHONES: return "wired-headphones";
            case android.media.AudioDeviceInfo.TYPE_WIRED_HEADSET: return "wired-headset";
            case android.media.AudioDeviceInfo.TYPE_BLUETOOTH_A2DP: return "bluetooth-a2dp";
            case android.media.AudioDeviceInfo.TYPE_BLE_HEADSET: return "bluetooth-le-audio";
            case android.media.AudioDeviceInfo.TYPE_USB_DEVICE:
            case android.media.AudioDeviceInfo.TYPE_USB_HEADSET: return "usb-audio";
            case android.media.AudioDeviceInfo.TYPE_HDMI:
            case android.media.AudioDeviceInfo.TYPE_HDMI_ARC: return "hdmi";
            default: return "other-output";
        }
    }

    private static String thermalLabel(int status) {
        switch (status) {
            case PowerManager.THERMAL_STATUS_NONE: return "none";
            case PowerManager.THERMAL_STATUS_LIGHT: return "light";
            case PowerManager.THERMAL_STATUS_MODERATE: return "moderate";
            case PowerManager.THERMAL_STATUS_SEVERE: return "severe";
            case PowerManager.THERMAL_STATUS_CRITICAL: return "critical";
            case PowerManager.THERMAL_STATUS_EMERGENCY: return "emergency";
            case PowerManager.THERMAL_STATUS_SHUTDOWN: return "shutdown";
            default: return "unknown";
        }
    }

    private static int sensorTypeFor(String name) {
        switch (name) {
            case "accelerometer": return Sensor.TYPE_ACCELEROMETER;
            case "gyroscope": return Sensor.TYPE_GYROSCOPE;
            case "magnetometer": return Sensor.TYPE_MAGNETIC_FIELD;
            case "proximity": return Sensor.TYPE_PROXIMITY;
            case "light": return Sensor.TYPE_LIGHT;
            case "pressure": return Sensor.TYPE_PRESSURE;
            case "rotation": return Sensor.TYPE_ROTATION_VECTOR;
            case "gravity": return Sensor.TYPE_GRAVITY;
            case "linear-acceleration": return Sensor.TYPE_LINEAR_ACCELERATION;
            case "step-counter": return Sensor.TYPE_STEP_COUNTER;
            case "step-detector": return Sensor.TYPE_STEP_DETECTOR;
            case "humidity": return Sensor.TYPE_RELATIVE_HUMIDITY;
            case "ambient-temperature": return Sensor.TYPE_AMBIENT_TEMPERATURE;
            default: return -1;
        }
    }


    private static String sensorLabel(int type) {
        switch (type) {
            case Sensor.TYPE_ACCELEROMETER: return "accelerometer";
            case Sensor.TYPE_GYROSCOPE: return "gyroscope";
            case Sensor.TYPE_MAGNETIC_FIELD: return "magnetometer";
            case Sensor.TYPE_PROXIMITY: return "proximity";
            case Sensor.TYPE_LIGHT: return "ambient-light";
            case Sensor.TYPE_PRESSURE: return "barometer";
            case Sensor.TYPE_ROTATION_VECTOR: return "rotation-vector";
            case Sensor.TYPE_GRAVITY: return "gravity";
            case Sensor.TYPE_LINEAR_ACCELERATION: return "linear-acceleration";
            case Sensor.TYPE_STEP_COUNTER: return "step-counter";
            case Sensor.TYPE_STEP_DETECTOR: return "step-detector";
            case Sensor.TYPE_RELATIVE_HUMIDITY: return "humidity";
            case Sensor.TYPE_AMBIENT_TEMPERATURE: return "ambient-temperature";
            default: return "sensor-type-" + type;
        }
    }

    @Override
    protected void handleOnPause() {
        stopNfcReader();
        finishBleScan("app-paused");
        stopTorch("app-paused");
        finishLocation(null, "Location request stopped because EquaAI left the foreground.", "APP_PAUSED");
        for (SensorSession session : new ArrayList<>(sensorSessions)) {
            session.fail("Sensor sample stopped because EquaAI left the foreground.", "APP_PAUSED");
        }
    }

    @Override
    protected void handleOnDestroy() {
        stopNfcReader();
        finishBleScan("app-destroyed");
        stopTorch("app-destroyed");
        finishLocation(null, "Location request stopped because EquaAI was closed.", "APP_DESTROYED");
        for (SensorSession session : new ArrayList<>(sensorSessions)) {
            session.fail("Sensor sample stopped because EquaAI was closed.", "APP_DESTROYED");
        }
    }

    private final class SensorSession implements SensorEventListener {
        private final SensorManager manager;
        private final Sensor sensor;
        private final PluginCall call;
        private Runnable timeout;
        private boolean finished = false;

        SensorSession(SensorManager manager, Sensor sensor, PluginCall call) {
            this.manager = manager;
            this.sensor = sensor;
            this.call = call;
        }

        @Override
        public void onSensorChanged(SensorEvent event) {
            if (finished || event == null) return;
            List<Float> values = new ArrayList<>();
            for (float value : event.values) values.add(value);
            JSObject result = new JSObject();
            result.put("sensor", sensorLabel(sensor.getType()));
            result.put("type", sensor.getType());
            result.put("values", new JSArray(values));
            result.put("accuracy", event.accuracy);
            result.put("timestampNanos", event.timestamp);
            finish(result, null, null);
        }

        @Override
        public void onAccuracyChanged(Sensor changedSensor, int accuracy) {}

        void fail(String message, String code) {
            finish(null, message, code);
        }

        private void finish(JSObject result, String message, String code) {
            if (finished) return;
            finished = true;
            manager.unregisterListener(this);
            if (timeout != null) mainHandler.removeCallbacks(timeout);
            sensorSessions.remove(this);
            call.setKeepAlive(false);
            if (message == null) {
                call.resolve(result);
            } else {
                call.reject(message, code);
            }
        }
    }
}
