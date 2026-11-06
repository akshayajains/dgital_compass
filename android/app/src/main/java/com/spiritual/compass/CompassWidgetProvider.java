package com.spiritual.compass;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.widget.RemoteViews;

import java.util.Calendar;
import java.util.Locale;

/**
 * Precision 360° Compass & Spirit-Level Home Screen Widget.
 * Features:
 * 1. Fixed 12 o'clock Heading Pointer (Lubber Triangle + Jewel Dot)
 * 2. Rotating 3D Bicolor Compass Needle (Red North Spear + Silver/Champagne South Spear)
 * 3. Upright Cardinal Labels (N, E, S, W) & 30° Perimeter Degree Numbers
 * 4. Live Spirit-Level Flatness Ring, Bubble & Top Bar Status Badge (● LEVEL vs ● TILT)
 * 5. Sacred Vedic Vastu Zones (Ishanya, Kuber, Agneya, Nairutya, etc.)
 * 6. Daily Disha Shool & Rahu Kaal Pill banner
 * 7. Dual Theme Support: Luxury Royal Cream / Gold (Default) & Dark Titanium
 */
public class CompassWidgetProvider extends AppWidgetProvider {

    public static final String ACTION_CHECK_DIRECTION = "com.spiritual.compass.ACTION_CHECK_DIRECTION";
    public static final String ACTION_TOGGLE_THEME = "com.spiritual.compass.ACTION_TOGGLE_THEME";

    private static final String PREFS_NAME = "CompassWidgetPrefs";
    private static final String KEY_HEADING = "last_heading";
    private static final String KEY_PITCH = "last_pitch";
    private static final String KEY_ROLL = "last_roll";
    private static final String KEY_TIMESTAMP = "last_timestamp";
    private static final String KEY_IS_CREAM = "is_cream_theme";

    // Standard 8-Direction codes and full names
    private static final String[] CARDINALS_8 = {
            "N", "NE", "E", "SE", "S", "SW", "W", "NW"
    };

    // Sacred Vedic Vastu Zones
    private static final String[] VASTU_ZONES_8 = {
            "Kuber • North",
            "Ishanya • NE",
            "Indra • East",
            "Agneya • SE",
            "Yama • South",
            "Nairutya • SW",
            "Varuna • West",
            "Vayavya • NW"
    };

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        float heading = prefs.getFloat(KEY_HEADING, 0f);
        float pitch = prefs.getFloat(KEY_PITCH, 0f);
        float roll = prefs.getFloat(KEY_ROLL, 0f);
        String timestamp = prefs.getString(KEY_TIMESTAMP, "Tap to Check");

        for (int appWidgetId : appWidgetIds) {
            updateSingleWidget(context, appWidgetManager, appWidgetId, heading, pitch, roll, timestamp, false);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);

        if (intent == null || intent.getAction() == null) return;

        if (ACTION_CHECK_DIRECTION.equals(intent.getAction())) {
            Intent sensorIntent = new Intent(context, WidgetSensorActivity.class);
            sensorIntent.addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK |
                    Intent.FLAG_ACTIVITY_NO_ANIMATION |
                    Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS
            );
            context.startActivity(sensorIntent);
        } else if (ACTION_TOGGLE_THEME.equals(intent.getAction())) {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            boolean isCream = prefs.getBoolean(KEY_IS_CREAM, true);
            prefs.edit().putBoolean(KEY_IS_CREAM, !isCream).apply();

            float heading = prefs.getFloat(KEY_HEADING, 0f);
            float pitch = prefs.getFloat(KEY_PITCH, 0f);
            float roll = prefs.getFloat(KEY_ROLL, 0f);
            String timestamp = prefs.getString(KEY_TIMESTAMP, "Tap to Check");

            AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
            ComponentName thisWidget = new ComponentName(context, CompassWidgetProvider.class);
            int[] appWidgetIds = appWidgetManager.getAppWidgetIds(thisWidget);
            if (appWidgetIds != null) {
                for (int appWidgetId : appWidgetIds) {
                    updateSingleWidget(context, appWidgetManager, appWidgetId, heading, pitch, roll, timestamp, false);
                }
            }
        }
    }

    public static float getSavedHeading(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getFloat(KEY_HEADING, 0f);
    }

    public static float getSavedPitch(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getFloat(KEY_PITCH, 0f);
    }

    public static float getSavedRoll(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getFloat(KEY_ROLL, 0f);
    }

    public static boolean getSavedIsCream(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getBoolean(KEY_IS_CREAM, true);
    }

    /**
     * Computes today's authentic Vedic Disha Shool (travel precaution direction)
     * and Rahu Kaal auspicious window.
     */
    public static String getTodayAstroPillText(Context context) {
        Calendar cal = Calendar.getInstance();
        int dayOfWeek = cal.get(Calendar.DAY_OF_WEEK); // 1 = Sunday, 2 = Monday, ... 7 = Saturday
        boolean isHindi = Locale.getDefault().getLanguage().equals("hi");

        // Disha Shool (inauspicious travel direction today)
        String[] shoolEn = {"", "West", "East", "North", "North", "South", "West", "East"};
        String[] shoolHi = {"", "पश्चिम", "पूर्व", "उत्तर", "उत्तर", "दक्षिण", "पश्चिम", "पूर्व"};

        // Standard Rahu Kaal windows
        String[] rahuTimes = {
                "",
                "4:30 - 6:00 PM",      // Sun
                "7:30 - 9:00 AM",      // Mon
                "3:00 - 4:30 PM",      // Tue
                "12:00 - 1:30 PM",     // Wed
                "1:30 - 3:00 PM",      // Thu
                "10:30 AM - 12:00 PM", // Fri
                "9:00 - 10:30 AM"      // Sat
        };

        String direction = isHindi ? shoolHi[dayOfWeek] : shoolEn[dayOfWeek];
        String rahuTime = rahuTimes[dayOfWeek];

        if (isHindi) {
            return "🚫 दिशा शूल: " + direction + "  •  राहु काल: " + rahuTime;
        } else {
            return "🚫 Shool: " + direction + "  •  Rahu: " + rahuTime;
        }
    }

    private static void updateSingleWidget(
            Context context,
            AppWidgetManager appWidgetManager,
            int appWidgetId,
            float heading,
            float pitch,
            float roll,
            String statusText,
            boolean isMeasuring
    ) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            boolean isCream = prefs.getBoolean(KEY_IS_CREAM, true);

            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_compass_layout);

            // 1. Theme-Adaptive Backgrounds
            views.setInt(
                    R.id.widget_root,
                    "setBackgroundResource",
                    isCream ? R.drawable.widget_bg_cream : R.drawable.widget_bg_dark
            );
            views.setInt(
                    R.id.widget_astro_pill_container,
                    "setBackgroundResource",
                    isCream ? R.drawable.widget_pill_bg_cream : R.drawable.widget_pill_bg_dark
            );

            // 2. Direction & Vastu Zone
            int index8 = getCardinal8Index(heading);
            String cardinalCode = CARDINALS_8[index8];
            String vastuFullName = VASTU_ZONES_8[index8];
            int roundedDeg = Math.round(((heading % 360f) + 360f) % 360f) % 360;

            float totalTilt = (float) Math.sqrt(pitch * pitch + roll * roll);
            boolean isFlat = totalTilt <= 3.0f;

            views.setTextViewText(R.id.widget_cardinal_text, cardinalCode);
            views.setTextViewText(R.id.widget_direction_name_text, vastuFullName);
            views.setTextViewText(R.id.widget_degree_text, roundedDeg + "°");
            views.setTextViewText(R.id.widget_status_text, statusText);

            // 3. Theme-Adaptive Text Colors
            if (isCream) {
                views.setTextColor(R.id.widget_title_text, Color.parseColor("#78350F"));
                views.setTextColor(R.id.widget_btn_open, Color.parseColor("#78350F"));
                views.setTextColor(R.id.widget_cardinal_text, Color.parseColor("#451A03"));
                views.setTextColor(R.id.widget_direction_name_text, Color.parseColor("#B45309"));
                views.setTextColor(R.id.widget_degree_text, Color.parseColor("#92400E"));
                views.setTextColor(R.id.widget_refresh_icon, Color.parseColor("#92400E"));
                views.setTextColor(R.id.widget_status_text, Color.parseColor(isMeasuring ? "#059669" : "#92400E"));
                views.setTextColor(R.id.widget_astro_pill_text, Color.parseColor("#92400E"));
            } else {
                views.setTextColor(R.id.widget_title_text, Color.parseColor("#94A3B8"));
                views.setTextColor(R.id.widget_btn_open, Color.parseColor("#CBD5E1"));
                views.setTextColor(R.id.widget_cardinal_text, Color.parseColor("#FFFFFF"));
                views.setTextColor(R.id.widget_direction_name_text, Color.parseColor("#CBD5E1"));
                views.setTextColor(R.id.widget_degree_text, Color.parseColor("#FBBF24"));
                views.setTextColor(R.id.widget_refresh_icon, Color.parseColor("#94A3B8"));
                views.setTextColor(R.id.widget_status_text, Color.parseColor(isMeasuring ? "#10B981" : "#94A3B8"));
                views.setTextColor(R.id.widget_astro_pill_text, Color.parseColor("#FDE047"));
            }

            // 4. Live Spirit-Level Flatness Badge in Top Bar
            if (isFlat) {
                views.setTextViewText(R.id.widget_level_badge, "● LEVEL");
                views.setTextColor(
                        R.id.widget_level_badge,
                        Color.parseColor(isCream ? "#059669" : "#10B981")
                );
            } else {
                views.setTextViewText(R.id.widget_level_badge, "● TILT " + Math.round(totalTilt) + "°");
                views.setTextColor(
                        R.id.widget_level_badge,
                        Color.parseColor(isCream ? "#D97706" : "#F59E0B")
                );
            }

            // 5. Daily Disha Shool & Rahu Kaal Pill
            views.setTextViewText(R.id.widget_astro_pill_text, getTodayAstroPillText(context));

            // 6. Generate High-Precision Dial Bitmap (Cream/Gold vs Dark Titanium)
            Bitmap dialBitmap = createDialBitmap(heading, pitch, roll, 300, isCream);
            if (dialBitmap != null) {
                views.setImageViewBitmap(R.id.widget_dial_image, dialBitmap);
            }

            // PendingIntent 1: Tap dial container OR top-right launch icon -> Open full app
            Intent openAppIntent = new Intent(context, MainActivity.class);
            openAppIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent openAppPendingIntent = PendingIntent.getActivity(
                    context,
                    1,
                    openAppIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            views.setOnClickPendingIntent(R.id.widget_dial_container, openAppPendingIntent);
            views.setOnClickPendingIntent(R.id.widget_btn_open, openAppPendingIntent);

            // PendingIntent 2: Tap Theme Button (🎨) -> Instant Toggle Cream / Dark Theme on Widget
            Intent themeIntent = new Intent(context, CompassWidgetProvider.class);
            themeIntent.setAction(ACTION_TOGGLE_THEME);
            PendingIntent themePendingIntent = PendingIntent.getBroadcast(
                    context,
                    2,
                    themeIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            views.setOnClickPendingIntent(R.id.widget_btn_theme, themePendingIntent);

            // PendingIntent 3: Tap bottom bar (↻ Refresh) -> Quick Snapshot Sensor Check on Home Screen
            Intent checkIntent = new Intent(context, WidgetSensorActivity.class);
            checkIntent.addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK |
                    Intent.FLAG_ACTIVITY_NO_ANIMATION |
                    Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS
            );
            PendingIntent checkPendingIntent = PendingIntent.getActivity(
                    context,
                    0,
                    checkIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            views.setOnClickPendingIntent(R.id.widget_btn_refresh, checkPendingIntent);

            appWidgetManager.updateAppWidget(appWidgetId, views);
        } catch (Throwable t) {
            // Guard against TransactionTooLargeException or DeadObjectException across IPC Binder
        }
    }

    /**
     * Draws a high-precision circular compass dial:
     * Supports both Luxury Royal Cream / Gold and Dark Titanium variants.
     */
    private static Bitmap createDialBitmap(float headingDeg, float pitchDeg, float rollDeg, int size, boolean isCream) {
        try {
            Bitmap bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bitmap);

            float cx = size / 2f;
            float cy = size / 2f;
            float outerRadius = (size / 2f) - 8f; // ~142f
            float hubRadius = 46f;                 // Inner hub circle around center text

            // 0. Dial Background for Cream variant
            if (isCream) {
                Paint dialBgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
                dialBgPaint.setColor(Color.parseColor("#FAF6ED"));
                dialBgPaint.setStyle(Paint.Style.FILL);
                canvas.drawCircle(cx, cy, outerRadius + 3f, dialBgPaint);
            }

            // Outer Bezel Ring
            Paint bezelRingPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            bezelRingPaint.setColor(Color.parseColor(isCream ? "#D4AF37" : "#262B33"));
            bezelRingPaint.setStyle(Paint.Style.STROKE);
            bezelRingPaint.setStrokeWidth(isCream ? 2.5f : 2f);
            canvas.drawCircle(cx, cy, outerRadius + 4f, bezelRingPaint);

            // =========================================================================
            // ROTATING DIAL & 3D COMPASS NEEDLE (rotates by -headingDeg so 0° = North)
            // =========================================================================
            canvas.save();
            canvas.rotate(-headingDeg, cx, cy);

            // 1. Draw 72 precision ticks (every 5°)
            Paint minorTickPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            minorTickPaint.setColor(Color.parseColor(isCream ? "#D6C7AA" : "#334155"));
            minorTickPaint.setStyle(Paint.Style.STROKE);
            minorTickPaint.setStrokeWidth(1.5f);

            Paint midTickPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            midTickPaint.setColor(Color.parseColor(isCream ? "#B45309" : "#64748B"));
            midTickPaint.setStyle(Paint.Style.STROKE);
            midTickPaint.setStrokeWidth(2.2f);

            Paint majorTickPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            majorTickPaint.setColor(Color.parseColor(isCream ? "#D97706" : "#FBBF24"));
            majorTickPaint.setStyle(Paint.Style.STROKE);
            majorTickPaint.setStrokeWidth(2.8f);

            for (int deg = 0; deg < 360; deg += 5) {
                float rad = (float) Math.toRadians(deg);
                boolean isCardinal = (deg % 90 == 0);
                boolean isThirty = (deg % 30 == 0);
                boolean isFifteen = (deg % 15 == 0);

                float tickLen = isCardinal ? 11f : (isThirty ? 9f : (isFifteen ? 6.5f : 4f));
                float rOut = outerRadius;
                float rIn = outerRadius - tickLen;

                float x1 = cx + (float) Math.sin(rad) * rOut;
                float y1 = cy - (float) Math.cos(rad) * rOut;
                float x2 = cx + (float) Math.sin(rad) * rIn;
                float y2 = cy - (float) Math.cos(rad) * rIn;

                Paint p = isThirty ? majorTickPaint : (isFifteen ? midTickPaint : minorTickPaint);
                canvas.drawLine(x1, y1, x2, y2, p);
            }

            // 2. Draw 30° Perimeter Degree Numbers (30, 60, 120, 150, 210, 240, 300, 330)
            Paint degNumPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            degNumPaint.setColor(Color.parseColor(isCream ? "#78350F" : "#FDE68A"));
            degNumPaint.setTextSize(13.5f);
            degNumPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            degNumPaint.setTextAlign(Paint.Align.CENTER);

            float numRadius = outerRadius - 19f;
            for (int deg = 30; deg < 360; deg += 30) {
                if (deg % 90 == 0) continue; // Skip 0, 90, 180, 270 where N, E, S, W sit
                float rad = (float) Math.toRadians(deg);
                float tx = cx + (float) Math.sin(rad) * numRadius;
                float ty = cy - (float) Math.cos(rad) * numRadius;

                canvas.save();
                canvas.rotate(headingDeg, tx, ty);
                canvas.drawText(String.valueOf(deg), tx, ty + 4.5f, degNumPaint);
                canvas.restore();
            }

            // 3. Draw 3D Faceted Bicolor Compass Needle
            float needleInner = hubRadius + 1f;
            float needleOuterNorth = outerRadius - 26f;
            float needleOuterSouth = outerRadius - 32f;
            float needleHalfWidth = 10.5f;

            // 3a. South Counter-Spear (180° — Silver-Titanium or Antique Champagne)
            Paint southLightPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            southLightPaint.setColor(Color.parseColor(isCream ? "#D6CEBE" : "#CBD5E1"));
            southLightPaint.setStyle(Paint.Style.FILL);

            Paint southDarkPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            southDarkPaint.setColor(Color.parseColor(isCream ? "#8C8270" : "#64748B"));
            southDarkPaint.setStyle(Paint.Style.FILL);

            Path southLeftFacet = new Path();
            southLeftFacet.moveTo(cx, cy + needleOuterSouth);
            southLeftFacet.lineTo(cx - needleHalfWidth, cy + needleInner);
            southLeftFacet.lineTo(cx, cy + needleInner + 4f);
            southLeftFacet.close();
            canvas.drawPath(southLeftFacet, southLightPaint);

            Path southRightFacet = new Path();
            southRightFacet.moveTo(cx, cy + needleOuterSouth);
            southRightFacet.lineTo(cx + needleHalfWidth, cy + needleInner);
            southRightFacet.lineTo(cx, cy + needleInner + 4f);
            southRightFacet.close();
            canvas.drawPath(southRightFacet, southDarkPaint);

            // 3b. North Primary Spear (0° — 3D Crimson-Red facets + Gold Spine)
            Paint northLightPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            northLightPaint.setColor(Color.parseColor(isCream ? "#DC2626" : "#FF4D4D"));
            northLightPaint.setStyle(Paint.Style.FILL);

            Paint northDarkPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            northDarkPaint.setColor(Color.parseColor(isCream ? "#991B1B" : "#B91C1C"));
            northDarkPaint.setStyle(Paint.Style.FILL);

            Path northLeftFacet = new Path();
            northLeftFacet.moveTo(cx, cy - needleOuterNorth);
            northLeftFacet.lineTo(cx - needleHalfWidth, cy - needleInner);
            northLeftFacet.lineTo(cx, cy - needleInner - 4f);
            northLeftFacet.close();
            canvas.drawPath(northLeftFacet, northLightPaint);

            Path northRightFacet = new Path();
            northRightFacet.moveTo(cx, cy - needleOuterNorth);
            northRightFacet.lineTo(cx + needleHalfWidth, cy - needleInner);
            northRightFacet.lineTo(cx, cy - needleInner - 4f);
            northRightFacet.close();
            canvas.drawPath(northRightFacet, northDarkPaint);

            // Central 24K Gold Spine on North Needle
            Paint spinePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            spinePaint.setColor(Color.parseColor(isCream ? "#F59E0B" : "#FDE047"));
            spinePaint.setStyle(Paint.Style.STROKE);
            spinePaint.setStrokeWidth(1.6f);
            canvas.drawLine(cx, cy - needleOuterNorth + 3f, cx, cy - needleInner - 2f, spinePaint);

            // Outer Red North Rim Triangle at 0°
            Path northRimTip = new Path();
            northRimTip.moveTo(cx, cy - outerRadius - 3f);
            northRimTip.lineTo(cx - 6.5f, cy - outerRadius + 9f);
            northRimTip.lineTo(cx + 6.5f, cy - outerRadius + 9f);
            northRimTip.close();
            canvas.drawPath(northRimTip, northLightPaint);

            // 4. Draw Cardinal Labels (N, E, S, W) kept upright
            String[] cardLabels = {"N", "E", "S", "W"};
            int[] cardAngles = {0, 90, 180, 270};
            float cardRadius = outerRadius - 18f;

            Paint cardPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            cardPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            cardPaint.setTextAlign(Paint.Align.CENTER);

            for (int i = 0; i < 4; i++) {
                float rad = (float) Math.toRadians(cardAngles[i]);
                float tx = cx + (float) Math.sin(rad) * cardRadius;
                float ty = cy - (float) Math.cos(rad) * cardRadius;

                cardPaint.setTextSize(i == 0 ? 22f : 17.5f);
                if (isCream) {
                    cardPaint.setColor(Color.parseColor(i == 0 ? "#DC2626" : "#451A03"));
                } else {
                    cardPaint.setColor(Color.parseColor(i == 0 ? "#EF4444" : "#F8FAFC"));
                }

                canvas.save();
                canvas.rotate(headingDeg, tx, ty);
                canvas.drawText(cardLabels[i], tx, ty + (i == 0 ? 7.5f : 6f), cardPaint);
                canvas.restore();
            }

            canvas.restore();

            // =========================================================================
            // FIXED FOREGROUND OVERLAYS (12 o'clock Lubber Pointer & Spirit-Level Ring)
            // =========================================================================

            // 5. Fixed 12 o'clock Lubber Heading Pointer Triangle + Jewel Dot
            Paint lubberTrianglePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            lubberTrianglePaint.setColor(Color.parseColor(isCream ? "#DC2626" : "#EF4444"));
            lubberTrianglePaint.setStyle(Paint.Style.FILL);

            Path lubberPath = new Path();
            lubberPath.moveTo(cx, 17f);
            lubberPath.lineTo(cx - 8f, 3f);
            lubberPath.lineTo(cx + 8f, 3f);
            lubberPath.close();
            canvas.drawPath(lubberPath, lubberTrianglePaint);

            Paint jewelPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            jewelPaint.setColor(Color.parseColor(isCream ? "#D4AF37" : "#FFFFFF"));
            jewelPaint.setStyle(Paint.Style.FILL);
            canvas.drawCircle(cx, 4.5f, 2.5f, jewelPaint);

            // 6. Center Bullseye Spirit-Level Ring & Live Tilt Bubble
            float totalTilt = (float) Math.sqrt(pitchDeg * pitchDeg + rollDeg * rollDeg);
            boolean isFlat = totalTilt <= 3.0f;

            // Inner hub backing
            Paint hubBgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            hubBgPaint.setColor(Color.parseColor(isCream ? "#FFFDF7" : "#11151C"));
            hubBgPaint.setStyle(Paint.Style.FILL);
            canvas.drawCircle(cx, cy, hubRadius - 2f, hubBgPaint);

            // Outer metallic gold collar ring around hub
            Paint collarPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            collarPaint.setColor(Color.parseColor("#D4AF37"));
            collarPaint.setStyle(Paint.Style.STROKE);
            collarPaint.setStrokeWidth(2.2f);
            canvas.drawCircle(cx, cy, hubRadius, collarPaint);

            // Inner Spirit-Level Status Ring (Emerald Green when flat, Amber when tilted)
            String levelRingColor;
            if (isCream) {
                levelRingColor = isFlat ? "#059669" : "#D97706";
            } else {
                levelRingColor = isFlat ? "#10B981" : "#F59E0B";
            }
            Paint levelRingPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            levelRingPaint.setColor(Color.parseColor(levelRingColor));
            levelRingPaint.setStyle(Paint.Style.STROKE);
            levelRingPaint.setStrokeWidth(2.0f);
            levelRingPaint.setAlpha(isFlat ? 220 : 180);
            canvas.drawCircle(cx, cy, hubRadius - 4.5f, levelRingPaint);

            // Live Spirit-Level Bubble Indicator along the hub ring
            float bubbleOffsetX = isFlat ? 0f : Math.max(-18f, Math.min(18f, -rollDeg * 1.4f));
            float bubbleOffsetY = isFlat ? 0f : Math.max(-18f, Math.min(18f, pitchDeg * 1.4f));
            Paint bubblePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            bubblePaint.setColor(Color.parseColor(levelRingColor));
            bubblePaint.setStyle(Paint.Style.FILL);
            canvas.drawCircle(cx + bubbleOffsetX, (cy - hubRadius + 10f) + bubbleOffsetY * 0.4f, 3.8f, bubblePaint);

            return bitmap;
        } catch (Throwable t) {
            return null;
        }
    }

    private static int getCardinal8Index(float deg) {
        return Math.round((((deg % 360f) + 360f) % 360f) / 45f) % 8;
    }

    public static void updateAllWidgets(Context context, float heading, String status) {
        updateAllWidgets(context, heading, getSavedPitch(context), getSavedRoll(context), status, false);
    }

    public static void updateAllWidgets(Context context, float heading, String status, boolean isMeasuring) {
        updateAllWidgets(context, heading, getSavedPitch(context), getSavedRoll(context), status, isMeasuring);
    }

    /**
     * Static helper to update all widgets in-place on the Home Screen with heading + pitch/roll flatness.
     */
    public static void updateAllWidgets(
            Context context,
            float heading,
            float pitch,
            float roll,
            String status,
            boolean isMeasuring
    ) {
        try {
            if (!isMeasuring) {
                SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                prefs.edit()
                        .putFloat(KEY_HEADING, heading)
                        .putFloat(KEY_PITCH, pitch)
                        .putFloat(KEY_ROLL, roll)
                        .putString(KEY_TIMESTAMP, status)
                        .apply();
            }

            AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
            ComponentName thisWidget = new ComponentName(context, CompassWidgetProvider.class);
            int[] appWidgetIds = appWidgetManager.getAppWidgetIds(thisWidget);

            if (appWidgetIds != null) {
                for (int widgetId : appWidgetIds) {
                    updateSingleWidget(context, appWidgetManager, widgetId, heading, pitch, roll, status, isMeasuring);
                }
            }
        } catch (Throwable t) {
            // Guard against system service exceptions during background update
        }
    }
}
