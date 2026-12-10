(function () {
  'use strict';

  const RECITERS = {
    'Alafasy_128kbps': { name: 'مشاري راشد العفاسي' },
    'Husary_128kbps': { name: 'محمود خليل الحصري' },
    'Minshawy_Murattal_128kbps': { name: 'محمد صديق المنشاوي' },
    'Abdul_Basit_Murattal_192kbps': { name: 'عبد الباسط عبد الصمد' },
    'Abdurrahmaan_As-Sudais_192kbps': { name: 'عبد الرحمن السديس' },
    'MaherAlMuaiqly128kbps': { name: 'ماهر المعيقلي' }
  };

  const LEGACY_MAP = {
    'ar.alafasy': 'Alafasy_128kbps',
    'ar.husary': 'Husary_128kbps',
    'ar.minshawi': 'Minshawy_Murattal_128kbps',
    'ar.abdulbasitmurattal': 'Abdul_Basit_Murattal_192kbps',
    'ar.abdurrahmaansudais': 'Abdurrahmaan_As-Sudais_192kbps',
    'ar.mahermuaiqly': 'MaherAlMuaiqly128kbps'
  };

  const SPEEDS = [0.75, 1, 1.25];

  const state = {
    active: false,
    playing: false,
    surah: 1,
    ayah: 1,
    ayahCount: 7,
    surahName: 'سُورَةُ ٱلْفَاتِحَةِ',
    repeat: false,
    speedIdx: 1,
    drawerOpen: false,
    rangeActive: false,
    rangeStart: 1,
    rangeEnd: 7,
    sleepSec: 0
  };

  let elAudio = null;
  let bound = false;
  let sleepInterval = null;

  function ensureAudioEl() {
    if (!elAudio) elAudio = document.getElementById('quran-audio');
    if (elAudio && !bound) {
      bound = true;
      elAudio.addEventListener('ended', function () {
        if (state.repeat) {
          elAudio.currentTime = 0;
          elAudio.play().catch(onPlayErr);
        } else if (state.rangeActive) {
          const rStart = Math.max(1, Math.min(state.ayahCount, state.rangeStart));
          const rEnd = Math.max(rStart, Math.min(state.ayahCount, state.rangeEnd));
          if (state.ayah >= rEnd || state.ayah < rStart) {
            play(state.surah, rStart);
          } else {
            play(state.surah, state.ayah + 1);
          }
        } else if (state.ayah < state.ayahCount) {
          play(state.surah, state.ayah + 1);
        } else {
          state.playing = false;
          renderBar();
        }
      });
      elAudio.addEventListener('play', function () {
        state.playing = true;
        renderBar();
      });
      elAudio.addEventListener('pause', function () {
        state.playing = false;
        renderBar();
      });
      elAudio.addEventListener('error', onPlayErr);
    }
    return elAudio;
  }

  function onPlayErr() {
    if (!state.active) return;
    state.playing = false;
    renderBar();
    window.NoorApp.toast('تعذّر تشغيل التلاوة — تأكد من الاتصال بالإنترنت للآيات التي لم تُحفظ بعد.');
  }

  function normalizeReciter(rec) {
    if (RECITERS[rec]) return rec;
    if (LEGACY_MAP[rec]) return LEGACY_MAP[rec];
    return 'Alafasy_128kbps';
  }

  function buildUrl(reciter, surah, ayah) {
    const s3 = String(surah).padStart(3, '0');
    const a3 = String(ayah).padStart(3, '0');
    return 'https://everyayah.com/data/' + reciter + '/' + s3 + a3 + '.mp3';
  }

  function highlightCurrent() {
    document.querySelectorAll('.playing').forEach(function (el) { el.classList.remove('playing'); });
    if (!state.active) return;
    const target = document.getElementById('ayah-' + state.surah + '-' + state.ayah);
    if (target) {
      target.classList.add('playing');
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  async function play(surahNum, ayahNum) {
    const audio = ensureAudioEl();
    if (!audio) return;
    const S = window.NoorApp.S;
    S.rec = normalizeReciter(S.rec);

    const data = await window.NoorQuran.loadQuran();
    const s = data.surahs[Number(surahNum) - 1];
    if (!s) return;
    const aNum = Math.max(1, Math.min(s.ayahCount, Number(ayahNum) || 1));

    const surahChanged = state.surah !== s.number;
    state.active = true;
    state.surah = s.number;
    state.ayah = aNum;
    state.ayahCount = s.ayahCount;
    state.surahName = s.name;
    if (surahChanged) {
      state.rangeStart = 1;
      state.rangeEnd = s.ayahCount;
      state.rangeActive = false;
    }

    S.last = s.number + '-' + aNum;
    window.NoorApp.sv();

    const url = buildUrl(S.rec, s.number, aNum);
    if (audio.src !== url) audio.src = url;
    audio.volume = S.vol !== undefined && S.vol !== null ? S.vol : 1;
    audio.playbackRate = SPEEDS[state.speedIdx];

    renderBar();
    highlightCurrent();

    try {
      await audio.play();
      state.playing = true;
      renderBar();
    } catch (e) {
      onPlayErr();
    }
  }

  function togglePlay() {
    const audio = ensureAudioEl();
    if (!audio || !state.active) return;
    if (audio.paused) {
      audio.play().catch(onPlayErr);
    } else {
      audio.pause();
    }
  }

  function prevAyah() {
    if (!state.active) return;
    if (state.ayah > 1) play(state.surah, state.ayah - 1);
  }

  function nextAyah() {
    if (!state.active) return;
    if (state.ayah < state.ayahCount) play(state.surah, state.ayah + 1);
  }

  function toggleRepeat() {
    state.repeat = !state.repeat;
    if (state.repeat) state.rangeActive = false;
    renderBar();
    window.NoorApp.toast(state.repeat ? 'تم تفعيل تكرار الآية الحالية' : 'تم إيقاف التكرار');
  }

  function cycleSpeed() {
    state.speedIdx = (state.speedIdx + 1) % SPEEDS.length;
    if (elAudio) elAudio.playbackRate = SPEEDS[state.speedIdx];
    renderBar();
  }

  function setReciter(rec) {
    const S = window.NoorApp.S;
    S.rec = normalizeReciter(rec);
    window.NoorApp.sv();
    if (state.active) {
      play(state.surah, state.ayah);
    }
  }

  function toggleDrawer() {
    state.drawerOpen = !state.drawerOpen;
    renderBar();
  }

  function setSleepTimer(minutes) {
    if (sleepInterval) {
      clearInterval(sleepInterval);
      sleepInterval = null;
    }
    const mins = Number(minutes) || 0;
    state.sleepSec = mins * 60;
    if (mins > 0) {
      sleepInterval = setInterval(function () {
        if (state.sleepSec <= 1) {
          clearInterval(sleepInterval);
          sleepInterval = null;
          state.sleepSec = 0;
          if (elAudio && !elAudio.paused) elAudio.pause();
          window.NoorApp.toast('توقفت التلاوة بانتهاء مؤقت النوم');
          renderBar();
          return;
        }
        state.sleepSec--;
        const badge = document.getElementById('sleep-rem');
        if (badge) badge.textContent = formatSleepRem();
      }, 1000);
      window.NoorApp.toast('تم ضبط مؤقت النوم على ' + window.NoorApp.N(mins) + ' دقيقة');
    } else {
      window.NoorApp.toast('تم إلغاء مؤقت النوم');
    }
    renderBar();
  }

  function formatSleepRem() {
    const m = Math.floor(state.sleepSec / 60);
    const s = state.sleepSec % 60;
    return window.NoorApp.N(String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'));
  }

  function toggleRangeLoop() {
    const startEl = document.getElementById('hifz-start');
    const endEl = document.getElementById('hifz-end');
    const a1 = Math.max(1, Math.min(state.ayahCount, Number(startEl ? startEl.value : state.rangeStart) || 1));
    const a2 = Math.max(a1, Math.min(state.ayahCount, Number(endEl ? endEl.value : state.rangeEnd) || state.ayahCount));
    state.rangeStart = a1;
    state.rangeEnd = a2;
    state.rangeActive = !state.rangeActive;
    if (state.rangeActive) {
      state.repeat = false;
      window.NoorApp.toast('تكرار الحفظ من الآية ' + window.NoorApp.N(a1) + ' إلى ' + window.NoorApp.N(a2));
      if (state.ayah < a1 || state.ayah > a2) {
        play(state.surah, a1);
        return;
      }
    } else {
      window.NoorApp.toast('تم إيقاف تكرار الحفظ');
    }
    renderBar();
  }

  function stop() {
    const audio = ensureAudioEl();
    state.active = false;
    state.playing = false;
    state.drawerOpen = false;
    state.rangeActive = false;
    if (sleepInterval) {
      clearInterval(sleepInterval);
      sleepInterval = null;
    }
    state.sleepSec = 0;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    highlightCurrent();
    renderBar();
  }

  function renderBar() {
    const bar = document.getElementById('audio-bar');
    if (!bar) return;
    if (!state.active) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      return;
    }
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    const ic = window.NoorApp.icon;
    const rec = normalizeReciter(S.rec);
    const speed = SPEEDS[state.speedIdx];
    bar.classList.remove('hidden');

    const extraHtml = state.drawerOpen
      ? '<div class="audio-extra">' +
          '<div class="row">' +
            '<span style="font-size:0.88rem">' + ic('repeat', 16) + ' تكرار للحفظ: من آية ' +
              '<input id="hifz-start" type="number" min="1" max="' + state.ayahCount + '" value="' + state.rangeStart + '" aria-label="من آية" style="width:72px"> ' +
              'إلى آية <input id="hifz-end" type="number" min="1" max="' + state.ayahCount + '" value="' + state.rangeEnd + '" aria-label="إلى آية" style="width:72px">' +
            '</span>' +
            '<button class="btn-mini ' + (state.rangeActive ? 'on' : '') + '" type="button" onclick="NoorAudio.toggleRangeLoop()">' + (state.rangeActive ? 'إيقاف التكرار' : 'تفعيل التكرار') + '</button>' +
          '</div>' +
          '<div class="row">' +
            '<span style="font-size:0.88rem">' + ic('timer', 16) + ' مؤقت النوم: ' + (state.sleepSec > 0 ? '<b id="sleep-rem">' + formatSleepRem() + '</b>' : 'موقوف') + '</span>' +
            '<div class="actions-row" style="margin-top:0">' +
              '<button class="btn-mini" type="button" onclick="NoorAudio.setSleepTimer(15)">١٥ د</button>' +
              '<button class="btn-mini" type="button" onclick="NoorAudio.setSleepTimer(30)">٣٠ د</button>' +
              '<button class="btn-mini" type="button" onclick="NoorAudio.setSleepTimer(60)">٦٠ د</button>' +
              '<button class="btn-mini" type="button" onclick="NoorAudio.setSleepTimer(0)">إيقاف</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      : '';

    bar.innerHTML =
      '<div class="audio-main">' +
        '<div class="row" style="gap:6px">' +
          '<strong class="quran-text" translate="no" style="font-size:1rem;line-height:1.3;color:#f4d97a">' + state.surahName + '</strong>' +
          '<span style="font-size:0.86rem">آية ' + N(state.ayah) + '/' + N(state.ayahCount) + '</span>' +
          (state.sleepSec > 0 && !state.drawerOpen ? '<span id="sleep-rem" class="badge">' + formatSleepRem() + '</span>' : '') +
        '</div>' +
        '<div class="row" style="gap:6px">' +
          '<button class="btn-mini" type="button" aria-label="الآية السابقة" onclick="NoorAudio.prevAyah()">' + ic('skipPrev', 18) + '</button>' +
          '<button class="btn-mini on" type="button" aria-label="' + (state.playing ? 'إيقاف مؤقت' : 'تشغيل') + '" onclick="NoorAudio.togglePlay()">' + (state.playing ? ic('pause', 18) : ic('play', 18)) + '</button>' +
          '<button class="btn-mini" type="button" aria-label="الآية التالية" onclick="NoorAudio.nextAyah()">' + ic('skipNext', 18) + '</button>' +
          '<button class="btn-mini ' + (state.repeat ? 'on' : '') + '" type="button" aria-label="تكرار الآية" aria-pressed="' + state.repeat + '" onclick="NoorAudio.toggleRepeat()">' + ic('repeat', 17) + ' <span>تكرار</span></button>' +
          '<button class="btn-mini" type="button" aria-label="سرعة التلاوة" onclick="NoorAudio.cycleSpeed()">' + speed + 'x</button>' +
          '<button class="btn-mini ' + (state.drawerOpen || state.rangeActive || state.sleepSec > 0 ? 'on' : '') + '" type="button" onclick="NoorAudio.toggleDrawer()">' + ic('timer', 17) + ' <span>الحفظ والمؤقت</span></button>' +
          '<select aria-label="تغيير القارئ" style="max-width:155px" onchange="NoorAudio.setReciter(this.value)">' +
            Object.entries(RECITERS).map(function (kv) {
              return '<option value="' + kv[0] + '" ' + (kv[0] === rec ? 'selected' : '') + '>' + kv[1].name + '</option>';
            }).join('') +
          '</select>' +
          '<button class="btn-mini" type="button" aria-label="إغلاق المشغل" onclick="NoorAudio.stop()">' + ic('close', 18) + '</button>' +
        '</div>' +
      '</div>' +
      extraHtml;
  }

  window.addEventListener('keydown', function (e) {
    const active = document.activeElement;
    const tag = active ? active.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const modal = document.getElementById('modal-root');
    if (modal && !modal.classList.contains('hidden')) return;
    if (!state.active) return;

    if (e.code === 'Space') {
      e.preventDefault();
      togglePlay();
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      nextAyah();
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      prevAyah();
    }
  });

  window.NoorAudio = {
    RECITERS: RECITERS,
    normalizeReciter: normalizeReciter,
    buildUrl: buildUrl,
    play: play,
    togglePlay: togglePlay,
    prevAyah: prevAyah,
    nextAyah: nextAyah,
    toggleRepeat: toggleRepeat,
    cycleSpeed: cycleSpeed,
    setReciter: setReciter,
    toggleDrawer: toggleDrawer,
    setSleepTimer: setSleepTimer,
    toggleRangeLoop: toggleRangeLoop,
    stop: stop,
    highlightCurrent: highlightCurrent
  };
})();
