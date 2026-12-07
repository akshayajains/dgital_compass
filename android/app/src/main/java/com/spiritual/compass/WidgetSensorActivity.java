package com.spiritual.compass;

import android.app.Activity;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.Window;
import android.view.WindowManager;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Lightweight translucent Activity that runs for a fraction of a second when
 * the user taps "↻ Refresh" on the Home Screen widget.
 *
 * Reads 6 accurate hardware sensor samples (~300-400ms), averages them to avoid jitter,
 * pushes a single safe RemoteViews update to the Home Screen, and exits cleanly.
 *
 * Prevents Binder IPC TransactionTooLargeException crashes.
 */
public class WidgetSensorActivity extends Activity implements SensorEventListener {

    private SensorManager sensorManager;
    private Sensor rotationSensor;
    private Sensor accelSensor;
    private Sensor magSensor;

    private final float[] gravity = new float[3];
    private final float[] geomagnetic = new float[3];
    private final float[] orientationAngles = new float[3];
    private boolean hasGravity = false;
    private boolean hasMag = false;

    private double accumulatedSin = 0.0;
    private double accumulatedCos = 0.0;
    private float accumulatedPitch = 0f;
    private float accumulatedRoll = 0f;
    private int sampleCount = 0;
    private static final int TARGET_SAMPLES = 6;

    private boolean finished = false;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable timeoutRunnable = new Runnable() {
        @Override
        public void run() {
            completeAndClose();
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        overridePendingTransition(0, 0);

        Window window = getWindow();
        if (window != null) {
            window.setBackgroundDrawableResource(android.R.color.transparent);
            window.clearFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
            window.addFlags(
                    WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL |
                    WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS
            );
            WindowManager.LayoutParams params = window.getAttributes();
            params.width = 1;
            params.height = 1;
            params.gravity = Gravity.TOP | Gravity.START;
            params.x = 0;
            params.y = 0;
            params.alpha = 0.01f; // Non-zero alpha avoids tapjacking untrusted touch rejection on Android 12+
            params.dimAmount = 0f;
            window.setAttributes(params);
        }

        sensorManager = (SensorManager) getSystemService(SENSOR_SERVICE);
        if (sensorManager == null) {
            completeAndClose();
            return;
        }

        rotationSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
        if (rotationSensor == null) {
            rotationSensor = sensorManager.getDefaultSensor(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR);
        }
        if (rotationSensor != null) {
            sensorManager.registerListener(this, rotationSensor, SensorManager.SENSOR_DELAY_GAME);
        } else {
            accelSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
            magSensor = sensorManager.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
            if (accelSensor != null && magSensor != null) {
                sensorManager.registerListener(this, accelSensor, SensorManager.SENSOR_DELAY_GAME);
                sensorManager.registerListener(this, magSensor, SensorManager.SENSOR_DELAY_GAME);
            } else {
                completeAndClose();
                return;
            }
        }

        // Safety timeout: auto-close after 800ms max if sensor is slow
        handler.postDelayed(timeoutRunnable, 800);
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (finished) return;

        float computedHeading = -1f;
        float computedPitch = 0f;
        float computedRoll = 0f;
        float[] R = new float[9];
        boolean hasMatrix = false;

        if (event.sensor.getType() == Sensor.TYPE_ROTATION_VECTOR ||
            event.sensor.getType() == Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR) {
            SensorManager.getRotationMatrixFromVector(R, event.values);
            if (R[0] != 0f || R[4] != 0f || R[8] != 0f) {
                hasMatrix = true;
            }
        } else if (event.sensor.getType() == Sensor.TYPE_ACCELEROMETER) {
            System.arraycopy(event.values, 0, gravity, 0, 3);
            hasGravity = true;
        } else if (event.sensor.getType() == Sensor.TYPE_MAGNETIC_FIELD) {
            System.arraycopy(event.values, 0, geomagnetic, 0, 3);
            hasMag = true;
        }

        if (!hasMatrix && hasGravity && hasMag) {
            float[] I = new float[9];
            if (SensorManager.getRotationMatrix(R, I, gravity, geomagnetic)) {
                hasMatrix = true;
            }
        }

        if (hasMatrix) {
            float[] screenR = new float[9];
            int rotation = android.view.Surface.ROTATION_0;
            try {
                WindowManager wm = (WindowManager) getSystemService(WINDOW_SERVICE);
                if (wm != null && wm.getDefaultDisplay() != null) {
                    rotation = wm.getDefaultDisplay().getRotation();
                }
            } catch (Exception ignored) {}

            int worldX = SensorManager.AXIS_X;
            int worldY = SensorManager.AXIS_Y;
            if (rotation == android.view.Surface.ROTATION_90) {
                worldX = SensorManager.AXIS_Y;
                worldY = SensorManager.AXIS_MINUS_X;
            } else if (rotation == android.view.Surface.ROTATION_180) {
                worldX = SensorManager.AXIS_MINUS_X;
                worldY = SensorManager.AXIS_MINUS_Y;
            } else if (rotation == android.view.Surface.ROTATION_270) {
                worldX = SensorManager.AXIS_MINUS_Y;
                worldY = SensorManager.AXIS_X;
            }
            SensorManager.remapCoordinateSystem(R, worldX, worldY, screenR);

            float wY = Math.max(0f, screenR[8]);
            float wZ = Math.max(0f, screenR[7]);
            float eastFwd = (wY + wZ > 0.15f) ? (wY * screenR[1] - wZ * screenR[2]) : screenR[1];
            float northFwd = (wY + wZ > 0.15f) ? (wY * screenR[4] - wZ * screenR[5]) : screenR[4];

            float azimuth = (float) Math.toDegrees(Math.atan2(eastFwd, northFwd));
            computedHeading = ((azimuth % 360f) + 360f) % 360f;

            SensorManager.getOrientation(screenR, orientationAngles);
            float rawPitch = (float) -Math.toDegrees(orientationAngles[1]);
            float rawRoll = (float) Math.toDegrees(orientationAngles[2]);
            float gravY = screenR[7];
            float gravX = screenR[6];
            if (Math.abs(gravY) > 0.92f) {
                computedPitch = rawPitch;
                computedRoll = (float) Math.toDegrees(Math.atan2(-gravX, Math.abs(gravY)));
            } else {
                computedPitch = rawPitch;
                computedRoll = rawRoll;
            }
        }

        if (computedHeading >= 0f) {
            double rad = Math.toRadians(computedHeading);
            accumulatedSin += Math.sin(rad);
            accumulatedCos += Math.cos(rad);
            accumulatedPitch += computedPitch;
            accumulatedRoll += computedRoll;
            sampleCount++;

            // Once we have TARGET_SAMPLES (~300-400ms), finish with high accuracy
            if (sampleCount >= TARGET_SAMPLES) {
                completeAndClose();
            }
        }
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {}

    private void completeAndClose() {
        if (finished) return;
        finished = true;
        handler.removeCallbacks(timeoutRunnable);

        if (sensorManager != null) {
            try {
                sensorManager.unregisterListener(this);
            } catch (Exception ignored) {}
        }

        float finalHeading;
        float finalPitch;
        float finalRoll;

        if (sampleCount > 0) {
            double avgRad = Math.atan2(accumulatedSin, accumulatedCos);
            float avgDeg = (float) Math.toDegrees(avgRad);
            finalHeading = ((avgDeg % 360f) + 360f) % 360f;
            finalPitch = accumulatedPitch / sampleCount;
            finalRoll = accumulatedRoll / sampleCount;
        } else {
            finalHeading = CompassWidgetProvider.getSavedHeading(this);
            finalPitch = CompassWidgetProvider.getSavedPitch(this);
            finalRoll = CompassWidgetProvider.getSavedRoll(this);
        }

        String timeStr = new SimpleDateFormat("h:mm a", Locale.getDefault()).format(new Date());
        CompassWidgetProvider.updateAllWidgets(this, finalHeading, finalPitch, finalRoll, "Updated " + timeStr, false);

        finish();
        overridePendingTransition(0, 0);
    }

    @Override
    protected void onPause() {
        super.onPause();
        completeAndClose();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        completeAndClose();
    }
}
