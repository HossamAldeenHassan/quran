'use strict';

const fs = require('fs');
const path = require('path');

const androidRoot = path.resolve(process.argv[2] || 'android');
const mainDir = path.join(androidRoot, 'app', 'src', 'main');
const javaPkgDir = path.join(mainDir, 'java', 'com', 'nooralislam', 'app');

if (!fs.existsSync(mainDir)) {
  throw new Error('Android main directory not found: ' + mainDir);
}

function writeOut(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

// Playback policy (1.8.3):
// - AudioFocus is owned SOLELY by Android WebView (Chromium's
//   AudioFocusDelegateAndroid) in the same process. Previously
//   QuranMediaPlugin also requested/abandoned AudioFocus via AudioManager,
//   so whenever WebView requested AUDIOFOCUS_GAIN (tracks >= 5s like
//   Al-Fatiha 1, 2, 5, 6, 7), our own FocusListener received
//   AUDIOFOCUS_LOSS and emitted focusLoss -> JS called elAudio.pause().
//   Meanwhile tracks < 5s (Al-Fatiha 3, 4) did not trigger GAIN and kept
//   playing. Removing AudioFocus management from QuranMediaPlugin stops
//   the self-interruption war completely; WebView still pauses/ducks on
//   phone calls and other apps and notifies JS via HTML5 pause/play events.
// - QuranMediaPlugin + QuranAudioService own ONLY the mediaPlayback
//   foreground service, WakeLock, and branded MediaSession notification.
// - On pause: WakeLock is released immediately and the paused notification
//   survives for PAUSE_GRACE_MS before stopping itself.
// - On ended (last ayah), stop, or sleep-timer expiry the JS side stops
//   the foreground service immediately.
const serviceJava = `package com.nooralislam.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.drawable.Drawable;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Log;

public class QuranAudioService extends Service {
    private static final String TAG = "NoorAudioService";
    public static final String CHANNEL_ID = "noor_quran_playback";
    public static final int NOTIF_ID = 4401;

    public static final String ACTION_UPDATE = "com.nooralislam.app.AUDIO_UPDATE";
    public static final String ACTION_UPDATE_INTERNAL = "com.nooralislam.app.AUDIO_UPDATE_INTERNAL";
    public static final String ACTION_SHUTDOWN_INTERNAL = "com.nooralislam.app.AUDIO_SHUTDOWN_INTERNAL";
    public static final String ACTION_MEDIA_EVENT = "com.nooralislam.app.MEDIA_EVENT";

    public static final String CMD_PREV = "prev";
    public static final String CMD_TOGGLE = "toggle";
    public static final String CMD_PLAY = "play";
    public static final String CMD_PAUSE = "pause";
    public static final String CMD_NEXT = "next";
    public static final String CMD_STOP = "stop";
    public static final String CMD_SEEK = "seek";
    public static final String CMD_FGS_FAILED = "fgsFailed";

    private static final String ACTION_BTN_PREV = "com.nooralislam.app.BTN_PREV";
    private static final String ACTION_BTN_TOGGLE = "com.nooralislam.app.BTN_TOGGLE";
    private static final String ACTION_BTN_NEXT = "com.nooralislam.app.BTN_NEXT";
    private static final String ACTION_BTN_STOP = "com.nooralislam.app.BTN_STOP";

    // Paused notification/controls survive at most this long, then the
    // service stops itself. Bounded on purpose: a forgotten pause (or a
    // sleep-timer pause) must not keep a foreground service overnight.
    private static final long PAUSE_GRACE_MS = 5L * 60L * 1000L;
    // Safety-net timeout only. The lock is acquired once when playback
    // starts (never renewed per ayah while held) and released explicitly
    // on pause/ended/stop/error/destroy; the timeout only covers a dead
    // WebView that can no longer tell us playback stopped.
    private static final long WAKELOCK_TIMEOUT_MS = 30L * 60L * 1000L;

    private static volatile boolean running = false;
    private static volatile boolean startPending = false;

    public static boolean isRunning() {
        return running;
    }

    public static boolean isStartPending() {
        return startPending;
    }

    public static void markStartPending() {
        startPending = true;
    }

    public static void clearStartPending() {
        startPending = false;
    }

    private MediaSession mediaSession;
    private PowerManager.WakeLock wakeLock;
    private BroadcastReceiver updateReceiver;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Runnable pauseShutdownRunnable = new Runnable() {
        @Override
        public void run() {
            Log.i(TAG, "Pause grace period expired; stopping foreground service");
            shutdownSelf();
        }
    };
    private String currentTitle = "القرآن الكريم";
    private String currentArtist = "نور الإسلام";
    private String currentAlbum = "نور الإسلام";
    private long currentDurationMs = 0L;
    private long currentPositionMs = 0L;
    private float currentRate = 1.0f;
    private Bitmap appIconBitmap = null;
    private boolean currentPlaying = false;
    private boolean foregroundStarted = false;

    @Override
    public void onCreate() {
        super.onCreate();
        startPending = false;
        running = true;
        Log.i(TAG, "Service onCreate");
        ensureChannel();
        initMediaSession();
        registerUpdateReceiver();
    }

    private void registerUpdateReceiver() {
        updateReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null) return;
                String act = intent.getAction();
                if (ACTION_SHUTDOWN_INTERNAL.equals(act)) {
                    shutdownSelf();
                } else if (ACTION_UPDATE_INTERNAL.equals(act)) {
                    // Updates to an already-running service arrive by
                    // broadcast, never by startForegroundService: starting
                    // a foreground service from the background (e.g. a
                    // sleep-timer pause with the screen off) is rejected
                    // on Android 12+ and previously left a false
                    // "playing" notification plus a held WakeLock.
                    handleUpdate(intent);
                }
            }
        };
        IntentFilter filter = new IntentFilter();
        filter.addAction(ACTION_UPDATE_INTERNAL);
        filter.addAction(ACTION_SHUTDOWN_INTERNAL);
        try {
            if (Build.VERSION.SDK_INT >= 33) {
                registerReceiver(updateReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
            } else {
                registerReceiver(updateReceiver, filter);
            }
        } catch (Throwable t) {
            Log.e(TAG, "Failed to register internal update receiver", t);
            updateReceiver = null;
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            // START_NOT_STICKY: a null-intent restart has no playback to
            // represent; do not resurrect a stale notification.
            shutdownSelf();
            return START_NOT_STICKY;
        }
        String act = intent.getAction();
        if (ACTION_BTN_PREV.equals(act)) {
            emitAction(CMD_PREV);
            ensureForegroundOrShutdown();
        } else if (ACTION_BTN_NEXT.equals(act)) {
            emitAction(CMD_NEXT);
            ensureForegroundOrShutdown();
        } else if (ACTION_BTN_TOGGLE.equals(act)) {
            emitAction(CMD_TOGGLE);
            ensureForegroundOrShutdown();
        } else if (ACTION_BTN_STOP.equals(act)) {
            emitAction(CMD_STOP);
            shutdownSelf();
        } else {
            // ACTION_UPDATE via startForegroundService: handleUpdate
            // calls startForeground immediately, or stops the service
            // at once on failure, so we never sit in the
            // ForegroundServiceDidNotStartInTime window.
            handleUpdate(intent);
        }
        return START_NOT_STICKY;
    }

    private void handleUpdate(Intent intent) {
        String t = intent.getStringExtra("title");
        String a = intent.getStringExtra("artist");
        String al = intent.getStringExtra("album");
        if (t != null && !t.isEmpty()) currentTitle = t;
        if (a != null && !a.isEmpty()) currentArtist = a;
        if (al != null && !al.isEmpty()) currentAlbum = al;
        currentDurationMs = Math.max(0L, intent.getLongExtra("durationMs", 0L));
        currentPositionMs = Math.max(0L, intent.getLongExtra("positionMs", 0L));
        float r = intent.getFloatExtra("rate", 1.0f);
        currentRate = (r > 0f && r <= 4f) ? r : 1.0f;
        applyPlayingState(intent.getBooleanExtra("playing", true));
    }

    // The artwork is the app's own launcher icon (the same drawable the
    // home screen shows), converted once and cached. No substitute logo.
    private Bitmap appIconBitmap() {
        if (appIconBitmap != null) return appIconBitmap;
        try {
            int iconRes = getApplicationInfo().icon;
            if (iconRes == 0) return null;
            Drawable d = getResources().getDrawable(iconRes, getTheme());
            if (d == null) return null;
            int size = 512;
            Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bmp);
            d.setBounds(0, 0, size, size);
            d.draw(canvas);
            appIconBitmap = bmp;
        } catch (Throwable t) {
            Log.e(TAG, "Failed to load app icon for media artwork", t);
            appIconBitmap = null;
        }
        return appIconBitmap;
    }

    private void applyPlayingState(boolean playing) {
        currentPlaying = playing;
        Log.i(TAG, "applyPlayingState playing=" + playing + " title=" + currentTitle);
        updateSessionState();
        if (playing) {
            mainHandler.removeCallbacks(pauseShutdownRunnable);
            updateWakeLock(true);
        } else {
            updateWakeLock(false);
            mainHandler.removeCallbacks(pauseShutdownRunnable);
            mainHandler.postDelayed(pauseShutdownRunnable, PAUSE_GRACE_MS);
        }
        ensureForegroundOrShutdown();
    }

    private void ensureForegroundOrShutdown() {
        if (!showForeground()) {
            // Never swallow this: log it, tell the JS side so it pauses
            // and surfaces the problem instead of claiming background
            // playback, and stop now rather than crash later with
            // ForegroundServiceDidNotStartInTimeException.
            emitAction(CMD_FGS_FAILED);
            shutdownSelf();
        }
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            try {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null && nm.getNotificationChannel(CHANNEL_ID) == null) {
                    NotificationChannel ch = new NotificationChannel(
                        CHANNEL_ID,
                        "تلاوة القرآن الكريم",
                        NotificationManager.IMPORTANCE_LOW
                    );
                    ch.setShowBadge(false);
                    ch.setSound(null, null);
                    nm.createNotificationChannel(ch);
                }
            } catch (Throwable t) {
                Log.e(TAG, "Failed to create notification channel", t);
            }
        }
    }

    private void initMediaSession() {
        try {
            mediaSession = new MediaSession(this, "NoorQuranMedia");
            mediaSession.setCallback(new MediaSession.Callback() {
                @Override
                public void onPlay() {
                    emitAction(CMD_PLAY);
                }

                @Override
                public void onPause() {
                    emitAction(CMD_PAUSE);
                }

                @Override
                public void onSkipToNext() { emitAction(CMD_NEXT); }

                @Override
                public void onSkipToPrevious() { emitAction(CMD_PREV); }

                @Override
                public void onSeekTo(long pos) {
                    currentPositionMs = Math.max(0L, pos);
                    try {
                        Intent i = new Intent(ACTION_MEDIA_EVENT);
                        i.setPackage(getPackageName());
                        i.putExtra("action", CMD_SEEK);
                        i.putExtra("positionMs", currentPositionMs);
                        sendBroadcast(i);
                    } catch (Throwable t) {
                        Log.e(TAG, "Failed to emit seek action", t);
                    }
                    updateSessionState();
                }

                @Override
                public void onStop() {
                    emitAction(CMD_STOP);
                    shutdownSelf();
                }
            });
            mediaSession.setActive(true);
        } catch (Throwable t) {
            Log.e(TAG, "Failed to init MediaSession", t);
            mediaSession = null;
        }
    }

    private void updateSessionState() {
        if (mediaSession == null) return;
        try {
            MediaMetadata.Builder mb = new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, currentTitle)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, currentArtist)
                .putString(MediaMetadata.METADATA_KEY_ALBUM, currentAlbum)
                .putString(MediaMetadata.METADATA_KEY_DISPLAY_TITLE, currentTitle)
                .putString(MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE, currentArtist)
                .putString(MediaMetadata.METADATA_KEY_DISPLAY_DESCRIPTION, currentAlbum);
            if (currentDurationMs > 0) {
                mb.putLong(MediaMetadata.METADATA_KEY_DURATION, currentDurationMs);
            }
            Bitmap art = appIconBitmap();
            if (art != null) {
                mb.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, art);
                mb.putBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON, art);
            }
            mediaSession.setMetadata(mb.build());

            long actions = PlaybackState.ACTION_PLAY
                | PlaybackState.ACTION_PAUSE
                | PlaybackState.ACTION_PLAY_PAUSE
                | PlaybackState.ACTION_SKIP_TO_NEXT
                | PlaybackState.ACTION_SKIP_TO_PREVIOUS
                | PlaybackState.ACTION_SEEK_TO
                | PlaybackState.ACTION_STOP;
            int st = currentPlaying ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED;
            // Real position + speed: Android extrapolates the progress
            // bar between our per-ayah updates.
            PlaybackState pb = new PlaybackState.Builder()
                .setActions(actions)
                .setState(st, currentPositionMs, currentPlaying ? currentRate : 0.0f)
                .build();
            mediaSession.setPlaybackState(pb);
        } catch (Throwable t) {
            Log.e(TAG, "Failed to update MediaSession state", t);
        }
    }

    private PendingIntent serviceActionPi(String action, int reqCode) {
        Intent i = new Intent(this, QuranAudioService.class);
        i.setAction(action);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getService(this, reqCode, i, flags);
    }

    private PendingIntent launchAppPi() {
        Intent i = new Intent(this, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(this, 10, i, flags);
    }

    private Notification buildNotification() {
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(this, CHANNEL_ID)
            : new Notification.Builder(this);

        int toggleIcon = currentPlaying ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play;
        String toggleLabel = currentPlaying ? "إيقاف مؤقت" : "تشغيل";

        b.setContentTitle(currentTitle)
         .setContentText(currentArtist)
         .setSubText("نور الإسلام")
         .setSmallIcon(getApplicationInfo().icon)
         .setColor(Color.parseColor("#0B3D2E"))
         .setContentIntent(launchAppPi())
         .setOngoing(currentPlaying)
         .setOnlyAlertOnce(true)
         .addAction(android.R.drawable.ic_media_previous, "السابق", serviceActionPi(ACTION_BTN_PREV, 1))
         .addAction(toggleIcon, toggleLabel, serviceActionPi(ACTION_BTN_TOGGLE, 2))
         .addAction(android.R.drawable.ic_media_next, "التالي", serviceActionPi(ACTION_BTN_NEXT, 3))
         .addAction(android.R.drawable.ic_menu_close_clear_cancel, "إغلاق", serviceActionPi(ACTION_BTN_STOP, 4));

        Bitmap art = appIconBitmap();
        if (art != null) b.setLargeIcon(art);
        if (Build.VERSION.SDK_INT >= 26) {
            try { b.setColorized(true); } catch (Throwable t) { /* system styling wins */ }
        }
        if (mediaSession != null && Build.VERSION.SDK_INT >= 21) {
            Notification.MediaStyle style = new Notification.MediaStyle()
                .setMediaSession(mediaSession.getSessionToken())
                .setShowActionsInCompactView(0, 1, 2);
            b.setStyle(style);
        }
        return b.build();
    }

    private boolean showForeground() {
        try {
            Notification notif = buildNotification();
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(NOTIF_ID, notif);
            }
            foregroundStarted = true;
            return true;
        } catch (Throwable t) {
            // e.g. ForegroundServiceStartNotAllowedException, missing
            // FOREGROUND_SERVICE_MEDIA_PLAYBACK permission on Android 14,
            // or a denied notification permission path. Logged and
            // surfaced to JS by the caller; never silently ignored.
            Log.e(TAG, "startForeground failed (playing=" + currentPlaying + ")", t);
            foregroundStarted = false;
            return false;
        }
    }

    private void updateWakeLock(boolean active) {
        try {
            if (active) {
                if (wakeLock == null) {
                    PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                    if (pm != null) {
                        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "nooralislam:AudioWakeLock");
                        wakeLock.setReferenceCounted(false);
                    }
                }
                // Acquire only when not held: per-ayah updates while
                // playing must not keep extending the lock.
                if (wakeLock != null && !wakeLock.isHeld()) {
                    wakeLock.acquire(WAKELOCK_TIMEOUT_MS);
                }
            } else {
                if (wakeLock != null && wakeLock.isHeld()) {
                    wakeLock.release();
                }
            }
        } catch (Throwable t) {
            Log.e(TAG, "WakeLock update failed (active=" + active + ")", t);
        }
    }

    private void emitAction(String cmd) {
        try {
            Intent i = new Intent(ACTION_MEDIA_EVENT);
            i.setPackage(getPackageName());
            i.putExtra("action", cmd);
            sendBroadcast(i);
        } catch (Throwable t) {
            Log.e(TAG, "Failed to emit media action " + cmd, t);
        }
    }

    private void shutdownSelf() {
        Log.i(TAG, "shutdownSelf");
        startPending = false;
        mainHandler.removeCallbacks(pauseShutdownRunnable);
        currentPlaying = false;
        updateWakeLock(false);
        updateSessionState();
        try {
            stopForeground(true);
        } catch (Throwable t) {
            Log.e(TAG, "stopForeground failed during shutdown", t);
        }
        foregroundStarted = false;
        stopSelf();
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // The actual player is the WebView audio element; if the task is
        // swiped away it is gone, so a lingering "playing" foreground
        // service would be false state.
        emitAction(CMD_STOP);
        shutdownSelf();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        Log.i(TAG, "Service onDestroy");
        running = false;
        startPending = false;
        mainHandler.removeCallbacks(pauseShutdownRunnable);
        if (updateReceiver != null) {
            try { unregisterReceiver(updateReceiver); } catch (Throwable t) {
                Log.e(TAG, "Failed to unregister update receiver", t);
            }
            updateReceiver = null;
        }
        updateWakeLock(false);
        if (mediaSession != null) {
            try {
                mediaSession.setActive(false);
                mediaSession.release();
            } catch (Throwable t) {
                Log.e(TAG, "MediaSession release failed", t);
            }
            mediaSession = null;
        }
        try { stopForeground(true); } catch (Throwable t) {
            Log.e(TAG, "stopForeground failed in onDestroy", t);
        }
        foregroundStarted = false;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
`;

const pluginJava = `package com.nooralislam.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.util.Log;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "QuranMedia")
public class QuranMediaPlugin extends Plugin {
    private static final String TAG = "NoorQuranMedia";

    private BroadcastReceiver receiver;

    @Override
    public void load() {
        super.load();
        receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null) return;
                String action = intent.getStringExtra("action");
                if (action == null) return;
                if (QuranAudioService.CMD_SEEK.equals(action)) {
                    try {
                        JSObject ret = new JSObject();
                        ret.put("action", action);
                        ret.put("positionMs", intent.getLongExtra("positionMs", 0L));
                        notifyListeners("mediaAction", ret);
                    } catch (Throwable t) {
                        Log.e(TAG, "Failed to emit seek to JS", t);
                    }
                    return;
                }
                emitToJs(action);
            }
        };
        IntentFilter filter = new IntentFilter(QuranAudioService.ACTION_MEDIA_EVENT);
        try {
            if (Build.VERSION.SDK_INT >= 33) {
                getContext().registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED);
            } else {
                getContext().registerReceiver(receiver, filter);
            }
        } catch (Throwable t) {
            Log.e(TAG, "Failed to register media action receiver", t);
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (receiver != null) {
            try { getContext().unregisterReceiver(receiver); } catch (Throwable t) {
                Log.e(TAG, "Failed to unregister media action receiver", t);
            }
            receiver = null;
        }
        super.handleOnDestroy();
    }

    private void emitToJs(String action) {
        try {
            JSObject ret = new JSObject();
            ret.put("action", action);
            notifyListeners("mediaAction", ret);
        } catch (Throwable t) {
            Log.e(TAG, "Failed to emit media action to JS: " + action, t);
        }
    }

    private void putMediaExtras(Intent i, String title, String artist, String album,
                                boolean playing, long durationMs, long positionMs, float rate) {
        i.putExtra("title", title);
        i.putExtra("artist", artist);
        i.putExtra("album", album);
        i.putExtra("playing", playing);
        i.putExtra("durationMs", durationMs);
        i.putExtra("positionMs", positionMs);
        i.putExtra("rate", rate);
    }

    private void broadcastUpdate(String title, String artist, String album,
                                 boolean playing, long durationMs, long positionMs, float rate) {
        Intent i = new Intent(QuranAudioService.ACTION_UPDATE_INTERNAL);
        i.setPackage(getContext().getPackageName());
        putMediaExtras(i, title, artist, album, playing, durationMs, positionMs, rate);
        getContext().sendBroadcast(i);
    }

    private long numberOption(PluginCall call, String key, long fallback) {
        try {
            Object v = call.getData().opt(key);
            if (v instanceof Number) return ((Number) v).longValue();
        } catch (Throwable t) { /* fall through */ }
        return fallback;
    }

    @PluginMethod
    public void updateState(PluginCall call) {
        String title = call.getString("title", "القرآن الكريم");
        String artist = call.getString("artist", "نور الإسلام");
        String album = call.getString("album", "نور الإسلام");
        long durationMs = Math.max(0L, numberOption(call, "durationMs", 0L));
        long positionMs = Math.max(0L, numberOption(call, "positionMs", 0L));
        float rateF = 1.0f;
        try {
            Object rv = call.getData().opt("rate");
            if (rv instanceof Number) rateF = ((Number) rv).floatValue();
        } catch (Throwable t) { /* keep default */ }
        float rate = (rateF > 0f && rateF <= 4f) ? rateF : 1.0f;
        boolean playing = Boolean.TRUE.equals(call.getBoolean("playing", true));
        JSObject ret = new JSObject();

        if (!playing) {
            QuranAudioService.clearStartPending();
            if (QuranAudioService.isRunning()) {
                broadcastUpdate(title, artist, album, false, durationMs, positionMs, rate);
                ret.put("ok", true);
                ret.put("via", "broadcast");
            } else {
                ret.put("ok", true);
                ret.put("via", "noop");
            }
            call.resolve(ret);
            return;
        }

        try {
            if (QuranAudioService.isRunning()) {
                broadcastUpdate(title, artist, album, true, durationMs, positionMs, rate);
                ret.put("ok", true);
                ret.put("via", "broadcast");
            } else if (QuranAudioService.isStartPending()) {
                ret.put("ok", true);
                ret.put("via", "pending");
            } else {
                QuranAudioService.markStartPending();
                Context ctx = getContext();
                Intent i = new Intent(ctx, QuranAudioService.class);
                i.setAction(QuranAudioService.ACTION_UPDATE);
                putMediaExtras(i, title, artist, album, true, durationMs, positionMs, rate);
                if (Build.VERSION.SDK_INT >= 26) {
                    ctx.startForegroundService(i);
                } else {
                    ctx.startService(i);
                }
                ret.put("ok", true);
                ret.put("via", "start");
            }
        } catch (Throwable t) {
            QuranAudioService.clearStartPending();
            Log.e(TAG, "Failed to start foreground audio service", t);
            ret.put("ok", false);
            ret.put("reason", "fgs-start-denied");
            ret.put("message", String.valueOf(t.getMessage()));
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void stopService(PluginCall call) {
        QuranAudioService.clearStartPending();
        JSObject ret = new JSObject();
        try {
            Context ctx = getContext();
            ctx.stopService(new Intent(ctx, QuranAudioService.class));
            ret.put("ok", true);
        } catch (Throwable t) {
            Log.e(TAG, "stopService failed", t);
            ret.put("ok", false);
            ret.put("reason", "stop-failed");
            ret.put("message", String.valueOf(t.getMessage()));
        }
        call.resolve(ret);
    }
}
`;

writeOut(path.join(javaPkgDir, 'QuranAudioService.java'), serviceJava);
writeOut(path.join(javaPkgDir, 'QuranMediaPlugin.java'), pluginJava);

// Idempotently register QuranMediaPlugin in MainActivity.java without disturbing widget hooks
const mainActivityPath = path.join(javaPkgDir, 'MainActivity.java');
if (!fs.existsSync(mainActivityPath)) {
  throw new Error('MainActivity.java not found: ' + mainActivityPath);
}
let mainActivityJava = fs.readFileSync(mainActivityPath, 'utf8');
let mainActivityDirty = false;
if (mainActivityJava.indexOf('registerPlugin(QuranMediaPlugin.class)') === -1) {
  const superCreateMatch = mainActivityJava.match(/^(\s*)super\.onCreate\(savedInstanceState\);/m);
  if (!superCreateMatch) {
    throw new Error('super.onCreate(savedInstanceState) not found in MainActivity.java');
  }
  const indent = superCreateMatch[1] || '        ';
  mainActivityJava = mainActivityJava.replace(
    superCreateMatch[0],
    indent + 'registerPlugin(QuranMediaPlugin.class);\n' + superCreateMatch[0]
  );
  mainActivityDirty = true;
}
if (mainActivityJava.indexOf('setMediaPlaybackRequiresUserGesture(false)') === -1) {
  const superCreateMatch = mainActivityJava.match(/^(\s*)super\.onCreate\(savedInstanceState\);/m);
  if (superCreateMatch) {
    const indent = superCreateMatch[1] || '        ';
    const mediaHook =
      superCreateMatch[0] + '\n' +
      indent + 'try {\n' +
      indent + '    if (getBridge() != null && getBridge().getWebView() != null) {\n' +
      indent + '        getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);\n' +
      indent + '    }\n' +
      indent + '} catch (Throwable t) { /* keep default */ }';
    mainActivityJava = mainActivityJava.replace(superCreateMatch[0], mediaHook);
    mainActivityDirty = true;
  }
}
if (mainActivityDirty) {
  fs.writeFileSync(mainActivityPath, mainActivityJava, 'utf8');
}

// Idempotently inject permissions & foreground media service into AndroidManifest.xml
const manifestPath = path.join(mainDir, 'AndroidManifest.xml');
if (!fs.existsSync(manifestPath)) {
  throw new Error('AndroidManifest.xml not found: ' + manifestPath);
}
let manifestXml = fs.readFileSync(manifestPath, 'utf8');
if (!manifestXml.includes('</application>') || !manifestXml.includes('<application')) {
  throw new Error('Application tags missing in AndroidManifest.xml');
}

const neededPerms = [
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
  'android.permission.WAKE_LOCK',
  // Adhan reliability: declare explicitly even though the Capacitor
  // local-notifications plugin also declares them, so a plugin change
  // cannot silently drop boot rescheduling / exact alarms. The
  // injection below is idempotent and manifest merge dedupes.
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.SCHEDULE_EXACT_ALARM'
];
for (const perm of neededPerms) {
  if (manifestXml.indexOf(perm) === -1) {
    manifestXml = manifestXml.replace(
      '<application',
      '<uses-permission android:name="' + perm + '" />\n    <application'
    );
  }
}

const serviceSnippet =
  '        <service\n' +
  '            android:name=".QuranAudioService"\n' +
  '            android:enabled="true"\n' +
  '            android:exported="false"\n' +
  '            android:foregroundServiceType="mediaPlayback" />\n';

if (manifestXml.indexOf('android:name=".QuranAudioService"') === -1) {
  manifestXml = manifestXml.replace('</application>', serviceSnippet + '    </application>');
}

fs.writeFileSync(manifestPath, manifestXml, 'utf8');
console.log('Injected Android 14+ Foreground QuranAudioService & QuranMediaPlugin cleanly into:', androidRoot);
