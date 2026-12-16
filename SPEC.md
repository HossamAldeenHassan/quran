# SPEC — Noor Al-Islam system design (5 core lines)

Docs only. Root `SPEC.md` is outside the `scripts/prepare-www.mjs` allowlist,
so it is not shipped in the APK/PWA bundle. Guardrails that outrank this file:
never alter `data/quran.json` Uthmani text; no live broadcast/radio/reels;
`version.json` + `package.json` + `js/update-check.js` (`APP_VERSION`) move
together or not at all (CI enforces the trio). The in-app updater is
**unproven** until a real next update installs from inside the installed
1.9.9 with the 0–100% progress bar visible — no doc or simulation closes that.

## 1. Scale
One user, one device, no backend to scale: static hosting (GitHub Pages) +
GitHub Releases are the CDN, so "scale" means weak connections and finite
phone storage, not servers. Recitation is **online by default** (streamed per
ayah, nothing bundled); offline audio exists only after an explicit per-surah
download. The tilawa speech model + reference (~33 MB, fetched at build time,
not stored in git) are bundled so recitation checking works on-device with no
network and no per-use cost. Every new feature must state its device cost
(bytes, storage, battery) before its server cost — there is no server.

## 2. Atomicity
Nothing half-written is ever presented as done. Updater: single-flight
download; resume only when identity matches (same version/asset — a replaced
same-named asset must never be spliced onto old bytes); verify archive,
package, versionCode and signature before install; corrupt cache is deleted,
never retried as "ready"; loop guard stops re-opening a failed install;
progress is visible 0–100%. Audio: an ayah is fetched and fully verified
*before* `cache.put`, and a surah counts as downloaded only when the complete
verified ayah set is present — partial sets say so and resume. Release
atomicity is the version trio above: one bump, three files, one build.

## 3. Data
`data/quran.json` is immutable source data (Uthmani spelling, Tanzil 1.1):
rendering/font bugs are fixed in fonts/CSS, never by editing the text, and no
normalization, punctuation tidy, or search transform is ever written back
into it. All other `data/*.json` (tafsir, hadith, adhkar, names) are read-only
bundles; derived data (search index, alignment) is rebuildable and disposable.
User data (khatmah, favourites, settings, hifz progress) lives on-device
(localStorage/IndexedDB/Cache Storage) with export/import backup; there are
no accounts and no server database, so backup validation is the trust
boundary (see `SECURITY.md`).

## 4. Index / cache / queue
Search runs on a derived normalized copy, never the source text:
`js/search.js` strips diacritics/tatweel and folds alef forms, ى→ي, ة→ه,
ؤ→و, ئ→ي, collapsing whitespace — matching is forgiving, display and
highlighting always map back to the untouched original. Caches are explicit
and capped: app shell via service worker; downloaded audio in
`noor-audio-v1` (cap 250 MB / 2,500 files, verified entries only); next-ayah
preload is RAM-only and never persisted, so streaming cannot silently become
offline storage. Queues are single-flight by design: one surah download at a
time (`downloadingKey`), one update download at a time, prayer notifications
scheduled locally — concurrency bugs are designed out, not locked out.
Cache names are versioned; a corrupt or evicted entry is detected, dropped,
and re-fetched, and downloaded flags are re-derived from cache contents
rather than trusted.

## 5. Modular monolith
One vanilla HTML/CSS/JS codebase, one Capacitor shell, web and Android at
parity — modules, not services: `js/quran.js` (reading), `js/audio.js`
(recitation/download), `js/search.js`, `js/prayer.js`, `js/update-check.js`,
`js/model-loader.js` + tasmie modules (tilawa), `js/backup.js`. The
`prepare-www.mjs` allowlist is the shipping boundary: a file reaches users
only if it is listed there, which is what makes root docs (this file,
`SECURITY.md`) safe to push without a version change. No backend,
microservices, or sync layer until a proven need (e.g. multi-device) pays for
its cost, privacy review, and failure modes; a new feature lands as a module
behind the allowlist, not as a new system.

## Worst-day test plan (documented, not shipped)
Run on a real device against the next release candidate; do not add test code
to the APK bundle for these.
1. Duplicate update: tap «تحديث الآن» repeatedly / reopen during download →
   exactly one download, one install prompt, progress never resets silently.
2. Resume splice: start an update download on a weak connection, replace the
   release asset mid-download, resume → identity check rejects the splice,
   restarts cleanly, never offers a mixed-bytes APK for install.
3. Large search: common word with thousands of hits, query with full
   diacritics, and an over-long query → results stay responsive, highlights
   land on the original Uthmani text, no source text is mutated.
4. Corrupt cache: truncate a downloaded ayah and corrupt the cached update
   APK → both are detected and evicted, surah flag drops to partial, update
   re-downloads instead of looping on "problem while parsing the package".
5. Storage pressure: fill the audio cache toward its cap, then download
   another surah → cap is enforced during (not just before) the download and
   the failure message is clear Arabic, with existing downloads intact.
