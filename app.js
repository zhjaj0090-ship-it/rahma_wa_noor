/* =========================================
   رحمة ونور — ملف البرمجة التفاعلية (JS)
   المصحف الكامل (114 سورة) + تشغيل متسلسل آية بآية
   ========================================= */

const state = {
  surahs: [],
  currentSurahNumber: 1,
  currentSurahData: null,
  currentAyahIndex: 0,
  reciter: 'ar.alafasy',
  isPlaying: false,
  audioQueue: []
};

const fallbackFatihah = {
  number: 1,
  name: "سُورَةُ ٱلْفَاتِحَةِ",
  englishName: "Al-Faatiha",
  revelationType: "Meccan",
  numberOfAyahs: 7,
  ayahs: [
    { number: 1, numberInSurah: 1, text: "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ" },
    { number: 2, numberInSurah: 2, text: "ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ" },
    { number: 3, numberInSurah: 3, text: "ٱلرَّحْمَٰنِ ٱلرَّحِيمِ" },
    { number: 4, numberInSurah: 4, text: "مَٰلِكِ يَوْمِ ٱلدِّينِ" },
    { number: 5, numberInSurah: 5, text: "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ" },
    { number: 6, numberInSurah: 6, text: "ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ" },
    { number: 7, numberInSurah: 7, text: "صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ" }
  ]
};

const surahListEl = document.getElementById('surahList');
const surahSearchEl = document.getElementById('surahSearch');
const reciterSelectEl = document.getElementById('reciterSelect');
const ayahsContainerEl = document.getElementById('ayahsContainer');
const currentSurahNameEl = document.getElementById('currentSurahName');
const currentSurahDetailsEl = document.getElementById('currentSurahDetails');
const bismillahHeaderEl = document.getElementById('bismillahHeader');

const audioEl = document.getElementById('quranAudio');
const playPauseBtn = document.getElementById('playPauseBtn');
const prevAyahBtn = document.getElementById('prevAyahBtn');
const nextAyahBtn = document.getElementById('nextAyahBtn');
const playFullSurahBtn = document.getElementById('playFullSurahBtn');
const playerSurahTitleEl = document.getElementById('playerSurahTitle');
const playerAyahStatusEl = document.getElementById('playerAyahStatus');
const ayahCounterBadgeEl = document.getElementById('ayahCounterBadge');
const surahProgressFillEl = document.getElementById('surahProgressFill');

async function initSurahs() {
  try {
    const res = await fetch('https://api.alquran.cloud/v1/surah');
    const json = await res.json();
    if (json.code === 200) {
      state.surahs = json.data;
      renderSurahList(state.surahs);
    } else {
      throw new Error('API error');
    }
  } catch (err) {
    state.surahs = [fallbackFatihah];
    renderSurahList(state.surahs);
  }
  loadSurah(1, false);
}

function renderSurahList(list) {
  surahListEl.innerHTML = '';
  list.forEach(surah => {
    const div = document.createElement('div');
    div.className = `surah-item ${surah.number === state.currentSurahNumber ? 'active' : ''}`;
    div.dataset.number = surah.number;
    const typeAr = surah.revelationType === 'Meccan' ? 'مكية' : 'مدنية';
    div.innerHTML = `
      <div>
        <span class="surah-num">${surah.number}</span>
        <strong style="font-family: 'Amiri', serif; font-size: 1.2rem;">${surah.name}</strong>
      </div>
      <span class="surah-meta">${typeAr} • ${surah.numberOfAyahs} آية</span>
    `;
    div.addEventListener('click', () => loadSurah(surah.number, true));
    surahListEl.appendChild(div);
  });
}

surahSearchEl.addEventListener('input', (e) => {
  const q = e.target.value.trim();
  if (!q) {
    renderSurahList(state.surahs);
    return;
  }
  const normalize = (str) => str.replace(/[ً-ٰٟ]/g, '').replace(/ٱ/g, 'ا');
  const normQ = normalize(q);
  const filtered = state.surahs.filter(s =>
    normalize(s.name).includes(normQ) ||
    String(s.number) === q
  );
  renderSurahList(filtered);
});

async function loadSurah(surahNumber, autoPlay = false) {
  state.currentSurahNumber = surahNumber;
  state.currentAyahIndex = 0;
  pauseAudio();

  document.querySelectorAll('.surah-item').forEach(el => {
    el.classList.toggle('active', Number(el.dataset.number) === surahNumber);
  });

  ayahsContainerEl.innerHTML = '<div class="loading-spinner">جاري تحميل آيات السورة وتجهيز التلاوة المتسلسلة...</div>';

  try {
    const [textRes, audioRes] = await Promise.all([
      fetch(`https://api.alquran.cloud/v1/surah/${surahNumber}/quran-uthmani`),
      fetch(`https://api.alquran.cloud/v1/surah/${surahNumber}/${state.reciter}`)
    ]);

    const textJson = await textRes.json();
    const audioJson = await audioRes.json();

    if (textJson.code === 200 && audioJson.code === 200) {
      state.currentSurahData = textJson.data;
      state.audioQueue = audioJson.data.ayahs.map(a => a.audio);
      renderMushaf(state.currentSurahData);
      if (autoPlay) {
        playAyahAtIndex(0);
      }
    } else {
      throw new Error('Failed to fetch surah data');
    }
  } catch (error) {
    if (surahNumber === 1) {
      state.currentSurahData = fallbackFatihah;
      state.audioQueue = fallbackFatihah.ayahs.map(
        a => `https://cdn.islamic.network/quran/audio/128/${state.reciter}/${a.number}.mp3`
      );
      renderMushaf(fallbackFatihah);
      if (autoPlay) playAyahAtIndex(0);
    } else {
      ayahsContainerEl.innerHTML = '<div class="loading-spinner">تعذر تحميل السورة، يرجى التحقق من الاتصال بالإنترنت والمحاولة مرة أخرى.</div>';
    }
  }
}

function renderMushaf(surahData) {
  const typeAr = surahData.revelationType === 'Meccan' ? 'مكية' : 'مدنية';
  currentSurahNameEl.textContent = surahData.name;
  currentSurahDetailsEl.textContent = `${typeAr} • ${surahData.numberOfAyahs} آيات`;
  playerSurahTitleEl.textContent = surahData.name;

  if (surahData.number !== 1 && surahData.number !== 9) {
    bismillahHeaderEl.style.display = 'block';
  } else {
    bismillahHeaderEl.style.display = 'none';
  }

  ayahsContainerEl.innerHTML = '';
  surahData.ayahs.forEach((ayah, index) => {
    let displayText = ayah.text;
    if (surahData.number !== 1 && surahData.number !== 9 && ayah.numberInSurah === 1) {
      displayText = displayText.replace(/^بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s*/, '');
    }

    const span = document.createElement('span');
    span.className = 'ayah-span';
    span.id = `ayah-node-${index}`;
    span.innerHTML = `${displayText} <span class="ayah-end">﴿${ayah.numberInSurah}﴾</span> `;
    span.title = 'اضغط للاستماع من هذه الآية وإكمال السورة';
    span.addEventListener('click', () => playAyahAtIndex(index));
    ayahsContainerEl.appendChild(span);
  });

  updatePlayerUI(0, false);
}

function playAyahAtIndex(index) {
  if (!state.currentSurahData || index < 0 || index >= state.audioQueue.length) {
    return;
  }

  state.currentAyahIndex = index;
  const audioUrl = state.audioQueue[index];

  document.querySelectorAll('.ayah-span').forEach(el => el.classList.remove('playing'));
  const activeNode = document.getElementById(`ayah-node-${index}`);
  if (activeNode) {
    activeNode.classList.add('playing');
    activeNode.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  audioEl.src = audioUrl;
  audioEl.play().then(() => {
    state.isPlaying = true;
    updatePlayerUI(index, true);
  }).catch(err => {
    console.warn('Playback prevented or network issue:', err);
    state.isPlaying = false;
    updatePlayerUI(index, false);
  });
}

audioEl.addEventListener('ended', () => {
  const nextIndex = state.currentAyahIndex + 1;
  if (nextIndex < state.audioQueue.length) {
    playAyahAtIndex(nextIndex);
  } else {
    state.isPlaying = false;
    playPauseBtn.textContent = '▶';
    playerAyahStatusEl.textContent = `تمت تلاوة ${state.currentSurahData.name} كاملة بفضل الله`;
    surahProgressFillEl.style.width = '100%';
  }
});

function pauseAudio() {
  audioEl.pause();
  state.isPlaying = false;
  playPauseBtn.textContent = '▶';
  if (state.currentSurahData) {
    playerAyahStatusEl.textContent = `متوقف مؤقتاً عند الآية ${state.currentAyahIndex + 1}`;
  }
}

function updatePlayerUI(index, isPlaying) {
  const total = state.currentSurahData ? state.currentSurahData.numberOfAyahs : 7;
  const reciterName = reciterSelectEl.options[reciterSelectEl.selectedIndex].text;
  playPauseBtn.textContent = isPlaying ? '⏸' : '▶';
  ayahCounterBadgeEl.textContent = `آية ${index + 1} / ${total}`;
  surahProgressFillEl.style.width = `${((index + 1) / total) * 100}%`;
  playerAyahStatusEl.textContent = isPlaying
    ? `يتلو الآن: الآية ${index + 1} • بصوت ${reciterName}`
    : `الآية ${index + 1} من ${total} • ${reciterName}`;
}

playPauseBtn.addEventListener('click', () => {
  if (state.isPlaying) {
    pauseAudio();
  } else {
    if (audioEl.src && audioEl.paused && audioEl.currentTime > 0) {
      audioEl.play();
      state.isPlaying = true;
      updatePlayerUI(state.currentAyahIndex, true);
    } else {
      playAyahAtIndex(state.currentAyahIndex);
    }
  }
});

playFullSurahBtn.addEventListener('click', () => {
  playAyahAtIndex(0);
});

prevAyahBtn.addEventListener('click', () => {
  if (state.currentAyahIndex > 0) {
    playAyahAtIndex(state.currentAyahIndex - 1);
  }
});

nextAyahBtn.addEventListener('click', () => {
  if (state.currentSurahData && state.currentAyahIndex + 1 < state.audioQueue.length) {
    playAyahAtIndex(state.currentAyahIndex + 1);
  }
});

reciterSelectEl.addEventListener('change', async (e) => {
  state.reciter = e.target.value;
  const savedIndex = state.currentAyahIndex;
  const wasPlaying = state.isPlaying;

  try {
    const res = await fetch(`https://api.alquran.cloud/v1/surah/${state.currentSurahNumber}/${state.reciter}`);
    const json = await res.json();
    if (json.code === 200) {
      state.audioQueue = json.data.ayahs.map(a => a.audio);
      if (wasPlaying) {
        playAyahAtIndex(savedIndex);
      } else {
        updatePlayerUI(savedIndex, false);
      }
    }
  } catch (err) {
    if (state.currentSurahData) {
      state.audioQueue = state.currentSurahData.ayahs.map(
        a => `https://cdn.islamic.network/quran/audio/128/${state.reciter}/${a.number}.mp3`
      );
      if (wasPlaying) playAyahAtIndex(savedIndex);
    }
  }
});

function copyText(btn) {
  const text = btn.closest('.card').querySelector('.dua-text').innerText;
  navigator.clipboard.writeText(text).then(() => {
    const orig = btn.textContent;
    btn.textContent = '✓ تم النسخ';
    setTimeout(() => btn.textContent = orig, 1800);
  });
}

let tasbihTotal = Number(localStorage.getItem('rahma_tasbih_count') || 0);
const tasbihCountEl = document.getElementById('tasbihCount');
const activePhraseDisplayEl = document.getElementById('activePhraseDisplay');
tasbihCountEl.textContent = tasbihTotal;

document.querySelectorAll('.phrase-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.phrase-chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    activePhraseDisplayEl.textContent = chip.dataset.phrase;
  });
});

document.getElementById('tasbihIncrement').addEventListener('click', () => {
  tasbihTotal++;
  tasbihCountEl.textContent = tasbihTotal;
  localStorage.setItem('rahma_tasbih_count', tasbihTotal);
});

document.getElementById('tasbihReset').addEventListener('click', () => {
  tasbihTotal = 0;
  tasbihCountEl.textContent = 0;
  localStorage.setItem('rahma_tasbih_count', 0);
});

initSurahs();
