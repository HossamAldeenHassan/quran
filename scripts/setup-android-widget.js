'use strict';

const fs = require('fs');
const path = require('path');

const androidRoot = path.resolve(process.argv[2] || 'android');
const mainDir = path.join(androidRoot, 'app', 'src', 'main');
const resDir = path.join(mainDir, 'res');
const javaPkgDir = path.join(mainDir, 'java', 'com', 'nooralislam', 'app');

if (!fs.existsSync(mainDir)) {
  throw new Error('Android main directory not found: ' + mainDir);
}

function writeOut(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

// 1. Drawable backgrounds (deep emerald green + subtle gold border)
const widgetBgXml = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <gradient
        android:angle="135"
        android:startColor="#0B3D26"
        android:centerColor="#0F5132"
        android:endColor="#135D3B" />
    <corners android:radius="16dp" />
    <stroke android:width="1.5dp" android:color="#D4AF37" />
</shape>
`;

const widgetNextBgXml = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#26D4AF37" />
    <corners android:radius="10dp" />
    <stroke android:width="1dp" android:color="#88D4AF37" />
</shape>
`;

// 2. Widget strings
const widgetStringsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="widget_prayer_label">نور الإسلام – مواقيت الصلاة</string>
    <string name="widget_prayer_description">عرض مواقيت الصلاة الخمس والعدّ التنازلي للصلاة القادمة دون إنترنت</string>
</resources>
`;

// 3. Widget AppWidgetProviderInfo metadata (4x2 default, resizable)
const widgetInfoXml = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="250dp"
    android:minHeight="110dp"
    android:targetCellWidth="4"
    android:targetCellHeight="2"
    android:updatePeriodMillis="900000"
    android:initialLayout="@layout/widget_prayer"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen"
    android:description="@string/widget_prayer_description" />
`;

// 4. RTL Arabic Widget Layout (4x2 card)
const widgetLayoutXml = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg"
    android:layoutDirection="rtl"
    android:orientation="vertical"
    android:padding="12dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="نور الإسلام"
            android:textColor="#F4D97A"
            android:textSize="13sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/widget_city"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_marginStart="8dp"
            android:layout_weight="1"
            android:ellipsize="end"
            android:maxLines="1"
            android:text="القاهرة"
            android:textColor="#FFFFFF"
            android:textSize="12sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/widget_date"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:ellipsize="end"
            android:maxLines="1"
            android:text=""
            android:textColor="#D9EFE3"
            android:textSize="11sp" />
    </LinearLayout>

    <TextView
        android:id="@+id/widget_fallback"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:gravity="center"
        android:text="نور الإسلام — اضغط لفتح التطبيق وتحديث مواقيت الصلاة"
        android:textColor="#FFFFFF"
        android:textSize="13sp"
        android:textStyle="bold"
        android:visibility="gone" />

    <LinearLayout
        android:id="@+id/widget_content"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_marginTop="6dp"
        android:layout_weight="1"
        android:orientation="vertical">

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:background="@drawable/widget_next_bg"
            android:gravity="center_vertical"
            android:orientation="horizontal"
            android:paddingLeft="10dp"
            android:paddingTop="6dp"
            android:paddingRight="10dp"
            android:paddingBottom="6dp">

            <TextView
                android:id="@+id/widget_next_name"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="القادمة: الفجر"
                android:textColor="#F4D97A"
                android:textSize="13sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/widget_next_time"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="8dp"
                android:text="--:--"
                android:textColor="#FFFFFF"
                android:textSize="13sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/widget_countdown"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="8dp"
                android:text=""
                android:textColor="#F4D97A"
                android:textSize="12sp"
                android:textStyle="bold" />
        </LinearLayout>

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="0dp"
            android:layout_marginTop="6dp"
            android:layout_weight="1"
            android:baselineAligned="false"
            android:gravity="center"
            android:orientation="horizontal"
            android:weightSum="5">

            <LinearLayout
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:gravity="center"
                android:orientation="vertical">

                <TextView
                    android:id="@+id/widget_l_fajr"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="الفجر"
                    android:textColor="#D9EFE3"
                    android:textSize="11sp" />

                <TextView
                    android:id="@+id/widget_t_fajr"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="--:--"
                    android:textColor="#FFFFFF"
                    android:textSize="11sp"
                    android:textStyle="bold" />
            </LinearLayout>

            <LinearLayout
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:gravity="center"
                android:orientation="vertical">

                <TextView
                    android:id="@+id/widget_l_dhuhr"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="الظهر"
                    android:textColor="#D9EFE3"
                    android:textSize="11sp" />

                <TextView
                    android:id="@+id/widget_t_dhuhr"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="--:--"
                    android:textColor="#FFFFFF"
                    android:textSize="11sp"
                    android:textStyle="bold" />
            </LinearLayout>

            <LinearLayout
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:gravity="center"
                android:orientation="vertical">

                <TextView
                    android:id="@+id/widget_l_asr"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="العصر"
                    android:textColor="#D9EFE3"
                    android:textSize="11sp" />

                <TextView
                    android:id="@+id/widget_t_asr"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="--:--"
                    android:textColor="#FFFFFF"
                    android:textSize="11sp"
                    android:textStyle="bold" />
            </LinearLayout>

            <LinearLayout
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:gravity="center"
                android:orientation="vertical">

                <TextView
                    android:id="@+id/widget_l_maghrib"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="المغرب"
                    android:textColor="#D9EFE3"
                    android:textSize="11sp" />

                <TextView
                    android:id="@+id/widget_t_maghrib"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="--:--"
                    android:textColor="#FFFFFF"
                    android:textSize="11sp"
                    android:textStyle="bold" />
            </LinearLayout>

            <LinearLayout
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:gravity="center"
                android:orientation="vertical">

                <TextView
                    android:id="@+id/widget_l_isha"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="العشاء"
                    android:textColor="#D9EFE3"
                    android:textSize="11sp" />

                <TextView
                    android:id="@+id/widget_t_isha"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="--:--"
                    android:textColor="#FFFFFF"
                    android:textSize="11sp"
                    android:textStyle="bold" />
            </LinearLayout>
        </LinearLayout>
    </LinearLayout>
</LinearLayout>
`;

// 5. Java AppWidgetProvider
const widgetProviderJava = `package com.nooralislam.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

public class PrayerWidgetProvider extends AppWidgetProvider {

    public static final String ACTION_UPDATE_WIDGET = "com.nooralislam.app.ACTION_UPDATE_WIDGET";
    private static final String PREFS_FILE = "CapacitorStorage";
    private static final String PREFS_KEY = "noor_widget_prayer_v1";
    private static final long PERIODIC_MS = 900000L; // 15 minutes

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateAll(context, appWidgetManager, appWidgetIds);
    }

    @Override
    public void onEnabled(Context context) {
        super.onEnabled(context);
        requestUpdate(context);
    }

    @Override
    public void onDisabled(Context context) {
        super.onDisabled(context);
        cancelWakeup(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        if (ACTION_UPDATE_WIDGET.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
                || Intent.ACTION_DATE_CHANGED.equals(action)
                || Intent.ACTION_BOOT_COMPLETED.equals(action)) {
            requestUpdate(context);
        }
    }

    public static void requestUpdate(Context context) {
        if (context == null) return;
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        if (mgr == null) return;
        ComponentName cn = new ComponentName(context, PrayerWidgetProvider.class);
        int[] ids = mgr.getAppWidgetIds(cn);
        if (ids != null && ids.length > 0) {
            updateAll(context, mgr, ids);
        }
    }

    private static int immutableUpdateFlags() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            return PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.FLAG_UPDATE_CURRENT;
    }

    private static PendingIntent createLaunchIntent(Context context) {
        Intent i = new Intent(context, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        i.putExtra("noor_route", "prayer");
        return PendingIntent.getActivity(context, 401, i, immutableUpdateFlags());
    }

    private static void cancelWakeup(Context context) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent i = new Intent(context, PrayerWidgetProvider.class);
            i.setAction(ACTION_UPDATE_WIDGET);
            PendingIntent pi = PendingIntent.getBroadcast(context, 402, i, immutableUpdateFlags());
            am.cancel(pi);
        } catch (Exception ignored) {}
    }

    private static void scheduleNextWakeup(Context context, long triggerAtMs) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent i = new Intent(context, PrayerWidgetProvider.class);
            i.setAction(ACTION_UPDATE_WIDGET);
            PendingIntent pi = PendingIntent.getBroadcast(context, 402, i, immutableUpdateFlags());

            boolean canExact = true;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                canExact = am.canScheduleExactAlarms();
            }

            if (canExact) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
                } else {
                    am.setExact(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            } else {
                am.set(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
            }
        } catch (SecurityException ignored) {
        } catch (Exception ignored) {}
    }

    private static String toArabicDigits(String input) {
        if (input == null) return "";
        StringBuilder sb = new StringBuilder(input.length());
        for (int i = 0; i < input.length(); i++) {
            char ch = input.charAt(i);
            if (ch >= '0' && ch <= '9') {
                sb.append((char) ('\u0660' + (ch - '0')));
            } else {
                sb.append(ch);
            }
        }
        return sb.toString();
    }

    private static String formatRemaining(long diffMs) {
        if (diffMs <= 60000L) {
            return "الآن";
        }
        long totalMin = diffMs / 60000L;
        long hrs = totalMin / 60L;
        long mins = totalMin % 60L;
        if (hrs <= 0L) {
            return toArabicDigits("باقي " + mins + " د");
        }
        return toArabicDigits("باقي " + hrs + " س " + mins + " د");
    }

    private static void updateAll(Context context, AppWidgetManager mgr, int[] appWidgetIds) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_FILE, Context.MODE_PRIVATE);
        String rawJson = prefs.getString(PREFS_KEY, null);
        PendingIntent launchPi = createLaunchIntent(context);
        long nowMs = System.currentTimeMillis();
        long nextWakeupMs = nowMs + PERIODIC_MS;

        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_prayer);
            views.setOnClickPendingIntent(R.id.widget_root, launchPi);

            boolean populated = false;
            if (rawJson != null && !rawJson.trim().isEmpty()) {
                try {
                    JSONObject obj = new JSONObject(rawJson);
                    String cityName = obj.optString("cityName", "القاهرة");
                    String dateStr = obj.optString("dateStr", "");
                    JSONArray prayers = obj.optJSONArray("prayers");

                    if (prayers != null && prayers.length() >= 5) {
                        views.setViewVisibility(R.id.widget_fallback, View.GONE);
                        views.setViewVisibility(R.id.widget_content, View.VISIBLE);
                        views.setTextViewText(R.id.widget_city, cityName);
                        views.setTextViewText(R.id.widget_date, dateStr);

                        int[] labelIds = { R.id.widget_l_fajr, R.id.widget_l_dhuhr, R.id.widget_l_asr, R.id.widget_l_maghrib, R.id.widget_l_isha };
                        int[] timeIds = { R.id.widget_t_fajr, R.id.widget_t_dhuhr, R.id.widget_t_asr, R.id.widget_t_maghrib, R.id.widget_t_isha };

                        int nextIdx = -1;
                        long nextEpoch = 0L;
                        String nextName = "";
                        String nextTime12 = "";

                        for (int i = 0; i < 5; i++) {
                            JSONObject p = prayers.getJSONObject(i);
                            String pName = p.optString("name", "");
                            String pTime = toArabicDigits(p.optString("time12", "--:--"));
                            long pEpoch = p.optLong("epochMs", 0L);

                            views.setTextViewText(labelIds[i], pName);
                            views.setTextViewText(timeIds[i], pTime);
                            views.setTextColor(labelIds[i], Color.parseColor("#D9EFE3"));
                            views.setTextColor(timeIds[i], Color.WHITE);

                            if (nextIdx == -1 && pEpoch > nowMs) {
                                nextIdx = i;
                                nextEpoch = pEpoch;
                                nextName = pName;
                                nextTime12 = pTime;
                            }
                        }

                        if (nextIdx == -1) {
                            nextIdx = 0;
                            String tomFajr = toArabicDigits(obj.optString("tomorrowFajrTime12", ""));
                            long tomEpoch = obj.optLong("tomorrowFajrEpochMs", nowMs + PERIODIC_MS);
                            nextName = "الفجر (غدًا)";
                            nextTime12 = tomFajr.isEmpty() ? toArabicDigits(prayers.getJSONObject(0).optString("time12", "--:--")) : tomFajr;
                            nextEpoch = tomEpoch > nowMs ? tomEpoch : (nowMs + PERIODIC_MS);
                        }

                        views.setTextColor(labelIds[nextIdx], Color.parseColor("#F4D97A"));
                        views.setTextColor(timeIds[nextIdx], Color.parseColor("#F4D97A"));
                        views.setTextViewText(R.id.widget_next_name, "القادمة: " + nextName);
                        views.setTextViewText(R.id.widget_next_time, nextTime12);
                        views.setTextViewText(R.id.widget_countdown, formatRemaining(Math.max(0L, nextEpoch - nowMs)));

                        if (nextEpoch > nowMs) {
                            long adhanWakeup = nextEpoch + 1000L;
                            if (adhanWakeup < nextWakeupMs) {
                                nextWakeupMs = adhanWakeup;
                            }
                        }
                        populated = true;
                    }
                } catch (Exception ignored) {}
            }

            if (!populated) {
                views.setViewVisibility(R.id.widget_fallback, View.VISIBLE);
                views.setViewVisibility(R.id.widget_content, View.GONE);
                views.setTextViewText(R.id.widget_city, "");
                views.setTextViewText(R.id.widget_date, "");
            }

            mgr.updateAppWidget(appWidgetId, views);
        }

        if (rawJson != null) {
            scheduleNextWakeup(context, nextWakeupMs);
        }
    }
}
`;

// 6. MainActivity.java hook to refresh widget on pause and open #prayer from widget tap
const mainActivityJava = `package com.nooralislam.app;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
    }

    @Override
    public void onResume() {
        super.onResume();
        PrayerWidgetProvider.requestUpdate(this);
        handleWidgetRoute(getIntent());
    }

    @Override
    public void onPause() {
        super.onPause();
        PrayerWidgetProvider.requestUpdate(this);
    }

    private void handleWidgetRoute(Intent intent) {
        if (intent == null) return;
        String route = intent.getStringExtra("noor_route");
        if (!"prayer".equals(route)) return;
        intent.removeExtra("noor_route");
        if (getBridge() != null && getBridge().getWebView() != null) {
            final WebView wv = getBridge().getWebView();
            wv.postDelayed(new Runnable() {
                @Override
                public void run() {
                    wv.evaluateJavascript("if(location.hash!=='#prayer')location.hash='#prayer';", null);
                }
            }, 350);
        }
    }
}
`;

writeOut(path.join(resDir, 'drawable', 'widget_bg.xml'), widgetBgXml);
writeOut(path.join(resDir, 'drawable', 'widget_next_bg.xml'), widgetNextBgXml);
writeOut(path.join(resDir, 'values', 'widget_strings.xml'), widgetStringsXml);
writeOut(path.join(resDir, 'xml', 'prayer_widget_info.xml'), widgetInfoXml);
writeOut(path.join(resDir, 'layout', 'widget_prayer.xml'), widgetLayoutXml);
writeOut(path.join(javaPkgDir, 'PrayerWidgetProvider.java'), widgetProviderJava);
writeOut(path.join(javaPkgDir, 'MainActivity.java'), mainActivityJava);

// 7. Idempotently inject receiver into AndroidManifest.xml
const manifestPath = path.join(mainDir, 'AndroidManifest.xml');
if (!fs.existsSync(manifestPath)) {
  throw new Error('AndroidManifest.xml not found: ' + manifestPath);
}
let manifestXml = fs.readFileSync(manifestPath, 'utf8');
const receiverSnippet = `        <receiver
            android:name=".PrayerWidgetProvider"
            android:exported="true"
            android:label="@string/widget_prayer_label">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
                <action android:name="com.nooralislam.app.ACTION_UPDATE_WIDGET" />
                <action android:name="android.intent.action.TIME_SET" />
                <action android:name="android.intent.action.TIMEZONE_CHANGED" />
                <action android:name="android.intent.action.DATE_CHANGED" />
                <action android:name="android.intent.action.BOOT_COMPLETED" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/prayer_widget_info" />
        </receiver>
`;

if (!manifestXml.includes('PrayerWidgetProvider')) {
  if (!manifestXml.includes('</application>')) {
    throw new Error('Closing </application> tag missing in AndroidManifest.xml');
  }
  manifestXml = manifestXml.replace('</application>', receiverSnippet + '    </application>');
  fs.writeFileSync(manifestPath, manifestXml, 'utf8');
}

console.log('Injected Android Prayer Times Home Screen Widget cleanly into:', androidRoot);
