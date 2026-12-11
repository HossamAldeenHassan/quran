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

const serviceJava = `package com.nooralislam.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

public class QuranAudioService extends Service {
    public static final String CHANNEL_ID = "noor_quran_playback";
    public static final int NOTIF_ID = 4401;

    public static final String ACTION_UPDATE = "com.nooralislam.app.AUDIO_UPDATE";
    public static final String ACTION_MEDIA_EVENT = "com.nooralislam.app.MEDIA_EVENT";

    public static final String CMD_PREV = "prev";
    public static final String CMD_TOGGLE = "toggle";
    public static final String CMD_PLAY = "play";
    public static final String CMD_PAUSE = "pause";
    public static final String CMD_NEXT = "next";
    public static final String CMD_STOP = "stop";

    private static final String ACTION_BTN_PREV = "com.nooralislam.app.BTN_PREV";
    private static final String ACTION_BTN_TOGGLE = "com.nooralislam.app.BTN_TOGGLE";
    private static final String ACTION_BTN_NEXT = "com.nooralislam.app.BTN_NEXT";
    private static final String ACTION_BTN_STOP = "com.nooralislam.app.BTN_STOP";

    private MediaSession mediaSession;
    private PowerManager.WakeLock wakeLock;
    private String currentTitle = "القرآن الكريم";
    private String currentArtist = "نور الإسلام";
    private boolean currentPlaying = false;

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannel();
        initMediaSession();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null) {
            String act = intent.getAction();
            if (ACTION_BTN_PREV.equals(act)) {
                emitAction(CMD_PREV);
                return START_NOT_STICKY;
            } else if (ACTION_BTN_TOGGLE.equals(act)) {
                emitAction(CMD_TOGGLE);
                return START_NOT_STICKY;
            } else if (ACTION_BTN_NEXT.equals(act)) {
                emitAction(CMD_NEXT);
                return START_NOT_STICKY;
            } else if (ACTION_BTN_STOP.equals(act)) {
                emitAction(CMD_STOP);
                shutdownSelf();
                return START_NOT_STICKY;
            } else {
                String t = intent.getStringExtra("title");
                String a = intent.getStringExtra("artist");
                if (t != null && !t.isEmpty()) currentTitle = t;
                if (a != null && !a.isEmpty()) currentArtist = a;
                currentPlaying = intent.getBooleanExtra("playing", true);
            }
        }

        updateSessionState();
        updateWakeLock(currentPlaying);
        showForegroundSafely();
        return START_NOT_STICKY;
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
            } catch (Throwable ignored) {}
        }
    }

    private void initMediaSession() {
        try {
            mediaSession = new MediaSession(this, "NoorQuranMedia");
            mediaSession.setCallback(new MediaSession.Callback() {
                @Override
                public void onPlay() { emitAction(CMD_PLAY); }

                @Override
                public void onPause() { emitAction(CMD_PAUSE); }

                @Override
                public void onSkipToNext() { emitAction(CMD_NEXT); }

                @Override
                public void onSkipToPrevious() { emitAction(CMD_PREV); }

                @Override
                public void onStop() {
                    emitAction(CMD_STOP);
                    shutdownSelf();
                }
            });
            mediaSession.setActive(true);
        } catch (Throwable ignored) {}
    }

    private void updateSessionState() {
        if (mediaSession == null) return;
        try {
            MediaMetadata meta = new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, currentTitle)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, currentArtist)
                .build();
            mediaSession.setMetadata(meta);

            long actions = PlaybackState.ACTION_PLAY
                | PlaybackState.ACTION_PAUSE
                | PlaybackState.ACTION_PLAY_PAUSE
                | PlaybackState.ACTION_SKIP_TO_NEXT
                | PlaybackState.ACTION_SKIP_TO_PREVIOUS
                | PlaybackState.ACTION_STOP;
            int st = currentPlaying ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED;
            PlaybackState pb = new PlaybackState.Builder()
                .setActions(actions)
                .setState(st, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1.0f)
                .build();
            mediaSession.setPlaybackState(pb);
        } catch (Throwable ignored) {}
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
         .setSmallIcon(getApplicationInfo().icon)
         .setContentIntent(launchAppPi())
         .setOngoing(currentPlaying)
         .setOnlyAlertOnce(true)
         .addAction(android.R.drawable.ic_media_previous, "السابق", serviceActionPi(ACTION_BTN_PREV, 1))
         .addAction(toggleIcon, toggleLabel, serviceActionPi(ACTION_BTN_TOGGLE, 2))
         .addAction(android.R.drawable.ic_media_next, "التالي", serviceActionPi(ACTION_BTN_NEXT, 3))
         .addAction(android.R.drawable.ic_menu_close_clear_cancel, "إغلاق", serviceActionPi(ACTION_BTN_STOP, 4));

        if (mediaSession != null && Build.VERSION.SDK_INT >= 21) {
            Notification.MediaStyle style = new Notification.MediaStyle()
                .setMediaSession(mediaSession.getSessionToken())
                .setShowActionsInCompactView(0, 1, 2);
            b.setStyle(style);
        }
        return b.build();
    }

    private void showForegroundSafely() {
        try {
            Notification notif = buildNotification();
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(NOTIF_ID, notif);
            }
        } catch (Throwable ignored) {
            // Do not crash if POST_NOTIFICATIONS is denied on Android 13+ or foreground start is restricted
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
                if (wakeLock != null && !wakeLock.isHeld()) {
                    wakeLock.acquire(2L * 60L * 60L * 1000L);
                }
            } else {
                if (wakeLock != null && wakeLock.isHeld()) {
                    wakeLock.release();
                }
            }
        } catch (Throwable ignored) {}
    }

    private void emitAction(String cmd) {
        try {
            Intent i = new Intent(ACTION_MEDIA_EVENT);
            i.setPackage(getPackageName());
            i.putExtra("action", cmd);
            sendBroadcast(i);
        } catch (Throwable ignored) {}
    }

    private void shutdownSelf() {
        updateWakeLock(false);
        try {
            stopForeground(true);
        } catch (Throwable ignored) {}
        stopSelf();
    }

    @Override
    public void onDestroy() {
        updateWakeLock(false);
        if (mediaSession != null) {
            try {
                mediaSession.setActive(false);
                mediaSession.release();
            } catch (Throwable ignored) {}
            mediaSession = null;
        }
        try { stopForeground(true); } catch (Throwable ignored) {}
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

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "QuranMedia")
public class QuranMediaPlugin extends Plugin {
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
                JSObject ret = new JSObject();
                ret.put("action", action);
                notifyListeners("mediaAction", ret);
            }
        };
        IntentFilter filter = new IntentFilter(QuranAudioService.ACTION_MEDIA_EVENT);
        try {
            if (Build.VERSION.SDK_INT >= 33) {
                getContext().registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED);
            } else {
                getContext().registerReceiver(receiver, filter);
            }
        } catch (Throwable ignored) {}
    }

    @Override
    protected void handleOnDestroy() {
        if (receiver != null) {
            try { getContext().unregisterReceiver(receiver); } catch (Throwable ignored) {}
            receiver = null;
        }
        super.handleOnDestroy();
    }

    @PluginMethod
    public void updateState(PluginCall call) {
        String title = call.getString("title", "القرآن الكريم");
        String artist = call.getString("artist", "نور الإسلام");
        boolean playing = Boolean.TRUE.equals(call.getBoolean("playing", true));

        try {
            Context ctx = getContext();
            Intent i = new Intent(ctx, QuranAudioService.class);
            i.setAction(QuranAudioService.ACTION_UPDATE);
            i.putExtra("title", title);
            i.putExtra("artist", artist);
            i.putExtra("playing", playing);
            if (Build.VERSION.SDK_INT >= 26) {
                ctx.startForegroundService(i);
            } else {
                ctx.startService(i);
            }
        } catch (Throwable ignored) {}

        call.resolve();
    }

    @PluginMethod
    public void stopService(PluginCall call) {
        try {
            Context ctx = getContext();
            ctx.stopService(new Intent(ctx, QuranAudioService.class));
        } catch (Throwable ignored) {}
        call.resolve();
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
  'android.permission.WAKE_LOCK'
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
