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
    <string name="widget_prayer_label">نور الإسلام – المواقيت</string>
    <string name="widget_prayer_description">الصلاة القادمة ووقتها بخط كبير، والباقي عليها بوحدات مدة دون إنترنت</string>
    <string name="widget_prayer_label_tall">نور الإسلام – المواقيت (كبير)</string>
    <string name="widget_prayer_description_tall">مواقيت الصلاة الخمس كاملة مع الصلاة القادمة ووقتها في ودجت أكبر</string>
    <string name="widget_prayer_label_strip">نور الإسلام – المواقيت (شريط)</string>
    <string name="widget_prayer_description_strip">شريط صغير فيه الصلاة القادمة ووقتها والباقي عليها</string>
    <string name="widget_prayer_label_square">نور الإسلام – المواقيت (مربع)</string>
    <string name="widget_prayer_description_square">ودجت مربع فيه المدينة والصلاة القادمة ووقتها بخط كبير والباقي عليها</string>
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
    android:previewLayout="@layout/widget_prayer_compact"
    android:previewImage="@mipmap/ic_launcher"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen"
    android:description="@string/widget_prayer_description" />
`;

// 3b. Tall (4x3) variant
const widgetInfoStripXml = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="250dp"
    android:minHeight="40dp"
    android:minResizeHeight="48dp"
    android:targetCellWidth="4"
    android:targetCellHeight="1"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/widget_prayer_strip"
    android:previewLayout="@layout/widget_prayer_strip"
    android:previewImage="@mipmap/ic_launcher"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen"
    android:description="@string/widget_prayer_description_strip" />
`;

const widgetInfoSquareXml = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="110dp"
    android:minHeight="110dp"
    android:minResizeWidth="110dp"
    android:minResizeHeight="110dp"
    android:targetCellWidth="2"
    android:targetCellHeight="2"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/widget_prayer_square"
    android:previewLayout="@layout/widget_prayer_square"
    android:previewImage="@mipmap/ic_launcher"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen"
    android:description="@string/widget_prayer_description_square" />
`;

const widgetInfoTallXml = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="250dp"
    android:minHeight="200dp"
    android:targetCellWidth="4"
    android:targetCellHeight="3"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/widget_prayer"
    android:previewLayout="@layout/widget_prayer"
    android:previewImage="@mipmap/ic_launcher"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen"
    android:description="@string/widget_prayer_description_tall" />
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

    <FrameLayout
        android:id="@+id/widget_hero"
        android:layout_width="match_parent"
        android:layout_height="128dp"
        android:background="@drawable/widget_sky_fajr">

        <ImageView
            android:id="@+id/widget_sil"
            android:layout_width="match_parent"
            android:layout_height="44dp"
            android:layout_gravity="bottom"
            android:contentDescription=""
            android:importantForAccessibility="no"
            android:scaleType="fitXY"
            android:src="@drawable/widget_sil_fajr" />

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:orientation="vertical"
            android:paddingLeft="16dp"
            android:paddingTop="12dp"
            android:paddingRight="16dp"
            android:paddingBottom="30dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:gravity="center_vertical"
                android:orientation="horizontal">

                <TextView
                    android:id="@+id/widget_cd_label"
                    android:layout_width="0dp"
                    android:layout_height="wrap_content"
                    android:layout_weight="1"
                    android:gravity="start"
                    android:maxLines="1"
                    android:text="الصلاة القادمة"
                    android:textColor="#b9c2e8"
                    android:textSize="11sp" />

                <TextView
                    android:id="@+id/widget_city"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:ellipsize="end"
                    android:gravity="end"
                    android:maxLines="1"
                    android:text="القاهرة"
                    android:textColor="#eef3ff"
                    android:textSize="12sp"
                    android:textStyle="bold" />
            </LinearLayout>

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:gravity="center_vertical"
                android:orientation="horizontal">

                <TextView
                    android:id="@+id/widget_next_name"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:ellipsize="end"
                    android:includeFontPadding="false"
                    android:maxLines="1"
                    android:text="الفجر"
                    android:textColor="#E8C86A"
                    android:textSize="24sp"
                    android:textStyle="bold" />

                <TextView
                    android:id="@+id/widget_next_time"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:layout_marginStart="10dp"
                    android:includeFontPadding="false"
                    android:maxLines="1"
                    android:text="05:05 ص"
                    android:textColor="#FFFFFF"
                    android:textSize="28sp"
                    android:textStyle="bold" />
            </LinearLayout>

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="7dp"
                android:gravity="center_vertical"
                android:orientation="horizontal">

                <LinearLayout
                    android:id="@+id/widget_pill"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:background="@drawable/widget_pill_fajr"
                    android:gravity="center"
                    android:orientation="horizontal"
                    android:paddingLeft="12dp"
                    android:paddingTop="5dp"
                    android:paddingRight="12dp"
                    android:paddingBottom="5dp">

                    <TextView
                        android:id="@+id/widget_countdown"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:maxLines="1"
                        android:text="باقي 7 س 16 د"
                        android:textColor="#FFFFFF"
                        android:textSize="13sp"
                        android:textStyle="bold" />
                </LinearLayout>

                <TextView
                    android:id="@+id/widget_date"
                    android:layout_width="0dp"
                    android:layout_height="wrap_content"
                    android:layout_marginStart="10dp"
                    android:layout_weight="1"
                    android:ellipsize="end"
                    android:gravity="end"
                    android:maxLines="1"
                    android:text="11 جمادى الآخرة · الخميس 11 ديسمبر"
                    android:textColor="#b9c2e8"
                    android:textSize="11sp" />
            </LinearLayout>
        </LinearLayout>
    </FrameLayout>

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
                android:layout_width="64dp"
                android:layout_height="wrap_content"
                android:gravity="end"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="05:05 ص"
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
                android:layout_width="64dp"
                android:layout_height="wrap_content"
                android:gravity="end"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="06:40 ص"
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
                android:layout_width="64dp"
                android:layout_height="wrap_content"
                android:gravity="end"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="11:49 ص"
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
                android:layout_width="64dp"
                android:layout_height="wrap_content"
                android:gravity="end"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="02:37 م"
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
                android:layout_width="64dp"
                android:layout_height="wrap_content"
                android:gravity="end"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="04:55 م"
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
                android:layout_width="64dp"
                android:layout_height="wrap_content"
                android:gravity="end"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="06:18 م"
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

    <FrameLayout
        android:id="@+id/widget_hero"
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="1.3"
        android:background="@drawable/widget_sky_fajr">

        <ImageView
            android:id="@+id/widget_sil"
            android:layout_width="match_parent"
            android:layout_height="38dp"
            android:layout_gravity="bottom"
            android:contentDescription=""
            android:importantForAccessibility="no"
            android:scaleType="fitXY"
            android:src="@drawable/widget_sil_fajr" />

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:gravity="center_vertical"
            android:orientation="vertical"
            android:paddingLeft="14dp"
            android:paddingTop="10dp"
            android:paddingRight="14dp"
            android:paddingBottom="26dp">

            <TextView
                android:id="@+id/widget_cd_label"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:maxLines="1"
                android:text="الصلاة القادمة"
                android:textColor="#b9c2e8"
                android:textSize="11sp" />

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:gravity="center_vertical"
                android:orientation="horizontal">

                <TextView
                    android:id="@+id/widget_next_name"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:ellipsize="end"
                    android:includeFontPadding="false"
                    android:maxLines="1"
                    android:text="الفجر"
                    android:textColor="#E8C86A"
                    android:textSize="20sp"
                    android:textStyle="bold" />

                <TextView
                    android:id="@+id/widget_next_time"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:layout_marginStart="8dp"
                    android:includeFontPadding="false"
                    android:maxLines="1"
                    android:text="05:05 ص"
                    android:textColor="#FFFFFF"
                    android:textSize="23sp"
                    android:textStyle="bold" />
            </LinearLayout>

            <LinearLayout
                android:id="@+id/widget_pill"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="7dp"
                android:background="@drawable/widget_pill_fajr"
                android:gravity="center"
                android:orientation="horizontal"
                android:paddingLeft="11dp"
                android:paddingTop="4dp"
                android:paddingRight="11dp"
                android:paddingBottom="4dp">

                <TextView
                    android:id="@+id/widget_countdown"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:maxLines="1"
                    android:text="باقي 7 س 16 د"
                    android:textColor="#FFFFFF"
                    android:textSize="13sp"
                    android:textStyle="bold" />
            </LinearLayout>

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="7dp"
                android:gravity="center_vertical"
                android:orientation="horizontal">

                <TextView
                    android:id="@+id/widget_city"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:ellipsize="end"
                    android:maxLines="1"
                    android:text="القاهرة"
                    android:textColor="#eef3ff"
                    android:textSize="11sp"
                    android:textStyle="bold" />

                <TextView
                    android:id="@+id/widget_date"
                    android:layout_width="0dp"
                    android:layout_height="wrap_content"
                    android:layout_marginStart="6dp"
                    android:layout_weight="1"
                    android:ellipsize="end"
                    android:maxLines="1"
                    android:text="11 جمادى الآخرة · الخميس 11 ديسمبر"
                    android:textColor="#b9c2e8"
                    android:textSize="10sp" />
            </LinearLayout>
        </LinearLayout>
    </FrameLayout>
    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="1"
        android:orientation="vertical"
        android:paddingTop="6dp"
        android:paddingBottom="6dp">

        <LinearLayout
            android:id="@+id/widget_row_fajr"
            android:layout_width="match_parent"
            android:layout_height="0dp"
            android:layout_weight="1"
            android:gravity="center_vertical"
            android:orientation="horizontal"
            android:paddingLeft="12dp"
            android:paddingRight="12dp">

            <TextView
                android:id="@+id/widget_l_fajr"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:maxLines="1"
                android:text="الفجر"
                android:textColor="#22392F"
                android:textSize="12sp" />

            <TextView
                android:id="@+id/widget_t_fajr"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:gravity="end"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="05:05 ص"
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
            android:paddingLeft="12dp"
            android:paddingRight="12dp">

            <TextView
                android:id="@+id/widget_l_shuruq"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:maxLines="1"
                android:text="الشروق"
                android:textColor="#22392F"
                android:textSize="12sp" />

            <TextView
                android:id="@+id/widget_t_shuruq"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:gravity="end"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="06:40 ص"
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
            android:paddingLeft="12dp"
            android:paddingRight="12dp">

            <TextView
                android:id="@+id/widget_l_dhuhr"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:maxLines="1"
                android:text="الظهر"
                android:textColor="#22392F"
                android:textSize="12sp" />

            <TextView
                android:id="@+id/widget_t_dhuhr"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:gravity="end"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="11:49 ص"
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
            android:paddingLeft="12dp"
            android:paddingRight="12dp">

            <TextView
                android:id="@+id/widget_l_asr"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:maxLines="1"
                android:text="العصر"
                android:textColor="#22392F"
                android:textSize="12sp" />

            <TextView
                android:id="@+id/widget_t_asr"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:gravity="end"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="02:37 م"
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
            android:paddingLeft="12dp"
            android:paddingRight="12dp">

            <TextView
                android:id="@+id/widget_l_maghrib"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:maxLines="1"
                android:text="المغرب"
                android:textColor="#22392F"
                android:textSize="12sp" />

            <TextView
                android:id="@+id/widget_t_maghrib"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:gravity="end"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="04:55 م"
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
            android:paddingLeft="12dp"
            android:paddingRight="12dp">

            <TextView
                android:id="@+id/widget_l_isha"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:maxLines="1"
                android:text="العشاء"
                android:textColor="#22392F"
                android:textSize="12sp" />

            <TextView
                android:id="@+id/widget_t_isha"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:gravity="end"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="06:18 م"
                android:textColor="#3D5B4C"
                android:textSize="12sp"
                android:textStyle="bold" />
        </LinearLayout>
    </LinearLayout>

</LinearLayout>
`;


const widgetStripLayoutXml = `<?xml version="1.0" encoding="utf-8"?>
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_sky_fajr"
    android:layoutDirection="rtl">

    <ImageView
        android:id="@+id/widget_sil"
        android:layout_width="match_parent"
        android:layout_height="18dp"
        android:layout_gravity="bottom"
        android:contentDescription=""
        android:importantForAccessibility="no"
        android:scaleType="fitXY"
        android:src="@drawable/widget_sil_fajr" />

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:gravity="center_vertical"
        android:orientation="horizontal"
        android:paddingLeft="14dp"
        android:paddingTop="2dp"
        android:paddingRight="14dp"
        android:paddingBottom="8dp">

        <TextView
            android:id="@+id/widget_next_name"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:ellipsize="end"
            android:includeFontPadding="false"
            android:maxLines="1"
            android:text="الفجر"
            android:textColor="#E8C86A"
            android:textSize="16sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/widget_next_time"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="6dp"
            android:includeFontPadding="false"
            android:maxLines="1"
            android:text="05:05 ص"
            android:textColor="#FFFFFF"
            android:textSize="19sp"
            android:textStyle="bold" />

        <LinearLayout
            android:id="@+id/widget_pill"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="10dp"
            android:background="@drawable/widget_pill_fajr"
            android:gravity="center"
            android:orientation="horizontal"
            android:paddingLeft="10dp"
            android:paddingTop="4dp"
            android:paddingRight="10dp"
            android:paddingBottom="4dp">

            <TextView
                android:id="@+id/widget_countdown"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:maxLines="1"
                android:text="باقي 7 س 16 د"
                android:textColor="#FFFFFF"
                android:textSize="12sp"
                android:textStyle="bold" />
        </LinearLayout>

        <TextView
            android:id="@+id/widget_city"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_marginStart="8dp"
            android:layout_weight="1"
            android:ellipsize="end"
            android:gravity="end"
            android:maxLines="1"
            android:text="القاهرة"
            android:textColor="#eef3ff"
            android:textSize="11sp"
            android:textStyle="bold" />
    </LinearLayout>
</FrameLayout>
`;

const widgetSquareLayoutXml = `<?xml version="1.0" encoding="utf-8"?>
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_sky_fajr"
    android:layoutDirection="rtl">

    <ImageView
        android:id="@+id/widget_sil"
        android:layout_width="match_parent"
        android:layout_height="46dp"
        android:layout_gravity="bottom"
        android:contentDescription=""
        android:importantForAccessibility="no"
        android:scaleType="fitXY"
        android:src="@drawable/widget_sil_fajr" />

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:orientation="vertical"
        android:paddingLeft="14dp"
        android:paddingTop="12dp"
        android:paddingRight="14dp"
        android:paddingBottom="34dp">

        <TextView
            android:id="@+id/widget_city"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:ellipsize="end"
            android:maxLines="1"
            android:text="القاهرة"
            android:textColor="#eef3ff"
            android:textSize="13sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/widget_date"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="1dp"
            android:ellipsize="end"
            android:maxLines="1"
            android:text="11 جمادى الآخرة · الخميس 11 ديسمبر"
            android:textColor="#b9c2e8"
            android:textSize="10sp" />

        <!-- مسافة مرنة: LinearLayout لا View عادي، لأن RemoteViews يرفض بعض الأصناف -->
        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="0dp"
            android:layout_weight="1"
            android:orientation="vertical" />

        <TextView
            android:id="@+id/widget_cd_label"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:maxLines="1"
            android:text="الصلاة القادمة"
            android:textColor="#b9c2e8"
            android:textSize="11sp" />

        <TextView
            android:id="@+id/widget_next_name"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="1dp"
            android:ellipsize="end"
            android:includeFontPadding="false"
            android:maxLines="1"
            android:text="الفجر"
            android:textColor="#E8C86A"
            android:textSize="22sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/widget_next_time"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:includeFontPadding="false"
            android:maxLines="1"
            android:text="05:05 ص"
            android:textColor="#FFFFFF"
            android:textSize="26sp"
            android:textStyle="bold" />

        <LinearLayout
            android:id="@+id/widget_pill"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="7dp"
            android:background="@drawable/widget_pill_fajr"
            android:gravity="center"
            android:orientation="horizontal"
            android:paddingLeft="11dp"
            android:paddingTop="4dp"
            android:paddingRight="11dp"
            android:paddingBottom="4dp">

            <TextView
                android:id="@+id/widget_countdown"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:maxLines="1"
                android:text="باقي 7 س 16 د"
                android:textColor="#FFFFFF"
                android:textSize="13sp"
                android:textStyle="bold" />
        </LinearLayout>
    </LinearLayout>
</FrameLayout>
`;

// ---- sky-state drawables (follows the app's prayer sky) ----
const SKY_STATES = [
  { key: 'fajr',    top: '#131a3f', mid: '#5b3a63', bot: '#a86a5c',
    silBack: '#14102C', silFront: '#0A0E26', pill: '#8C120E2C',
    stx: '#eef3ff', ssub: '#b9c2e8', name: '#E8C86A', time: '#ffffff' },
  { key: 'sunrise', top: '#8fc9e8', mid: '#f6d9a0', bot: '#f2936a',
    silBack: '#784A2E', silFront: '#5C3220', pill: '#66FFFFFF',
    stx: '#3a2412', ssub: '#6b4a2e', name: '#5c3220', time: '#3a2412' },
  { key: 'day',     top: '#57a9d6', mid: '#93cfe8', bot: '#dff0f7',
    silBack: '#568CA4', silFront: '#28566C', pill: '#66FFFFFF',
    stx: '#0e2f3f', ssub: '#3d6b7d', name: '#0e2f3f', time: '#0e2f3f' },
  { key: 'asr',     top: '#4e9bc9', mid: '#9fc9d8', bot: '#f6d9a3',
    silBack: '#4A788C', silFront: '#1E4454', pill: '#66FFFFFF',
    stx: '#14313f', ssub: '#1b4a5c', name: '#14313f', time: '#14313f' },
  { key: 'maghrib', top: '#2b1b4d', mid: '#8a3f63', bot: '#e8955a',
    silBack: '#2E1C40', silFront: '#140C20', pill: '#8C2E1C40',
    stx: '#fff2e6', ssub: '#e6c3b3', name: '#F4D97A', time: '#ffffff' },
  { key: 'isha',    top: '#070c26', mid: '#101a3e', bot: '#1c2a55',
    silBack: '#0A0F26', silFront: '#02040C', pill: '#8C0A0F26',
    stx: '#e8eeff', ssub: '#9aa8d0', name: '#E8C86A', time: '#ffffff' }
];

function skyGradientXml(st) {
  return '<?xml version="1.0" encoding="utf-8"?>\n' +
    '<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">\n' +
    '    <corners android:radius="22dp" />\n' +
    '    <gradient android:angle="270" android:type="linear"\n' +
    '        android:startColor="' + st.top + '"\n' +
    '        android:centerColor="' + st.mid + '"\n' +
    '        android:endColor="' + st.bot + '" />\n' +
    '</shape>\n';
}

function skyPillXml(st) {
  return '<?xml version="1.0" encoding="utf-8"?>\n' +
    '<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">\n' +
    '    <corners android:radius="16dp" />\n' +
    '    <solid android:color="' + st.pill + '" />\n' +
    '</shape>\n';
}

// skyline silhouette (viewBox 400x96): Kaaba + minarets deliberately enlarged
// vs the app's KAABA_SVG so the silhouette reads as a presence, not a strip,
// at widget sizes; ImageView heights per layout do the rest.
function skySilhouetteXml(st) {
  const back = 'M0,84 h400 v12 h-400 Z ' +
    'M0,96 L0,84 A12.5,12.5 0 0 1 25,84 L25,96 Z M25,96 L25,84 A12.5,12.5 0 0 1 50,84 L50,96 Z ' +
    'M50,96 L50,84 A12.5,12.5 0 0 1 75,84 L75,96 Z M75,96 L75,84 A12.5,12.5 0 0 1 100,84 L100,96 Z ' +
    'M100,96 L100,84 A12.5,12.5 0 0 1 125,84 L125,96 Z M125,96 L125,84 A12.5,12.5 0 0 1 150,84 L150,96 Z ' +
    'M250,96 L250,84 A12.5,12.5 0 0 1 275,84 L275,96 Z M275,96 L275,84 A12.5,12.5 0 0 1 300,84 L300,96 Z ' +
    'M300,96 L300,84 A12.5,12.5 0 0 1 325,84 L325,96 Z M325,96 L325,84 A12.5,12.5 0 0 1 350,84 L350,96 Z ' +
    'M350,96 L350,84 A12.5,12.5 0 0 1 375,84 L375,96 Z M375,96 L375,84 A12.5,12.5 0 0 1 400,84 L400,96 Z ' +
    'M48,32 h8 v64 h-8 Z M42,58 h20 v4 h-20 Z M52,8 L60,32 L44,32 Z ' +
    'M344,32 h8 v64 h-8 Z M338,58 h20 v4 h-20 Z M348,8 L356,32 L340,32 Z ' +
    'M100,44 h8 v52 h-8 Z M94,64 h20 v4 h-20 Z M104,22 L112,44 L96,44 Z ' +
    'M292,44 h8 v52 h-8 Z M286,64 h20 v4 h-20 Z M296,22 L304,44 L288,44 Z';
  const front = 'M156,32 h88 v64 h-88 Z M152,27 h96 v6 h-96 Z M0,93 h400 v3 h-400 Z';
  const gold = 'M156,54 h88 v3 h-88 Z';
  return '<?xml version="1.0" encoding="utf-8"?>\n' +
    '<vector xmlns:android="http://schemas.android.com/apk/res/android"\n' +
    '    android:width="400dp" android:height="96dp"\n' +
    '    android:viewportWidth="400" android:viewportHeight="96">\n' +
    '    <path android:fillColor="' + st.silBack + '" android:pathData="' + back + '" />\n' +
    '    <path android:fillColor="' + st.silFront + '" android:pathData="' + front + '" />\n' +
    '    <path android:fillColor="#f4d97a" android:fillAlpha="0.6" android:pathData="' + gold + '" />\n' +
    '    <path android:fillColor="#f4d97a" android:fillAlpha="0.32" android:pathData="M195,78 h10 v18 h-10 Z" />\n' +
    '</vector>\n';
}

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
    // Refresh cadence (single exact-alarm chain, request code 402):
    //  - countdown AND the 30-min elapsed window: repaint on every minute
    //    boundary (+0.5s), so «باقي ٣٥ د» can never sit ~15 min stale the
    //    way the old 15-min cadence allowed (reported 2026-12-15: widget
    //    said 35 min while the app said ~22). Also exactly at the next
    //    prayer (+1s) so the display flips to the elapsed phrase on time.
    //  - Each wakeup is just a RemoteViews repaint recomputed from
    //    epochMs. In Doze / under OEM battery limits the system may batch
    //    or defer setExactAndAllowWhileIdle; a deferred wakeup only delays
    //    the repaint, it never shows a wrong minute after it fires, and
    //    the 30-min inexact safety net + updatePeriodMillis fallback in
    //    the provider XML re-arm this chain if it ever dies.
    private static final long PERIODIC_MS = 60000L; // 1 minute
    private static final long ELAPSED_WINDOW_MS = 30L * 60000L;

    // sky states follow the app: fajr, sunrise, day, asr, maghrib, isha
    private static final int[] SKY_BG = {
            R.drawable.widget_sky_fajr, R.drawable.widget_sky_sunrise, R.drawable.widget_sky_day,
            R.drawable.widget_sky_asr, R.drawable.widget_sky_maghrib, R.drawable.widget_sky_isha };
    private static final int[] SKY_SIL = {
            R.drawable.widget_sil_fajr, R.drawable.widget_sil_sunrise, R.drawable.widget_sil_day,
            R.drawable.widget_sil_asr, R.drawable.widget_sil_maghrib, R.drawable.widget_sil_isha };
    private static final int[] SKY_PILL = {
            R.drawable.widget_pill_fajr, R.drawable.widget_pill_sunrise, R.drawable.widget_pill_day,
            R.drawable.widget_pill_asr, R.drawable.widget_pill_maghrib, R.drawable.widget_pill_isha };
    private static final String[] SKY_STX = { "#eef3ff", "#3a2412", "#0e2f3f", "#14313f", "#fff2e6", "#e8eeff" };
    private static final String[] SKY_SSUB = { "#b9c2e8", "#6b4a2e", "#3d6b7d", "#1b4a5c", "#e6c3b3", "#9aa8d0" };
    private static final String[] SKY_NAME = { "#E8C86A", "#5c3220", "#0e2f3f", "#14313f", "#F4D97A", "#E8C86A" };
    private static final String[] SKY_TIME = { "#ffffff", "#3a2412", "#0e2f3f", "#14313f", "#ffffff", "#ffffff" };

    private static int skyIndex(JSONArray prayers, long nowMs) {
        int idx = 5; // before fajr: night
        if (prayers == null) return idx;
        for (int i = 0; i < prayers.length() && i < 6; i++) {
            JSONObject p = prayers.optJSONObject(i);
            if (p == null) continue;
            long e = p.optLong("epochMs", 0L);
            if (e > 0L && e <= nowMs) idx = i;
        }
        return idx;
    }

    private static final java.util.HashMap<Integer, java.util.HashSet<Integer>> ID_CACHE =
            new java.util.HashMap<Integer, java.util.HashSet<Integer>>();

    private static java.util.HashSet<Integer> idsOf(Context context, int layoutId) {
        java.util.HashSet<Integer> cached = ID_CACHE.get(layoutId);
        if (cached != null) return cached;
        java.util.HashSet<Integer> ids = new java.util.HashSet<Integer>();
        try {
            View root = android.view.LayoutInflater.from(context).inflate(layoutId, null);
            collectIds(root, ids);
        } catch (Throwable ignored) {}
        ID_CACHE.put(layoutId, ids);
        return ids;
    }

    private static void collectIds(View v, java.util.HashSet<Integer> out) {
        if (v == null) return;
        int id = v.getId();
        if (id != View.NO_ID) out.add(id);
        if (v instanceof android.view.ViewGroup) {
            android.view.ViewGroup g = (android.view.ViewGroup) v;
            for (int i = 0; i < g.getChildCount(); i++) collectIds(g.getChildAt(i), out);
        }
    }

    /** كل إجراء على RemoteViews بيتنفّذ وقت الـ bind — لو العنصر مش موجود في الليوت الحالي
     *  كان بيوقف باقي التحديث كله (ودجت يظهر ناقص أو "Couldn't add widget"). الحرس ده بيمنع ده. */
    private static boolean has(Context context, int layoutId, int viewId) {
        return idsOf(context, layoutId).contains(Integer.valueOf(viewId));
    }

    private static void setText(Context c, RemoteViews v, int layoutId, int id, CharSequence s) {
        if (has(c, layoutId, id)) v.setTextViewText(id, s);
    }

    private static void setColor(Context c, RemoteViews v, int layoutId, int id, int color) {
        if (has(c, layoutId, id)) v.setTextColor(id, color);
    }

    private static void setBg(Context c, RemoteViews v, int layoutId, int id, int res) {
        if (has(c, layoutId, id)) v.setInt(id, "setBackgroundResource", res);
    }

    private static void setImg(Context c, RemoteViews v, int layoutId, int id, int res) {
        if (has(c, layoutId, id)) v.setImageViewResource(id, res);
    }

    private static void setVis(Context c, RemoteViews v, int layoutId, int id, int vis) {
        if (has(c, layoutId, id)) v.setViewVisibility(id, vis);
    }

    private static void applySky(Context context, RemoteViews views, int layoutId, boolean full, int si) {
        if (si < 0 || si > 5) si = 5;
        if (full) {
            setBg(context, views, layoutId, R.id.widget_hero, SKY_BG[si]);
        } else {
            setBg(context, views, layoutId, R.id.widget_root, SKY_BG[si]);
        }
        setImg(context, views, layoutId, R.id.widget_sil, SKY_SIL[si]);
        setBg(context, views, layoutId, R.id.widget_pill, SKY_PILL[si]);
        setColor(context, views, layoutId, R.id.widget_cd_label, Color.parseColor(SKY_SSUB[si]));
        setColor(context, views, layoutId, R.id.widget_countdown, Color.parseColor(SKY_TIME[si]));
        setColor(context, views, layoutId, R.id.widget_city, Color.parseColor(SKY_STX[si]));
        setColor(context, views, layoutId, R.id.widget_date, Color.parseColor(SKY_SSUB[si]));
        setColor(context, views, layoutId, R.id.widget_next_name, Color.parseColor(SKY_NAME[si]));
        setColor(context, views, layoutId, R.id.widget_next_time, Color.parseColor(SKY_TIME[si]));
    }

    /** الليوت الأساسي لكل provider — كل حجم ليه ليوته، مش بيتحدد من مقاس الخلية لوحده */
    private static int baseForClass(Class<?> cls) {
        if (cls == PrayerWidgetProviderTall.class) return R.layout.widget_prayer;
        if (cls == PrayerWidgetProviderStrip.class) return R.layout.widget_prayer_strip;
        if (cls == PrayerWidgetProviderSquare.class) return R.layout.widget_prayer_square;
        return R.layout.widget_prayer_compact;
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateAll(context, appWidgetManager, appWidgetIds, baseForClass(getClass()));
    }

    @Override
    public void onEnabled(Context context) {
        super.onEnabled(context);
        requestUpdate(context);
    }

    @Override
    public void onDisabled(Context context) {
        super.onDisabled(context);
        // إزالة حجم واحد لا تلغي سلسلة تحديث الأحجام الباقية.
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            Class<?>[] all = {
                PrayerWidgetProvider.class, PrayerWidgetProviderTall.class,
                PrayerWidgetProviderStrip.class, PrayerWidgetProviderSquare.class
            };
            for (int c = 0; c < all.length; c++) {
                int[] ids = mgr.getAppWidgetIds(new ComponentName(context, all[c]));
                if (ids != null && ids.length > 0) return;
            }
        } catch (Throwable ignored) {}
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
                || Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            requestUpdate(context);
        }
    }

    public static void requestUpdate(Context context) {
        if (context == null) return;
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        if (mgr == null) return;
        Class<?>[] all = {
            PrayerWidgetProvider.class,
            PrayerWidgetProviderTall.class,
            PrayerWidgetProviderStrip.class,
            PrayerWidgetProviderSquare.class
        };
        for (int c = 0; c < all.length; c++) {
            try {
                ComponentName cn = new ComponentName(context, all[c]);
                int[] ids = mgr.getAppWidgetIds(cn);
                if (ids != null && ids.length > 0) {
                    updateAll(context, mgr, ids, baseForClass(all[c]));
                }
            } catch (Throwable ignored) {}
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
            PendingIntent pi0 = PendingIntent.getBroadcast(context, 403, i, immutableUpdateFlags());
            am.cancel(pi0);
        } catch (Exception ignored) {}
    }

    private static void scheduleNextWakeup(Context context, long triggerAtMs) {
        // شبكة أمان متكررة كل 30 دقيقة بطلب مستقل: لو ماتت سلسلة
        // المنبه الدقيق (قيود بطارية بعض الشركات) يبقى تحديث دوري
        // يعيد رسم الودجت ويعيد تسليح السلسلة الدقيقة من جديد.
        try {
            AlarmManager am0 = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am0 != null) {
                Intent i0 = new Intent(context, PrayerWidgetProvider.class);
                i0.setAction(ACTION_UPDATE_WIDGET);
                PendingIntent pi0 = PendingIntent.getBroadcast(context, 403, i0, immutableUpdateFlags());
                am0.setInexactRepeating(AlarmManager.RTC_WAKEUP,
                        System.currentTimeMillis() + 1800000L, 1800000L, pi0);
            }
        } catch (Throwable ignored) {}
        if (triggerAtMs <= System.currentTimeMillis()) {
            triggerAtMs = System.currentTimeMillis() + PERIODIC_MS;
        }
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
        return input;
    }

    /** الباقي دائمًا بوحدات مدة («باقي 7 س 16 د») — أبدًا بصيغة ساعة (7:16)
     *  حتى لا يُقرأ كوقت. التقريب لأعلى حتى لا نقلّل الباقي. */
    private static String formatRemaining(long diffMs) {
        long totalMin = (Math.max(0L, diffMs) + 59999L) / 60000L;
        if (totalMin <= 1L) {
            return "باقي دقيقة";
        }
        long hrs = totalMin / 60L;
        long mins = totalMin % 60L;
        if (hrs <= 0L) {
            return toArabicDigits("باقي " + mins + " د");
        }
        if (mins <= 0L) {
            return toArabicDigits("باقي " + hrs + " س");
        }
        return toArabicDigits("باقي " + hrs + " س " + mins + " د");
    }

    /** «العشاء قبل 5 دقائق» بصيغ عربية صحيحة للمفرد والمثنى والجمع. */
    private static String formatElapsed(String name, long elapsedMin) {
        if (elapsedMin <= 0L) {
            return name + " الآن";
        }
        if (elapsedMin == 1L) {
            return name + " قبل دقيقة";
        }
        if (elapsedMin == 2L) {
            return name + " قبل دقيقتين";
        }
        if (elapsedMin <= 10L) {
            return toArabicDigits(name + " قبل " + elapsedMin + " دقائق");
        }
        return toArabicDigits(name + " قبل " + elapsedMin + " دقيقة");
    }

    private static int pickLayout(Context context, int appWidgetId, int base) {
        try {
            android.os.Bundle opts = AppWidgetManager.getInstance(context).getAppWidgetOptions(appWidgetId);
            int w = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0) : 0;
            int h = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0) : 0;
            boolean narrow = w > 0 && w < 200;
            if (base == R.layout.widget_prayer) {
                if (h > 0 && h < 200) return narrow ? R.layout.widget_prayer_square : R.layout.widget_prayer_compact;
                return base;
            }
            if (base == R.layout.widget_prayer_square) {
                if (w >= 200 && h >= 110) return R.layout.widget_prayer_compact;
                return base;
            }
            if (base == R.layout.widget_prayer_strip) {
                if (h >= 110) return narrow ? R.layout.widget_prayer_square : R.layout.widget_prayer_compact;
                return base;
            }
            if (base == R.layout.widget_prayer_compact) {
                if (narrow && h >= 90) return R.layout.widget_prayer_square;
                if (h > 0 && h < 110) return R.layout.widget_prayer_strip;
            }
            return base;
        } catch (Exception ignored) {
            return base;
        }
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager mgr, int appWidgetId, android.os.Bundle newOptions) {
        updateAll(context, mgr, new int[]{ appWidgetId }, baseForClass(getClass()));
    }


    // ===== إعادة حساب المواقيت أصلًا داخل الودجت =====
    // اللقطة المحفوظة من التطبيق صالحة ليوم واحد فقط؛ إذا لم يُفتح
    // التطبيق أيامًا تجمد الودجت على مواقيت قديمة. لذلك يحفظ
    // التطبيق مدخلات الحساب (إحداثيات/منطقة زمنية/طريقة/مذهب)
    // ويعيد الودجت حساب مواقيت اليوم الحالي بنفسه كل تحديث،
    // بنفس زوايا الطرق وتعديلاتها في مكتبة Adhan.js داخل التطبيق
    // وتقريب لأقرب دقيقة. تحقق بمحاكاة JS مطابقة: مواقيت مصر
    // والعالم العربي مطابقة أو بفارق دقيقة على الأكثر.
    private static final String[] PRAYER_NAMES = {
            "الفجر", "الشروق", "الظهر", "العصر", "المغرب", "العشاء" };

    private static double fix360(double a) {
        a = a % 360.0;
        return a < 0 ? a + 360.0 : a;
    }

    // {declinationDeg, equationOfTimeMinutes} at a Julian day (Meeus).
    private static double[] sunPos(double jd) {
        double T = (jd - 2451545.0) / 36525.0;
        double L0 = fix360(280.46646 + T * (36000.76983 + 0.0003032 * T));
        double M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
        double e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
        double C = (1.914602 - T * (0.004817 + 0.000014 * T)) * Math.sin(Math.toRadians(M))
                + (0.019993 - 0.000101 * T) * Math.sin(Math.toRadians(2 * M))
                + 0.000289 * Math.sin(Math.toRadians(3 * M));
        double trueLong = L0 + C;
        double omega = 125.04 - 1934.136 * T;
        double lambda = trueLong - 0.00569 - 0.00478 * Math.sin(Math.toRadians(omega));
        double eps0 = 23.0 + (26.0 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60.0) / 60.0;
        double eps = eps0 + 0.00256 * Math.cos(Math.toRadians(omega));
        double decl = Math.toDegrees(Math.asin(
                Math.sin(Math.toRadians(eps)) * Math.sin(Math.toRadians(lambda))));
        double y = Math.pow(Math.tan(Math.toRadians(eps / 2.0)), 2);
        double E = y * Math.sin(Math.toRadians(2 * L0))
                - 2 * e * Math.sin(Math.toRadians(M))
                + 4 * e * y * Math.sin(Math.toRadians(M)) * Math.cos(Math.toRadians(2 * L0))
                - 0.5 * y * y * Math.sin(Math.toRadians(4 * L0))
                - 1.25 * e * e * Math.sin(Math.toRadians(2 * M));
        return new double[]{ decl, 4.0 * Math.toDegrees(E) };
    }

    private static double hourAngleHours(double altDeg, double lat, double decl) {
        double c = (Math.sin(Math.toRadians(altDeg))
                - Math.sin(Math.toRadians(decl)) * Math.sin(Math.toRadians(lat)))
                / (Math.cos(Math.toRadians(decl)) * Math.cos(Math.toRadians(lat)));
        if (c < -1.0 || c > 1.0) return Double.NaN;
        return Math.toDegrees(Math.acos(c)) / 15.0;
    }

    // {fajrAngle, ishaAngle, ishaIntervalMin, adj[6]} per method id,
    // identical to the app's Adhan.js CalculationMethod presets.
    private static double[] methodParams(int methodId) {
        switch (methodId) {
            case 4: return new double[]{18.5, 0, 90, 0, 0, 0, 0, 0, 0};        // Umm al-Qura
            case 6: return new double[]{18.2, 18.2, 0, 0, -3, 3, 3, 3, 0};    // Dubai
            case 7: return new double[]{18, 17.5, 0, 0, 0, 0, 0, 0, 0};       // Kuwait
            case 8: return new double[]{18, 0, 90, 0, 0, 0, 0, 0, 0};         // Qatar
            case 3: return new double[]{18, 17, 0, 0, 0, 1, 0, 0, 0};         // MWL
            case 9: return new double[]{18, 17, 0, 0, -7, 5, 4, 7, 0};        // Turkey
            case 2: return new double[]{15, 15, 0, 0, 0, 1, 0, 0, 0};         // North America
            case 1: return new double[]{18, 18, 0, 0, 0, 1, 0, 0, 0};         // Karachi
            case 5:
            default: return new double[]{19.5, 17.5, 0, 0, 0, 1, 0, 0, 0};    // Egyptian
        }
    }

    // Prayer minutes-from-local-midnight (nearest minute) for a local
    // date, or null on invalid input. tzOffsetH is the zone offset in
    // hours on that date (DST-aware, supplied by the caller).
    private static long[] computeDayMinutes(int year, int month, int day,
            double lat, double lng, double tzOffsetH, int methodId, boolean hanafi) {
        if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
        double[] mp = methodParams(methodId);
        double jdNoon = epochDay(year, month, day) + 2440588.0;
        double transit = 12.0;
        for (int i = 0; i < 3; i++) {
            double jd = jdNoon + (transit - tzOffsetH - 12.0) / 24.0;
            transit = 12.0 + tzOffsetH - lng / 15.0 - sunPos(jd)[1] / 60.0;
        }
        double sunrise = eventHour(jdNoon, tzOffsetH, lng, lat, -0.833, false, 6, 0);
        double sunset = eventHour(jdNoon, tzOffsetH, lng, lat, -0.833, true, 18, 0);
        double fajr = eventHour(jdNoon, tzOffsetH, lng, lat, -mp[0], false, 5, 0);
        double isha = mp[2] > 0 ? sunset + mp[2] / 60.0
                : eventHour(jdNoon, tzOffsetH, lng, lat, -mp[1], true, 19, 0);
        double decl = sunPos(jdNoon)[0];
        double asrAlt = Math.toDegrees(Math.atan(1.0
                / ((hanafi ? 2.0 : 1.0) + Math.tan(Math.toRadians(Math.abs(lat - decl))))));
        double asr = eventHour(jdNoon, tzOffsetH, lng, lat, asrAlt, true, 15, 0);
        if (Double.isNaN(sunrise) || Double.isNaN(sunset) || Double.isNaN(asr)) return null;
        // High-latitude middle-of-night caps (Adhan.js default rule).
        double tomorrowSunrise = eventHour(jdNoon, tzOffsetH, lng, lat, -0.833, false, 6, 1) + 24.0;
        double night = tomorrowSunrise - sunset;
        double safeFajr = sunrise - night / 2.0;
        double safeIsha = sunset + night / 2.0;
        if (Double.isNaN(fajr) || fajr < safeFajr) fajr = safeFajr;
        if (mp[2] == 0 && (Double.isNaN(isha) || isha > safeIsha)) isha = safeIsha;
        double[] raw = { fajr, sunrise, transit, asr, sunset, isha };
        long[] out = new long[6];
        for (int i = 0; i < 6; i++) out[i] = Math.round(raw[i] * 60.0 + mp[3 + i]);
        return out;
    }

    private static double eventHour(double jdNoon, double tzOffsetH, double lng, double lat,
            double altDeg, boolean after, double approxLocalHour, int dayOffset) {
        double t = approxLocalHour;
        for (int i = 0; i < 3; i++) {
            double jd = jdNoon + dayOffset + (t - tzOffsetH - 12.0) / 24.0;
            double[] sp = sunPos(jd);
            double transit = 12.0 + tzOffsetH - lng / 15.0 - sp[1] / 60.0;
            double ha = hourAngleHours(altDeg, lat, sp[0]);
            if (Double.isNaN(ha)) return Double.NaN;
            t = after ? transit + ha : transit - ha;
        }
        return t;
    }

    private static String formatTime12(long minutes) {
        long m = ((minutes % 1440) + 1440) % 1440;
        long h24 = m / 60;
        long mm = m % 60;
        String suffix = h24 < 12 ? "ص" : "م";
        long h12 = h24 % 12;
        if (h12 == 0) h12 = 12;
        return String.format(java.util.Locale.US, "%02d:%02d %s", h12, mm, suffix);
    }

    // Days since 1970-01-01 for a civil date (Howard Hinnant's
    // algorithm) — java.time needs API 26+, the app supports older.
    private static long epochDay(int y, int m, int d) {
        int yy = m <= 2 ? y - 1 : y;
        int era = Math.floorDiv(yy, 400);
        int yoe = yy - era * 400;
        int mp = m > 2 ? m - 3 : m + 9;
        int doy = (153 * mp + 2) / 5 + d - 1;
        int doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
        return era * 146097L + doe - 719468L;
    }

    private static int[] civilFromEpochDay(long z) {
        z += 719468L;
        long era = Math.floorDiv(z, 146097L);
        long doe = z - era * 146097L;
        long yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
        long y = yoe + era * 400;
        long doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
        long mp = (5 * doy + 2) / 153;
        long d = doy - (153 * mp + 2) / 5 + 1;
        long m = mp < 10 ? mp + 3 : mp - 9;
        if (m <= 2) y += 1;
        return new int[]{ (int) y, (int) m, (int) d };
    }

    // Rebuild today's prayers + tomorrow's Fajr + yesterday's Isha
    // (for the elapsed phrase before Fajr) from stored calc inputs.
    // Returns null when inputs are absent/invalid: caller falls back
    // to the app-written snapshot.
    private static JSONObject recomputeFromCalc(JSONObject obj, long nowMs) {
        try {
            JSONObject calc = obj.optJSONObject("calc");
            if (calc == null) return null;
            double lat = calc.optDouble("lat", Double.NaN);
            double lng = calc.optDouble("lng", Double.NaN);
            String tzId = calc.optString("tz", "");
            if (Double.isNaN(lat) || Double.isNaN(lng) || tzId.isEmpty()) return null;
            int methodId = calc.optInt("methodId", 5);
            boolean hanafi = "hanafi".equals(calc.optString("madhab", "shafi"));
            java.util.TimeZone zone = java.util.TimeZone.getTimeZone(tzId);
            java.util.Calendar cal = java.util.Calendar.getInstance(zone);
            cal.setTimeInMillis(nowMs);
            int y = cal.get(java.util.Calendar.YEAR);
            int mo = cal.get(java.util.Calendar.MONTH) + 1;
            int d = cal.get(java.util.Calendar.DAY_OF_MONTH);
            long todayEpochDay = epochDay(y, mo, d);

            JSONObject out = new JSONObject();
            for (int offset = -1; offset <= 1; offset++) {
                int[] date = civilFromEpochDay(todayEpochDay + offset);
                java.util.Calendar noon = java.util.Calendar.getInstance(zone);
                noon.clear();
                noon.set(date[0], date[1] - 1, date[2], 12, 0, 0);
                double tzOff = zone.getOffset(noon.getTimeInMillis()) / 3600000.0;
                long[] mins = computeDayMinutes(date[0], date[1], date[2],
                        lat, lng, tzOff, methodId, hanafi);
                if (mins == null) {
                    if (offset == 0) return null;
                    continue;
                }
                java.util.Calendar midnight = java.util.Calendar.getInstance(zone);
                midnight.clear();
                midnight.set(date[0], date[1] - 1, date[2], 0, 0, 0);
                long midnightMs = midnight.getTimeInMillis();
                if (offset == 0) {
                    JSONArray prayers = new JSONArray();
                    for (int i = 0; i < 6; i++) {
                        JSONObject p = new JSONObject();
                        p.put("name", PRAYER_NAMES[i]);
                        p.put("time12", formatTime12(mins[i]));
                        p.put("epochMs", midnightMs + mins[i] * 60000L);
                        prayers.put(p);
                    }
                    out.put("prayers", prayers);
                } else if (offset == 1) {
                    out.put("tomorrowFajrTime12", formatTime12(mins[0]));
                    out.put("tomorrowFajrEpochMs", midnightMs + mins[0] * 60000L);
                } else {
                    out.put("prevName", PRAYER_NAMES[5]);
                    out.put("prevEpochMs", midnightMs + mins[5] * 60000L);
                }
            }
            // Hijri (Umm al-Qura via ICU, API 24+) + Gregorian date line.
            try {
                if (Build.VERSION.SDK_INT >= 24) {
                    android.icu.util.IslamicCalendar ic =
                            new android.icu.util.IslamicCalendar(
                                    android.icu.util.TimeZone.getTimeZone(tzId));
                    ic.setTimeInMillis(nowMs);
                    String[] hijriMonths = { "محرم", "صفر", "ربيع الأول", "ربيع الآخر",
                            "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان",
                            "شوال", "ذو القعدة", "ذو الحجة" };
                    String[] gregMonths = { "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
                            "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر" };
                    String[] weekDays = { "الأحد", "الاثنين", "الثلاثاء", "الأربعاء",
                            "الخميس", "الجمعة", "السبت" };
                    int hm = ic.get(android.icu.util.Calendar.MONTH);
                    int hd = ic.get(android.icu.util.Calendar.DAY_OF_MONTH);
                    int dow = cal.get(java.util.Calendar.DAY_OF_WEEK) - 1;
                    out.put("dateStr", hd + " " + hijriMonths[Math.max(0, Math.min(11, hm))]
                            + " · " + weekDays[Math.max(0, Math.min(6, dow))]
                            + " " + d + " " + gregMonths[mo - 1]);
                }
            } catch (Throwable ignored) {}
            return out;
        } catch (Throwable ignored) {
            return null;
        }
    }

    private static void updateAll(Context context, AppWidgetManager mgr, int[] appWidgetIds, int base) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_FILE, Context.MODE_PRIVATE);
        String rawJson = prefs.getString(PREFS_KEY, null);
        PendingIntent launchPi = createLaunchIntent(context);
        long nowMs = System.currentTimeMillis();
        long nextWakeupMs = ((nowMs / 60000L) + 1L) * 60000L + 500L; // next minute boundary

        for (int appWidgetId : appWidgetIds) {
            int layoutId = pickLayout(context, appWidgetId, base);
            boolean full = layoutId == R.layout.widget_prayer || layoutId == R.layout.widget_prayer_compact;
            RemoteViews views = new RemoteViews(context.getPackageName(), layoutId);
            if (has(context, layoutId, R.id.widget_root)) {
                views.setOnClickPendingIntent(R.id.widget_root, launchPi);
            }

            boolean populated = false;
            if (rawJson != null && !rawJson.trim().isEmpty()) {
                try {
                    JSONObject obj = new JSONObject(rawJson);
                    String cityName = obj.optString("cityName", "القاهرة");
                    String dateStr = obj.optString("dateStr", "");
                    JSONArray prayers = obj.optJSONArray("prayers");
                    // إعادة حساب اليوم من مدخلات الحساب إن وجدت، حتى
                    // لا يتجمد الودجت على لقطة قديمة دون فتح التطبيق.
                    JSONObject fresh = recomputeFromCalc(obj, nowMs);
                    if (fresh != null) {
                        prayers = fresh.optJSONArray("prayers");
                        if (fresh.has("dateStr")) dateStr = fresh.optString("dateStr", dateStr);
                        if (fresh.has("tomorrowFajrEpochMs")) {
                            obj.put("tomorrowFajrTime12", fresh.optString("tomorrowFajrTime12", ""));
                            obj.put("tomorrowFajrEpochMs", fresh.optLong("tomorrowFajrEpochMs", 0L));
                        }
                        if (fresh.has("prevEpochMs")) {
                            obj.put("prevName", fresh.optString("prevName", ""));
                            obj.put("prevEpochMs", fresh.optLong("prevEpochMs", 0L));
                        }
                    }

                    if (prayers != null && prayers.length() >= 1) {
                        if (full) {
                            setVis(context, views, layoutId, R.id.widget_fallback, View.GONE);
                            setVis(context, views, layoutId, R.id.widget_content, View.VISIBLE);
                        }

                        int[] labelIds = { R.id.widget_l_fajr, R.id.widget_l_shuruq, R.id.widget_l_dhuhr,
                                           R.id.widget_l_asr, R.id.widget_l_maghrib, R.id.widget_l_isha };
                        int[] timeIds = { R.id.widget_t_fajr, R.id.widget_t_shuruq, R.id.widget_t_dhuhr,
                                          R.id.widget_t_asr, R.id.widget_t_maghrib, R.id.widget_t_isha };
                        int[] rowIds = { R.id.widget_row_fajr, R.id.widget_row_shuruq, R.id.widget_row_dhuhr,
                                         R.id.widget_row_asr, R.id.widget_row_maghrib, R.id.widget_row_isha };

                        String nextName = "";
                        String nextTime12 = "";
                        long nextEpoch = 0L;
                        String prevName = obj.optString("prevName", "");
                        long prevEpoch = obj.optLong("prevEpochMs", 0L);
                        if (prevEpoch > nowMs) { prevName = ""; prevEpoch = 0L; }

                        for (int i = 0; i < prayers.length() && i < 6; i++) {
                            JSONObject p = prayers.getJSONObject(i);
                            String pName = p.optString("name", "");
                            String pTime = toArabicDigits(p.optString("time12", "—"));
                            long pEpoch = p.optLong("epochMs", 0L);

                            if (full) {
                                setText(context, views, layoutId, labelIds[i], pName);
                                setText(context, views, layoutId, timeIds[i], pTime);
                            }

                            boolean isShuruq = pName.indexOf("الشروق") >= 0;
                            // الشروق ليس صلاة: لا يدخل في «قبل كم دقيقة»
                            if (!isShuruq && pEpoch > 0L && pEpoch <= nowMs && pEpoch >= prevEpoch) {
                                prevName = pName;
                                prevEpoch = pEpoch;
                            }
                            if (nextName.isEmpty() && !isShuruq && pEpoch > nowMs) {
                                nextName = pName;
                                nextTime12 = pTime;
                                nextEpoch = pEpoch;
                                if (full) {
                                    setColor(context, views, layoutId, labelIds[i], Color.parseColor("#96702A"));
                                    setColor(context, views, layoutId, timeIds[i], Color.parseColor("#96702A"));
                                    setBg(context, views, layoutId, rowIds[i], R.drawable.widget_row_active);
                                }
                            }
                        }

                        if (nextName.isEmpty()) {
                            String tomFajr = toArabicDigits(obj.optString("tomorrowFajrTime12", ""));
                            long tomEpoch = obj.optLong("tomorrowFajrEpochMs", nowMs + PERIODIC_MS);
                            nextName = "الفجر";
                            nextTime12 = tomFajr.isEmpty() ? toArabicDigits(prayers.getJSONObject(0).optString("time12", "—")) : tomFajr;
                            nextEpoch = tomEpoch > nowMs ? tomEpoch : (nowMs + PERIODIC_MS);
                        }

                        // الهرمية: اسم الصلاة القادمة ووقتها هما البطل بخط كبير،
                        // والكبسولة الثانوية إما «باقي 7 س 16 د» أو — في أول
                        // 30 دقيقة بعد صلاة — «العشاء قبل 5 دقائق».
                        setText(context, views, layoutId, R.id.widget_next_name, nextName);
                        setText(context, views, layoutId, R.id.widget_next_time, nextTime12);
                        setText(context, views, layoutId, R.id.widget_cd_label, "الصلاة القادمة");
                        long elapsedMs = prevEpoch > 0L ? nowMs - prevEpoch : -1L;
                        if (elapsedMs >= 0L && elapsedMs < ELAPSED_WINDOW_MS) {
                            long elapsedMin = elapsedMs / 60000L;
                            setText(context, views, layoutId, R.id.widget_countdown,
                                    formatElapsed(prevName, elapsedMin));
                            // تحديث كل دقيقة داخل نافذة الـ30 دقيقة؛ آخرها
                            // (elapsedMin=29) يقع عند +30د فيبدّل للعدّ التنازلي
                            long minuteWakeup = prevEpoch + (elapsedMin + 1L) * 60000L + 500L;
                            if (minuteWakeup < nextWakeupMs) {
                                nextWakeupMs = minuteWakeup;
                            }
                        } else {
                            setText(context, views, layoutId, R.id.widget_countdown,
                                    formatRemaining(nextEpoch - nowMs));
                            // العدّ التنازلي يتحدث كل دقيقة على حدّ الدقيقة،
                            // لا كل ١٥ دقيقة كما كان — فلا يبدو متجمدًا.
                            long countdownMinuteWakeup = ((nowMs / 60000L) + 1L) * 60000L + 500L;
                            if (countdownMinuteWakeup < nextWakeupMs) {
                                nextWakeupMs = countdownMinuteWakeup;
                            }
                        }
                        setText(context, views, layoutId, R.id.widget_city, cityName);
                        setText(context, views, layoutId, R.id.widget_date, dateStr);

                        if (nextEpoch > nowMs) {
                            long adhanWakeup = nextEpoch + 1000L;
                            if (adhanWakeup < nextWakeupMs) {
                                nextWakeupMs = adhanWakeup;
                            }
                        }
                        applySky(context, views, layoutId, full, skyIndex(prayers, nowMs));
                        populated = true;
                    }
                } catch (Throwable ignored) {}
            }

            if (!populated) {
                if (full) {
                    setVis(context, views, layoutId, R.id.widget_fallback, View.VISIBLE);
                    setVis(context, views, layoutId, R.id.widget_content, View.GONE);
                }
                setText(context, views, layoutId, R.id.widget_cd_label, "مواقيت الصلاة");
                setText(context, views, layoutId, R.id.widget_countdown, "افتح التطبيق");
                setText(context, views, layoutId, R.id.widget_city, "");
                setText(context, views, layoutId, R.id.widget_date, "");
                setText(context, views, layoutId, R.id.widget_next_name, "—");
                setText(context, views, layoutId, R.id.widget_next_time, "—");
                applySky(context, views, layoutId, full, 5);
            }

            try {
                mgr.updateAppWidget(appWidgetId, views);
            } catch (Throwable ignored) {}
        }

        if (appWidgetIds != null && appWidgetIds.length > 0) {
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
for (const st of SKY_STATES) {
  writeOut(path.join(resDir, 'drawable', 'widget_sky_' + st.key + '.xml'), skyGradientXml(st));
  writeOut(path.join(resDir, 'drawable', 'widget_sil_' + st.key + '.xml'), skySilhouetteXml(st));
  writeOut(path.join(resDir, 'drawable', 'widget_pill_' + st.key + '.xml'), skyPillXml(st));
}
writeOut(path.join(resDir, 'values', 'widget_strings.xml'), widgetStringsXml);
writeOut(path.join(resDir, 'xml', 'prayer_widget_info.xml'), widgetInfoXml);
writeOut(path.join(resDir, 'xml', 'prayer_widget_info_tall.xml'), widgetInfoTallXml);
writeOut(path.join(resDir, 'xml', 'prayer_widget_info_strip.xml'), widgetInfoStripXml);
writeOut(path.join(resDir, 'xml', 'prayer_widget_info_square.xml'), widgetInfoSquareXml);
writeOut(path.join(resDir, 'layout', 'widget_prayer.xml'), widgetLayoutXml);
writeOut(path.join(resDir, 'layout', 'widget_prayer_compact.xml'), widgetCompactLayoutXml);
writeOut(path.join(resDir, 'layout', 'widget_prayer_strip.xml'), widgetStripLayoutXml);
writeOut(path.join(resDir, 'layout', 'widget_prayer_square.xml'), widgetSquareLayoutXml);

writeOut(path.join(javaPkgDir, 'PrayerWidgetProvider.java'), widgetProviderJava);
const stripProviderJava = `package com.nooralislam.app;

/** ودجت المواقيت بحجم 4x1 */
public class PrayerWidgetProviderStrip extends PrayerWidgetProvider {
}
`;

const squareProviderJava = `package com.nooralislam.app;

/** ودجت المواقيت بحجم 2x2 */
public class PrayerWidgetProviderSquare extends PrayerWidgetProvider {
}
`;

const tallProviderJava = `package com.nooralislam.app;

/** نفس ودجت المواقيت لكن بحجم 4x3 — نسخة منفصلة عشان تظهر لوحدها في قائمة الودجت */
public class PrayerWidgetProviderTall extends PrayerWidgetProvider {
}
`;
writeOut(path.join(javaPkgDir, 'PrayerWidgetProviderTall.java'), tallProviderJava);
writeOut(path.join(javaPkgDir, 'PrayerWidgetProviderStrip.java'), stripProviderJava);
writeOut(path.join(javaPkgDir, 'PrayerWidgetProviderSquare.java'), squareProviderJava);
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
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/prayer_widget_info" />
        </receiver>
`;

const tallReceiverSnippet = `        <receiver
            android:name=".PrayerWidgetProviderTall"
            android:exported="true"
            android:label="@string/widget_prayer_label_tall">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/prayer_widget_info_tall" />
        </receiver>
`;
if (!manifestXml.includes('</application>')) {
  throw new Error('Closing </application> tag missing in AndroidManifest.xml');
}

// الودجت الصغير 4x2
if (manifestXml.indexOf('android:name=".PrayerWidgetProvider"') === -1) {
  manifestXml = manifestXml.replace('</application>', receiverSnippet + '    </application>');
}

// الودجت الكبير 4x3
if (manifestXml.indexOf('android:name=".PrayerWidgetProviderTall"') === -1) {
  manifestXml = manifestXml.replace('</application>', tallReceiverSnippet + '    </application>');
}

// الودجت الشريط 4x1
const stripReceiverSnippet = `        <receiver
            android:name=".PrayerWidgetProviderStrip"
            android:exported="true"
            android:label="@string/widget_prayer_label_strip">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/prayer_widget_info_strip" />
        </receiver>
`;
if (manifestXml.indexOf('android:name=".PrayerWidgetProviderStrip"') === -1) {
  manifestXml = manifestXml.replace('</application>', stripReceiverSnippet + '    </application>');
}

// الودجت المربع 2x2
const squareReceiverSnippet = `        <receiver
            android:name=".PrayerWidgetProviderSquare"
            android:exported="true"
            android:label="@string/widget_prayer_label_square">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/prayer_widget_info_square" />
        </receiver>
`;
if (manifestXml.indexOf('android:name=".PrayerWidgetProviderSquare"') === -1) {
  manifestXml = manifestXml.replace('</application>', squareReceiverSnippet + '    </application>');
}

fs.writeFileSync(manifestPath, manifestXml, 'utf8');

console.log('Injected Android Prayer Times Home Screen Widget cleanly into:', androidRoot);
