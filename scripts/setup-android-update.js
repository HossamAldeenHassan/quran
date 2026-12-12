'use strict';

// يضيف النصف الأصلي (Java) لتحديث التطبيق من داخل نفسه:
// تنزيل ملف الـ APK على خيط خلفي مع إبلاغ الواجهة بالتقدم، ثم فتح شاشة
// تثبيت أندرويد عبر FileProvider. مثل setup-android-audio.js و
// setup-android-widget.js: مجلد android/ يُولَّد في كل بناء، فالكود
// الأصلي يُحقن هنا ولا يُحفظ في المستودع.
//
// لماذا التنزيل في Java وليس في الواجهة؟
//  - ملف الـ APK حجمه ~36 ميجا. تمريره عبر الجسر كـ base64 أو blob يعني
//    نسختين في الذاكرة، وسقف CSP لا يسمح بالاتصال بـ github.com من
//    الـ WebView أصلًا. هنا الملف يُكتب مباشرة في كاش التطبيق، والواجهة
//    تستقبل حدث تقدّم صغيرًا كل ~300 مللي ثانية فقط.
//  - التثبيت نفسه يبقى بيد أندرويد: نمرّر له ملفًا صالحًا فقط، وشاشة
//    «تثبيت؟» تظهر دائمًا ولا يمكن تجاوزها.

const fs = require('fs');
const path = require('path');

const androidRoot = path.resolve(process.argv[2] || 'android');
const mainDir = path.join(androidRoot, 'app', 'src', 'main');
const javaPkgDir = path.join(mainDir, 'java', 'com', 'nooralislam', 'app');
const resXmlDir = path.join(mainDir, 'res', 'xml');

if (!fs.existsSync(mainDir)) {
  throw new Error('Android main directory not found: ' + mainDir);
}

function writeOut(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

const pluginJava = `package com.nooralislam.app;

import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.ConnectException;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.net.UnknownHostException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * تحديث التطبيق من داخل نفسه (ApkUpdater).
 *
 * download({url, fileName})  ينزّل الملف على خيط خلفي إلى
 *   cache/updates/ ويطلق حدث "progress" {percent, bytes, total}
 *   (percent = -1 لو السيرفر لم يرسل Content-Length).
 * install({path})  يفتح شاشة تثبيت أندرويد عبر FileProvider.
 * canInstall()  هل يسمح النظام لهذا التطبيق بتثبيت حزم؟
 * openInstallSettings()  يفتح شاشة «السماح من هذا المصدر» لهذا التطبيق.
 * cancel()  يوقف التنزيل الجاري.
 *
 * لا شيء هنا يتجاوز تأكيد أندرويد للتثبيت، ولا يُثبَّت ملف من خارج
 * مجلد التحديثات الخاص بالتطبيق.
 */
@CapacitorPlugin(name = "ApkUpdater")
public class ApkUpdaterPlugin extends Plugin {

    private static final String TAG = "NoorApkUpdater";
    private static final String AUTHORITY_SUFFIX = ".apkprovider";
    // نفس البادئة المسموح بها في js/update-check.js: ملف version.json
    // يمكن أن يوجّه التنزيل، لكن ليس إلى أي نطاق خارج المستودع.
    private static final String ALLOWED_PREFIX = "https://github.com/HossamAldeenHassan/quran/";
    private static final int CONNECT_TIMEOUT_MS = 20000;
    private static final int READ_TIMEOUT_MS = 45000;
    private static final long PROGRESS_INTERVAL_MS = 300L;
    private static final int BUFFER_SIZE = 64 * 1024;

    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean downloading = new AtomicBoolean(false);
    private volatile HttpURLConnection activeConnection = null;
    private volatile boolean cancelled = false;

    private File updatesDir() {
        File dir = new File(getContext().getCacheDir(), "updates");
        if (!dir.exists()) {
            dir.mkdirs();
        }
        return dir;
    }

    private boolean hasInstallPermission() {
        if (Build.VERSION.SDK_INT < 26) return true;
        try {
            PackageManager pm = getContext().getPackageManager();
            return pm != null && pm.canRequestPackageInstalls();
        } catch (Throwable t) {
            Log.e(TAG, "canRequestPackageInstalls failed", t);
            return false;
        }
    }

    @PluginMethod
    public void canInstall(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", hasInstallPermission());
        ret.put("sdk", Build.VERSION.SDK_INT);
        ret.put("downloading", downloading.get());
        call.resolve(ret);
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        JSObject ret = new JSObject();
        boolean opened = false;
        if (Build.VERSION.SDK_INT >= 26) {
            Context ctx = getContext();
            try {
                Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
                i.setData(Uri.parse("package:" + ctx.getPackageName()));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(i);
                opened = true;
            } catch (Throwable t) {
                // بعض واجهات الشركات (MIUI/EMUI) لا تعرض شاشة التطبيق
                // نفسه؛ نجرّب القائمة العامة ثم نستسلم بهدوء.
                try {
                    Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    ctx.startActivity(i);
                    opened = true;
                } catch (Throwable t2) {
                    Log.e(TAG, "Could not open unknown-sources settings", t2);
                }
            }
        }
        ret.put("opened", opened);
        call.resolve(ret);
    }

    @PluginMethod
    public void download(final PluginCall call) {
        final String url = call.getString("url");
        final String fileName = safeFileName(call.getString("fileName", "noor-update.apk"));
        if (url == null || url.indexOf(ALLOWED_PREFIX) != 0) {
            call.reject("رابط التنزيل غير مسموح", "bad-url");
            return;
        }
        if (!downloading.compareAndSet(false, true)) {
            call.reject("هناك تنزيل جارٍ بالفعل", "busy");
            return;
        }
        cancelled = false;
        final File dir = updatesDir();
        final File target = new File(dir, fileName);
        final File part = new File(dir, fileName + ".part");

        executor.execute(new Runnable() {
            @Override
            public void run() {
                HttpURLConnection conn = null;
                InputStream in = null;
                FileOutputStream out = null;
                try {
                    clearUpdates(dir);
                    conn = (HttpURLConnection) new URL(url).openConnection();
                    // GitHub يرد 302 إلى objects.githubusercontent.com؛
                    // المتابعة تلقائية على نفس البروتوكول.
                    conn.setInstanceFollowRedirects(true);
                    conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
                    conn.setReadTimeout(READ_TIMEOUT_MS);
                    conn.setRequestProperty("Accept", "application/octet-stream");
                    conn.setRequestProperty("User-Agent", "NoorAlIslam-Android");
                    activeConnection = conn;

                    int code = conn.getResponseCode();
                    if (code < 200 || code >= 300) {
                        fail(call, "http-" + code, "السيرفر رد بالكود " + code);
                        return;
                    }
                    long total = parseContentLength(conn.getHeaderField("Content-Length"));
                    in = conn.getInputStream();
                    out = new FileOutputStream(part);

                    byte[] buf = new byte[BUFFER_SIZE];
                    long done = 0L;
                    long lastEmit = 0L;
                    int lastPercent = -1;
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        if (cancelled) {
                            fail(call, "cancelled", "تم إلغاء التنزيل");
                            return;
                        }
                        out.write(buf, 0, n);
                        done += n;
                        int percent = total > 0L
                            ? (int) Math.min(100L, (done * 100L) / total)
                            : -1;
                        long now = SystemClock.elapsedRealtime();
                        if (now - lastEmit >= PROGRESS_INTERVAL_MS && percent != lastPercent) {
                            lastPercent = percent;
                            lastEmit = now;
                            emitProgress(percent, done, total);
                        }
                    }
                    out.flush();
                    out.close();
                    out = null;
                    in.close();
                    in = null;

                    if (part.length() <= 0L) {
                        fail(call, "write-failed", "الملف المنزّل فارغ");
                        return;
                    }
                    if (!part.renameTo(target)) {
                        fail(call, "write-failed", "تعذّر حفظ الملف النهائي");
                        return;
                    }
                    emitProgress(100, target.length(), target.length());
                    JSObject ret = new JSObject();
                    ret.put("path", target.getAbsolutePath());
                    ret.put("name", target.getName());
                    ret.put("bytes", (double) target.length());
                    resolveOnMain(call, ret);
                } catch (Throwable t) {
                    Log.e(TAG, "APK download failed", t);
                    if (cancelled) {
                        fail(call, "cancelled", "تم إلغاء التنزيل");
                        return;
                    }
                    String msg = t.getMessage() == null ? "" : t.getMessage();
                    String failCode = "download-failed";
                    if (msg.indexOf("ENOSPC") != -1 || msg.indexOf("No space") != -1) {
                        failCode = "no-space";
                    } else if (t instanceof UnknownHostException
                            || t instanceof ConnectException
                            || t instanceof SocketTimeoutException) {
                        failCode = "network";
                    }
                    fail(call, failCode, msg);
                } finally {
                    if (in != null) {
                        try { in.close(); } catch (Throwable t) { /* ignore */ }
                    }
                    if (out != null) {
                        try { out.close(); } catch (Throwable t) { /* ignore */ }
                    }
                    if (conn != null) {
                        try { conn.disconnect(); } catch (Throwable t) { /* ignore */ }
                    }
                    if (part.exists()) {
                        part.delete();
                    }
                    activeConnection = null;
                    downloading.set(false);
                }
            }
        });
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        cancelled = true;
        HttpURLConnection conn = activeConnection;
        if (conn != null) {
            try { conn.disconnect(); } catch (Throwable t) { /* ignore */ }
        }
        JSObject ret = new JSObject();
        ret.put("cancelled", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void install(PluginCall call) {
        String rawPath = call.getString("path");
        if (rawPath == null || rawPath.length() == 0) {
            call.reject("مسار الملف مطلوب", "bad-args");
            return;
        }
        File file;
        try {
            File dir = updatesDir().getCanonicalFile();
            file = new File(rawPath).getCanonicalFile();
            // لا نثبّت إلا ملفًا نزّلناه نحن في مجلد التحديثات.
            if (!file.getPath().startsWith(dir.getPath() + File.separator)) {
                call.reject("مسار الملف غير مسموح", "bad-path");
                return;
            }
        } catch (Throwable t) {
            call.reject("مسار الملف غير صالح", "bad-path");
            return;
        }
        if (!file.isFile() || file.length() <= 0L) {
            call.reject("ملف التحديث غير موجود", "file-missing");
            return;
        }
        if (!hasInstallPermission()) {
            call.reject("التطبيق غير مسموح له بتثبيت التطبيقات", "install-permission");
            return;
        }
        try {
            Uri uri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + AUTHORITY_SUFFIX,
                file
            );
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            JSObject ret = new JSObject();
            ret.put("launched", true);
            call.resolve(ret);
        } catch (ActivityNotFoundException e) {
            call.reject("لا يوجد مثبّت تطبيقات على الجهاز", "no-installer");
        } catch (Throwable t) {
            Log.e(TAG, "Failed to launch the package installer", t);
            call.reject("تعذّر فتح شاشة التثبيت", "install-failed");
        }
    }

    @Override
    protected void handleOnDestroy() {
        cancelled = true;
        HttpURLConnection conn = activeConnection;
        if (conn != null) {
            try { conn.disconnect(); } catch (Throwable t) { /* ignore */ }
        }
        executor.shutdownNow();
        super.handleOnDestroy();
    }

    private void clearUpdates(File dir) {
        File[] files = dir.listFiles();
        if (files == null) return;
        for (int i = 0; i < files.length; i++) {
            File f = files[i];
            if (f != null) {
                f.delete();
            }
        }
    }

    private static String safeFileName(String name) {
        String n = name == null ? "" : name.trim();
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n.length(); i++) {
            char c = n.charAt(i);
            boolean ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z')
                || (c >= '0' && c <= '9') || c == '.' || c == '-' || c == '_';
            if (ok) sb.append(c);
        }
        String out = sb.toString();
        if (out.length() == 0 || out.charAt(0) == '.') out = "noor-update.apk";
        if (!out.toLowerCase().endsWith(".apk")) out = out + ".apk";
        return out;
    }

    private static long parseContentLength(String header) {
        if (header == null) return -1L;
        try {
            return Long.parseLong(header.trim());
        } catch (Throwable t) {
            return -1L;
        }
    }

    private void emitProgress(final int percent, final long bytes, final long total) {
        main.post(new Runnable() {
            @Override
            public void run() {
                try {
                    JSObject ret = new JSObject();
                    ret.put("percent", percent);
                    ret.put("bytes", (double) bytes);
                    ret.put("total", (double) total);
                    notifyListeners("progress", ret);
                } catch (Throwable t) {
                    Log.e(TAG, "Failed to emit download progress", t);
                }
            }
        });
    }

    private void resolveOnMain(final PluginCall call, final JSObject ret) {
        main.post(new Runnable() {
            @Override
            public void run() {
                call.resolve(ret);
            }
        });
    }

    private void fail(final PluginCall call, final String code, final String message) {
        main.post(new Runnable() {
            @Override
            public void run() {
                call.reject(message, code);
            }
        });
    }
}
`;

writeOut(path.join(javaPkgDir, 'ApkUpdaterPlugin.java'), pluginJava);

// FileProvider paths: cache/updates فقط — لا شيء من مجلدات المستخدم.
writeOut(
  path.join(resXmlDir, 'noor_apk_paths.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <cache-path name="noor_updates" path="updates/" />
</paths>
`
);

// تسجيل الplugin في MainActivity دون المساس بحقن الأوديو والودجت
const mainActivityPath = path.join(javaPkgDir, 'MainActivity.java');
if (!fs.existsSync(mainActivityPath)) {
  throw new Error('MainActivity.java not found: ' + mainActivityPath);
}
let mainActivityJava = fs.readFileSync(mainActivityPath, 'utf8');
if (mainActivityJava.indexOf('registerPlugin(ApkUpdaterPlugin.class)') === -1) {
  const superCreateMatch = mainActivityJava.match(/^(\s*)super\.onCreate\(savedInstanceState\);/m);
  if (superCreateMatch) {
    const indent = superCreateMatch[1] || '        ';
    mainActivityJava = mainActivityJava.replace(
      superCreateMatch[0],
      indent + 'registerPlugin(ApkUpdaterPlugin.class);\n' + superCreateMatch[0]
    );
  } else {
    // MainActivity العاري من قالب Capacitor (بلا onCreate): نضيفه كاملًا.
    const classMatch = mainActivityJava.match(/public\s+class\s+MainActivity\s+extends\s+BridgeActivity\s*\{/);
    if (!classMatch) {
      throw new Error('MainActivity class declaration not found: ' + mainActivityPath);
    }
    const onCreate =
      '\n\n    @Override\n' +
      '    protected void onCreate(Bundle savedInstanceState) {\n' +
      '        registerPlugin(ApkUpdaterPlugin.class);\n' +
      '        super.onCreate(savedInstanceState);\n' +
      '    }\n';
    mainActivityJava = mainActivityJava.replace(classMatch[0], classMatch[0] + onCreate);
    if (mainActivityJava.indexOf('import android.os.Bundle;') === -1) {
      mainActivityJava = mainActivityJava.replace(
        /^import\s+com\.getcapacitor\.BridgeActivity;/m,
        'import android.os.Bundle;\n\nimport com.getcapacitor.BridgeActivity;'
      );
    }
  }
  fs.writeFileSync(mainActivityPath, mainActivityJava, 'utf8');
}

// الصلاحيات + الـ FileProvider في AndroidManifest.xml
const manifestPath = path.join(mainDir, 'AndroidManifest.xml');
if (!fs.existsSync(manifestPath)) {
  throw new Error('AndroidManifest.xml not found: ' + manifestPath);
}
let manifestXml = fs.readFileSync(manifestPath, 'utf8');
if (!manifestXml.includes('<application') || !manifestXml.includes('</application>')) {
  throw new Error('Application tags missing in AndroidManifest.xml');
}

const neededPerms = [
  // فتح شاشة التثبيت لملف APK. بدونها يرفض أندرويد إطلاق المثبّت.
  'android.permission.REQUEST_INSTALL_PACKAGES',
  // التنزيل نفسه (موجودة في قالب Capacitor، نؤكدها هنا كي لا يسقطها
  // تغيير في القالب).
  'android.permission.INTERNET'
];
for (const perm of neededPerms) {
  if (manifestXml.indexOf(perm) === -1) {
    manifestXml = manifestXml.replace(
      '<application',
      '<uses-permission android:name="' + perm + '" />\n    <application'
    );
  }
}

const providerSnippet =
  '    <provider\n' +
  '            android:name="androidx.core.content.FileProvider"\n' +
  '            android:authorities="${applicationId}.apkprovider"\n' +
  '            android:exported="false"\n' +
  '            android:grantUriPermissions="true">\n' +
  '            <meta-data\n' +
  '                android:name="android.support.FILE_PROVIDER_PATHS"\n' +
  '                android:resource="@xml/noor_apk_paths" />\n' +
  '        </provider>\n';

if (manifestXml.indexOf('${applicationId}.apkprovider') === -1) {
  manifestXml = manifestXml.replace('</application>', providerSnippet + '    </application>');
}

fs.writeFileSync(manifestPath, manifestXml, 'utf8');

console.log(
  'Injected ApkUpdaterPlugin (in-app APK download + install) into: ' + androidRoot
);
