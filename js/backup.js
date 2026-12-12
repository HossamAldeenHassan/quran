/* NoorBackup — native backup export inside the Android APK.
   Blob-anchor download does not produce a file in Capacitor WebView,
   so on native we write the JSON via @capacitor/filesystem (CACHE
   directory, no storage permission) and open the Android share sheet
   via @capacitor/share so the user saves it outside the app.
   Honest messaging: success is claimed only after the file exists;
   if the user dismisses the share sheet the file stays in app cache
   and may be cleaned — the toast says so. */
(() => {
  'use strict';

  function isNative() {
    return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  }

  function fileName() {
    const d = new Date();
    const stamp = d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
    return 'noor-al-islam-backup-' + stamp + '.json';
  }

  function toBase64Utf8(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  async function save(jsonStr) {
    const cap = window.Capacitor;
    const FS = cap && cap.Plugins && cap.Plugins.Filesystem;
    const Share = cap && cap.Plugins && cap.Plugins.Share;
    if (!FS) return { ok: false, reason: 'no-filesystem' };
    let res;
    try {
      res = await FS.writeFile({
        path: fileName(),
        data: toBase64Utf8(jsonStr),
        directory: 'CACHE',
        recursive: false
      });
    } catch (e) {
      return { ok: false, reason: 'write-failed' };
    }
    if (!res || !res.uri) return { ok: false, reason: 'write-failed' };
    if (!Share) return { ok: true, uri: res.uri, shared: false };
    try {
      await Share.share({
        title: 'نسخة نور الإسلام الاحتياطية',
        dialogTitle: 'احفظ الملف خارج التطبيق',
        url: res.uri
      });
      return { ok: true, uri: res.uri, shared: true };
    } catch (e) {
      /* User dismissed the share sheet: file exists in app cache only. */
      return { ok: true, uri: res.uri, shared: false, dismissed: true };
    }
  }

  window.NoorBackup = { save, isNative, fileName, toBase64Utf8 };
})();
