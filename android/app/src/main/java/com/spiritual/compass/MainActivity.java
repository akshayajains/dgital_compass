package com.spiritual.compass;

import android.content.Context;
import android.content.pm.ActivityInfo;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.view.Display;
import android.view.Surface;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * MainActivity with Hardware-Fused Native Compass & Spirit Level Bridge.
 *
 * Streams Kalman-filtered 3D rotation matrix azimuth (with full display-rotation
 * and upright-tilt gimbal-lock compensation), pitch, roll, live magnetic field
 * strength (uT), and OS magnetometer calibration accuracy directly to the WebView.
 */
public class MainActivity extends BridgeActivity implements SensorEventListener {

    private SensorManager sensorManager;
    private Sensor rotationSensor;
    private Sensor accelSensor;
    private Sensor magSensor;
    private Sensor gyroSensor;

    private final float[] gravity = new float[3];
    private final float[] geomagnetic = new float[3];
    private final float[] rotationMatrix = new float[9];
    private final float[] inclinationMatrix = new float[9];
    private final float[] screenMatrix = new float[9];
    private final float[] orientationAngles = new float[3];
    private boolean hasGravity = false;
    private boolean hasMag = false;
    private volatile boolean hasRotationVectorFix = false;

    private float latestHeading = -1f;
    private float fusedHeading = -1f;
    private long lastGyroTimestampNs = 0L;
    private float latestPitch = 0f;
    private float latestRoll = 0f;
    private float latestMagFlux = -1f;
    private int latestMagAccuracy = SensorManager.SENSOR_STATUS_ACCURACY_HIGH;

    private float lastDispatchedHeading = -999f;
    private float lastDispatchedPitch = -999f;
    private float lastDispatchedRoll = -999f;
    private int lastDispatchedAccuracy = -1;

    private long lastWebDispatchMs = 0L;
    private static final long DISPATCH_INTERVAL_MS = 32L; // ~30 FPS smooth native stream (prevents GPU/WebView overload)
    private static final float ALPHA_FILTER = 0.18f;

    private HandlerThread sensorThread;
    private Handler sensorHandler;
    private volatile boolean isResumed = false;
    private final AtomicBoolean pendingWebDispatch = new AtomicBoolean(false);

    private class CompassNativeBridge {
        @JavascriptInterface
        public void setOrientationLocked(final boolean locked) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        setRequestedOrientation(
                            locked
                                ? ActivityInfo.SCREEN_ORIENTATION_LOCKED
                                : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
                        );
                    } catch (Exception ignored) {}
                }
            });
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().addJavascriptInterface(new CompassNativeBridge(), "CompassNativeBridge");
        }
        sensorThread = new HandlerThread("CompassSensorThread");
        sensorThread.start();
        sensorHandler = new Handler(sensorThread.getLooper());

        sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        if (sensorManager != null) {
            rotationSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
            if (rotationSensor == null) {
                rotationSensor = sensorManager.getDefaultSensor(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR);
            }
            accelSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
            magSensor = sensorManager.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
            gyroSensor = sensorManager.getDefaultSensor(Sensor.TYPE_GYROSCOPE);
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        isResumed = true;
        pendingWebDispatch.set(false);
        if (sensorManager != null) {
            hasRotationVectorFix = false;
            lastGyroTimestampNs = 0L;
            fusedHeading = -1f;
            if (rotationSensor != null) {
                sensorManager.registerListener(this, rotationSensor, SensorManager.SENSOR_DELAY_GAME, sensorHandler);
            }
            if (accelSensor != null) {
                sensorManager.registerListener(this, accelSensor, SensorManager.SENSOR_DELAY_GAME, sensorHandler);
            }
            if (magSensor != null) {
                sensorManager.registerListener(this, magSensor, SensorManager.SENSOR_DELAY_GAME, sensorHandler);
            }
            if (gyroSensor != null) {
                sensorManager.registerListener(this, gyroSensor, SensorManager.SENSOR_DELAY_GAME, sensorHandler);
            }
        }
    }

    @Override
    public void onPause() {
        isResumed = false;
        pendingWebDispatch.set(false);
        super.onPause();
        if (sensorManager != null) {
            try {
                sensorManager.unregisterListener(this);
            } catch (Exception ignored) {}
        }
        // Keep the Home Screen Widget synced off the main UI thread so onPause never blocks
        if (latestHeading >= 0f && sensorHandler != null) {
            final float h = latestHeading;
            final float p = latestPitch;
            final float r = latestRoll;
            sensorHandler.post(new Runnable() {
                @Override
                public void run() {
                    try {
                        String timeStr = new SimpleDateFormat("h:mm a", Locale.getDefault()).format(new Date());
                        CompassWidgetProvider.updateAllWidgets(MainActivity.this, h, p, r, "Updated " + timeStr, false);
                    } catch (Exception ignored) {}
                }
            });
        }
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        if (sensorThread != null) {
            try {
                sensorThread.quitSafely();
            } catch (Exception ignored) {}
            sensorThread = null;
            sensorHandler = null;
        }
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (event == null || event.sensor == null) return;

        int type = event.sensor.getType();
        boolean hasMatrix = false;

        if (type == Sensor.TYPE_MAGNETIC_FIELD) {
            float bx = event.values[0];
            float by = event.values[1];
            float bz = event.values[2];
            latestMagFlux = (float) Math.sqrt(bx * bx + by * by + bz * bz);
            if (event.accuracy >= SensorManager.SENSOR_STATUS_UNRELIABLE) {
                latestMagAccuracy = event.accuracy;
            }
            if (!hasMag) {
                System.arraycopy(event.values, 0, geomagnetic, 0, 3);
                hasMag = true;
            } else {
                geomagnetic[0] += ALPHA_FILTER * (bx - geomagnetic[0]);
                geomagnetic[1] += ALPHA_FILTER * (by - geomagnetic[1]);
                geomagnetic[2] += ALPHA_FILTER * (bz - geomagnetic[2]);
            }
        } else if (type == Sensor.TYPE_ACCELEROMETER) {
            float ax = event.values[0];
            float ay = event.values[1];
            float az = event.values[2];
            if (!hasGravity) {
                System.arraycopy(event.values, 0, gravity, 0, 3);
                hasGravity = true;
            } else {
                gravity[0] += ALPHA_FILTER * (ax - gravity[0]);
                gravity[1] += ALPHA_FILTER * (ay - gravity[1]);
                gravity[2] += ALPHA_FILTER * (az - gravity[2]);
            }
        } else if (type == Sensor.TYPE_GYROSCOPE) {
            if (lastGyroTimestampNs > 0L && fusedHeading >= 0f) {
                float dt = (event.timestamp - lastGyroTimestampNs) * 1e-9f;
                if (dt > 0f && dt < 0.25f) {
                    // Project 3D gyro vector onto world-vertical Up axis (row 2 of screenMatrix)
                    float gx = event.values[0];
                    float gy = event.values[1];
                    float gz = event.values[2];
                    float omegaUp = screenMatrix[6] * gx + screenMatrix[7] * gy + screenMatrix[8] * gz;
                    float deltaDeg = (float) Math.toDegrees(omegaUp * dt);
                    fusedHeading = ((fusedHeading - deltaDeg) % 360f + 360f) % 360f;
                }
            }
            lastGyroTimestampNs = event.timestamp;
            return;
        }

        // Throttle heavy 3D matrix remapping & WebView bridge dispatch to ~35 FPS
        long now = System.currentTimeMillis();
        if (now - lastWebDispatchMs < DISPATCH_INTERVAL_MS) {
            return;
        }

        if (type == Sensor.TYPE_ROTATION_VECTOR || type == Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR) {
            SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values);
            if (rotationMatrix[0] != 0f || rotationMatrix[4] != 0f || rotationMatrix[8] != 0f) {
                hasMatrix = true;
                hasRotationVectorFix = true;
            }
        }

        // Fallback to tilt-compensated Accelerometer + Magnetometer matrix if RotationVector is absent
        if (!hasMatrix && !hasRotationVectorFix && hasGravity && hasMag) {
            if (SensorManager.getRotationMatrix(rotationMatrix, inclinationMatrix, gravity, geomagnetic)) {
                hasMatrix = true;
            }
        }

        if (!hasMatrix) return;

        // 1. Remap coordinate system for current display rotation
        int rotation = getDisplayRotation();
        int worldX = SensorManager.AXIS_X;
        int worldY = SensorManager.AXIS_Y;
        if (rotation == Surface.ROTATION_90) {
            worldX = SensorManager.AXIS_Y;
            worldY = SensorManager.AXIS_MINUS_X;
        } else if (rotation == Surface.ROTATION_180) {
            worldX = SensorManager.AXIS_MINUS_X;
            worldY = SensorManager.AXIS_MINUS_Y;
        } else if (rotation == Surface.ROTATION_270) {
            worldX = SensorManager.AXIS_MINUS_Y;
            worldY = SensorManager.AXIS_X;
        }
        SensorManager.remapCoordinateSystem(rotationMatrix, worldX, worldY, screenMatrix);

        // 2. Gimbal-lock-free 3D Tilt-Compensated Azimuth:
        // Combine +Y (device top edge: screenMatrix[1], screenMatrix[4]) and -Z (back camera: -screenMatrix[2], -screenMatrix[5])
        // weighted by flatness vs upright inclination so heading never flips 180 deg when held vertically (90 deg).
        float wY = Math.max(0f, screenMatrix[8]); // cos(tilt) when screen faces upward
        float wZ = Math.max(0f, screenMatrix[7]); // sin(tilt) when top of phone is raised toward user
        float eastFwd;
        float northFwd;
        if (wY + wZ > 0.15f) {
            eastFwd = wY * screenMatrix[1] - wZ * screenMatrix[2];
            northFwd = wY * screenMatrix[4] - wZ * screenMatrix[5];
        } else {
            eastFwd = screenMatrix[1];
            northFwd = screenMatrix[4];
        }

        float azimuthRad = (float) Math.atan2(eastFwd, northFwd);
        float azimuthDeg = (float) Math.toDegrees(azimuthRad);
        float magHeading = ((azimuthDeg % 360f) + 360f) % 360f;

        // Complementary Fusion: blend Gyroscope prediction with Magnetometer/RotationVector fix
        if (gyroSensor != null && fusedHeading >= 0f) {
            float diff = ((magHeading - fusedHeading + 540f) % 360f) - 180f;
            if (Math.abs(diff) > 35f) {
                fusedHeading = magHeading;
            } else {
                boolean magNoisy = (latestMagAccuracy <= SensorManager.SENSOR_STATUS_ACCURACY_LOW)
                        || (latestMagFlux > 0f && (latestMagFlux > 75f || latestMagFlux < 20f));
                float magGain = magNoisy ? 0.04f : 0.14f;
                fusedHeading = ((fusedHeading + diff * magGain) % 360f + 360f) % 360f;
            }
            latestHeading = fusedHeading;
        } else {
            fusedHeading = magHeading;
            latestHeading = magHeading;
        }

        // 3. Hardware Pitch & Roll (matching W3C beta/gamma sign convention for Spirit Level, with gimbal-lock guard)
        SensorManager.getOrientation(screenMatrix, orientationAngles);
        float rawPitch = (float) -Math.toDegrees(orientationAngles[1]);
        float rawRoll = (float) Math.toDegrees(orientationAngles[2]);

        float gravY = screenMatrix[7];
        float gravX = screenMatrix[6];
        if (Math.abs(gravY) > 0.92f) { // Vertical / wall alignment (> 67° upright plumb line)
            latestPitch = rawPitch;
            // Compute roll directly from lateral gravity component (-gravX matches getOrientation roll sign) to eliminate ±90° gimbal-lock oscillation
            latestRoll = (float) Math.toDegrees(Math.atan2(-gravX, Math.abs(gravY)));
        } else {
            latestPitch = rawPitch;
            latestRoll = rawRoll;
        }

        lastWebDispatchMs = now;

        // Stationary deadband: skip WebView evaluateJavascript when phone is completely still
        float dH = Math.abs(latestHeading - lastDispatchedHeading);
        if (dH > 180f) dH = 360f - dH;
        float dP = Math.abs(latestPitch - lastDispatchedPitch);
        float dR = Math.abs(latestRoll - lastDispatchedRoll);
        if (dH < 0.08f && dP < 0.08f && dR < 0.08f && latestMagAccuracy == lastDispatchedAccuracy) {
            return;
        }

        lastDispatchedHeading = latestHeading;
        lastDispatchedPitch = latestPitch;
        lastDispatchedRoll = latestRoll;
        lastDispatchedAccuracy = latestMagAccuracy;
        dispatchToWebView(latestHeading, latestPitch, latestRoll, latestMagFlux, latestMagAccuracy);
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        if (sensor != null && (sensor.getType() == Sensor.TYPE_MAGNETIC_FIELD ||
                sensor.getType() == Sensor.TYPE_ROTATION_VECTOR ||
                sensor.getType() == Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR)) {
            latestMagAccuracy = accuracy;
        }
    }

    private int getDisplayRotation() {
        try {
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.R && getDisplay() != null) {
                return getDisplay().getRotation();
            }
            WindowManager wm = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
            if (wm != null) {
                Display d = wm.getDefaultDisplay();
                if (d != null) return d.getRotation();
            }
        } catch (Exception ignored) {}
        return Surface.ROTATION_0;
    }

    private void dispatchToWebView(final float heading, final float pitch, final float roll, final float magFlux, final int accuracy) {
        if (!isResumed || isFinishing() || isDestroyed()) return;
        if (bridge == null) return;
        final WebView webView = bridge.getWebView();
        if (webView == null) return;

        // Backpressure guard: if the previous evaluateJavascript hasn't completed yet, drop this frame
        // so WebView RenderThread / GPU never builds up a main-thread ANR backlog.
        if (!pendingWebDispatch.compareAndSet(false, true)) {
            return;
        }

        final String js = String.format(
                Locale.US,
                "if(window.__onNativeCompassUpdate){window.__onNativeCompassUpdate(%.2f,%.2f,%.2f,%.1f,%d);}",
                heading, pitch, roll, magFlux, accuracy
        );
        webView.post(new Runnable() {
            @Override
            public void run() {
                if (!isResumed || isFinishing() || isDestroyed()) {
                    pendingWebDispatch.set(false);
                    return;
                }
                try {
                    webView.evaluateJavascript(js, new ValueCallback<String>() {
                        @Override
                        public void onReceiveValue(String value) {
                            pendingWebDispatch.set(false);
                        }
                    });
                } catch (Exception ignored) {
                    pendingWebDispatch.set(false);
                }
            }
        });
    }
}