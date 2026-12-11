package com.nooralislam.app;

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
        setColor(context, views, layoutId, R.id.widget_countdown, Color.parseColor(SKY_STX[si]));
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
        return input;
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

    private static int pickLayout(Context context, int appWidgetId, int base) {
        try {
            android.os.Bundle opts = AppWidgetManager.getInstance(context).getAppWidgetOptions(appWidgetId);
            int w = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0) : 0;
            int h = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0) : 0;
            boolean narrow = w > 0 && w < 200;
            if (base == R.layout.widget_prayer) {
                if (h > 0 && h < 190) return narrow ? R.layout.widget_prayer_square : R.layout.widget_prayer_compact;
                return base;
            }
            if (base == R.layout.widget_prayer_square) {
                if (w >= 200 && h >= 90) return R.layout.widget_prayer_compact;
                return base;
            }
            if (base == R.layout.widget_prayer_strip) {
                if (h >= 90) return narrow ? R.layout.widget_prayer_square : R.layout.widget_prayer_compact;
                return base;
            }
            if (base == R.layout.widget_prayer_compact) {
                if (narrow && h >= 90) return R.layout.widget_prayer_square;
                if (h > 0 && h < 90) return R.layout.widget_prayer_strip;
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

    private static void updateAll(Context context, AppWidgetManager mgr, int[] appWidgetIds, int base) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_FILE, Context.MODE_PRIVATE);
        String rawJson = prefs.getString(PREFS_KEY, null);
        PendingIntent launchPi = createLaunchIntent(context);
        long nowMs = System.currentTimeMillis();
        long nextWakeupMs = nowMs + PERIODIC_MS;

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

                        for (int i = 0; i < prayers.length() && i < 6; i++) {
                            JSONObject p = prayers.getJSONObject(i);
                            String pName = p.optString("name", "");
                            String pTime = toArabicDigits(p.optString("time12", "--:--"));
                            long pEpoch = p.optLong("epochMs", 0L);

                            if (full) {
                                setText(context, views, layoutId, labelIds[i], pName);
                                setText(context, views, layoutId, timeIds[i], pTime);
                            }

                            boolean isShuruq = pName.indexOf("الشروق") >= 0;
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
                            nextTime12 = tomFajr.isEmpty() ? toArabicDigits(prayers.getJSONObject(0).optString("time12", "--:--")) : tomFajr;
                            nextEpoch = tomEpoch > nowMs ? tomEpoch : (nowMs + PERIODIC_MS);
                        }

                        // المهم الأول: العدّ التنازلي والصلاة القادمة قبل المدينة والتاريخ
                        setText(context, views, layoutId, R.id.widget_next_name, nextName);
                        setText(context, views, layoutId, R.id.widget_next_time, nextTime12);
                        setText(context, views, layoutId, R.id.widget_cd_label, "باقي على " + nextName);
                        setText(context, views, layoutId, R.id.widget_countdown, formatRemaining(Math.max(0L, nextEpoch - nowMs)));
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
                setText(context, views, layoutId, R.id.widget_cd_label, "افتح التطبيق");
                setText(context, views, layoutId, R.id.widget_countdown, "--:--");
                setText(context, views, layoutId, R.id.widget_city, "");
                setText(context, views, layoutId, R.id.widget_date, "");
                setText(context, views, layoutId, R.id.widget_next_name, "");
                setText(context, views, layoutId, R.id.widget_next_time, "--:--");
                applySky(context, views, layoutId, full, 5);
            }

            try {
                mgr.updateAppWidget(appWidgetId, views);
            } catch (Throwable ignored) {}
        }

        if (rawJson != null) {
            scheduleNextWakeup(context, nextWakeupMs);
        }
    }
}
