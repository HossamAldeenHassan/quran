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

import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;


import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.io.InputStream;
import java.net.ConnectException;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.net.UnknownHostException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.ArrayList;
import java.util.Enumeration;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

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
    private static final long MAX_APK_BYTES = 200L * 1024L * 1024L;
    private volatile String activeUrl = null;
    private volatile String activeFileName = null;

    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean downloading = new AtomicBoolean(false);
    private volatile HttpURLConnection activeConnection = null;
    private volatile boolean cancelled = false;
    // استدعاءات download المنتظرة لنفس التنزيل الجاري. رفض الثاني
    // بـ busy كان يصل الواجهة كفشل نهائي فتخفي التقدم وتعرض تنزيلًا
    // يدويًا بينما التنزيل الحقيقي يكمل صامتًا؛ الآن يلتحق المنتظر
    // بنفس التنزيل ويستلم نتيجته.
    private final List<PluginCall> waitingCalls = new ArrayList<PluginCall>();
    // خيط التنزيل الحالي: لو مات قبل finally وبقي علم التنزيل معلّقًا
    // نصفّره عند الإلغاء بدل busy للأبد. workerStarted يمنع تصفير
    // علم تنزيل لم يبدأ خيطه بعد (مجدول في المنفّذ) فيتنافس تنزيلان.
    private volatile Thread worker = null;
    private volatile boolean workerStarted = false;

    private File updatesDir() {
        // filesDir لا cacheDir: النظام قد يطهّر الكاش تحت ضغط
        // المساحة فيختفي ملف «جاهز للتثبيت» بصمت.
        File dir = new File(getContext().getFilesDir(), "updates");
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

    // حالة المحدّث + ملف منزَّل جاهز في مجلد التحديثات إن وُجد،
    // لتعرض الواجهة «تثبيت الآن» بدل إعادة التنزيل بعد إغلاق/حجب.
    @PluginMethod
    public void status(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("downloading", downloading.get());
        File best = null;
        File[] files = updatesDir().listFiles();
        if (files != null) {
            for (int i = 0; i < files.length; i++) {
                File f = files[i];
                if (f != null && f.isFile() && !downloading.get()
                        && f.getName().toLowerCase().endsWith(".part")) {
                    // بقايا تنزيل مقطوع من جلسة سابقة: لا تُستأنف ولا
                    // تُعرض؛ حذفها يمنع أي خلط مع تنزيل جديد.
                    f.delete();
                    continue;
                }
                if (f != null && f.isFile() && f.length() > 0L
                        && f.getName().toLowerCase().endsWith(".apk")) {
                    // ملف تالف من محاولة سابقة لا يُعرض كجاهز للتثبيت
                    // أبدًا؛ يُحذف فيُعاد تنزيله بدل حلقة parsing error.
                    if (!isValidApk(f)) {
                        f.delete();
                        continue;
                    }
                    if (best == null || f.length() > best.length()) {
                        best = f;
                    }
                }
            }
        }
        if (best != null) {
            ret.put("path", best.getAbsolutePath());
            ret.put("name", best.getName());
            ret.put("bytes", (double) best.length());
            String vn = archiveVersionName(best);
            if (vn != null) ret.put("versionName", vn);
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void download(final PluginCall call) {
        final String url = call.getString("url");
        final String expectedVersion = call.getString("expectedVersion");
        final String fileName = safeFileName(call.getString("fileName", "noor-update.apk"));
        if (url == null || url.indexOf(ALLOWED_PREFIX) != 0) {
            call.reject("رابط التنزيل غير مسموح", "bad-url");
            return;
        }
        call.setKeepAlive(true);
        synchronized (waitingCalls) {
            if (downloading.get()) {
                // التحاق فقط لنفس الرابط والملف؛ غير ذلك busy صريح
                // بدل تسليم مسار إصدار آخر موسومًا بهذا الإصدار.
                if (url.equals(activeUrl) && fileName.equals(activeFileName)) {
                    waitingCalls.add(call);
                } else {
                    call.reject("هناك تنزيل جارٍ بالفعل", "busy");
                }
                return;
            }
            waitingCalls.add(call);
            downloading.set(true);
            cancelled = false;
            workerStarted = false;
            activeUrl = url;
            activeFileName = fileName;
        }
        final File dir = updatesDir();
        final File target = new File(dir, fileName);
        final File part = new File(dir, fileName + ".part");

        executor.execute(new Runnable() {
            @Override
            public void run() {
                worker = Thread.currentThread();
                workerStarted = true;
                HttpURLConnection conn = null;
                InputStream in = null;
                FileOutputStream out = null;
                try {
                    // لا حذف للملف الجاهز السابق قبل نجاح الجديد.
                    emitProgress(0, 0L, 0L);
                    conn = (HttpURLConnection) new URL(url).openConnection();
                    // GitHub يرد 302 إلى objects.githubusercontent.com؛
                    // المتابعة تلقائية على نفس البروتوكول.
                    conn.setInstanceFollowRedirects(true);
                    conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
                    conn.setReadTimeout(READ_TIMEOUT_MS);
                    conn.setRequestProperty("Accept", "application/octet-stream");
                    conn.setRequestProperty("User-Agent", "NoorAlIslam-Android");
                    activeConnection = conn;

                    long total = 0L;
                    long done = 0L;
                    long lastEmit = 0L;
                    int lastPercent = -1;
                    final int MAX_ATTEMPTS = 5;
                    String etag = null;
                    int restarts = 0;
                    int attempt = 0;
                    byte[] buf = new byte[BUFFER_SIZE];

                    while (true) {
                        attempt++;
                        try {
                            if (attempt > 1) {
                                conn = (HttpURLConnection) new URL(url).openConnection();
                                conn.setInstanceFollowRedirects(true);
                                conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
                                conn.setReadTimeout(READ_TIMEOUT_MS);
                                conn.setRequestProperty("Accept", "application/octet-stream");
                                conn.setRequestProperty("User-Agent", "NoorAlIslam-Android");
                                if (done > 0L) {
                                    conn.setRequestProperty("Range", "bytes=" + done + "-");
                                    if (etag != null) conn.setRequestProperty("If-Range", etag);
                                }
                                activeConnection = conn;
                            }
                            int code = conn.getResponseCode();
                            if (code == 416) {
                                break;
                            }
                            if (code == 429 || code >= 500) {
                                throw new java.io.IOException("http-" + code);
                            }
                            if (code < 200 || code >= 300) {
                                fail(call, "http-" + code, "السيرفر رد بالكود " + code);
                                return;
                            }
                            // حارس هوية الملف عند الاستئناف: لو أُعيد بناء
                            // الإصدار ونُشر أصل جديد بنفس الاسم أثناء تنزيل
                            // على اتصال ضعيف، فإلحاق ذيل الجديد برأس القديم
                            // يصنع APK مخلوطًا يرفضه المثبّت بـ parsing error
                            // رغم سلامة الطول وتوقيع ZIP. أي تغيّر في ETag أو
                            // الحجم الكلي أو بداية النطاق = ابدأ من الصفر.
                            String respEtag = conn.getHeaderField("ETag");
                            if (code == 206 && done > 0L) {
                                String range = conn.getHeaderField("Content-Range");
                                long rangeStart = parseContentRangeStart(range);
                                long rangeTotal = parseContentRangeTotal(range);
                                boolean identityOk = etag != null && etag.equals(respEtag)
                                    && total > 0L && rangeTotal == total && rangeStart == done;
                                if (!identityOk) {
                                    // فشل مغلق: لا إلحاق عند أي شك في
                                    // هوية الملف، ونفاد الإعادات رفض
                                    // صريح لا إلحاق لذيل مختلف.
                                    if (restarts >= 2) {
                                        try { conn.disconnect(); } catch (Throwable t) { /* ignore */ }
                                        part.delete();
                                        fail(call, "bad-file", "تبدّل ملف التحديث أثناء التنزيل. جرّب مرة أخرى.");
                                        return;
                                    }
                                    restarts++;
                                    done = 0L;
                                    total = 0L;
                                    etag = null;
                                    try { conn.disconnect(); } catch (Throwable t) { /* ignore */ }
                                    continue;
                                }
                            }
                            if (respEtag != null) etag = respEtag;
                            long len = parseContentLength(conn.getHeaderField("Content-Length"));
                            if (code == 206 && len > 0L) {
                                total = done + len;
                            } else if (code != 206) {
                                if (done > 0L) {
                                    done = 0L;
                                }
                                total = len;
                            }
                            if (total > MAX_APK_BYTES) {
                                fail(call, "bad-file", "ملف التحديث أكبر من الحد المسموح.");
                                return;
                            }
                            if (total > 0L && dir.getUsableSpace() < (total - done) + 1048576L) {
                                fail(call, "no-space", "المساحة على الجهاز لا تكفي.");
                                return;
                            }
                            in = conn.getInputStream();
                            out = new FileOutputStream(part, done > 0L);
                            int n;
                            while ((n = in.read(buf)) != -1) {
                                if (cancelled) {
                                    fail(call, "cancelled", "تم إلغاء التنزيل");
                                    return;
                                }
                                out.write(buf, 0, n);
                                done += n;
                                if (done > MAX_APK_BYTES) {
                                    throw new java.io.IOException("too-large");
                                }
                                int percent = total > 0L
                                    ? (int) Math.min(100L, (done * 100L) / total)
                                    : -1;
                                long now = SystemClock.elapsedRealtime();
                                if ((now - lastEmit >= PROGRESS_INTERVAL_MS && percent != lastPercent)
                                        || now - lastEmit >= 1000L) {
                                    lastPercent = percent;
                                    lastEmit = now;
                                    emitProgress(percent, done, total);
                                }
                            }
                            out.flush();
                            try { out.getFD().sync(); } catch (Throwable t) { /* ignore */ }
                            out.close();
                            out = null;
                            in.close();
                            in = null;
                        } catch (java.io.IOException ioe) {
                            if (out != null) {
                                try { out.close(); } catch (Throwable t) { /* ignore */ }
                                out = null;
                            }
                            if (in != null) {
                                try { in.close(); } catch (Throwable t) { /* ignore */ }
                                in = null;
                            }
                            if (attempt >= MAX_ATTEMPTS) {
                                throw ioe;
                            }
                            try {
                                Thread.sleep(Math.min(8000L, 1000L << Math.min(attempt, 3)));
                            } catch (InterruptedException ie) {
                                Thread.currentThread().interrupt();
                            }
                        }
                        if (cancelled) {
                            fail(call, "cancelled", "تم إلغاء التنزيل");
                            return;
                        }
                        if (total <= 0L) {
                            // مفيش طول معلن، فمفيش حاجة نقارن بيها: نعتبر الاتصال اللي قفل هو النهاية.
                            break;
                        }
                        if (done >= total) {
                            break;
                        }
                        if (attempt >= MAX_ATTEMPTS) {
                            break;
                        }
                    }

                    long got = part.length();
                    if (got <= 0L) {
                        fail(call, "write-failed", "الملف المنزّل فارغ");
                        return;
                    }
                    // التنزيل المقطوع كان بيفتح شاشة التثبيت بملف ناقص،
                    // فيرد أندرويد: There was a problem while parsing the package.
                    if (total > 0L && got < total) {
                        part.delete();
                        fail(call, "incomplete", "التنزيل ما اكتملش (" + got + " من " + total + " بايت). جرّب تاني.");
                        return;
                    }
                    if (total > 0L && got > total) {
                        // أكبر من المعلن = ملف مخلوط من محاولتين.
                        part.delete();
                        fail(call, "bad-file", "الملف المنزّل تالف. جرّب التنزيل مرة أخرى.");
                        return;
                    }
                    // توقيع ZIP: يمنع تثبيت صفحة HTML لو الرابط رجّع صفحة خطأ بدل الملف.
                    boolean looksApk = false;
                    java.io.FileInputStream fis = null;
                    try {
                        fis = new java.io.FileInputStream(part);
                        byte[] head = new byte[4];
                        looksApk = fis.read(head) == 4
                            && head[0] == 0x50 && head[1] == 0x4B
                            && head[2] == 0x03 && head[3] == 0x04;
                    } catch (Throwable t) {
                        looksApk = false;
                    } finally {
                        if (fis != null) {
                            try { fis.close(); } catch (Throwable t) { /* ignore */ }
                        }
                    }
                    if (!looksApk) {
                        part.delete();
                        fail(call, "bad-file", "الملف اللي اتنزّل مش APK صالح. جرّب تاني.");
                        return;
                    }
                    // تحقق أرشيف حقيقي بنفس قارئ المثبّت: ملف مخلوط أو
                    // مقطوع داخليًا يجتاز PK والطول لكنه يسقط هنا، فلا
                    // يصل شاشة التثبيت أصلًا ولا يُحفظ كجاهز.
                    if (!isValidApk(part, expectedVersion) || !verifyZipIntegrity(part)) {
                        part.delete();
                        fail(call, "bad-file", "الملف المنزّل تالف أو غير مكتمل. جرّب التنزيل مرة أخرى.");
                        return;
                    }
                    if (!part.renameTo(target)) {
                        fail(call, "write-failed", "تعذّر حفظ الملف النهائي");
                        return;
                    }
                    clearUpdatesExcept(dir, target);
                    emitProgress(100, target.length(), target.length());
                    JSObject ret = new JSObject();
                    ret.put("path", target.getAbsolutePath());
                    ret.put("name", target.getName());
                    ret.put("bytes", (double) target.length());
                    resolveAllOnMain(ret);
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
                    activeUrl = null;
                    activeFileName = null;
                    worker = null;
                    workerStarted = false;
                    downloading.set(false);
                }
            }
        });
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        cancelled = true;
        // علم معلّق من خيط مات قبل finally: صفّره وارفض المنتظرين
        // حتى تنجح المحاولة التالية بدل busy دائم.
        Thread w = worker;
        if (downloading.get() && workerStarted && (w == null || !w.isAlive())) {
            downloading.set(false);
            workerStarted = false;
            fail(null, "cancelled", "تم إلغاء التنزيل");
        }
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
            File legacyDir = new File(getContext().getCacheDir(), "updates").getCanonicalFile();
            file = new File(rawPath).getCanonicalFile();
            // لا نثبّت إلا ملفًا نزّلناه نحن في مجلد التحديثات
            // (الحالي أو مجلد الكاش القديم لملف معلّق من إصدار سابق).
            if (!file.getPath().startsWith(dir.getPath() + File.separator)
                    && !file.getPath().startsWith(legacyDir.getPath() + File.separator)) {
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
        if (!isValidApk(file, call.getString("expectedVersion"))) {
            file.delete();
            call.reject("ملف التحديث تالف، نزّله مرة أخرى", "bad-file");
            return;
        }
        if (!hasInstallPermission()) {
            call.reject("التطبيق غير مسموح له بتثبيت التطبيقات", "install-permission");
            return;
        }
        // امسح نتيجة جلسة سابقة حتى لا تقرأ الواجهة فشلًا قديمًا
        // على أنه نتيجة هذه الجلسة.
        try {
            getContext().getSharedPreferences("noor_install_status", Context.MODE_PRIVATE)
                .edit().putInt("status", -999).putString("message", "")
                .putLong("at", 0L)
                .putString("version", call.getString("expectedVersion") == null
                    ? "" : call.getString("expectedVersion"))
                .apply();
        } catch (Throwable t) { /* ignore */ }
        // التثبيت عبر جلسة PackageInstaller الرسمية: نكتب بايتات الـAPK
        // للنظام مباشرة، فلا يعتمد المثبّت على قراءة content URI من
        // FileProvider. على جهاز حسام (سامسونج) كان الملف سليمًا
        // (isValidApk اجتاز: حزمة/إصدار/توقيع) والأصل المنشور سليمًا
        // (نفس شهادة 1.9.9، versionCode أعلى)، ومع ذلك رد المثبّت
        // parsing error — أي أنه لم يقرأ الملف عبر الـURI. الجلسة
        // تلغي هذا المسار كله. فحص ZIP الكامل قبلها يكشف أي خلط
        // رأس/ذيل لا يراه فحص المانيفست وحده.
        final File apkFile = file;
        final PluginCall installCall = call;
        executor.execute(new Runnable() {
            @Override
            public void run() {
                if (!verifyZipIntegrity(apkFile)) {
                    apkFile.delete();
                    main.post(new Runnable() {
                        @Override public void run() {
                            installCall.reject("ملف التحديث تالف، نزّله مرة أخرى", "bad-file");
                        }
                    });
                    return;
                }
                try {
                    installViaSession(apkFile, installCall.getString("expectedVersion"));
                    main.post(new Runnable() {
                        @Override public void run() {
                            JSObject ret = new JSObject();
                            ret.put("launched", true);
                            ret.put("via", "session");
                            installCall.resolve(ret);
                        }
                    });
                } catch (Throwable t) {
                    Log.e(TAG, "PackageInstaller session failed, falling back to intent", t);
                    main.post(new Runnable() {
                        @Override public void run() {
                            installViaIntent(apkFile, installCall);
                        }
                    });
                }
            }
        });
    }

    private void installViaSession(File file, String expectedVersion) throws Exception {
        Context ctx = getContext();
        PackageInstaller installer = ctx.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(
            PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(ctx.getPackageName());
        params.setSize(file.length());
        int sessionId = installer.createSession(params);
        PackageInstaller.Session session = null;
        try {
            session = installer.openSession(sessionId);
            OutputStream out = session.openWrite("noor-update.apk", 0, file.length());
            try {
                FileInputStream in = new FileInputStream(file);
                try {
                    byte[] buf = new byte[BUFFER_SIZE];
                    int n;
                    while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
                } finally { in.close(); }
                session.fsync(out);
            } finally { out.close(); }
            Intent statusIntent = new Intent(ctx, InstallStatusReceiver.class);
            statusIntent.setAction("com.nooralislam.app.INSTALL_STATUS");
            statusIntent.putExtra("noor_version", expectedVersion == null ? "" : expectedVersion);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE;
            PendingIntent pending = PendingIntent.getBroadcast(
                ctx, sessionId, statusIntent, flags);
            session.commit(pending.getIntentSender());
        } catch (Throwable t) {
            try { installer.abandonSession(sessionId); } catch (Throwable t2) { /* ignore */ }
            if (t instanceof Exception) throw (Exception) t;
            throw new Exception(t);
        } finally {
            if (session != null) {
                try { session.close(); } catch (Throwable t) { /* ignore */ }
            }
        }
    }

    // بديل أخير فقط لو فشلت الجلسة قبل الالتزام: مسار FileProvider القديم.
    private void installViaIntent(File file, PluginCall call) {
        try {
            Uri uri = ApkFileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + AUTHORITY_SUFFIX,
                file
            );
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            i.setClipData(android.content.ClipData.newRawUri("", uri));
            try {
                java.util.List<android.content.pm.ResolveInfo> targets =
                    getContext().getPackageManager().queryIntentActivities(i, 0);
                for (int k = 0; k < targets.size(); k++) {
                    String pkg = targets.get(k).activityInfo.packageName;
                    try {
                        getContext().grantUriPermission(pkg, uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    } catch (Throwable t) { /* ignore */ }
                }
            } catch (Throwable t) { /* ignore */ }
            getContext().startActivity(i);
            JSObject ret = new JSObject();
            ret.put("launched", true);
            ret.put("via", "intent");
            call.resolve(ret);
        } catch (ActivityNotFoundException e) {
            call.reject("لا يوجد مثبّت تطبيقات على الجهاز", "no-installer");
        } catch (Throwable t) {
            Log.e(TAG, "Failed to launch the package installer", t);
            call.reject("تعذّر فتح شاشة التثبيت", "install-failed");
        }
    }

    // آخر نتيجة تثبيت سجّلها InstallStatusReceiver (سبب فشل حقيقي من
    // النظام بدل تخمين parsing error).
    @PluginMethod
    public void installStatus(PluginCall call) {
        android.content.SharedPreferences sp = getContext()
            .getSharedPreferences("noor_install_status", Context.MODE_PRIVATE);
        JSObject ret = new JSObject();
        ret.put("status", sp.getInt("status", -999));
        ret.put("message", sp.getString("message", ""));
        ret.put("at", (double) sp.getLong("at", 0L));
        ret.put("version", sp.getString("version", ""));
        call.resolve(ret);
    }

    // قراءة كل مدخلات ZIP حتى النهاية: CRC كل ملف يُفحص، فأي خلط
    // رأس/ذيل من تنزيل مستأنف يسقط هنا لا عند شاشة المثبّت.
    private boolean verifyZipIntegrity(File file) {
        ZipFile zip = null;
        try {
            zip = new ZipFile(file);
            Enumeration<? extends ZipEntry> entries = zip.entries();
            byte[] buf = new byte[BUFFER_SIZE];
            while (entries.hasMoreElements()) {
                ZipEntry e = entries.nextElement();
                if (e.isDirectory()) continue;
                InputStream in = zip.getInputStream(e);
                try {
                    while (in.read(buf) != -1) { /* CRC check on read */ }
                } finally { in.close(); }
            }
            return true;
        } catch (Throwable t) {
            Log.e(TAG, "APK zip integrity check failed", t);
            return false;
        } finally {
            if (zip != null) {
                try { zip.close(); } catch (Throwable t) { /* ignore */ }
            }
        }
    }

    @Override
    protected void handleOnDestroy() {
        cancelled = true;
        fail(null, "cancelled", "تم إلغاء التنزيل");
        HttpURLConnection conn = activeConnection;
        if (conn != null) {
            try { conn.disconnect(); } catch (Throwable t) { /* ignore */ }
        }
        executor.shutdownNow();
        super.handleOnDestroy();
    }

    private void clearUpdatesExcept(File dir, File keep) {
        File[] files = dir.listFiles();
        if (files == null) return;
        for (int i = 0; i < files.length; i++) {
            File f = files[i];
            if (f != null && !f.equals(keep)) f.delete();
        }
    }

    private String archiveVersionName(File file) {
        try {
            android.content.pm.PackageInfo info = getContext().getPackageManager()
                .getPackageArchiveInfo(file.getAbsolutePath(), 0);
            return info == null ? null : info.versionName;
        } catch (Throwable t) {
            return null;
        }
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

    // "bytes 123-456/789" -> 123 ؛ غياب/فساد الترويسة -> -1
    private static long parseContentRangeStart(String header) {
        if (header == null) return -1L;
        try {
            String h = header.trim();
            int sp = h.indexOf(' ');
            int dash = h.indexOf('-', sp + 1);
            if (sp < 0 || dash < 0) return -1L;
            return Long.parseLong(h.substring(sp + 1, dash).trim());
        } catch (Throwable t) {
            return -1L;
        }
    }

    // "bytes 123-456/789" -> 789 ؛ "*" أو فساد -> -1
    private static long parseContentRangeTotal(String header) {
        if (header == null) return -1L;
        try {
            int slash = header.lastIndexOf('/');
            if (slash < 0) return -1L;
            String tail = header.substring(slash + 1).trim();
            if (tail.equals("*") || tail.length() == 0) return -1L;
            return Long.parseLong(tail);
        } catch (Throwable t) {
            return -1L;
        }
    }

    // نفس تحليل الحزمة الذي يجريه مثبّت أندرويد: ملف لا يقرأه
    // PackageManager كحزمة لهذا التطبيق نفسه لا يُثبَّت ولا يُعرض جاهزًا.
    private boolean isValidApk(File file) {
        return isValidApk(file, null);
    }

    private boolean isValidApk(File file, String expectedVersion) {
        try {
            PackageManager pm = getContext().getPackageManager();
            if (pm == null) return false;
            int flags = 0;
            if (Build.VERSION.SDK_INT >= 28) {
                flags = PackageManager.GET_SIGNING_CERTIFICATES;
            } else {
                flags = PackageManager.GET_SIGNATURES;
            }
            android.content.pm.PackageInfo info =
                pm.getPackageArchiveInfo(file.getAbsolutePath(), flags);
            if (info == null
                    || !getContext().getPackageName().equals(info.packageName)) {
                return false;
            }
            if (expectedVersion != null && !expectedVersion.equals(info.versionName)) {
                return false;
            }
            android.content.pm.PackageInfo installed =
                pm.getPackageInfo(getContext().getPackageName(), flags);
            long archiveCode = Build.VERSION.SDK_INT >= 28
                ? info.getLongVersionCode() : info.versionCode;
            long installedCode = Build.VERSION.SDK_INT >= 28
                ? installed.getLongVersionCode() : installed.versionCode;
            // تحديث أقدم أو مساوٍ لا يُثبَّت فوق الحالي أصلًا.
            if (archiveCode <= installedCode) return false;
            // توقيع مختلف = المثبّت سيرفضه؛ نكتشفه هنا بدل شاشة خطأ.
            return signaturesMatch(info, installed);
        } catch (Throwable t) {
            return false;
        }
    }

    private boolean signaturesMatch(android.content.pm.PackageInfo a,
                                    android.content.pm.PackageInfo b) {
        try {
            java.util.Set<String> sa = signatureDigests(a);
            java.util.Set<String> sb = signatureDigests(b);
            // تعذّر قراءة التوقيع من أي طرف: لا نرفض ملفًا سليمًا
            // بسبب قيد جهاز؛ المثبّت نفسه هو الحكم الأخير.
            if (sa.isEmpty() || sb.isEmpty()) return true;
            return sa.equals(sb);
        } catch (Throwable t) {
            return true;
        }
    }

    private java.util.Set<String> signatureDigests(
            android.content.pm.PackageInfo info) {
        java.util.Set<String> out = new java.util.HashSet<String>();
        android.content.pm.Signature[] sigs = null;
        if (Build.VERSION.SDK_INT >= 28 && info.signingInfo != null) {
            sigs = info.signingInfo.getApkContentsSigners();
        }
        if (sigs == null) sigs = info.signatures;
        if (sigs == null) return out;
        for (int i = 0; i < sigs.length; i++) {
            if (sigs[i] != null) out.add(sigs[i].toCharsString());
        }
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

    private List<PluginCall> drainWaitingCalls() {
        synchronized (waitingCalls) {
            List<PluginCall> drained = new ArrayList<PluginCall>(waitingCalls);
            waitingCalls.clear();
            return drained;
        }
    }

    private void releaseCall(PluginCall call) {
        try {
            if (getBridge() != null) getBridge().releaseCall(call);
        } catch (Throwable t) { /* ignore */ }
    }

    private void resolveAllOnMain(final JSObject ret) {
        final List<PluginCall> calls = drainWaitingCalls();
        main.post(new Runnable() {
            @Override
            public void run() {
                for (int i = 0; i < calls.size(); i++) {
                    calls.get(i).resolve(ret);
                    releaseCall(calls.get(i));
                }
            }
        });
    }

    // كل فشل تنزيل يصل كل المنتظرين، لا أول مستدعٍ فقط.
    private void fail(final PluginCall call, final String code, final String message) {
        final List<PluginCall> calls = drainWaitingCalls();
        if (calls.isEmpty() && call != null) calls.add(call);
        main.post(new Runnable() {
            @Override
            public void run() {
                for (int i = 0; i < calls.size(); i++) {
                    calls.get(i).reject(message, code);
                    releaseCall(calls.get(i));
                }
            }
        });
    }
}
`;

writeOut(path.join(javaPkgDir, 'ApkUpdaterPlugin.java'), pluginJava);

// مستقبل نتيجة جلسة التثبيت: يفتح شاشة تأكيد النظام عند الطلب ويسجّل
// آخر حالة/سبب فشل لتعرضه الواجهة بدل رسالة parsing الغامضة.
const receiverJava = `package com.nooralislam.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.util.Log;

public class InstallStatusReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, -999);
        String message = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
        try {
            context.getSharedPreferences("noor_install_status", Context.MODE_PRIVATE)
                .edit()
                .putInt("status", status)
                .putString("message", message == null ? "" : message)
                .putLong("at", System.currentTimeMillis())
                .putString("version", intent.getStringExtra("noor_version") == null
                    ? "" : intent.getStringExtra("noor_version"))
                .apply();
        } catch (Throwable t) { /* ignore */ }
        Log.i("NoorApkUpdater", "install status=" + status + " " + message);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) {
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try { context.startActivity(confirm); } catch (Throwable t) {
                    Log.e("NoorApkUpdater", "Could not open install confirmation", t);
                }
            }
        }
    }
}
`;
writeOut(path.join(javaPkgDir, 'InstallStatusReceiver.java'), receiverJava);

// مزوّد ملفات خاص بالتحديث: اسم فئة مستقل ضروري، لأن Capacitor
// يعرّف FileProvider بنفس android:name؛ تكرار الاسم يجعل المثبّت
// يربط بالمزوّد الخاطئ (بلا مسار updates) فيظهر parsing error.
const apkFileProviderJava = `package com.nooralislam.app;

import androidx.core.content.FileProvider;

public class ApkFileProvider extends FileProvider {
}
`;
writeOut(path.join(javaPkgDir, 'ApkFileProvider.java'), apkFileProviderJava);

// FileProvider paths: cache/updates فقط — لا شيء من مجلدات المستخدم.
writeOut(
  path.join(resXmlDir, 'noor_apk_paths.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <files-path name="noor_updates_files" path="updates/" />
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
  '            android:name=".ApkFileProvider"\n' +
  '            android:authorities="${applicationId}.apkprovider"\n' +
  '            android:exported="false"\n' +
  '            android:grantUriPermissions="true">\n' +
  '            <meta-data\n' +
  '                android:name="android.support.FILE_PROVIDER_PATHS"\n' +
  '                android:resource="@xml/noor_apk_paths" />\n' +
  '        </provider>\n';

const receiverSnippet =
  '    <receiver\n' +
  '            android:name=".InstallStatusReceiver"\n' +
  '            android:exported="false">\n' +
  '            <intent-filter>\n' +
  '                <action android:name="com.nooralislam.app.INSTALL_STATUS" />\n' +
  '            </intent-filter>\n' +
  '        </receiver>\n';
if (manifestXml.indexOf('InstallStatusReceiver') === -1) {
  manifestXml = manifestXml.replace('</application>', receiverSnippet + '    </application>');
}

if (manifestXml.indexOf('${applicationId}.apkprovider') === -1) {
  manifestXml = manifestXml.replace('</application>', providerSnippet + '    </application>');
} else {
  // ترحيل مانيفست قديم: نفس authority لكن باسم فئة Capacitor المكرر.
  manifestXml = manifestXml.replace(
    /(<provider[^>]*android:name=)"androidx\.core\.content\.FileProvider"([^>]*android:authorities="\$\{applicationId\}\.apkprovider")/,
    '$1".ApkFileProvider"$2'
  );
}

// Android 11+: بدون queries ترجع queryIntentActivities فارغة فلا
// تصل منحة قراءة URI إلى المثبّت في مسار البديل.
if (manifestXml.indexOf('application/vnd.android.package-archive') === -1) {
  const queriesSnippet =
    '    <queries>\n' +
    '        <intent>\n' +
    '            <action android:name="android.intent.action.VIEW" />\n' +
    '            <data android:mimeType="application/vnd.android.package-archive" />\n' +
    '        </intent>\n' +
    '    </queries>\n    ';
  manifestXml = manifestXml.replace('<application', queriesSnippet + '<application');
}

fs.writeFileSync(manifestPath, manifestXml, 'utf8');

console.log(
  'Injected ApkUpdaterPlugin (in-app APK download + install) into: ' + androidRoot
);
