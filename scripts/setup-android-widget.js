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

// 1. Drawables: card, emerald block with wave, active row, prayer icons
const widget_bg = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#FBF9F4" />
    <corners android:radius="22dp" />
    <stroke android:width="1dp" android:color="#E8DECD" />
</shape>
`;
const widget_block = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="132dp" android:height="150dp"
    android:viewportWidth="132" android:viewportHeight="150">
    <path android:fillColor="#0A3A28"
        android:pathData="M0,22 A22,22 0 0 1 22,0 H116 C130,25 102,50 116,75 C130,100 102,125 116,150 H0 Z" />
</vector>
`;
const widget_row_active = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#F3EAD3" />
    <corners android:radius="9dp" />
</shape>
`;
const ic_w_mosque = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp"
    android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#46695A" android:pathData="M11.2,2.2 h1.6 v2.4 h-1.6 z" />
    <path android:fillColor="#46695A" android:pathData="M12,3.4 a1.5,1.5 0 1,0 0,3 a1.5,1.5 0 1,0 0,-3 z" />
    <path android:fillColor="#D4AF37" android:pathData="M5.2,8.4 a6.8,6.8 0 0,1 13.6,0 v9.2 h-4.4 a2.4,2.4 0 0,0 -4.8,0 h-4.4 z" />
    <path android:fillColor="#D4AF37" android:pathData="M1.6,10.6 h2.2 v7 h-2.2 z" />
    <path android:fillColor="#D4AF37" android:pathData="M20.2,10.6 h2.2 v7 h-2.2 z" />
    <path android:fillColor="#D4AF37" android:pathData="M2.7,8.2 l1.1,2.4 -2.2,0 z" />
    <path android:fillColor="#D4AF37" android:pathData="M21.3,8.2 l1.1,2.4 -2.2,0 z" />
</vector>
`;
const ic_w_fajr = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp"
    android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#46695A" android:pathData="M13.2,3.4 a8.2,8.2 0 1,0 6.6,13.1 a6.6,6.6 0 1,1 -6.6,-13.1 z" />
    <path android:fillColor="#46695A" android:pathData="M17.6,3.2 l0.9,2.1 2.1,0.9 -2.1,0.9 -0.9,2.1 -0.9,-2.1 -2.1,-0.9 2.1,-0.9 z" />
</vector>
`;
const ic_w_sunrise = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp"
    android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#46695A" android:pathData="M12,9 a3.6,3.6 0 1,0 0,7.2 a3.6,3.6 0 1,0 0,-7.2 z" />
    <path android:fillColor="#46695A" android:pathData="M11.3,3.6 h1.4 v2.4 h-1.4 z" />
    <path android:fillColor="#46695A" android:pathData="M3.4,10.6 l1,-1 1.7,1.7 -1,1 z" />
    <path android:fillColor="#46695A" android:pathData="M18.9,10.6 l1,1 -1.7,1.7 -1,-1 z" />
    <path android:fillColor="#46695A" android:pathData="M2.4,17.6 h19.2 v1.4 h-19.2 z" />
</vector>
`;
const ic_w_sun = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp"
    android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#46695A" android:pathData="M12,8 a4,4 0 1,0 0,8 a4,4 0 1,0 0,-8 z" />
    <path android:fillColor="#46695A" android:pathData="M11.3,1.2 h1.4 v2.6 h-1.4 z" />
    <path android:fillColor="#46695A" android:pathData="M11.3,20.2 h1.4 v2.6 h-1.4 z" />
    <path android:fillColor="#46695A" android:pathData="M1.2,11.3 h2.6 v1.4 h-2.6 z" />
    <path android:fillColor="#46695A" android:pathData="M20.2,11.3 h2.6 v1.4 h-2.6 z" />
    <path android:fillColor="#46695A" android:pathData="M4.1,5.4 l1,1 1.8,-1.8 -1,-1 z" />
    <path android:fillColor="#46695A" android:pathData="M17.1,18.4 l1,1 1.8,-1.8 -1,-1 z" />
    <path android:fillColor="#46695A" android:pathData="M18.9,4.4 l1,1 -1.8,1.8 -1,-1 z" />
    <path android:fillColor="#46695A" android:pathData="M5.9,17.4 l1,1 -1.8,1.8 -1,-1 z" />
</vector>
`;
const ic_w_sunset = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp"
    android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#46695A" android:pathData="M12,7.4 a3.6,3.6 0 1,0 0,7.2 a3.6,3.6 0 1,0 0,-7.2 z" />
    <path android:fillColor="#46695A" android:pathData="M11.3,2.4 h1.4 v2.4 h-1.4 z" />
    <path android:fillColor="#46695A" android:pathData="M3.4,8.6 l1,-1 1.7,1.7 -1,1 z" />
    <path android:fillColor="#46695A" android:pathData="M18.9,8.6 l1,1 -1.7,1.7 -1,-1 z" />
    <path android:fillColor="#46695A" android:pathData="M2.4,16.2 h19.2 v1.4 h-19.2 z" />
    <path android:fillColor="#46695A" android:pathData="M12,20.8 l2.6,-3 h-5.2 z" />
</vector>
`;
const ic_w_moon = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp"
    android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#46695A" android:pathData="M12,3.2 a8.8,8.8 0 1,0 0,17.6 a8.8,8.8 0 1,0 0,-17.6 z" />
</vector>
`;

// 2. Widget strings
const widgetStringsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="widget_prayer_label">نور الإسلام – مواقيت الصلاة</string>
    <string name="widget_prayer_description">عرض مواقيت الصلاة الخمس والعدّ التنازلي للصلاة القادمة دون إنترنت</string>
</resources>
`;

// 3. Widget AppWidgetProviderInfo metadata
const widgetInfoXml = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="250dp"
    android:minHeight="110dp"
    android:targetCellWidth="4"
    android:targetCellHeight="2"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/widget_prayer_compact"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen"
    android:description="@string/widget_prayer_description" />
`;

// 4. Layouts (full with table, compact hero-only)
const widgetLayoutXml = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg"
    android:layoutDirection="rtl"
    android:orientation="vertical">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="150dp"
        android:orientation="horizontal">

        <LinearLayout
            android:layout_width="0dp"
            android:layout_height="match_parent"
            android:layout_weight="1"
            android:gravity="start"
            android:orientation="vertical"
            android:paddingLeft="12dp"
            android:paddingTop="22dp"
            android:paddingRight="10dp">

            <TextView
                android:id="@+id/widget_cd_label"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="باقي على الفجر"
                android:textColor="#8A9E93"
                android:textSize="11sp" />

            <TextView
                android:id="@+id/widget_countdown"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:includeFontPadding="false"
                android:text="--:--"
                android:textColor="#14241F"
                android:textSize="33sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/widget_city"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="6dp"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="القاهرة"
                android:textColor="#107A5A"
                android:textSize="13sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/widget_date"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:ellipsize="end"
                android:maxLines="1"
                android:text=""
                android:textColor="#8A9E93"
                android:textSize="10sp" />
        </LinearLayout>

        <LinearLayout
            android:layout_width="132dp"
            android:layout_height="match_parent"
            android:background="@drawable/widget_block"
            android:gravity="center"
            android:orientation="vertical"
            android:paddingBottom="6dp">

            <ImageView
                android:layout_width="30dp"
                android:layout_height="30dp"
                android:contentDescription="نور الإسلام"
                android:src="@drawable/ic_w_mosque" />

            <TextView
                android:id="@+id/widget_next_name"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="4dp"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="الفجر"
                android:textColor="#E8C86A"
                android:textSize="15sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/widget_next_time"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:includeFontPadding="false"
                android:text="--:--"
                android:textColor="#FFFFFF"
                android:textSize="20sp"
                android:textStyle="bold" />
        </LinearLayout>
    </LinearLayout>

    <TextView
        android:id="@+id/widget_fallback"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:gravity="center"
        android:text="اضغط لفتح التطبيق وتحديث مواقيت الصلاة"
        android:textColor="#3D5B4C"
        android:textSize="13sp"
        android:visibility="gone" />

    <LinearLayout
        android:id="@+id/widget_content"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:orientation="vertical"
        android:paddingLeft="8dp"
        android:paddingTop="4dp"
        android:paddingRight="8dp"
        android:paddingBottom="8dp">

        <LinearLayout
            android:id="@+id/widget_row_fajr"
            android:layout_width="match_parent"
            android:layout_height="0dp"
            android:layout_weight="1"
            android:gravity="center_vertical"
            android:orientation="horizontal"
            android:paddingLeft="6dp"
            android:paddingRight="6dp">

            <TextView
                android:id="@+id/widget_l_fajr"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:gravity="start"
                android:maxLines="1"
                android:text="الفجر"
                android:textColor="#22392F"
                android:textSize="12sp" />

            <ImageView
                android:layout_width="17dp"
                android:layout_height="17dp"
                android:layout_marginLeft="6dp"
                android:layout_marginRight="6dp"
                android:contentDescription="الفجر"
                android:src="@drawable/ic_w_fajr" />

            <TextView
                android:id="@+id/widget_t_fajr"
                android:layout_width="58dp"
                android:layout_height="wrap_content"
                android:gravity="end"
                android:text="--:--"
                android:textColor="#3D5B4C"
                android:textSize="12sp"
                android:textStyle="bold" />
        </LinearLayout>
        <LinearLayout
            android:id="@+id/widget_row_shuruq"
            android:layout_width="match_parent"
            android:layout_height="0dp"
            android:layout_weight="1"
            android:gravity="center_vertical"
            android:orientation="horizontal"
            android:paddingLeft="6dp"
            android:paddingRight="6dp">

            <TextView
                android:id="@+id/widget_l_shuruq"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:gravity="start"
                android:maxLines="1"
                android:text="الشروق"
                android:textColor="#22392F"
                android:textSize="12sp" />

            <ImageView
                android:layout_width="17dp"
                android:layout_height="17dp"
                android:layout_marginLeft="6dp"
                android:layout_marginRight="6dp"
                android:contentDescription="الشروق"
                android:src="@drawable/ic_w_sunrise" />

            <TextView
                android:id="@+id/widget_t_shuruq"
                android:layout_width="58dp"
                android:layout_height="wrap_content"
                android:gravity="end"
                android:text="--:--"
                android:textColor="#3D5B4C"
                android:textSize="12sp"
                android:textStyle="bold" />
        </LinearLayout>
        <LinearLayout
            android:id="@+id/widget_row_dhuhr"
            android:layout_width="match_parent"
            android:layout_height="0dp"
            android:layout_weight="1"
            android:gravity="center_vertical"
            android:orientation="horizontal"
            android:paddingLeft="6dp"
            android:paddingRight="6dp">

            <TextView
                android:id="@+id/widget_l_dhuhr"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:gravity="start"
                android:maxLines="1"
                android:text="الظهر"
                android:textColor="#22392F"
                android:textSize="12sp" />

            <ImageView
                android:layout_width="17dp"
                android:layout_height="17dp"
                android:layout_marginLeft="6dp"
                android:layout_marginRight="6dp"
                android:contentDescription="الظهر"
                android:src="@drawable/ic_w_sun" />

            <TextView
                android:id="@+id/widget_t_dhuhr"
                android:layout_width="58dp"
                android:layout_height="wrap_content"
                android:gravity="end"
                android:text="--:--"
                android:textColor="#3D5B4C"
                android:textSize="12sp"
                android:textStyle="bold" />
        </LinearLayout>
        <LinearLayout
            android:id="@+id/widget_row_asr"
            android:layout_width="match_parent"
            android:layout_height="0dp"
            android:layout_weight="1"
            android:gravity="center_vertical"
            android:orientation="horizontal"
            android:paddingLeft="6dp"
            android:paddingRight="6dp">

            <TextView
                android:id="@+id/widget_l_asr"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:gravity="start"
                android:maxLines="1"
                android:text="العصر"
                android:textColor="#22392F"
                android:textSize="12sp" />

            <ImageView
                android:layout_width="17dp"
                android:layout_height="17dp"
                android:layout_marginLeft="6dp"
                android:layout_marginRight="6dp"
                android:contentDescription="العصر"
                android:src="@drawable/ic_w_sun" />

            <TextView
                android:id="@+id/widget_t_asr"
                android:layout_width="58dp"
                android:layout_height="wrap_content"
                android:gravity="end"
                android:text="--:--"
                android:textColor="#3D5B4C"
                android:textSize="12sp"
                android:textStyle="bold" />
        </LinearLayout>
        <LinearLayout
            android:id="@+id/widget_row_maghrib"
            android:layout_width="match_parent"
            android:layout_height="0dp"
            android:layout_weight="1"
            android:gravity="center_vertical"
            android:orientation="horizontal"
            android:paddingLeft="6dp"
            android:paddingRight="6dp">

            <TextView
                android:id="@+id/widget_l_maghrib"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:gravity="start"
                android:maxLines="1"
                android:text="المغرب"
                android:textColor="#22392F"
                android:textSize="12sp" />

            <ImageView
                android:layout_width="17dp"
                android:layout_height="17dp"
                android:layout_marginLeft="6dp"
                android:layout_marginRight="6dp"
                android:contentDescription="المغرب"
                android:src="@drawable/ic_w_sunset" />

            <TextView
                android:id="@+id/widget_t_maghrib"
                android:layout_width="58dp"
                android:layout_height="wrap_content"
                android:gravity="end"
                android:text="--:--"
                android:textColor="#3D5B4C"
                android:textSize="12sp"
                android:textStyle="bold" />
        </LinearLayout>
        <LinearLayout
            android:id="@+id/widget_row_isha"
            android:layout_width="match_parent"
            android:layout_height="0dp"
            android:layout_weight="1"
            android:gravity="center_vertical"
            android:orientation="horizontal"
            android:paddingLeft="6dp"
            android:paddingRight="6dp">

            <TextView
                android:id="@+id/widget_l_isha"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:gravity="start"
                android:maxLines="1"
                android:text="العشاء"
                android:textColor="#22392F"
                android:textSize="12sp" />

            <ImageView
                android:layout_width="17dp"
                android:layout_height="17dp"
                android:layout_marginLeft="6dp"
                android:layout_marginRight="6dp"
                android:contentDescription="العشاء"
                android:src="@drawable/ic_w_moon" />

            <TextView
                android:id="@+id/widget_t_isha"
                android:layout_width="58dp"
                android:layout_height="wrap_content"
                android:gravity="end"
                android:text="--:--"
                android:textColor="#3D5B4C"
                android:textSize="12sp"
                android:textStyle="bold" />
        </LinearLayout>
    </LinearLayout>
</LinearLayout>
`;

const widgetCompactLayoutXml = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg"
    android:layoutDirection="rtl"
    android:orientation="horizontal">

    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="1"
        android:gravity="start|center_vertical"
        android:orientation="vertical"
        android:paddingLeft="12dp"
        android:paddingTop="8dp"
        android:paddingRight="10dp">

        <TextView
            android:id="@+id/widget_cd_label"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="باقي على الفجر"
            android:textColor="#8A9E93"
            android:textSize="11sp" />

        <TextView
            android:id="@+id/widget_countdown"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:includeFontPadding="false"
            android:text="--:--"
            android:textColor="#14241F"
            android:textSize="30sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/widget_city"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="4dp"
            android:ellipsize="end"
            android:maxLines="1"
            android:text="القاهرة"
            android:textColor="#107A5A"
            android:textSize="13sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/widget_date"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:ellipsize="end"
            android:maxLines="1"
            android:text=""
            android:textColor="#8A9E93"
            android:textSize="10sp" />

        <View
            android:id="@+id/widget_content"
            android:layout_width="1dp"
            android:layout_height="1dp" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="132dp"
        android:layout_height="match_parent"
        android:background="@drawable/widget_block"
        android:gravity="center"
        android:orientation="vertical"
        android:paddingBottom="4dp">

        <ImageView
            android:layout_width="28dp"
            android:layout_height="28dp"
            android:contentDescription="نور الإسلام"
            android:src="@drawable/ic_w_mosque" />

        <TextView
            android:id="@+id/widget_next_name"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="2dp"
            android:ellipsize="end"
            android:maxLines="1"
            android:text="الفجر"
            android:textColor="#E8C86A"
            android:textSize="15sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/widget_next_time"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:includeFontPadding="false"
            android:text="--:--"
            android:textColor="#FFFFFF"
            android:textSize="20sp"
            android:textStyle="bold" />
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
            return toArabicDigits(mins + " د");
        }
        return toArabicDigits(hrs + ":" + (mins < 10 ? "0" + mins : String.valueOf(mins)));
    }

    private static int pickLayout(Context context, int appWidgetId) {
        try {
            android.os.Bundle opts = AppWidgetManager.getInstance(context).getAppWidgetOptions(appWidgetId);
            int h = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0) : 0;
            if (h >= 200) {
                return R.layout.widget_prayer;
            }
        } catch (Exception ignored) {}
        return R.layout.widget_prayer_compact;
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager mgr, int appWidgetId, android.os.Bundle newOptions) {
        updateAll(context, mgr, new int[]{ appWidgetId });
    }

    private static void updateAll(Context context, AppWidgetManager mgr, int[] appWidgetIds) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_FILE, Context.MODE_PRIVATE);
        String rawJson = prefs.getString(PREFS_KEY, null);
        PendingIntent launchPi = createLaunchIntent(context);
        long nowMs = System.currentTimeMillis();
        long nextWakeupMs = nowMs + PERIODIC_MS;

        for (int appWidgetId : appWidgetIds) {
            int layoutId = pickLayout(context, appWidgetId);
            boolean full = layoutId == R.layout.widget_prayer;
            RemoteViews views = new RemoteViews(context.getPackageName(), layoutId);
            views.setOnClickPendingIntent(R.id.widget_root, launchPi);

            boolean populated = false;
            if (rawJson != null && !rawJson.trim().isEmpty()) {
                try {
                    JSONObject obj = new JSONObject(rawJson);
                    String cityName = obj.optString("cityName", "القاهرة");
                    String dateStr = obj.optString("dateStr", "");
                    JSONArray prayers = obj.optJSONArray("prayers");

                    if (prayers != null && prayers.length() >= 1) {
                        if (full) {
                            views.setViewVisibility(R.id.widget_fallback, View.GONE);
                            views.setViewVisibility(R.id.widget_content, View.VISIBLE);
                        }
                        views.setTextViewText(R.id.widget_city, cityName);
                        views.setTextViewText(R.id.widget_date, dateStr);

                        int[] labelIds = { R.id.widget_l_fajr, R.id.widget_l_shuruq, R.id.widget_l_dhuhr,
                                           R.id.widget_l_asr, R.id.widget_l_maghrib, R.id.widget_l_isha };
                        int[] timeIds = { R.id.widget_t_fajr, R.id.widget_t_shuruq, R.id.widget_t_dhuhr,
                                          R.id.widget_t_asr, R.id.widget_t_maghrib, R.id.widget_t_isha };
                        int[] rowIds = { R.id.widget_row_fajr, R.id.widget_row_shuruq, R.id.widget_row_dhuhr,
                                         R.id.widget_row_asr, R.id.widget_row_maghrib, R.id.widget_row_isha };

                        String nextName = "";
                        String nextTime12 = "";
                        long nextEpoch = 0L;

                        for (int i = 0; i < prayers.length() && i < 6; i++) {
                            JSONObject p = prayers.getJSONObject(i);
                            String pName = p.optString("name", "");
                            String pTime = toArabicDigits(p.optString("time12", "--:--"));
                            long pEpoch = p.optLong("epochMs", 0L);

                            if (full) {
                                views.setTextViewText(labelIds[i], pName);
                                views.setTextViewText(timeIds[i], pTime);
                            }

                            boolean isShuruq = pName.indexOf("الشروق") >= 0;
                            if (nextName.isEmpty() && !isShuruq && pEpoch > nowMs) {
                                nextName = pName;
                                nextTime12 = pTime;
                                nextEpoch = pEpoch;
                                if (full) {
                                    views.setTextColor(labelIds[i], Color.parseColor("#96702A"));
                                    views.setTextColor(timeIds[i], Color.parseColor("#96702A"));
                                    views.setInt(rowIds[i], "setBackgroundResource", R.drawable.widget_row_active);
                                }
                            }
                        }

                        if (nextName.isEmpty()) {
                            String tomFajr = toArabicDigits(obj.optString("tomorrowFajrTime12", ""));
                            long tomEpoch = obj.optLong("tomorrowFajrEpochMs", nowMs + PERIODIC_MS);
                            nextName = "الفجر";
                            nextTime12 = tomFajr.isEmpty() ? toArabicDigits(prayers.getJSONObject(0).optString("time12", "--:--")) : tomFajr;
                            nextEpoch = tomEpoch > nowMs ? tomEpoch : (nowMs + PERIODIC_MS);
                        }

                        views.setTextViewText(R.id.widget_next_name, nextName);
                        views.setTextViewText(R.id.widget_next_time, nextTime12);
                        views.setTextViewText(R.id.widget_cd_label, "باقي على " + nextName);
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
                if (full) {
                    views.setViewVisibility(R.id.widget_fallback, View.VISIBLE);
                    views.setViewVisibility(R.id.widget_content, View.GONE);
                }
                views.setTextViewText(R.id.widget_city, "");
                views.setTextViewText(R.id.widget_date, "");
                views.setTextViewText(R.id.widget_cd_label, "افتح التطبيق");
                views.setTextViewText(R.id.widget_countdown, "--:--");
                views.setTextViewText(R.id.widget_next_name, "");
                views.setTextViewText(R.id.widget_next_time, "--:--");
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

writeOut(path.join(resDir, 'drawable', 'widget_bg.xml'), widget_bg);
writeOut(path.join(resDir, 'drawable', 'widget_block.xml'), widget_block);
writeOut(path.join(resDir, 'drawable', 'widget_row_active.xml'), widget_row_active);
writeOut(path.join(resDir, 'drawable', 'ic_w_mosque.xml'), ic_w_mosque);
writeOut(path.join(resDir, 'drawable', 'ic_w_fajr.xml'), ic_w_fajr);
writeOut(path.join(resDir, 'drawable', 'ic_w_sunrise.xml'), ic_w_sunrise);
writeOut(path.join(resDir, 'drawable', 'ic_w_sun.xml'), ic_w_sun);
writeOut(path.join(resDir, 'drawable', 'ic_w_sunset.xml'), ic_w_sunset);
writeOut(path.join(resDir, 'drawable', 'ic_w_moon.xml'), ic_w_moon);
writeOut(path.join(resDir, 'values', 'widget_strings.xml'), widgetStringsXml);
writeOut(path.join(resDir, 'xml', 'prayer_widget_info.xml'), widgetInfoXml);
writeOut(path.join(resDir, 'layout', 'widget_prayer.xml'), widgetLayoutXml);
writeOut(path.join(resDir, 'layout', 'widget_prayer_compact.xml'), widgetCompactLayoutXml);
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
