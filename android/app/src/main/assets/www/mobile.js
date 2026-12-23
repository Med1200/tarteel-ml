/* ==========================================================================
   Tarteel ML Android v1.2.0 — Exact Full-Screen Printed Madani Paper Mushaf
   604 Pages • Zero Vertical Scroll Auto-Fit Typography • Illuminated Frame
   Native Android SpeechRecognizer + Hifz Ink Reveal + Mistake Haptics
   ========================================================================== */

(() => {
  'use strict';

  const SURAHS = window.TARTEEL_SURAHS || [];
  const META = window.MUSHAF_META || { pages: [], juz: [], hizbQuarters: [], sajdas: [] };
  const STORAGE_KEY = 'tarteel_android_madani_v3';

  const JUZ_NAMES_AR = [
    '', 'الجزء الأول', 'الجزء الثاني', 'الجزء الثالث', 'الجزء الرابع', 'الجزء الخامس',
    'الجزء السادس', 'الجزء السابع', 'الجزء الثامن', 'الجزء التاسع', 'الجزء العاشر',
    'الجزء الحادي عشر', 'الجزء الثاني عشر', 'الجزء الثالث عشر', 'الجزء الرابع عشر', 'الجزء الخامس عشر',
    'الجزء السادس عشر', 'الجزء السابع عشر', 'الجزء الثامن عشر', 'الجزء التاسع عشر', 'الجزء العشرون',
    'الجزء الحادي والعشرون', 'الجزء الثاني والعشرون', 'الجزء الثالث والعشرون', 'الجزء الرابع والعشرون', 'الجزء الخامس والعشرون',
    'الجزء السادس والعشرون', 'الجزء السابع والعشرون', 'الجزء الثامن والعشرون', 'الجزء التاسع والعشرون', 'الجزء الثلاثون',
  ];

  const defaultPrefs = {
    theme: 'madani',
    lang: 'ar',
    autoFit: true,
    locale: 'ar-SA',
    vibrateMistake: true,
    autoAdvance: true,
    keepAwake: true,
    dailyGoal: 20,
    lastPage: 1,
    lastSurah: 1,
    lastAyah: 1,
    bookmarkedPages: [1, 2, 3, 293, 604],
    stats: {
      todayDate: new Date().toISOString().slice(0, 10),
      todayAyahs: 0,
      totalRecited: 0,
      streak: 0,
      scoreSum: 0,
      scoreCount: 0,
      mistakes: [],
    },
  };

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(defaultPrefs));
      const parsed = JSON.parse(raw);
      const merged = Object.assign({}, defaultPrefs, parsed);
      merged.stats = Object.assign({}, defaultPrefs.stats, parsed.stats || {});
      const today = new Date().toISOString().slice(0, 10);
      if (merged.stats.todayDate !== today) {
        if (merged.stats.todayAyahs > 0) {
          const prev = new Date(merged.stats.todayDate);
          const diffDays = Math.round((new Date(today) - prev) / 86400000);
          if (diffDays > 1) merged.stats.streak = 0;
        }
        merged.stats.todayDate = today;
        merged.stats.todayAyahs = 0;
      }
      return merged;
    } catch (_) {
      return JSON.parse(JSON.stringify(defaultPrefs));
    }
  }

  const prefs = loadPrefs();

  const app = {
    quran: null,
    flatAyahs: [],
    ayahKeyToIdx: new Map(),
    pagesList: [],
    surahStartPage: {},
    juzStartPage: {},
    wordIndex: new Map(),
    activeScreen: 'mushaf',
    currentPage: prefs.lastPage || 1,
    currentSurah: prefs.lastSurah || 1,
    currentAyah: prefs.lastAyah || 1,
    hifzMode: false,
    voiceSearchMode: false,
    fullscreenMode: false,
    isListening: false,
    indexFilter: 'all',
    webRecognition: null,
    lastMistakeSig: '',
    completedAyahsSession: new Set(),
    lastEval: null,
  };

  const I18N = {
    ar: {
      loadingQuran: 'جارٍ تحميل المصحف الشريف...',
      dockHint: 'اضغط المايكروفون أو اسحب لتقليب الصفحات',
      dockListening: 'جارٍ الاستماع لتلاوتك...',
      dockVoiceSearch: 'اتلُ أي آية لاكتشافها والانتقال لصفحتها...',
      surahsTitle: 'فهرس المصحف',
      continueReading: 'متابعة آخر صفحة',
      filterAll: 'السور (114)',
      filterJuz: 'الأجزاء (30)',
      filterBookmarked: 'العلامات',
      filterMeccan: 'مكية',
      filterMedinan: 'مدنية',
      progressTitle: 'الإنجاز ومراجعة الأخطاء',
      dailyGoalTitle: 'ورد التلاوة اليومي',
      goalKeepGoing: 'ابدأ تلاوة آياتك اليومية لتحقيق هدفك.',
      goalReached: 'أحسنت! أتممت وردك اليومي بنجاح.',
      streakDays: 'أيام متتالية',
      avgAccuracy: 'متوسط الدقة',
      totalRecited: 'آية مقروءة',
      mlMetricsTitle: 'تحليل آخر تلاوة (Tarteel-ML)',
      mistakesTitle: 'سجل الأخطاء للمراجعة',
      clearAll: 'مسح الكل',
      noMistakes: 'لا توجد أخطاء مسجلة بعد — أحسنت! عند حدوث خطأ أثناء التسميع سيظهر هنا لتراجعه.',
      settingsTitle: 'الإعدادات',
      appearanceGroup: 'تصميم صفحة المصحف',
      themeMadani: 'مصحف أزرق',
      themeWarm: 'ورق كريمي',
      themeDark: 'ليلي هادئ',
      autoFitLabel: 'ضبط تلقائي لملء الشاشة دون تمدد',
      autoFitSub: 'يضبط حجم الخط تلقائياً لملء إطار الصفحة بالكامل',
      aiReciteGroup: 'التعرف الصوتي والتسميع',
      dialectLabel: 'محرك التعرف الصوتي',
      vibrateMistakeLabel: 'اهتزاز التنبيه عند الخطأ',
      vibrateMistakeSub: 'تنبيه لمسي فوري عند وجود خطأ في التلاوة',
      autoAdvanceLabel: 'الانتقال وتقليب الصفحة تلقائياً',
      autoAdvanceSub: 'يتقدم للآية والصفحة التالية فور إتمام القراءة',
      keepAwakeLabel: 'إبقاء الشاشة مضاءة أثناء التلاوة',
      keepAwakeSub: 'يمنع انطفاء الشاشة أثناء القراءة والمراجعة',
      dailyGoalSetting: 'هدف الورد اليومي',
      generalGroup: 'عام',
      languageLabel: 'لغة الواجهة',
      resetStatsLabel: 'إعادة ضبط الإحصائيات',
      resetBtn: 'إعادة ضبط',
      aboutDesc: 'مصحف المدينة المنورة المطبوع (604 صفحة تملأ الشاشة بالكامل دون تمدد) مع التعرف الصوتي ووضع الحفظ.',
      navMushaf: 'المصحف',
      navSurahs: 'الفهرس',
      navProgress: 'الإحصائيات',
      navSettings: 'الإعدادات',
      jumpSheetTitle: 'الانتقال إلى صفحة المصحف (1 – 604)',
      goToPage: 'انتقال',
      quickJuzJump: 'انتقال سريع للأجزاء (1 – 30):',
      voiceResultsTitle: 'الآيات المطابقة لصوتك',
      manualSheetTitle: 'اختبار التسميع أو البحث بالنص',
      manualSheetHint: 'أدخل ما تتلوه لتجربة التتبع الفوري أو اكتشاف الآية بدون استخدام المايكروفون:',
      applyRecite: 'تحقق الآن',
      discoverByText: 'اكتشف الآية',
      hifzBanner: 'وضع الحفظ — اتلُ لتظهر الكلمات بحبر المصحف أو انقر الآية لكشفها',
      voiceSearchBanner: 'البحث الصوتي — اتلُ أي آية للانتقال إلى صفحتها',
      retryNow: 'أعد التسميع',
      meccan: 'مكية',
      medinan: 'مدنية',
      ayahsWord: 'آية',
      pageShort: 'ص',
      pageWord: 'صفحة',
    },
    en: {
      loadingQuran: 'Loading Madani Mushaf...',
      dockHint: 'Tap mic to recite or swipe to flip pages',
      dockListening: 'Listening to your recitation...',
      dockVoiceSearch: 'Recite any verse to open its Mushaf page...',
      surahsTitle: 'Mushaf Index',
      continueReading: 'Continue Last Page',
      filterAll: 'Surahs (114)',
      filterJuz: 'Juz (30)',
      filterBookmarked: 'Bookmarks',
      filterMeccan: 'Meccan',
      filterMedinan: 'Medinan',
      progressTitle: 'Progress & Mistakes',
      dailyGoalTitle: 'Daily Recitation Goal',
      goalKeepGoing: 'Recite ayahs today to hit your daily target.',
      goalReached: 'Great job! You completed your daily goal.',
      streakDays: 'Day Streak',
      avgAccuracy: 'Avg Accuracy',
      totalRecited: 'Ayahs Read',
      mlMetricsTitle: 'Last Recitation (Tarteel-ML)',
      mistakesTitle: 'Mistakes Review',
      clearAll: 'Clear All',
      noMistakes: 'No mistakes logged yet. Any recitation errors will appear here for review.',
      settingsTitle: 'Settings',
      appearanceGroup: 'Mushaf Page Style',
      themeMadani: 'Madani Blue',
      themeWarm: 'Cream Paper',
      themeDark: 'Night Mode',
      autoFitLabel: 'Auto-Fit Page to Screen (Zero Scroll)',
      autoFitSub: 'Fits all lines cleanly inside the frame without scrolling',
      aiReciteGroup: 'Voice Recognition & Hifz',
      dialectLabel: 'Speech Recognition Locale',
      vibrateMistakeLabel: 'Mistake Vibration Alert',
      vibrateMistakeSub: 'Haptic feedback when a mistake is detected',
      autoAdvanceLabel: 'Auto-Advance & Auto-Flip Page',
      autoAdvanceSub: 'Moves to next ayah and flips page automatically',
      keepAwakeLabel: 'Keep Screen Awake',
      keepAwakeSub: 'Prevent screen sleep while reciting',
      dailyGoalSetting: 'Daily Goal',
      generalGroup: 'General',
      languageLabel: 'Interface Language',
      resetStatsLabel: 'Reset Statistics',
      resetBtn: 'Reset',
      aboutDesc: '604-page printed Madani Mushaf auto-fitted to full screen without scrolling.',
      navMushaf: 'Mushaf',
      navSurahs: 'Index',
      navProgress: 'Progress',
      navSettings: 'Settings',
      jumpSheetTitle: 'Jump to Mushaf Page (1 – 604)',
      goToPage: 'Go',
      quickJuzJump: 'Quick Juz Jump (1 – 30):',
      voiceResultsTitle: 'Matching Verses',
      manualSheetTitle: 'Silent Recitation / Text Check',
      manualSheetHint: 'Type recited Arabic text to test live tracking or find its Mushaf page:',
      applyRecite: 'Verify Ayah',
      discoverByText: 'Find Page',
      hifzBanner: 'Hifz Mode — recite to reveal words on the page, or tap to peek',
      voiceSearchBanner: 'Voice Search — recite any verse to jump to its Mushaf page',
      retryNow: 'Retry in Hifz',
      meccan: 'Meccan',
      medinan: 'Medinan',
      ayahsWord: 'Ayahs',
      pageShort: 'p.',
      pageWord: 'Page',
    },
  };

  const $ = (id) => document.getElementById(id);
  const hasNative = () => typeof window.AndroidTarteel !== 'undefined';

  function savePrefs() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)); } catch (_) {}
  }

  function t(key) {
    return (I18N[prefs.lang] && I18N[prefs.lang][key]) || I18N.ar[key] || key;
  }

  function arNum(n, forceArabic = false) {
    if (!forceArabic && prefs.lang === 'en') return String(n);
    return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  let toastTimer = null;
  function toast(msg) {
    const el = $('mobileToast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2100);
  }

  function getSurahMeta(num) {
    return SURAHS.find((s) => s.num === Number(num)) || SURAHS[0];
  }

  // =========================================================================
  // Arabic Normalization, Levenshtein & 604-Page Index Builder
  // =========================================================================
  const DIACRITICS_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
  const NON_AR_RE = /[^\u0621-\u064A\s]/g;

  function normAr(text) {
    if (!text) return '';
    return String(text)
      .replace(DIACRITICS_RE, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(NON_AR_RE, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = new Uint32Array(n + 1);
    let curr = new Uint32Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      curr[0] = i;
      const ai = a[i - 1];
      for (let j = 1; j <= n; j++) {
        const cost = ai === b[j - 1] ? 0 : 1;
        const del = prev[j] + 1;
        const ins = curr[j - 1] + 1;
        const sub = prev[j - 1] + cost;
        curr[j] = del < ins ? (del < sub ? del : sub) : (ins < sub ? ins : sub);
      }
      const tmp = prev;
      prev = curr;
      curr = tmp;
    }
    return prev[n];
  }

  function wordsClose(w1, w2) {
    if (w1 === w2) return true;
    const maxL = Math.max(w1.length, w2.length);
    if (maxL <= 2) return w1 === w2;
    const dist = levenshtein(w1, w2);
    return dist <= (maxL >= 6 ? 2 : 1) && (maxL - dist) / maxL >= 0.72;
  }

  function compareSA(s1, a1, s2, a2) {
    return s1 !== s2 ? s1 - s2 : a1 - a2;
  }

  function buildMushafIndex() {
    app.flatAyahs = [];
    app.ayahKeyToIdx.clear();
    app.wordIndex.clear();
    app.pagesList = Array.from({ length: 605 }, () => []);
    app.surahStartPage = {};
    app.juzStartPage = {};

    const pageStarts = META.pages;
    const juzStarts = META.juz;
    const hizbMap = new Map();
    META.hizbQuarters.forEach(([s, a], idx) => hizbMap.set(`${s}:${a}`, idx + 1));
    const sajdaSet = new Set(META.sajdas.map(([s, a]) => `${s}:${a}`));

    let pPtr = 0;
    let jPtr = 0;

    for (const s of SURAHS) {
      const sObj = app.quran[String(s.num)];
      if (!sObj) continue;
      for (let a = 1; a <= s.ayahs; a++) {
        const entry = sObj[String(a)];
        if (!entry) continue;

        while (pPtr + 1 < pageStarts.length && compareSA(s.num, a, pageStarts[pPtr + 1][0], pageStarts[pPtr + 1][1]) >= 0) {
          pPtr++;
        }
        while (jPtr + 1 < juzStarts.length && compareSA(s.num, a, juzStarts[jPtr + 1][0], juzStarts[jPtr + 1][1]) >= 0) {
          jPtr++;
        }

        const pageNum = pPtr + 1;
        const juzNum = jPtr + 1;
        const key = `${s.num}:${a}`;
        const norm = normAr(entry.t);
        const words = norm ? norm.split(' ') : [];
        const idx = app.flatAyahs.length;

        if (!app.surahStartPage[s.num]) app.surahStartPage[s.num] = pageNum;
        if (!app.juzStartPage[juzNum]) app.juzStartPage[juzNum] = pageNum;

        const rec = {
          idx, surah: s.num, ayah: a, page: pageNum, juz: juzNum,
          hizbQ: hizbMap.get(key) || 0,
          isSajda: sajdaSet.has(key),
          surahAr: s.ar, surahEn: s.en,
          d: entry.d, t: entry.t, norm, words,
        };

        app.flatAyahs.push(rec);
        app.ayahKeyToIdx.set(key, idx);
        app.pagesList[pageNum].push(idx);

        const uniq = new Set(words);
        for (const w of uniq) {
          if (w.length < 2) continue;
          let list = app.wordIndex.get(w);
          if (!list) { list = []; app.wordIndex.set(w, list); }
          list.push(idx);
        }
      }
    }
  }

  function searchAyahsByVoice(rawQuery, limit = 5) {
    const qNorm = normAr(rawQuery);
    if (qNorm.length < 3 || !app.flatAyahs.length) return [];
    const qWords = qNorm.split(' ').filter(Boolean);
    const hits = new Map();

    for (const qw of qWords) {
      if (qw.length < 2) continue;
      const list = app.wordIndex.get(qw);
      if (!list) continue;
      const wgt = list.length > 400 ? 0.6 : 1.5;
      for (let i = 0; i < list.length; i++) {
        hits.set(list[i], (hits.get(list[i]) || 0) + wgt);
      }
    }

    const candidates = Array.from(hits.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 120)
      .map(([idx]) => idx);

    const scored = [];
    for (const idx of candidates) {
      const item = app.flatAyahs[idx];
      let charSim;
      if (item.norm.includes(qNorm)) {
        charSim = 0.85 + 0.15 * (qNorm.length / item.norm.length);
      } else {
        const maxL = Math.max(item.norm.length, qNorm.length);
        const dist = levenshtein(item.norm, qNorm);
        charSim = maxL ? Math.max(0, (maxL - dist) / maxL) : 0;
      }
      const cSet = new Set(item.words);
      let overlap = 0;
      for (const qw of qWords) if (cSet.has(qw)) overlap++;
      const score = charSim * 0.68 + (qWords.length ? overlap / qWords.length : 0) * 0.32;
      if (score >= 0.36) scored.push({ ...item, score: Math.min(1, score) });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit);
  }

  // =========================================================================
  // EXACT FULL-SCREEN ZERO-SCROLL AUTO-FIT ENGINE ("يملأ الشاشة ولا يتمدد")
  // =========================================================================
  function fitMushafPageToFrame() {
    const stage = $('mushafStage');
    const innerBox = $('paperInnerBox');
    const textArea = $('paperTextArea');
    if (!innerBox || !textArea || app.activeScreen !== 'mushaf') return;

    if (!prefs.autoFit) {
      stage.classList.add('manual-scroll');
      textArea.style.fontSize = '22px';
      textArea.style.lineHeight = '2.05';
      return;
    }

    stage.classList.remove('manual-scroll');

    const cs = getComputedStyle(innerBox);
    const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const availableH = Math.floor(innerBox.clientHeight - padY - 2);
    if (availableH < 120) return;

    const isOpening = app.currentPage === 1 || app.currentPage === 2;
    const baseLineHeight = isOpening ? 2.15 : 1.78;
    const maxFont = isOpening ? 30 : 26;
    const minFont = 10.5;

    textArea.style.lineHeight = String(baseLineHeight);

    // Pass 1: Binary search largest fontSize that fits 100% inside availableH without overflowing
    let lo = minFont;
    let hi = maxFont;
    let bestFont = minFont;

    for (let iter = 0; iter < 12; iter++) {
      const mid = (lo + hi) / 2;
      textArea.style.fontSize = `${mid.toFixed(2)}px`;
      if (textArea.scrollHeight <= availableH) {
        bestFont = mid;
        lo = mid;
      } else {
        hi = mid;
      }
    }

    textArea.style.fontSize = `${bestFont.toFixed(2)}px`;

    // Pass 2: Fine-tune lineHeight upward so lines fill the full frame height gracefully (zero vertical gaps, zero overflow)
    if (!isOpening && textArea.scrollHeight < availableH * 0.96) {
      let lhLo = baseLineHeight;
      let lhHi = 2.45;
      let bestLh = baseLineHeight;
      for (let iter = 0; iter < 8; iter++) {
        const midLh = (lhLo + lhHi) / 2;
        textArea.style.lineHeight = midLh.toFixed(3);
        if (textArea.scrollHeight <= availableH) {
          bestLh = midLh;
          lhLo = midLh;
        } else {
          lhHi = midLh;
        }
      }
      textArea.style.lineHeight = bestLh.toFixed(3);
    }
  }

  let resizeTimer = null;
  function scheduleFit() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      requestAnimationFrame(fitMushafPageToFrame);
    }, 30);
  }

  // =========================================================================
  // 604-Page Madani Printed Mushaf Renderer
  // =========================================================================
  function renderPaperPage(pageNum, focusSurah = null, focusAyah = null, flipDir = '') {
    if (!app.quran) return;
    const p = Math.max(1, Math.min(604, Number(pageNum) || 1));
    const indices = app.pagesList[p];
    if (!indices || !indices.length) return;

    app.currentPage = p;
    const firstItem = app.flatAyahs[indices[0]];
    const lastItem = app.flatAyahs[indices[indices.length - 1]];

    if (focusSurah && focusAyah) {
      app.currentSurah = focusSurah;
      app.currentAyah = focusAyah;
    } else {
      app.currentSurah = firstItem.surah;
      app.currentAyah = firstItem.ayah;
    }

    prefs.lastPage = p;
    prefs.lastSurah = app.currentSurah;
    prefs.lastAyah = app.currentAyah;
    savePrefs();

    const paperEl = $('paperPage');
    paperEl.classList.remove('page-odd', 'page-even', 'opening-page', 'centered-page', 'flip-anim-next', 'flip-anim-prev');
    paperEl.classList.add(p % 2 === 1 ? 'page-odd' : 'page-even');
    if (p === 1 || p === 2) {
      paperEl.classList.add('opening-page');
    } else if (p >= 602) {
      paperEl.classList.add('centered-page');
    }
    if (flipDir === 'next') {
      void paperEl.offsetWidth;
      paperEl.classList.add('flip-anim-next');
    } else if (flipDir === 'prev') {
      void paperEl.offsetWidth;
      paperEl.classList.add('flip-anim-prev');
    }

    // Exact Printed Mushaf Running Header: Juz on Right, Surah on Left (matching reference screenshot!)
    $('paperHeaderJuz').textContent = JUZ_NAMES_AR[firstItem.juz] || `الجزء ${arNum(firstItem.juz, true)}`;
    const headerSurahName = firstItem.surah === lastItem.surah
      ? `سُورَةُ ${firstItem.surahAr}`
      : `سُورَةُ ${firstItem.surahAr}`;
    $('paperHeaderSurah').textContent = headerSurahName;
    $('paperPageNumber').textContent = arNum(p, true);

    $('prevPageBtn').disabled = p <= 1;
    $('nextPageBtn').disabled = p >= 604;

    const isBookmarked = prefs.bookmarkedPages.includes(p);
    $('bookmarkPageBtn').classList.toggle('bookmarked', isBookmarked);
    $('bookmarkPageBtn').setAttribute('aria-pressed', String(isBookmarked));

    const chunks = [];
    for (let k = 0; k < indices.length; k++) {
      const item = app.flatAyahs[indices[k]];
      const sMeta = getSurahMeta(item.surah);

      if (item.ayah === 1) {
        const typeAr = sMeta.type === 'meccan' ? 'مكية' : 'مدنية';
        chunks.push(`
          <div class="mushaf-surah-banner">
            <span class="banner-side-info">${typeAr}</span>
            <span class="banner-surah-title">سُورَةُ ${esc(sMeta.ar)}</span>
            <span class="banner-side-info">آياتها ${arNum(sMeta.ayahs, true)}</span>
          </div>
        `);
        if (item.surah !== 1 && item.surah !== 9) {
          chunks.push('<span class="mushaf-bismillah">بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ</span>');
        }
      }

      const dispWords = item.d.trim().split(/\s+/).filter(Boolean);
      const wordSpans = dispWords.map((w, wi) =>
        `<span class="ayah-word" data-wi="${wi}">${esc(w)}</span>`
      ).join(' ');

      const hizbPrefix = item.hizbQ > 1 ? '<span class="hizb-mark" title="ربع حزب">۞</span>' : '';
      const sajdaSuffix = item.isSajda ? '<span class="sajda-mark" title="سجدة تلاوة">۩</span>' : '';
      const isActive = (item.surah === app.currentSurah && item.ayah === app.currentAyah);
      const isDone = app.completedAyahsSession.has(`${item.surah}:${item.ayah}`);

      chunks.push(
        `<span class="inline-ayah${isActive ? ' active-ayah' : ''}${isDone ? ' completed-ayah' : ''}" id="ayah-${item.surah}-${item.ayah}" data-surah="${item.surah}" data-ayah="${item.ayah}">` +
        `${hizbPrefix}${wordSpans}${sajdaSuffix}` +
        `<span class="ayah-rosette">${arNum(item.ayah, true)}</span>` +
        `</span> `
      );
    }

    const area = $('paperTextArea');
    area.innerHTML = chunks.join('');
    area.classList.toggle('hifz-active', app.hifzMode);

    updateDockHeader();
    if (!app.isListening) $('dockTranscript').textContent = t('dockHint');
    updateResumeBanner();

    // Immediately auto-fit typography so the entire page fills the illuminated frame with ZERO scroll!
    fitMushafPageToFrame();
  }

  function setActiveAyahOnPage(surahNum, ayahNum) {
    app.currentSurah = surahNum;
    app.currentAyah = ayahNum;
    prefs.lastSurah = surahNum;
    prefs.lastAyah = ayahNum;
    savePrefs();

    document.querySelectorAll('.inline-ayah.active-ayah').forEach((el) => el.classList.remove('active-ayah'));
    const el = $(`ayah-${surahNum}-${ayahNum}`);
    if (el) el.classList.add('active-ayah');
    updateDockHeader();
  }

  function jumpToAyah(surahNum, ayahNum) {
    const idx = app.ayahKeyToIdx.get(`${surahNum}:${ayahNum}`);
    if (idx === undefined) return;
    const item = app.flatAyahs[idx];
    renderPaperPage(item.page, item.surah, item.ayah);
  }

  function flipPage(delta) {
    const target = app.currentPage + delta;
    if (target < 1 || target > 604) return;
    renderPaperPage(target, null, null, delta > 0 ? 'next' : 'prev');
  }

  function updateDockHeader() {
    const surah = getSurahMeta(app.currentSurah);
    if (app.voiceSearchMode) {
      $('dockActiveRef').textContent = prefs.lang === 'ar' ? 'اكتشاف الآية بالصوت' : 'Voice Page Search';
    } else {
      $('dockActiveRef').textContent = prefs.lang === 'ar'
        ? `${surah.ar} : ${arNum(app.currentAyah)} • ص ${arNum(app.currentPage)}`
        : `${surah.en} ${app.currentAyah} • p.${app.currentPage}`;
    }
  }

  function updateContextBanner() {
    const banner = $('contextBanner');
    const txt = $('contextBannerText');
    if (app.voiceSearchMode) {
      txt.textContent = t('voiceSearchBanner');
      banner.hidden = false;
    } else if (app.hifzMode) {
      txt.textContent = t('hifzBanner');
      banner.hidden = false;
    } else {
      banner.hidden = true;
    }
    scheduleFit();
  }

  // =========================================================================
  // Live AI Recitation Tracking + Hifz Ink-Reveal + Auto Page-Flip
  // =========================================================================
  function processSpokenTranscript(rawText, isFinal) {
    const cleaned = (rawText || '').trim();
    if (!cleaned) return;
    $('dockTranscript').textContent = cleaned;

    if (app.voiceSearchMode) {
      if (isFinal) showVoiceMatchesSheet(searchAyahsByVoice(cleaned, 5));
      return;
    }

    const curIdx = app.ayahKeyToIdx.get(`${app.currentSurah}:${app.currentAyah}`);
    if (curIdx === undefined) return;
    const item = app.flatAyahs[curIdx];

    const refNorm = item.norm;
    const hypNorm = normAr(cleaned);
    const refWords = item.words;
    const hypWords = hypNorm.split(' ').filter(Boolean);
    if (!refWords.length || !hypWords.length) return;

    const ayahEl = $(`ayah-${item.surah}-${item.ayah}`);
    if (!ayahEl) return;
    const wordEls = ayahEl.querySelectorAll('.ayah-word');

    let rIdx = 0;
    let matchedCount = 0;
    let mistakeFound = false;

    for (let hIdx = 0; hIdx < hypWords.length && rIdx < refWords.length; hIdx++) {
      const hw = hypWords[hIdx];
      if (wordsClose(refWords[rIdx], hw)) {
        if (wordEls[rIdx]) {
          wordEls[rIdx].classList.remove('word-err');
          wordEls[rIdx].classList.add('word-ok');
        }
        matchedCount++;
        rIdx++;
      } else if (rIdx + 1 < refWords.length && wordsClose(refWords[rIdx + 1], hw)) {
        if (wordEls[rIdx] && !wordEls[rIdx].classList.contains('word-ok')) {
          wordEls[rIdx].classList.add('word-err');
          mistakeFound = true;
        }
        if (wordEls[rIdx + 1]) {
          wordEls[rIdx + 1].classList.remove('word-err');
          wordEls[rIdx + 1].classList.add('word-ok');
        }
        matchedCount++;
        rIdx += 2;
      } else if (isFinal) {
        if (wordEls[rIdx] && !wordEls[rIdx].classList.contains('word-ok')) {
          wordEls[rIdx].classList.add('word-err');
          mistakeFound = true;
        }
      }
    }

    const maxL = Math.max(refNorm.length, hypNorm.length);
    const dist = levenshtein(refNorm, hypNorm);
    const normScore = maxL ? Math.max(0, (maxL - dist) / maxL) : 0;
    const wer = refWords.length ? Math.min(1, Math.abs(refWords.length - matchedCount) / refWords.length) : 0;
    const coverage = matchedCount / refWords.length;

    if (isFinal) {
      app.lastEval = { surah: item.surah, ayah: item.ayah, normScore, distance: dist, wer };
      prefs.stats.scoreSum += normScore;
      prefs.stats.scoreCount += 1;

      if (mistakeFound && coverage < 0.85) {
        const sig = `${item.surah}:${item.ayah}:${hypNorm}`;
        if (sig !== app.lastMistakeSig) {
          app.lastMistakeSig = sig;
          if (prefs.vibrateMistake && hasNative()) window.AndroidTarteel.vibrateMistake();
          logMistake(item.surah, item.ayah, item.d, cleaned, normScore);
          toast(prefs.lang === 'ar'
            ? `تنبيه خطأ — ${item.surahAr}:${arNum(item.ayah)} (${Math.round(normScore * 100)}%)`
            : `Mistake in ${item.surahEn}:${item.ayah} (${Math.round(normScore * 100)}%)`);
        }
      }

      if (coverage >= 0.78 || normScore >= 0.8) {
        wordEls.forEach((el) => {
          el.classList.remove('word-err');
          el.classList.add('word-ok');
        });
        ayahEl.classList.add('completed-ayah');
        recordAyahCompletion(item.surah, item.ayah);
        if (hasNative()) window.AndroidTarteel.vibrateSuccess();

        if (prefs.autoAdvance && curIdx + 1 < app.flatAyahs.length) {
          const nextItem = app.flatAyahs[curIdx + 1];
          setTimeout(() => {
            if (nextItem.page !== app.currentPage) {
              renderPaperPage(nextItem.page, nextItem.surah, nextItem.ayah, 'next');
            } else {
              setActiveAyahOnPage(nextItem.surah, nextItem.ayah);
            }
          }, 420);
        }
      }
      savePrefs();
      renderProgressScreen();
    } else if (mistakeFound && prefs.vibrateMistake && hasNative()) {
      const sig = `p:${item.surah}:${item.ayah}:${rIdx}`;
      if (sig !== app.lastMistakeSig) {
        app.lastMistakeSig = sig;
        window.AndroidTarteel.vibrateMistake();
      }
    }
  }

  function recordAyahCompletion(surah, ayah) {
    const key = `${surah}:${ayah}`;
    if (app.completedAyahsSession.has(key)) return;
    app.completedAyahsSession.add(key);
    if (prefs.stats.todayAyahs === 0 && prefs.stats.streak === 0) prefs.stats.streak = 1;
    prefs.stats.todayAyahs += 1;
    prefs.stats.totalRecited += 1;
    savePrefs();
  }

  function logMistake(surahNum, ayahNum, displayText, heard, normScore) {
    const meta = getSurahMeta(surahNum);
    prefs.stats.mistakes.unshift({
      surah: surahNum, ayah: ayahNum, surahAr: meta.ar, surahEn: meta.en,
      d: displayText, heard, normScore, ts: Date.now(),
    });
    if (prefs.stats.mistakes.length > 30) prefs.stats.mistakes = prefs.stats.mistakes.slice(0, 30);
    savePrefs();
  }

  // =========================================================================
  // Page Jump / Juz Scrubber Sheet & Voice Matches Sheet
  // =========================================================================
  function openPageJumpSheet() {
    $('pageScrubberSlider').value = String(app.currentPage);
    $('pageDirectInput').value = String(app.currentPage);
    updateScrubberPreview(app.currentPage);
    $('pageJumpBackdrop').hidden = false;
  }

  function updateScrubberPreview(p) {
    const page = Math.max(1, Math.min(604, Number(p) || 1));
    const indices = app.pagesList[page];
    $('scrubberPageVal').textContent = `${t('pageWord')} ${arNum(page)}`;
    if (indices && indices.length) {
      const first = app.flatAyahs[indices[0]];
      $('scrubberSurahPreview').textContent = prefs.lang === 'ar'
        ? `سورة ${first.surahAr} — ${JUZ_NAMES_AR[first.juz]}`
        : `${first.surahEn} — Juz ${first.juz}`;
    }
  }

  function buildJuzQuickGrid() {
    let html = '';
    for (let j = 1; j <= 30; j++) {
      html += `<button type="button" class="juz-cell-btn" data-juz="${j}">${arNum(j)}</button>`;
    }
    $('juzQuickGrid').innerHTML = html;
  }

  function showVoiceMatchesSheet(matches) {
    const body = $('voiceMatchesBody');
    if (!matches.length) {
      body.innerHTML = `<p class="empty-note">${esc(prefs.lang === 'ar' ? 'لم يتم العثور على آية مطابقة.' : 'No matching verse found.')}</p>`;
    } else {
      body.innerHTML = matches.map((m) => `
        <div class="voice-match-card" data-jump-s="${m.surah}" data-jump-a="${m.ayah}">
          <div class="voice-match-head">
            <span>${esc(prefs.lang === 'ar' ? `سورة ${m.surahAr} (${arNum(m.ayah)}) • ص ${arNum(m.page)}` : `${m.surahEn} (${m.ayah}) • p.${m.page}`)}</span>
            <span>${Math.round(m.score * 100)}%</span>
          </div>
          <p class="voice-match-text" lang="ar" dir="rtl">${esc(m.d)}</p>
        </div>
      `).join('');
    }
    $('voiceSheetBackdrop').hidden = false;
  }

  // =========================================================================
  // Native Speech Bridge & Voice Visualizer
  // =========================================================================
  function animateVoiceBars(rmsDb) {
    const bars = $('voiceBars').querySelectorAll('i');
    const level = Math.max(0.1, Math.min(1, (rmsDb + 2) / 11));
    const weights = [0.55, 0.85, 1.0, 0.85, 0.55];
    bars.forEach((bar, idx) => {
      const h = Math.round(4 + level * 10 * weights[idx] * (0.8 + Math.random() * 0.35));
      bar.style.height = `${Math.min(14, h)}px`;
    });
  }

  function resetVoiceBars() {
    $('voiceBars').classList.remove('live');
    $('voiceBars').querySelectorAll('i').forEach((b) => { b.style.height = '4px'; });
  }

  function setListeningUi(active) {
    app.isListening = active;
    const btn = $('mainMicBtn');
    btn.classList.toggle('recording', active);
    btn.setAttribute('aria-pressed', String(active));
    $('micSvgIdle').hidden = active;
    $('micSvgStop').hidden = !active;
    $('voiceBars').classList.toggle('live', active);

    if (active) {
      $('dockTranscript').textContent = app.voiceSearchMode ? t('dockVoiceSearch') : t('dockListening');
      if (prefs.keepAwake && hasNative()) window.AndroidTarteel.keepScreenOn(true);
    } else {
      resetVoiceBars();
      if (hasNative()) window.AndroidTarteel.keepScreenOn(false);
    }
  }

  function startListening() {
    setListeningUi(true);
    if (hasNative()) {
      window.AndroidTarteel.startListening(prefs.locale || 'ar-SA');
      return;
    }
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setListeningUi(false);
      $('manualSheetBackdrop').hidden = false;
      return;
    }
    const rec = new SpeechRec();
    rec.lang = prefs.locale || 'ar-SA';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (ev) => {
      let text = '';
      let isFinal = false;
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        text += ev.results[i][0].transcript;
        if (ev.results[i].isFinal) isFinal = true;
      }
      animateVoiceBars(5 + Math.random() * 4);
      processSpokenTranscript(text, isFinal);
    };
    rec.onerror = () => setListeningUi(false);
    rec.onend = () => { if (app.isListening) setListeningUi(false); };
    app.webRecognition = rec;
    try { rec.start(); } catch (_) { setListeningUi(false); }
  }

  function stopListening() {
    setListeningUi(false);
    if (hasNative()) window.AndroidTarteel.stopListening();
    if (app.webRecognition) {
      try { app.webRecognition.stop(); } catch (_) {}
      app.webRecognition = null;
    }
  }

  window.__onNativeSpeechState = (st) => { if (st === 'stopped') setListeningUi(false); };
  window.__onNativeRms = (rmsdB) => { if (app.isListening) animateVoiceBars(rmsdB); };
  window.__onNativeSpeechPartial = (text) => processSpokenTranscript(text, false);
  window.__onNativeSpeechFinal = (text) => processSpokenTranscript(text, true);
  window.__onNativeSpeechError = (code, msg) => { setListeningUi(false); toast(msg || `Error ${code}`); };
  window.__onAndroidBack = () => {
    for (const id of ['pageJumpBackdrop', 'voiceSheetBackdrop', 'manualSheetBackdrop']) {
      if (!$(id).hidden) { $(id).hidden = true; return true; }
    }
    if (app.fullscreenMode) { toggleFullscreen(false); return true; }
    if (app.activeScreen !== 'mushaf') { switchScreen('mushaf'); return true; }
    return false;
  };

  // =========================================================================
  // Index & Progress Rendering
  // =========================================================================
  function updateResumeBanner() {
    const meta = getSurahMeta(app.currentSurah);
    $('resumeLastTitle').textContent = prefs.lang === 'ar'
      ? `صفحة ${arNum(app.currentPage)} — سورة ${meta.ar}`
      : `Page ${app.currentPage} — ${meta.en}`;
  }

  function renderIndexList() {
    const raw = $('surahSearchInput').value.trim();
    const q = normAr(raw);
    const listEl = $('surahList');

    const maybePage = Number(raw);
    if (raw && Number.isInteger(maybePage) && maybePage >= 1 && maybePage <= 604) {
      const idxList = app.pagesList[maybePage];
      const first = idxList && idxList.length ? app.flatAyahs[idxList[0]] : null;
      listEl.innerHTML = `
        <div class="surah-row" data-open-page="${maybePage}">
          <div class="surah-row-main">
            <span class="surah-num-badge">${arNum(maybePage)}</span>
            <div class="surah-row-titles">
              <strong>${t('pageWord')} ${arNum(maybePage)}</strong>
              <span>${first ? (prefs.lang === 'ar' ? `سورة ${first.surahAr} — ${JUZ_NAMES_AR[first.juz]}` : `${first.surahEn} — Juz ${first.juz}`) : ''}</span>
            </div>
          </div>
          <span class="surah-page-pill">${t('goToPage')}</span>
        </div>
      `;
      return;
    }

    if (app.indexFilter === 'juz') {
      let html = '';
      for (let j = 1; j <= 30; j++) {
        const p = app.juzStartPage[j] || 1;
        const first = app.pagesList[p] && app.pagesList[p].length ? app.flatAyahs[app.pagesList[p][0]] : null;
        html += `
          <div class="surah-row" data-open-page="${p}">
            <div class="surah-row-main">
              <span class="surah-num-badge">${arNum(j)}</span>
              <div class="surah-row-titles">
                <strong>${prefs.lang === 'ar' ? JUZ_NAMES_AR[j] : `Juz ${j}`}</strong>
                <span>${first ? (prefs.lang === 'ar' ? `يبدأ من سورة ${first.surahAr}` : `Starts at ${first.surahEn}`) : ''}</span>
              </div>
            </div>
            <span class="surah-page-pill">${t('pageShort')} ${arNum(p)}</span>
          </div>
        `;
      }
      listEl.innerHTML = html;
      return;
    }

    if (app.indexFilter === 'bookmarked') {
      if (!prefs.bookmarkedPages.length) {
        listEl.innerHTML = `<p class="empty-note">${prefs.lang === 'ar' ? 'لا توجد صفحات محفوظة في العلامات.' : 'No bookmarked pages yet.'}</p>`;
        return;
      }
      const sorted = [...prefs.bookmarkedPages].sort((a, b) => a - b);
      listEl.innerHTML = sorted.map((p) => {
        const first = app.pagesList[p] && app.pagesList[p].length ? app.flatAyahs[app.pagesList[p][0]] : null;
        return `
          <div class="surah-row" data-open-page="${p}">
            <div class="surah-row-main">
              <span class="surah-num-badge">${arNum(p)}</span>
              <div class="surah-row-titles">
                <strong>${t('pageWord')} ${arNum(p)}</strong>
                <span>${first ? (prefs.lang === 'ar' ? `سورة ${first.surahAr} — ${JUZ_NAMES_AR[first.juz]}` : `${first.surahEn} — Juz ${first.juz}`) : ''}</span>
              </div>
            </div>
            <span class="surah-page-pill">★</span>
          </div>
        `;
      }).join('');
      return;
    }

    const filtered = SURAHS.filter((s) => {
      if (app.indexFilter === 'meccan' && s.type !== 'meccan') return false;
      if (app.indexFilter === 'medinan' && s.type !== 'medinan') return false;
      if (!raw) return true;
      return normAr(s.ar).includes(q) || s.en.toLowerCase().includes(raw.toLowerCase());
    });

    listEl.innerHTML = filtered.map((s) => {
      const p = app.surahStartPage[s.num] || 1;
      const typeLabel = s.type === 'meccan' ? t('meccan') : t('medinan');
      return `
        <div class="surah-row" data-open-surah="${s.num}">
          <div class="surah-row-main">
            <span class="surah-num-badge">${arNum(s.num)}</span>
            <div class="surah-row-titles">
              <strong>${esc(prefs.lang === 'ar' ? `سورة ${s.ar}` : `${s.en} (${s.ar})`)}</strong>
              <span>${typeLabel} • ${arNum(s.ayahs)} ${t('ayahsWord')}</span>
            </div>
          </div>
          <span class="surah-page-pill">${t('pageShort')} ${arNum(p)}</span>
        </div>
      `;
    }).join('');
  }

  function renderProgressScreen() {
    const goal = Number(prefs.dailyGoal) || 20;
    const today = prefs.stats.todayAyahs || 0;
    const ratio = Math.min(1, today / goal);
    $('goalRingCircle').style.strokeDashoffset = String(Math.round(264 * (1 - ratio)));
    $('todayAyahsVal').textContent = arNum(today);
    $('dailyGoalLabel').textContent = `/ ${arNum(goal)}`;
    $('goalStatusCopy').textContent = today >= goal ? t('goalReached') : t('goalKeepGoing');
    $('statStreakVal').textContent = arNum(prefs.stats.streak || 0);
    $('statTotalRecitedVal').textContent = arNum(prefs.stats.totalRecited || 0);
    $('statAvgAccVal').textContent = prefs.stats.scoreCount > 0
      ? `${Math.round((prefs.stats.scoreSum / prefs.stats.scoreCount) * 100)}%` : '—';

    if (app.lastEval) {
      $('lastEvalRef').textContent = `${app.lastEval.surah}:${app.lastEval.ayah}`;
      $('lastNormScore').textContent = `${(app.lastEval.normScore * 100).toFixed(1)}%`;
      $('lastEditDist').textContent = String(app.lastEval.distance);
      $('lastWer').textContent = `${(app.lastEval.wer * 100).toFixed(1)}%`;
    }

    const mList = $('mistakesList');
    if (!prefs.stats.mistakes.length) {
      mList.innerHTML = `<p class="empty-note">${esc(t('noMistakes'))}</p>`;
    } else {
      mList.innerHTML = prefs.stats.mistakes.map((m) => `
        <div class="mistake-card">
          <div class="mistake-head">
            <span class="mistake-ref">${esc(prefs.lang === 'ar' ? `سورة ${m.surahAr} — الآية ${arNum(m.ayah)}` : `${m.surahEn} — Ayah ${m.ayah}`)} (${Math.round(m.normScore * 100)}%)</span>
            <button type="button" class="text-btn retry-mistake-btn" data-ms="${m.surah}" data-ma="${m.ayah}">${esc(t('retryNow'))}</button>
          </div>
          <p class="mistake-verse" lang="ar" dir="rtl">${esc(m.d)}</p>
          <p class="mistake-heard">${esc(prefs.lang === 'ar' ? 'المسموع: ' : 'Heard: ')}${esc(m.heard)}</p>
        </div>
      `).join('');
    }
  }

  // =========================================================================
  // Theme, Fullscreen, Language & Screen Switching
  // =========================================================================
  function toggleFullscreen(forceVal) {
    app.fullscreenMode = typeof forceVal === 'boolean' ? forceVal : !app.fullscreenMode;
    $('appShell').classList.toggle('fullscreen-mushaf', app.fullscreenMode);
    $('fullscreenToggleBtn').classList.toggle('active', app.fullscreenMode);
    $('fullscreenToggleBtn').setAttribute('aria-pressed', String(app.fullscreenMode));
    scheduleFit();
  }

  function applyTheme(theme) {
    prefs.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelectorAll('.theme-opt').forEach((b) => {
      b.classList.toggle('active', b.dataset.themeOpt === theme);
    });
    savePrefs();
    if (hasNative()) {
      const palette = {
        madani: [false, '#FFFFFF', '#FFFFFF'],
        warm: [false, '#FAF4E6', '#FFFDF7'],
        dark: [true, '#0C1412', '#152320'],
      }[theme] || [false, '#FFFFFF', '#FFFFFF'];
      window.AndroidTarteel.setSystemBars(palette[0], palette[1], palette[2]);
    }
  }

  function applyLang(lang) {
    prefs.lang = lang;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $('mobileLangToggle').textContent = lang === 'ar' ? 'English' : 'العربية';
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key && I18N[lang][key]) el.textContent = I18N[lang][key];
    });
    $('surahSearchInput').placeholder = lang === 'ar'
      ? 'ابحث عن سورة أو رقم صفحة (1 - 604)...'
      : 'Search surah or page number (1 - 604)...';
    savePrefs();
    buildJuzQuickGrid();
    renderIndexList();
    renderProgressScreen();
    if (app.quran) {
      renderPaperPage(app.currentPage, app.currentSurah, app.currentAyah);
      updateContextBanner();
    }
  }

  function switchScreen(screenName) {
    app.activeScreen = screenName;
    document.querySelectorAll('.screen').forEach((s) => { s.hidden = s.id !== `screen-${screenName}`; });
    document.querySelectorAll('.bnav-btn').forEach((b) => {
      const active = b.dataset.screen === screenName;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    if (screenName === 'mushaf') scheduleFit();
    if (screenName === 'progress') renderProgressScreen();
    if (screenName === 'surahs') renderIndexList();
  }

  // =========================================================================
  // Event Binding
  // =========================================================================
  function bindEvents() {
    document.querySelectorAll('.bnav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchScreen(btn.dataset.screen));
    });

    $('pageMedallionBtn').addEventListener('click', openPageJumpSheet);
    $('paperHeaderJuz').addEventListener('click', openPageJumpSheet);
    $('paperHeaderSurah').addEventListener('click', () => switchScreen('surahs'));
    $('prevPageBtn').addEventListener('click', () => flipPage(-1));
    $('nextPageBtn').addEventListener('click', () => flipPage(1));
    $('fullscreenToggleBtn').addEventListener('click', () => toggleFullscreen());

    // Natural Arabic Book Touch Swipe (Swipe Right -> Next Page, Swipe Left -> Prev Page)
    let touchStartX = 0;
    let touchStartY = 0;
    const stage = $('mushafStage');
    stage.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      if (!e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        if (dx > 0) flipPage(1);
        else flipPage(-1);
      }
    }, { passive: true });

    $('hifzToggleBtn').addEventListener('click', () => {
      app.hifzMode = !app.hifzMode;
      if (app.hifzMode) app.voiceSearchMode = false;
      $('hifzToggleBtn').classList.toggle('active', app.hifzMode);
      $('hifzToggleBtn').setAttribute('aria-pressed', String(app.hifzMode));
      $('voiceSearchToggleBtn').classList.remove('active');
      $('paperTextArea').classList.toggle('hifz-active', app.hifzMode);
      updateContextBanner();
      updateDockHeader();
    });

    $('voiceSearchToggleBtn').addEventListener('click', () => {
      app.voiceSearchMode = !app.voiceSearchMode;
      if (app.voiceSearchMode) {
        app.hifzMode = false;
        $('hifzToggleBtn').classList.remove('active');
        $('paperTextArea').classList.remove('hifz-active');
      }
      $('voiceSearchToggleBtn').classList.toggle('active', app.voiceSearchMode);
      $('voiceSearchToggleBtn').setAttribute('aria-pressed', String(app.voiceSearchMode));
      updateContextBanner();
      updateDockHeader();
    });

    $('contextBannerCloseBtn').addEventListener('click', () => {
      app.hifzMode = false;
      app.voiceSearchMode = false;
      $('hifzToggleBtn').classList.remove('active');
      $('voiceSearchToggleBtn').classList.remove('active');
      $('paperTextArea').classList.remove('hifz-active');
      updateContextBanner();
      updateDockHeader();
    });

    $('bookmarkPageBtn').addEventListener('click', () => {
      const idx = prefs.bookmarkedPages.indexOf(app.currentPage);
      if (idx >= 0) prefs.bookmarkedPages.splice(idx, 1);
      else prefs.bookmarkedPages.push(app.currentPage);
      savePrefs();
      const starred = prefs.bookmarkedPages.includes(app.currentPage);
      $('bookmarkPageBtn').classList.toggle('bookmarked', starred);
      toast(starred
        ? (prefs.lang === 'ar' ? `تم حفظ صفحة ${arNum(app.currentPage)} في العلامات` : `Page ${app.currentPage} bookmarked`)
        : (prefs.lang === 'ar' ? 'تمت إزالة العلامة المرجعية' : 'Bookmark removed'));
    });

    $('paperTextArea').addEventListener('click', (e) => {
      const ayahEl = e.target.closest('.inline-ayah');
      if (!ayahEl) return;
      const s = Number(ayahEl.dataset.surah);
      const a = Number(ayahEl.dataset.ayah);
      if (app.hifzMode && s === app.currentSurah && a === app.currentAyah) {
        ayahEl.classList.toggle('peeked');
      } else {
        setActiveAyahOnPage(s, a);
      }
    });

    // Page Jump Sheet
    $('closePageJumpBtn').addEventListener('click', () => { $('pageJumpBackdrop').hidden = true; });
    $('pageJumpBackdrop').addEventListener('click', (e) => {
      if (e.target === $('pageJumpBackdrop')) $('pageJumpBackdrop').hidden = true;
    });
    $('pageScrubberSlider').addEventListener('input', (e) => {
      $('pageDirectInput').value = e.target.value;
      updateScrubberPreview(e.target.value);
    });
    $('pageDirectInput').addEventListener('input', (e) => {
      const v = Math.max(1, Math.min(604, Number(e.target.value) || 1));
      $('pageScrubberSlider').value = String(v);
      updateScrubberPreview(v);
    });
    $('confirmPageJumpBtn').addEventListener('click', () => {
      const target = Math.max(1, Math.min(604, Number($('pageDirectInput').value) || 1));
      $('pageJumpBackdrop').hidden = true;
      renderPaperPage(target);
    });
    $('juzQuickGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('.juz-cell-btn');
      if (!btn) return;
      const p = app.juzStartPage[Number(btn.dataset.juz)] || 1;
      $('pageJumpBackdrop').hidden = true;
      renderPaperPage(p);
    });

    // Recitation Strip
    $('mainMicBtn').addEventListener('click', () => {
      if (app.isListening) stopListening();
      else startListening();
    });
    $('openManualInputBtn').addEventListener('click', () => {
      $('manualSheetBackdrop').hidden = false;
      $('manualReciteInput').focus();
    });
    $('shareAyahBtn').addEventListener('click', () => {
      const idx = app.ayahKeyToIdx.get(`${app.currentSurah}:${app.currentAyah}`);
      if (idx === undefined) return;
      const item = app.flatAyahs[idx];
      const text = `${item.d}\n— سورة ${item.surahAr} (${item.ayah}) • صفحة ${item.page}\nعبر تطبيق ترتيل ML`;
      if (hasNative()) window.AndroidTarteel.shareText(`سورة ${item.surahAr}`, text);
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast(prefs.lang === 'ar' ? 'تم نسخ الآية' : 'Ayah copied'));
    });

    // Voice & Manual Sheets
    $('closeVoiceSheetBtn').addEventListener('click', () => { $('voiceSheetBackdrop').hidden = true; });
    $('voiceSheetBackdrop').addEventListener('click', (e) => {
      if (e.target === $('voiceSheetBackdrop')) $('voiceSheetBackdrop').hidden = true;
    });
    $('voiceMatchesBody').addEventListener('click', (e) => {
      const card = e.target.closest('.voice-match-card');
      if (!card) return;
      $('voiceSheetBackdrop').hidden = true;
      app.voiceSearchMode = false;
      $('voiceSearchToggleBtn').classList.remove('active');
      updateContextBanner();
      jumpToAyah(Number(card.dataset.jumpS), Number(card.dataset.jumpA));
    });

    $('closeManualSheetBtn').addEventListener('click', () => { $('manualSheetBackdrop').hidden = true; });
    $('manualSheetBackdrop').addEventListener('click', (e) => {
      if (e.target === $('manualSheetBackdrop')) $('manualSheetBackdrop').hidden = true;
    });
    document.querySelectorAll('.sample-pill').forEach((btn) => {
      btn.addEventListener('click', () => { $('manualReciteInput').value = btn.dataset.msample || ''; });
    });
    $('applyManualReciteBtn').addEventListener('click', () => {
      const val = $('manualReciteInput').value.trim();
      if (!val) return;
      $('manualSheetBackdrop').hidden = true;
      app.voiceSearchMode = false;
      $('voiceSearchToggleBtn').classList.remove('active');
      updateContextBanner();
      processSpokenTranscript(val, true);
    });
    $('discoverManualBtn').addEventListener('click', () => {
      const val = $('manualReciteInput').value.trim();
      if (!val) return;
      $('manualSheetBackdrop').hidden = true;
      showVoiceMatchesSheet(searchAyahsByVoice(val, 5));
    });

    // Index Screen
    $('resumeLastCard').addEventListener('click', () => switchScreen('mushaf'));
    $('surahSearchInput').addEventListener('input', renderIndexList);
    document.querySelectorAll('.filter-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        app.indexFilter = chip.dataset.filter;
        document.querySelectorAll('.filter-chip').forEach((c) => c.classList.toggle('active', c === chip));
        renderIndexList();
      });
    });
    $('surahList').addEventListener('click', (e) => {
      const row = e.target.closest('.surah-row');
      if (!row) return;
      if (row.dataset.openPage) renderPaperPage(Number(row.dataset.openPage));
      else if (row.dataset.openSurah) jumpToAyah(Number(row.dataset.openSurah), 1);
      switchScreen('mushaf');
    });

    // Progress Screen
    $('clearMistakesBtn').addEventListener('click', () => {
      prefs.stats.mistakes = [];
      savePrefs();
      renderProgressScreen();
    });
    $('mistakesList').addEventListener('click', (e) => {
      const btn = e.target.closest('.retry-mistake-btn');
      if (!btn) return;
      app.hifzMode = true;
      $('hifzToggleBtn').classList.add('active');
      jumpToAyah(Number(btn.dataset.ms), Number(btn.dataset.ma));
      updateContextBanner();
      switchScreen('mushaf');
    });

    // Settings Screen
    document.querySelectorAll('.theme-opt').forEach((btn) => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.themeOpt));
    });
    $('autoFitToggle').checked = prefs.autoFit;
    $('autoFitToggle').addEventListener('change', (e) => {
      prefs.autoFit = e.target.checked;
      savePrefs();
      scheduleFit();
    });
    $('localeSettingSelect').value = prefs.locale;
    $('localeSettingSelect').addEventListener('change', (e) => { prefs.locale = e.target.value; savePrefs(); });
    $('vibrateMistakeToggle').checked = prefs.vibrateMistake;
    $('vibrateMistakeToggle').addEventListener('change', (e) => { prefs.vibrateMistake = e.target.checked; savePrefs(); });
    $('autoAdvanceToggle').checked = prefs.autoAdvance;
    $('autoAdvanceToggle').addEventListener('change', (e) => { prefs.autoAdvance = e.target.checked; savePrefs(); });
    $('keepAwakeToggle').checked = prefs.keepAwake;
    $('keepAwakeToggle').addEventListener('change', (e) => { prefs.keepAwake = e.target.checked; savePrefs(); });
    $('dailyGoalSelect').value = String(prefs.dailyGoal);
    $('dailyGoalSelect').addEventListener('change', (e) => { prefs.dailyGoal = Number(e.target.value); savePrefs(); renderProgressScreen(); });
    $('mobileLangToggle').addEventListener('click', () => applyLang(prefs.lang === 'ar' ? 'en' : 'ar'));
    $('resetStatsBtn').addEventListener('click', () => {
      prefs.stats = JSON.parse(JSON.stringify(defaultPrefs.stats));
      app.completedAyahsSession.clear();
      app.lastEval = null;
      savePrefs();
      renderProgressScreen();
      toast(prefs.lang === 'ar' ? 'تمت إعادة ضبط الإحصائيات' : 'Statistics reset');
    });

    window.addEventListener('resize', scheduleFit);
  }

  async function init() {
    applyTheme(prefs.theme);
    applyLang(prefs.lang);
    bindEvents();

    try {
      const resp = await fetch('data/quran.json');
      app.quran = await resp.json();
      buildMushafIndex();
      renderPaperPage(app.currentPage, app.currentSurah, app.currentAyah);
      renderIndexList();
      renderProgressScreen();

      // Re-fit right after bundled Amiri Quran TrueType font finishes loading
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(scheduleFit);
      }
    } catch (_) {
      $('paperTextArea').innerHTML = '<div class="loading-box">تعذّر تحميل بيانات المصحف</div>';
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
