(() => {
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
    speedIdx: 1
  };

  let elAudio = null;
  let bound = false;

  function ensureAudioEl() {
    if (!elAudio) elAudio = document.getElementById('quran-audio');
    if (elAudio && !bound) {
      bound = true;
      elAudio.addEventListener('ended', () => {
        if (state.repeat) {
          elAudio.currentTime = 0;
          elAudio.play().catch(onPlayErr);
        } else if (state.ayah < state.ayahCount) {
          play(state.surah, state.ayah + 1);
        } else {
          state.playing = false;
          renderBar();
        }
      });
      elAudio.addEventListener('play', () => {
        state.playing = true;
        renderBar();
      });
      elAudio.addEventListener('pause', () => {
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
    return `https://everyayah.com/data/${reciter}/${s3}${a3}.mp3`;
  }

  function highlightCurrent() {
    document.querySelectorAll('.playing').forEach(el => el.classList.remove('playing'));
    if (!state.active) return;
    const target = document.getElementById(`ayah-${state.surah}-${state.ayah}`);
    if (target) {
      target.classList.add('playing');
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  async function play(surahNum, ayahNum) {
    const audio = ensureAudioEl();
    if (!audio) return;
    const { S, sv } = window.NoorApp;
    S.rec = normalizeReciter(S.rec);

    const data = await window.NoorQuran.loadQuran();
    const s = data.surahs[Number(surahNum) - 1];
    if (!s) return;
    const aNum = Math.max(1, Math.min(s.ayahCount, Number(ayahNum) || 1));

    state.active = true;
    state.surah = s.number;
    state.ayah = aNum;
    state.ayahCount = s.ayahCount;
    state.surahName = s.name;

    S.last = `${s.number}-${aNum}`;
    sv();

    const url = buildUrl(S.rec, s.number, aNum);
    if (audio.src !== url) audio.src = url;
    audio.volume = S.vol ?? 1;
    audio.playbackRate = SPEEDS[state.speedIdx];

    renderBar();
    highlightCurrent();

    try {
      await audio.play();
      state.playing = true;
      renderBar();
    } catch {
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
    renderBar();
    window.NoorApp.toast(state.repeat ? 'تم تفعيل تكرار الآية الحالية' : 'تم إيقاف التكرار');
  }

  function cycleSpeed() {
    state.speedIdx = (state.speedIdx + 1) % SPEEDS.length;
    if (elAudio) elAudio.playbackRate = SPEEDS[state.speedIdx];
    renderBar();
  }

  function setReciter(rec) {
    const { S, sv } = window.NoorApp;
    S.rec = normalizeReciter(rec);
    sv();
    if (state.active) {
      play(state.surah, state.ayah);
    }
  }

  function stop() {
    const audio = ensureAudioEl();
    state.active = false;
    state.playing = false;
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
    const { S, N } = window.NoorApp;
    const rec = normalizeReciter(S.rec);
    const speed = SPEEDS[state.speedIdx];
    bar.classList.remove('hidden');
    bar.innerHTML = `
      <div class="row" style="gap:6px">
        <strong class="quran-text" translate="no" style="font-size:1rem;line-height:1.3;color:#f4d97a">${state.surahName}</strong>
        <span style="font-size:0.85rem">آية ${N(state.ayah)}/${N(state.ayahCount)}</span>
      </div>
      <div class="row" style="gap:6px">
        <button class="btn-mini" type="button" aria-label="الآية السابقة" onclick="NoorAudio.prevAyah()">⏮</button>
        <button class="btn-mini on" type="button" aria-label="${state.playing ? 'إيقاف مؤقت' : 'تشغيل'}" onclick="NoorAudio.togglePlay()">${state.playing ? '⏸' : '▶'}</button>
        <button class="btn-mini" type="button" aria-label="الآية التالية" onclick="NoorAudio.nextAyah()">⏭</button>
        <button class="btn-mini ${state.repeat ? 'on' : ''}" type="button" aria-label="تكرار الآية" aria-pressed="${state.repeat}" onclick="NoorAudio.toggleRepeat()">🔁</button>
        <button class="btn-mini" type="button" aria-label="سرعة التلاوة" onclick="NoorAudio.cycleSpeed()">${speed}x</button>
        <select aria-label="تغيير القارئ" onchange="NoorAudio.setReciter(this.value)">
          ${Object.entries(RECITERS).map(([k, v]) => `<option value="${k}" ${k === rec ? 'selected' : ''}>${v.name}</option>`).join('')}
        </select>
        <button class="btn-mini" type="button" aria-label="إغلاق المشغل" onclick="NoorAudio.stop()">✕</button>
      </div>
    `;
  }

  // Global keyboard shortcuts (Space = play/pause, Arrows = prev/next ayah in RTL)
  window.addEventListener('keydown', e => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (!document.getElementById('modal-root')?.classList.contains('hidden')) return;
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
    RECITERS,
    normalizeReciter,
    buildUrl,
    play,
    togglePlay,
    prevAyah,
    nextAyah,
    toggleRepeat,
    cycleSpeed,
    setReciter,
    stop,
    highlightCurrent
  };
})();
