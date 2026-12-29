(() => {
  'use strict';

  const STORAGE_KEYS = {
    settings: 'mushafi_settings_v1',
    bookmarks: 'mushafi_bookmarks_v1',
    lastRead: 'mushafi_last_read_v1',
    surahCachePrefix: 'mushafi_surah_v1_',
    tafsirCachePrefix: 'mushafi_tafsir_v1_'
  };

  const BISMILLAH_PREFIX = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ';

  const state = {
    surahs: window.MUSHAF_SURAHS || [],
    reciters: window.MUSHAF_RECITERS || [],
    currentSurahNum: 1,
    currentAyahs: [],
    currentTafsir: null,
    selectedAyah: null,
    filterType: 'all',
    filterQuery: '',
    sidebarTab: 'surahs',
    settings: {
      theme: 'light',
      fontSize: window.innerWidth >= 1200 ? 32 : window.innerWidth >= 768 ? 30 : 27,
      reciter: 'ar.alafasy',
      spread: false,
      showTafsir: false
    },
    bookmarks: [],
    lastRead: null,
    audio: new Audio(),
    audioSurahNum: null,
    audioAyahIndex: -1,
    isPlaying: false,
    deferredPrompt: null
  };

  const el = {
    html: document.documentElement,
    sidebar: document.getElementById('sidebar'),
    sidebarBackdrop: document.getElementById('sidebarBackdrop'),
    mainArea: document.getElementById('mainArea'),
    toggleSidebarBtn: document.getElementById('toggleSidebarBtn'),
    closeSidebarBtn: document.getElementById('closeSidebarBtn'),
    tabSurahs: document.getElementById('tabSurahs'),
    tabBookmarks: document.getElementById('tabBookmarks'),
    surahControls: document.getElementById('surahControls'),
    surahFilterInput: document.getElementById('surahFilterInput'),
    sidebarList: document.getElementById('sidebarList'),
    currentSurahPill: document.getElementById('currentSurahPill'),
    topSurahName: document.getElementById('topSurahName'),
    topSurahMeta: document.getElementById('topSurahMeta'),
    toggleSpreadBtn: document.getElementById('toggleSpreadBtn'),
    toggleTafsirBtn: document.getElementById('toggleTafsirBtn'),
    openSearchBtn: document.getElementById('openSearchBtn'),
    playSurahBtn: document.getElementById('playSurahBtn'),
    openSettingsBtn: document.getElementById('openSettingsBtn'),
    openInstallTopBtn: document.getElementById('openInstallTopBtn'),
    continueBanner: document.getElementById('continueBanner'),
    continueTarget: document.getElementById('continueTarget'),
    continueBtn: document.getElementById('continueBtn'),
    mushafStage: document.getElementById('mushafStage'),
    surahTitle: document.getElementById('surahTitle'),
    surahSubtitle: document.getElementById('surahSubtitle'),
    bismillah: document.getElementById('bismillah'),
    ayahsContainer: document.getElementById('ayahsContainer'),
    prevSurahBtn: document.getElementById('prevSurahBtn'),
    nextSurahBtn: document.getElementById('nextSurahBtn'),
    prevSurahLabel: document.getElementById('prevSurahLabel'),
    nextSurahLabel: document.getElementById('nextSurahLabel'),
    audioBar: document.getElementById('audioBar'),
    audioTitle: document.getElementById('audioTitle'),
    audioReciter: document.getElementById('audioReciter'),
    audioPrevBtn: document.getElementById('audioPrevBtn'),
    audioToggleBtn: document.getElementById('audioToggleBtn'),
    audioPlayIcon: document.getElementById('audioPlayIcon'),
    audioNextBtn: document.getElementById('audioNextBtn'),
    audioCloseBtn: document.getElementById('audioCloseBtn'),
    ayahModal: document.getElementById('ayahModal'),
    ayahModalTitle: document.getElementById('ayahModalTitle'),
    ayahModalPreview: document.getElementById('ayahModalPreview'),
    actionPlayAyah: document.getElementById('actionPlayAyah'),
    actionBookmarkAyah: document.getElementById('actionBookmarkAyah'),
    actionBookmarkLabel: document.getElementById('actionBookmarkLabel'),
    actionCopyAyah: document.getElementById('actionCopyAyah'),
    actionTafsirAyah: document.getElementById('actionTafsirAyah'),
    ayahModalTafsir: document.getElementById('ayahModalTafsir'),
    settingsModal: document.getElementById('settingsModal'),
    fontSizeRange: document.getElementById('fontSizeRange'),
    fontSizeValue: document.getElementById('fontSizeValue'),
    reciterSelect: document.getElementById('reciterSelect'),
    settingsSpreadBtn: document.getElementById('settingsSpreadBtn'),
    settingsTafsirBtn: document.getElementById('settingsTafsirBtn'),
    openInstallFromSettings: document.getElementById('openInstallFromSettings'),
    searchModal: document.getElementById('searchModal'),
    globalSearchInput: document.getElementById('globalSearchInput'),
    globalSearchBtn: document.getElementById('globalSearchBtn'),
    globalSearchResults: document.getElementById('globalSearchResults'),
    installModal: document.getElementById('installModal'),
    nativeInstallBtn: document.getElementById('nativeInstallBtn'),
    toast: document.getElementById('toast')
  };

  let toastTimer = null;

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2400);
  }

  function toArabicDigits(num) {
    return String(num).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
  }

  function safeReadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function safeWriteJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage full or restricted
    }
  }

  function getSurahMeta(num) {
    return state.surahs.find((s) => s.number === Number(num)) || state.surahs[0];
  }

  function getReciterName(id) {
    const r = state.reciters.find((item) => item.id === id);
    return r ? r.name : 'مشاري راشد العفاسي';
  }

  function loadPersistedState() {
    const savedSettings = safeReadJSON(STORAGE_KEYS.settings, null);
    if (savedSettings) {
      state.settings = { ...state.settings, ...savedSettings };
    }
    state.bookmarks = safeReadJSON(STORAGE_KEYS.bookmarks, []);
    state.lastRead = safeReadJSON(STORAGE_KEYS.lastRead, null);
  }

  function applySettings() {
    el.html.setAttribute('data-theme', state.settings.theme);
    el.html.style.setProperty('--ayah-size', `${state.settings.fontSize}px`);
    el.fontSizeRange.value = state.settings.fontSize;
    el.fontSizeValue.textContent = `${state.settings.fontSize}px`;
    el.reciterSelect.value = state.settings.reciter;

    el.mushafStage.classList.toggle('spread-mode', state.settings.spread);
    el.toggleSpreadBtn.classList.toggle('active', state.settings.spread);
    el.settingsSpreadBtn.classList.toggle('active', state.settings.spread);

    el.toggleTafsirBtn.classList.toggle('active', state.settings.showTafsir);
    el.settingsTafsirBtn.classList.toggle('active', state.settings.showTafsir);

    document.querySelectorAll('.theme-opt').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themeChoice === state.settings.theme);
    });

    safeWriteJSON(STORAGE_KEYS.settings, state.settings);
  }

  function populateReciters() {
    el.reciterSelect.innerHTML = state.reciters
      .map((r) => `<option value="${r.id}">${r.name}</option>`)
      .join('');
    el.reciterSelect.value = state.settings.reciter;
  }

  function openSidebar() {
    if (window.innerWidth >= 1200) {
      el.sidebar.classList.remove('collapsed');
      el.mainArea.classList.remove('expanded');
    } else {
      el.sidebar.classList.add('open');
      el.sidebarBackdrop.classList.add('open');
    }
  }

  function closeSidebar() {
    if (window.innerWidth >= 1200) {
      el.sidebar.classList.add('collapsed');
      el.mainArea.classList.add('expanded');
    } else {
      el.sidebar.classList.remove('open');
      el.sidebarBackdrop.classList.remove('open');
    }
  }

  function toggleSidebar() {
    if (window.innerWidth >= 1200) {
      const collapsed = el.sidebar.classList.toggle('collapsed');
      el.mainArea.classList.toggle('expanded', collapsed);
    } else {
      const isOpen = el.sidebar.classList.toggle('open');
      el.sidebarBackdrop.classList.toggle('open', isOpen);
    }
  }

  function openModal(modalEl) {
    modalEl.classList.add('open');
    modalEl.setAttribute('aria-hidden', 'false');
  }

  function closeModal(modalEl) {
    modalEl.classList.remove('open');
    modalEl.setAttribute('aria-hidden', 'true');
  }

  function renderSidebarList() {
    if (state.sidebarTab === 'bookmarks') {
      el.surahControls.style.display = 'none';
      if (!state.bookmarks.length) {
        el.sidebarList.innerHTML = `
          <div class="empty-state">
            لا توجد علامات مرجعية بعد.<br>
            اضغط على أي آية أثناء القراءة لحفظها هنا والرجوع إليها بسرعة.
          </div>
        `;
        return;
      }

      el.sidebarList.innerHTML = state.bookmarks
        .map(
          (bm, idx) => `
          <div class="bookmark-item">
            <button class="bookmark-main" data-jump-surah="${bm.surah}" data-jump-ayah="${bm.ayah}">
              <div class="bookmark-title">سورة ${bm.surahName} — آية ${toArabicDigits(bm.ayah)}</div>
              <div class="bookmark-snippet">${bm.text}</div>
            </button>
            <button class="icon-btn" data-remove-bm="${idx}" aria-label="حذف العلامة" title="حذف">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
          </div>
        `
        )
        .join('');
      return;
    }

    el.surahControls.style.display = 'flex';
    const q = state.filterQuery.trim().toLowerCase();
    const filtered = state.surahs.filter((s) => {
      if (state.filterType !== 'all' && s.revelationType !== state.filterType) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.includes(q) ||
        s.englishName.toLowerCase().includes(q) ||
        String(s.number) === q
      );
    });

    if (!filtered.length) {
      el.sidebarList.innerHTML = `<div class="empty-state">لم يتم العثور على سورة مطابقة للبحث.</div>`;
      return;
    }

    el.sidebarList.innerHTML = filtered
      .map(
        (s) => `
        <button class="surah-item ${s.number === state.currentSurahNum ? 'active' : ''}" data-surah-num="${s.number}">
          <span class="surah-num">${s.number}</span>
          <span class="surah-meta">
            <div class="surah-name-ar">سورة ${s.name}</div>
            <div class="surah-sub">
              <span>${s.revelationType}</span>
              <span>•</span>
              <span>${s.ayahCount} آية</span>
            </div>
          </span>
          <span class="surah-juz">جزء ${s.startJuz}</span>
        </button>
      `
      )
      .join('');
  }

  function updateContinueBanner() {
    if (
      state.lastRead &&
      (state.lastRead.surah !== state.currentSurahNum || state.lastRead.ayah > 1)
    ) {
      const meta = getSurahMeta(state.lastRead.surah);
      el.continueTarget.textContent = `سورة ${meta.name} — آية ${toArabicDigits(state.lastRead.ayah)}`;
      el.continueBanner.style.display = 'flex';
    } else {
      el.continueBanner.style.display = 'none';
    }
  }

  function saveLastRead(surah, ayah) {
    state.lastRead = { surah: Number(surah), ayah: Number(ayah), ts: Date.now() };
    safeWriteJSON(STORAGE_KEYS.lastRead, state.lastRead);
  }

  async function fetchSurahText(surahNum) {
    const cacheKey = STORAGE_KEYS.surahCachePrefix + surahNum;
    const cached = safeReadJSON(cacheKey, null);
    if (cached && Array.isArray(cached.ayahs) && cached.ayahs.length) {
      return cached;
    }

    try {
      const res = await fetch(`https://api.alquran.cloud/v1/surah/${surahNum}/quran-uthmani`);
      if (!res.ok) throw new Error('Network error');
      const json = await res.json();
      if (json && json.data && Array.isArray(json.data.ayahs)) {
        safeWriteJSON(cacheKey, json.data);
        return json.data;
      }
      throw new Error('Invalid payload');
    } catch (err) {
      if (Number(surahNum) === 1 && window.MUSHAF_FALLBACK_FATIHA) {
        return window.MUSHAF_FALLBACK_FATIHA;
      }
      throw err;
    }
  }

  async function fetchSurahTafsir(surahNum) {
    const cacheKey = STORAGE_KEYS.tafsirCachePrefix + surahNum;
    const cached = safeReadJSON(cacheKey, null);
    if (cached && Array.isArray(cached.ayahs)) return cached;

    const res = await fetch(`https://api.alquran.cloud/v1/surah/${surahNum}/ar.muyassar`);
    if (!res.ok) throw new Error('Tafsir network error');
    const json = await res.json();
    if (json && json.data && Array.isArray(json.data.ayahs)) {
      safeWriteJSON(cacheKey, json.data);
      return json.data;
    }
    throw new Error('Invalid tafsir payload');
  }

  function isBookmarked(surahNum, ayahNum) {
    return state.bookmarks.some(
      (b) => Number(b.surah) === Number(surahNum) && Number(b.ayah) === Number(ayahNum)
    );
  }

  function stripBismillahForDisplay(text, surahNum, ayahNumInSurah) {
    if (surahNum !== 1 && surahNum !== 9 && ayahNumInSurah === 1) {
      if (text.startsWith(BISMILLAH_PREFIX)) {
        return text.slice(BISMILLAH_PREFIX.length);
      }
      // Handle slight Unicode variations of Bismillah at start of Surah
      return text.replace(/^بِسْمِ\s+ٱللَّهِ\s+ٱلرَّحْمَٰنِ\s+ٱلرَّحِيمِ\s*/, '');
    }
    return text;
  }

  function renderAyahs() {
    const meta = getSurahMeta(state.currentSurahNum);
    const ayahs = state.currentAyahs;

    if (!ayahs.length) {
      el.ayahsContainer.innerHTML = `<div class="empty-state">تعذر تحميل السورة بدون اتصال. السور التي فتحتها سابقاً متاحة دائماً أوفلاين.</div>`;
      return;
    }

    el.bismillah.style.display = meta.number === 1 || meta.number === 9 ? 'none' : 'block';

    if (state.settings.showTafsir) {
      el.ayahsContainer.classList.add('tafsir-mode');
      el.ayahsContainer.innerHTML = ayahs
        .map((a, idx) => {
          const text = stripBismillahForDisplay(a.text, meta.number, a.numberInSurah);
          const tafsirText =
            state.currentTafsir && state.currentTafsir[idx]
              ? state.currentTafsir[idx].text
              : 'جاري تحميل التفسير الميسر...';
          const bmClass = isBookmarked(meta.number, a.numberInSurah) ? 'bookmarked' : '';
          const playingClass =
            state.audioSurahNum === meta.number && state.audioAyahIndex === idx ? 'playing' : '';

          return `
            <div class="ayah-block ayah-span ${bmClass} ${playingClass}" data-ayah-idx="${idx}" id="ayah-${a.numberInSurah}">
              <div class="ayah-block-text">${text} <span class="ayah-marker">${toArabicDigits(a.numberInSurah)}</span></div>
              <div class="ayah-tafsir">${tafsirText}</div>
            </div>
          `;
        })
        .join('');
    } else {
      el.ayahsContainer.classList.remove('tafsir-mode');
      el.ayahsContainer.innerHTML = ayahs
        .map((a, idx) => {
          const text = stripBismillahForDisplay(a.text, meta.number, a.numberInSurah);
          const bmClass = isBookmarked(meta.number, a.numberInSurah) ? 'bookmarked' : '';
          const playingClass =
            state.audioSurahNum === meta.number && state.audioAyahIndex === idx ? 'playing' : '';

          return `<span class="ayah-span ${bmClass} ${playingClass}" data-ayah-idx="${idx}" id="ayah-${a.numberInSurah}">${text}<span class="ayah-marker">${toArabicDigits(a.numberInSurah)}</span></span> `;
        })
        .join('');
    }
  }

  function updateHeaderAndNav(meta) {
    el.topSurahName.textContent = meta.name;
    el.topSurahMeta.textContent = `• الجزء ${meta.startJuz} • ${meta.ayahCount} آية`;
    el.surahTitle.textContent = `سورة ${meta.name}`;
    el.surahSubtitle.innerHTML = `
      <span>${meta.revelationType}</span>
      <span>•</span>
      <span>${meta.ayahCount} آية</span>
      <span>•</span>
      <span>الجزء ${meta.startJuz}</span>
    `;

    const prevMeta = meta.number > 1 ? getSurahMeta(meta.number - 1) : null;
    const nextMeta = meta.number < 114 ? getSurahMeta(meta.number + 1) : null;

    el.prevSurahBtn.disabled = !prevMeta;
    el.prevSurahLabel.textContent = prevMeta ? `سورة ${prevMeta.name}` : 'بداية المصحف';

    el.nextSurahBtn.disabled = !nextMeta;
    el.nextSurahLabel.textContent = nextMeta ? `سورة ${nextMeta.name}` : 'خاتمة المصحف';
  }

  async function loadSurah(surahNum, scrollToAyah = null) {
    const num = Math.min(114, Math.max(1, Number(surahNum)));
    state.currentSurahNum = num;
    state.currentTafsir = null;
    const meta = getSurahMeta(num);

    updateHeaderAndNav(meta);
    renderSidebarList();
    updateContinueBanner();

    el.ayahsContainer.innerHTML = `
      <div class="loading-wrap">
        <div class="spinner"></div>
        <span>جاري تحميل سورة ${meta.name}...</span>
      </div>
    `;

    try {
      const data = await fetchSurahText(num);
      state.currentAyahs = data.ayahs;
      renderAyahs();

      if (state.settings.showTafsir) {
        loadTafsirIfNeeded(num);
      }

      saveLastRead(num, scrollToAyah || 1);

      if (scrollToAyah) {
        setTimeout(() => {
          const target = document.getElementById(`ayah-${scrollToAyah}`);
          if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
            target.classList.add('selected');
            setTimeout(() => target.classList.remove('selected'), 1800);
          }
        }, 120);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch {
      state.currentAyahs = [];
      el.ayahsContainer.innerHTML = `
        <div class="empty-state">
          تعذر تحميل سورة ${meta.name}.<br>
          تأكد من اتصالك بالإنترنت لمرة واحدة حتى تُحفظ السورة تلقائياً للعمل أوفلاين.
        </div>
      `;
    }
  }

  async function loadTafsirIfNeeded(surahNum) {
    try {
      const data = await fetchSurahTafsir(surahNum);
      if (state.currentSurahNum === surahNum) {
        state.currentTafsir = data.ayahs;
        if (state.settings.showTafsir) renderAyahs();
      }
    } catch {
      showToast('التفسير الميسر يحتاج اتصالاً بالإنترنت أول مرة.');
    }
  }

  // Ayah Action Sheet
  function openAyahActions(idx) {
    const ayah = state.currentAyahs[idx];
    if (!ayah) return;
    const meta = getSurahMeta(state.currentSurahNum);
    state.selectedAyah = { ...ayah, idx, surah: meta.number, surahName: meta.name };

    el.ayahModalTitle.textContent = `سورة ${meta.name} — آية ${toArabicDigits(ayah.numberInSurah)}`;
    el.ayahModalPreview.textContent = stripBismillahForDisplay(
      ayah.text,
      meta.number,
      ayah.numberInSurah
    );
    el.actionBookmarkLabel.textContent = isBookmarked(meta.number, ayah.numberInSurah)
      ? 'إزالة العلامة المرجعية'
      : 'حفظ كعلامة مرجعية';
    el.ayahModalTafsir.style.display = 'none';
    el.ayahModalTafsir.textContent = '';

    saveLastRead(meta.number, ayah.numberInSurah);
    openModal(el.ayahModal);
  }

  // Audio Playback
  function playAyahAt(surahNum, ayahIdx) {
    if (surahNum !== state.currentSurahNum || !state.currentAyahs[ayahIdx]) return;
    const ayah = state.currentAyahs[ayahIdx];
    const meta = getSurahMeta(surahNum);

    state.audioSurahNum = surahNum;
    state.audioAyahIndex = ayahIdx;
    state.isPlaying = true;

    const url = `https://cdn.islamic.network/quran/audio/128/${state.settings.reciter}/${ayah.number}.mp3`;
    state.audio.src = url;
    state.audio.play().catch(() => {
      showToast('تعذر تشغيل التلاوة. تحقق من الاتصال بالإنترنت.');
      state.isPlaying = false;
      updateAudioUI();
    });

    el.audioTitle.textContent = `سورة ${meta.name} — آية ${toArabicDigits(ayah.numberInSurah)}`;
    el.audioReciter.textContent = getReciterName(state.settings.reciter);
    el.audioBar.classList.add('visible');
    updateAudioUI();
    highlightPlayingAyah();

    const targetEl = document.getElementById(`ayah-${ayah.numberInSurah}`);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function highlightPlayingAyah() {
    document.querySelectorAll('.ayah-span.playing').forEach((n) => n.classList.remove('playing'));
    if (state.audioSurahNum === state.currentSurahNum && state.audioAyahIndex >= 0) {
      const ayah = state.currentAyahs[state.audioAyahIndex];
      if (ayah) {
        const node = document.getElementById(`ayah-${ayah.numberInSurah}`);
        if (node) node.classList.add('playing');
      }
    }
  }

  function updateAudioUI() {
    el.audioPlayIcon.innerHTML = state.isPlaying
      ? '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>'
      : '<polygon points="6 4 20 12 6 20 6 4"/>';
  }

  function stopAudio() {
    state.audio.pause();
    state.isPlaying = false;
    state.audioAyahIndex = -1;
    el.audioBar.classList.remove('visible');
    highlightPlayingAyah();
    updateAudioUI();
  }

  state.audio.addEventListener('ended', () => {
    if (
      state.audioSurahNum === state.currentSurahNum &&
      state.audioAyahIndex + 1 < state.currentAyahs.length
    ) {
      playAyahAt(state.audioSurahNum, state.audioAyahIndex + 1);
    } else {
      state.isPlaying = false;
      updateAudioUI();
    }
  });

  // Global Search
  async function performGlobalSearch() {
    const query = el.globalSearchInput.value.trim();
    if (!query) return;

    const surahMatches = state.surahs.filter(
      (s) => s.name.includes(query) || s.englishName.toLowerCase().includes(query.toLowerCase())
    );

    el.globalSearchResults.innerHTML = `<div class="loading-wrap" style="padding:28px;"><div class="spinner"></div><span>جاري البحث...</span></div>`;

    let html = '';
    if (surahMatches.length) {
      html += surahMatches
        .slice(0, 5)
        .map(
          (s) => `
          <button class="search-hit" data-jump-surah="${s.number}" data-jump-ayah="1">
            <div class="search-hit-ref">سورة ${s.name} • ${s.revelationType}</div>
            <div style="font-size:0.86rem; color:var(--text-secondary);">فتح السورة (${s.ayahCount} آية)</div>
          </button>
        `
        )
        .join('');
    }

    try {
      const res = await fetch(
        `https://api.alquran.cloud/v1/search/${encodeURIComponent(query)}/all/ar`
      );
      const json = await res.json();
      const matches = json && json.data && Array.isArray(json.data.matches) ? json.data.matches : [];
      if (matches.length) {
        html += matches
          .slice(0, 15)
          .map(
            (m) => `
            <button class="search-hit" data-jump-surah="${m.surah.number}" data-jump-ayah="${m.numberInSurah}">
              <div class="search-hit-ref">سورة ${m.surah.name.replace('سُورَةُ ', '')} — آية ${toArabicDigits(m.numberInSurah)}</div>
              <div class="search-hit-text">${m.text}</div>
            </button>
          `
          )
          .join('');
      }
    } catch {
      if (!html) {
        html = `<div class="empty-state">البحث في نص الآيات يتطلب اتصالاً بالإنترنت.</div>`;
      }
    }

    el.globalSearchResults.innerHTML =
      html || `<div class="empty-state">لا توجد نتائج مطابقة لكلمة «${query}».</div>`;
  }

  // Event Wiring
  function bindEvents() {
    el.toggleSidebarBtn.addEventListener('click', toggleSidebar);
    el.currentSurahPill.addEventListener('click', openSidebar);
    el.closeSidebarBtn.addEventListener('click', closeSidebar);
    el.sidebarBackdrop.addEventListener('click', closeSidebar);

    el.tabSurahs.addEventListener('click', () => {
      state.sidebarTab = 'surahs';
      el.tabSurahs.classList.add('active');
      el.tabBookmarks.classList.remove('active');
      renderSidebarList();
    });

    el.tabBookmarks.addEventListener('click', () => {
      state.sidebarTab = 'bookmarks';
      el.tabBookmarks.classList.add('active');
      el.tabSurahs.classList.remove('active');
      renderSidebarList();
    });

    el.surahFilterInput.addEventListener('input', (e) => {
      state.filterQuery = e.target.value;
      renderSidebarList();
    });

    document.querySelectorAll('.pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.filterType = btn.dataset.filter;
        renderSidebarList();
      });
    });

    el.sidebarList.addEventListener('click', (e) => {
      const removeBtn = e.target.closest('[data-remove-bm]');
      if (removeBtn) {
        const idx = Number(removeBtn.dataset.removeBm);
        state.bookmarks.splice(idx, 1);
        safeWriteJSON(STORAGE_KEYS.bookmarks, state.bookmarks);
        renderSidebarList();
        renderAyahs();
        showToast('تم حذف العلامة المرجعية');
        return;
      }

      const jumpBtn = e.target.closest('[data-jump-surah]');
      if (jumpBtn) {
        loadSurah(Number(jumpBtn.dataset.jumpSurah), Number(jumpBtn.dataset.jumpAyah));
        if (window.innerWidth < 1200) closeSidebar();
        return;
      }

      const surahBtn = e.target.closest('[data-surah-num]');
      if (surahBtn) {
        loadSurah(Number(surahBtn.dataset.surahNum));
        if (window.innerWidth < 1200) closeSidebar();
      }
    });

    el.ayahsContainer.addEventListener('click', (e) => {
      const span = e.target.closest('[data-ayah-idx]');
      if (span) openAyahActions(Number(span.dataset.ayahIdx));
    });

    el.prevSurahBtn.addEventListener('click', () => {
      if (state.currentSurahNum > 1) loadSurah(state.currentSurahNum - 1);
    });

    el.nextSurahBtn.addEventListener('click', () => {
      if (state.currentSurahNum < 114) loadSurah(state.currentSurahNum + 1);
    });

    el.continueBtn.addEventListener('click', () => {
      if (state.lastRead) {
        loadSurah(state.lastRead.surah, state.lastRead.ayah);
      }
    });

    // Topbar toggles
    const toggleSpread = () => {
      state.settings.spread = !state.settings.spread;
      applySettings();
      showToast(state.settings.spread ? 'تم تفعيل عرض صفحتين' : 'تم العودة للعرض المتصل');
    };
    el.toggleSpreadBtn.addEventListener('click', toggleSpread);
    el.settingsSpreadBtn.addEventListener('click', toggleSpread);

    const toggleTafsir = () => {
      state.settings.showTafsir = !state.settings.showTafsir;
      applySettings();
      if (state.settings.showTafsir && !state.currentTafsir) {
        loadTafsirIfNeeded(state.currentSurahNum);
      }
      renderAyahs();
    };
    el.toggleTafsirBtn.addEventListener('click', toggleTafsir);
    el.settingsTafsirBtn.addEventListener('click', toggleTafsir);

    el.playSurahBtn.addEventListener('click', () => {
      if (state.currentAyahs.length) playAyahAt(state.currentSurahNum, 0);
    });

    el.openSearchBtn.addEventListener('click', () => {
      openModal(el.searchModal);
      setTimeout(() => el.globalSearchInput.focus(), 100);
    });

    el.openSettingsBtn.addEventListener('click', () => openModal(el.settingsModal));
    el.openInstallTopBtn.addEventListener('click', () => openModal(el.installModal));
    el.openInstallFromSettings.addEventListener('click', () => {
      closeModal(el.settingsModal);
      openModal(el.installModal);
    });

    // Audio controls
    el.audioToggleBtn.addEventListener('click', () => {
      if (state.isPlaying) {
        state.audio.pause();
        state.isPlaying = false;
      } else {
        state.audio.play().catch(() => {});
        state.isPlaying = true;
      }
      updateAudioUI();
    });

    el.audioPrevBtn.addEventListener('click', () => {
      if (state.audioAyahIndex > 0) playAyahAt(state.audioSurahNum, state.audioAyahIndex - 1);
    });

    el.audioNextBtn.addEventListener('click', () => {
      if (state.audioAyahIndex + 1 < state.currentAyahs.length) {
        playAyahAt(state.audioSurahNum, state.audioAyahIndex + 1);
      }
    });

    el.audioCloseBtn.addEventListener('click', stopAudio);

    // Ayah Modal Actions
    el.actionPlayAyah.addEventListener('click', () => {
      if (!state.selectedAyah) return;
      closeModal(el.ayahModal);
      playAyahAt(state.selectedAyah.surah, state.selectedAyah.idx);
    });

    el.actionBookmarkAyah.addEventListener('click', () => {
      if (!state.selectedAyah) return;
      const { surah, surahName, numberInSurah, text } = state.selectedAyah;
      const existingIdx = state.bookmarks.findIndex(
        (b) => Number(b.surah) === surah && Number(b.ayah) === numberInSurah
      );
      if (existingIdx >= 0) {
        state.bookmarks.splice(existingIdx, 1);
        showToast('تمت إزالة العلامة المرجعية');
      } else {
        state.bookmarks.unshift({
          surah,
          surahName,
          ayah: numberInSurah,
          text: stripBismillahForDisplay(text, surah, numberInSurah),
          ts: Date.now()
        });
        showToast('تم حفظ الآية في العلامات');
      }
      safeWriteJSON(STORAGE_KEYS.bookmarks, state.bookmarks);
      renderSidebarList();
      renderAyahs();
      closeModal(el.ayahModal);
    });

    el.actionCopyAyah.addEventListener('click', async () => {
      if (!state.selectedAyah) return;
      const { surah, surahName, numberInSurah, text } = state.selectedAyah;
      const formatted = `﴿${stripBismillahForDisplay(text, surah, numberInSurah)}﴾ [${surahName}: ${numberInSurah}]`;
      try {
        await navigator.clipboard.writeText(formatted);
        showToast('تم نسخ الآية');
      } catch {
        showToast('تعذر النسخ التلقائي');
      }
      closeModal(el.ayahModal);
    });

    el.actionTafsirAyah.addEventListener('click', async () => {
      if (!state.selectedAyah) return;
      el.ayahModalTafsir.style.display = 'block';
      el.ayahModalTafsir.textContent = 'جاري تحميل التفسير الميسر...';
      try {
        const data = await fetchSurahTafsir(state.selectedAyah.surah);
        const item = data.ayahs[state.selectedAyah.idx];
        el.ayahModalTafsir.textContent = item ? item.text : 'غير متوفر.';
      } catch {
        el.ayahModalTafsir.textContent = 'تعذر تحميل التفسير بدون إنترنت.';
      }
    });

    // Settings
    document.querySelectorAll('.theme-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.settings.theme = btn.dataset.themeChoice;
        applySettings();
      });
    });

    el.fontSizeRange.addEventListener('input', (e) => {
      state.settings.fontSize = Number(e.target.value);
      applySettings();
    });

    el.reciterSelect.addEventListener('change', (e) => {
      state.settings.reciter = e.target.value;
      applySettings();
      if (state.isPlaying && state.audioAyahIndex >= 0) {
        playAyahAt(state.audioSurahNum, state.audioAyahIndex);
      }
    });

    // Search Modal
    el.globalSearchBtn.addEventListener('click', performGlobalSearch);
    el.globalSearchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') performGlobalSearch();
    });

    el.globalSearchResults.addEventListener('click', (e) => {
      const hit = e.target.closest('[data-jump-surah]');
      if (!hit) return;
      closeModal(el.searchModal);
      loadSurah(Number(hit.dataset.jumpSurah), Number(hit.dataset.jumpAyah));
    });

    // Mobile Bottom Tab Bar
    document.querySelectorAll('[data-mobile-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.mobileTab;
        if (tab === 'read') {
          closeSidebar();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (tab === 'surahs') {
          state.sidebarTab = 'surahs';
          el.tabSurahs.classList.add('active');
          el.tabBookmarks.classList.remove('active');
          renderSidebarList();
          openSidebar();
        } else if (tab === 'bookmarks') {
          state.sidebarTab = 'bookmarks';
          el.tabBookmarks.classList.add('active');
          el.tabSurahs.classList.remove('active');
          renderSidebarList();
          openSidebar();
        } else if (tab === 'search') {
          openModal(el.searchModal);
          setTimeout(() => el.globalSearchInput.focus(), 100);
        } else if (tab === 'settings') {
          openModal(el.settingsModal);
        }
      });
    });

    // Modal closing
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeModal(document.getElementById(btn.dataset.closeModal));
      });
    });

    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeModal(overlay);
      });
    });

    // Desktop keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === '/') {
        e.preventDefault();
        openModal(el.searchModal);
        setTimeout(() => el.globalSearchInput.focus(), 80);
      } else if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.open').forEach(closeModal);
      } else if (e.key === 'ArrowLeft' && state.currentSurahNum < 114) {
        loadSurah(state.currentSurahNum + 1);
      } else if (e.key === 'ArrowRight' && state.currentSurahNum > 1) {
        loadSurah(state.currentSurahNum - 1);
      }
    });

    // PWA Install Prompt (Android/Desktop Chrome/Edge)
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      state.deferredPrompt = e;
      el.nativeInstallBtn.style.display = 'flex';
    });

    el.nativeInstallBtn.addEventListener('click', async () => {
      if (!state.deferredPrompt) return;
      state.deferredPrompt.prompt();
      await state.deferredPrompt.userChoice;
      state.deferredPrompt = null;
      el.nativeInstallBtn.style.display = 'none';
      closeModal(el.installModal);
    });
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function init() {
    loadPersistedState();
    populateReciters();
    applySettings();
    bindEvents();
    registerServiceWorker();

    const startSurah = state.lastRead ? state.lastRead.surah : 1;
    loadSurah(startSurah);
  }

  init();
})();
