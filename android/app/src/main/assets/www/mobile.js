/* ==========================================================================
   Tarteel ML Android — Tarteel-Style Mobile Mushaf & AI Recitation Engine
   Bridges native Android SpeechRecognizer + Vibrator + SystemBars + Offline Quran
   ========================================================================== */

(() => {
  'use strict';

  const SURAHS = window.TARTEEL_SURAHS || [];
  const STORAGE_KEY = 'tarteel_android_state_v1';

  const defaultPrefs = {
    theme: 'warm',
    lang: 'ar',
    fontSize: 28,
    locale: 'ar-SA',
    vibrateMistake: true,
    autoAdvance: true,
    keepAwake: true,
    dailyGoal: 20,
    lastSurah: 1,
    lastAyah: 1,
    bookmarks: [1, 36, 67, 112],
    stats: {
      todayDate: new Date().toISOString().slice(0, 10),
      todayAyahs: 0,
      totalRecited: 0,
      streak: 0,
      scoreSum: 0,
      scoreCount: 0,
      mistakes: [], // { surah, ayah, surahAr, d, heard, normScore, ts }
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
          // Keep streak if yesterday was active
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
    wordIndex: new Map(),
    activeScreen: 'mushaf',
    currentSurah: prefs.lastSurah || 1,
    currentAyah: prefs.lastAyah || 1,
    hifzMode: false,
    voiceSearchMode: false,
    isListening: false,
    surahFilter: 'all',
    webRecognition: null,
    lastMistakeSig: '',
    completedAyahsSession: new Set(),
    lastEval: null,
  };

  const I18N = {
    ar: {
      loadingQuran: 'جارٍ تحميل المصحف الشريف...',
      dockHint: 'اضغط المايكروفون وابدأ التلاوة',
      dockListening: 'جارٍ الاستماع لتلاوتك...',
      dockVoiceSearch: 'اتلُ أي آية لاكتشافها والانتقال إليها...',
      surahsTitle: 'السور والمفضلة',
      continueReading: 'متابعة آخر تلاوة',
      filterAll: 'الكل',
      filterMeccan: 'مكية',
      filterMedinan: 'مدنية',
      filterBookmarked: 'المفضلة',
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
      appearanceGroup: 'المظهر والخط',
      themeWarm: 'ورق مصحفي',
      themeLight: 'أبيض نقي',
      themeDark: 'ليلي هادئ',
      fontSizeLabel: 'حجم خط المصحف',
      aiReciteGroup: 'التعرف الصوتي والتسميع',
      dialectLabel: 'محرك التعرف الصوتي',
      vibrateMistakeLabel: 'اهتزاز التنبيه عند الخطأ',
      vibrateMistakeSub: 'تنبيه لمسي فوري عند وجود خطأ في التلاوة',
      autoAdvanceLabel: 'الانتقال التلقائي للآية التالية',
      autoAdvanceSub: 'التقدم تلقائياً فور إتمام قراءة الآية',
      keepAwakeLabel: 'إبقاء الشاشة مضاءة أثناء التلاوة',
      keepAwakeSub: 'يمنع انطفاء الشاشة أثناء المراجعة',
      dailyGoalSetting: 'هدف الورد اليومي',
      generalGroup: 'عام',
      languageLabel: 'لغة الواجهة',
      resetStatsLabel: 'إعادة ضبط الإحصائيات',
      resetBtn: 'إعادة ضبط',
      aboutDesc: 'مبني على بيانات القرآن الكاملة وخوارزميات التقييم من TarteelAI/tarteel-ml ويعمل بكامل القرآن دون اتصال بالإنترنت.',
      navMushaf: 'المصحف',
      navSurahs: 'السور',
      navProgress: 'الإحصائيات',
      navSettings: 'الإعدادات',
      voiceResultsTitle: 'الآيات المطابقة لصوتك',
      manualSheetTitle: 'اختبار التسميع أو البحث بالنص',
      manualSheetHint: 'أدخل ما تتلوه لتجربة التتبع الفوري أو اكتشاف الآية بدون استخدام المايكروفون:',
      applyRecite: 'تحقق الآن',
      discoverByText: 'اكتشف الآية',
      hifzBanner: 'وضع الحفظ مفعّل — اتلُ لتظهر الكلمات تلقائياً أو انقر الآية لكشفها',
      voiceSearchBanner: 'وضع اكتشاف الآية — اتلُ أي آية من القرآن للانتقال إليها فوراً',
      mistakeDetected: 'تم رصد خطأ في التلاوة',
      ayahCompleted: 'تمت الآية ✓',
      retryNow: 'أعد التسميع',
      prevSurah: 'السورة السابقة',
      nextSurah: 'السورة التالية',
      meccan: 'مكية',
      medinan: 'مدنية',
      ayahsWord: 'آية',
    },
    en: {
      loadingQuran: 'Loading Holy Quran...',
      dockHint: 'Tap the microphone and start reciting',
      dockListening: 'Listening to your recitation...',
      dockVoiceSearch: 'Recite any verse to jump straight to it...',
      surahsTitle: 'Surahs & Bookmarks',
      continueReading: 'Continue Last Recitation',
      filterAll: 'All',
      filterMeccan: 'Meccan',
      filterMedinan: 'Medinan',
      filterBookmarked: 'Bookmarks',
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
      appearanceGroup: 'Appearance & Typography',
      themeWarm: 'Mushaf Warm',
      themeLight: 'Pure Light',
      themeDark: 'Calm Dark',
      fontSizeLabel: 'Mushaf Font Size',
      aiReciteGroup: 'Voice Recognition & Hifz',
      dialectLabel: 'Speech Recognition Locale',
      vibrateMistakeLabel: 'Mistake Vibration Alert',
      vibrateMistakeSub: 'Haptic feedback when a mistake is detected',
      autoAdvanceLabel: 'Auto-Advance Ayah',
      autoAdvanceSub: 'Move to next verse once recited',
      keepAwakeLabel: 'Keep Screen Awake',
      keepAwakeSub: 'Prevent screen sleep while reciting',
      dailyGoalSetting: 'Daily Goal',
      generalGroup: 'General',
      languageLabel: 'Interface Language',
      resetStatsLabel: 'Reset Statistics',
      resetBtn: 'Reset',
      aboutDesc: 'Built on TarteelAI/tarteel-ml Quran dataset & evaluation metrics with full offline Mushaf.',
      navMushaf: 'Mushaf',
      navSurahs: 'Surahs',
      navProgress: 'Progress',
      navSettings: 'Settings',
      voiceResultsTitle: 'Matching Verses',
      manualSheetTitle: 'Silent Recitation / Text Check',
      manualSheetHint: 'Type recited Arabic text to test live tracking or discover any ayah:',
      applyRecite: 'Verify Ayah',
      discoverByText: 'Find Ayah',
      hifzBanner: 'Hifz Mode active — recite to reveal words live, or tap a verse to peek',
      voiceSearchBanner: 'Voice Search active — recite any verse in the Quran to jump to it',
      mistakeDetected: 'Recitation mistake detected',
      ayahCompleted: 'Ayah completed ✓',
      retryNow: 'Retry in Hifz',
      prevSurah: 'Previous Surah',
      nextSurah: 'Next Surah',
      meccan: 'Meccan',
      medinan: 'Medinan',
      ayahsWord: 'ayahs',
    },
  };

  const $ = (id) => document.getElementById(id);
  const hasNative = () => typeof window.AndroidTarteel !== 'undefined';

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function t(key) {
    return (I18N[prefs.lang] && I18N[prefs.lang][key]) || I18N.ar[key] || key;
  }

  function arNum(n) {
    if (prefs.lang === 'en') return String(n);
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
    toastTimer = setTimeout(() => { el.hidden = true; }, 2300);
  }

  // =========================================================================
  // Arabic Normalization, Levenshtein & Full-Quran Inverted Search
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

  function buildIndex() {
    app.flatAyahs = [];
    app.wordIndex = new Map();
    for (const s of SURAHS) {
      const sObj = app.quran[String(s.num)];
      if (!sObj) continue;
      for (let a = 1; a <= s.ayahs; a++) {
        const entry = sObj[String(a)];
        if (!entry) continue;
        const norm = normAr(entry.t);
        const words = norm ? norm.split(' ') : [];
        const idx = app.flatAyahs.length;
        app.flatAyahs.push({
          surah: s.num, ayah: a, surahAr: s.ar, surahEn: s.en,
          d: entry.d, t: entry.t, norm, words,
        });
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
      if (score >= 0.36) {
        scored.push({ ...item, score: Math.min(1, score) });
      }
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit);
  }

  // =========================================================================
  // Mushaf Rendering & Live Word Tracking
  // =========================================================================
  function getSurahMeta(num) {
    return SURAHS.find((s) => s.num === Number(num)) || SURAHS[0];
  }

  function renderMushaf(surahNum, focusAyah = 1) {
    if (!app.quran) return;
    const surah = getSurahMeta(surahNum);
    app.currentSurah = surah.num;
    app.currentAyah = Math.max(1, Math.min(focusAyah, surah.ayahs));
    prefs.lastSurah = app.currentSurah;
    prefs.lastAyah = app.currentAyah;
    savePrefs();

    const typeLabel = surah.type === 'meccan' ? t('meccan') : t('medinan');
    $('mushafSurahName').textContent = prefs.lang === 'ar' ? `سورة ${surah.ar}` : `${surah.en} (${surah.ar})`;
    $('mushafSurahMeta').textContent = `${arNum(surah.ayahs)} ${t('ayahsWord')} • ${typeLabel}`;
    $('ornamentNum').textContent = arNum(surah.num);
    $('ornamentName').textContent = `سورة ${surah.ar}`;
    $('ornamentSub').textContent = `${typeLabel} • ${arNum(surah.ayahs)} ${t('ayahsWord')}`;

    // Show Bismillah for all surahs except Al-Fatihah (1, already Ayah 1) and At-Tawbah (9)
    $('bismillahLine').hidden = (surah.num === 1 || surah.num === 9);

    const isBookmarked = prefs.bookmarks.includes(surah.num);
    $('bookmarkSurahBtn').classList.toggle('bookmarked', isBookmarked);
    $('bookmarkSurahBtn').setAttribute('aria-pressed', String(isBookmarked));

    const sObj = app.quran[String(surah.num)] || {};
    const parts = [];
    for (let a = 1; a <= surah.ayahs; a++) {
      const entry = sObj[String(a)];
      if (!entry) continue;
      const dispWords = entry.d.trim().split(/\s+/).filter(Boolean);
      const wordSpans = dispWords.map((w, wi) =>
        `<span class="ayah-word" data-wi="${wi}">${esc(w)}</span>`
      ).join(' ');
      const activeCls = a === app.currentAyah ? ' active-ayah' : '';
      const doneCls = app.completedAyahsSession.has(`${surah.num}:${a}`) ? ' completed-ayah' : '';
      parts.push(`
        <div class="ayah-block${activeCls}${doneCls}" id="ayah-${a}" data-ayah="${a}">
          <div class="ayah-text-flow">
            ${wordSpans}
            <span class="ayah-end-mark">﴿${arNum(a)}﴾</span>
          </div>
          <div class="ayah-block-footer">
            <span>${surah.num}:${a}</span>
            <span class="ayah-status-tag" id="ayah-status-${a}"></span>
          </div>
        </div>
      `);
    }

    const container = $('mushafVerses');
    container.innerHTML = parts.join('');
    container.classList.toggle('hifz-active', app.hifzMode);

    $('prevSurahBtn').disabled = surah.num <= 1;
    $('nextSurahBtn').disabled = surah.num >= 114;
    $('prevSurahBtn').textContent = t('prevSurah');
    $('nextSurahBtn').textContent = t('nextSurah');

    updateDockHeader();
    if (!app.isListening) {
      $('dockTranscript').textContent = t('dockHint');
    }
    scrollToAyah(app.currentAyah, false);
    updateResumeBanner();
  }

  function setActiveAyah(ayahNum, shouldScroll = true) {
    const surah = getSurahMeta(app.currentSurah);
    app.currentAyah = Math.max(1, Math.min(ayahNum, surah.ayahs));
    prefs.lastAyah = app.currentAyah;
    savePrefs();

    document.querySelectorAll('.ayah-block.active-ayah').forEach((el) => el.classList.remove('active-ayah'));
    const el = $(`ayah-${app.currentAyah}`);
    if (el) el.classList.add('active-ayah');
    updateDockHeader();
    if (shouldScroll) scrollToAyah(app.currentAyah, true);
    updateResumeBanner();
  }

  function scrollToAyah(ayahNum, smooth = true) {
    const el = $(`ayah-${ayahNum}`);
    if (el) {
      el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'center' });
    }
  }

  function updateDockHeader() {
    const surah = getSurahMeta(app.currentSurah);
    if (app.voiceSearchMode) {
      $('dockActiveRef').textContent = prefs.lang === 'ar' ? 'اكتشاف الآية بالصوت' : 'Voice Ayah Search';
    } else {
      $('dockActiveRef').textContent = prefs.lang === 'ar'
        ? `سورة ${surah.ar} — الآية ${arNum(app.currentAyah)}`
        : `${surah.en} — Ayah ${app.currentAyah}`;
    }
  }

  function updateContextBanner() {
    const banner = $('contextBanner');
    const txt = $('contextBannerText');
    const btn = $('contextBannerBtn');
    banner.classList.remove('warn');
    btn.hidden = true;

    if (app.voiceSearchMode) {
      txt.textContent = t('voiceSearchBanner');
      banner.hidden = false;
    } else if (app.hifzMode) {
      txt.textContent = t('hifzBanner');
      banner.hidden = false;
    } else {
      banner.hidden = true;
    }
  }

  // =========================================================================
  // Live Recitation Evaluation (Follow-Along + Hifz Reveal + Mistake Alert)
  // =========================================================================
  function processSpokenTranscript(rawText, isFinal) {
    const cleaned = (rawText || '').trim();
    if (!cleaned) return;
    $('dockTranscript').textContent = cleaned;

    if (app.voiceSearchMode) {
      if (isFinal || cleaned.length >= 12) {
        const matches = searchAyahsByVoice(cleaned, 5);
        if (matches.length && isFinal) {
          showVoiceMatchesSheet(matches);
        }
      }
      return;
    }

    // Follow-along & word-by-word Hifz evaluation on current ayah
    const sObj = app.quran && app.quran[String(app.currentSurah)];
    const entry = sObj && sObj[String(app.currentAyah)];
    if (!entry) return;

    const refNorm = normAr(entry.t);
    const hypNorm = normAr(cleaned);
    const refWords = refNorm.split(' ').filter(Boolean);
    const hypWords = hypNorm.split(' ').filter(Boolean);
    if (!refWords.length || !hypWords.length) return;

    const block = $(`ayah-${app.currentAyah}`);
    if (!block) return;
    const wordEls = block.querySelectorAll('.ayah-word');

    // Greedy sequential alignment for live word highlighting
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
        // Skipped one word -> mark skipped word as error, match next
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
        // Spoken mismatch on current position
        if (wordEls[rIdx] && !wordEls[rIdx].classList.contains('word-ok')) {
          wordEls[rIdx].classList.add('word-err');
          mistakeFound = true;
        }
      }
    }

    // Compute exact Tarteel-ML metrics on final result
    const maxL = Math.max(refNorm.length, hypNorm.length);
    const dist = levenshtein(refNorm, hypNorm);
    const normScore = maxL ? Math.max(0, (maxL - dist) / maxL) : 0;
    const wer = refWords.length ? Math.min(1, Math.abs(refWords.length - matchedCount) / refWords.length) : 0;

    const statusTag = $(`ayah-status-${app.currentAyah}`);
    const coverage = matchedCount / refWords.length;

    if (isFinal) {
      app.lastEval = {
        surah: app.currentSurah,
        ayah: app.currentAyah,
        normScore,
        distance: dist,
        wer,
      };
      prefs.stats.scoreSum += normScore;
      prefs.stats.scoreCount += 1;

      if (mistakeFound && coverage < 0.85) {
        const sig = `${app.currentSurah}:${app.currentAyah}:${hypNorm}`;
        if (sig !== app.lastMistakeSig) {
          app.lastMistakeSig = sig;
          if (prefs.vibrateMistake && hasNative()) {
            window.AndroidTarteel.vibrateMistake();
          }
          if (statusTag) {
            statusTag.textContent = `${t('mistakeDetected')} (${Math.round(normScore * 100)}%)`;
            statusTag.classList.add('err');
          }
          logMistake(app.currentSurah, app.currentAyah, entry.d, cleaned, normScore);
        }
      }

      if (coverage >= 0.78 || normScore >= 0.8) {
        // Mark all words cleanly revealed & completed
        wordEls.forEach((el) => {
          el.classList.remove('word-err');
          el.classList.add('word-ok');
        });
        block.classList.add('completed-ayah');
        if (statusTag) {
          statusTag.textContent = `${t('ayahCompleted')} ${Math.round(normScore * 100)}%`;
          statusTag.classList.remove('err');
        }
        recordAyahCompletion(app.currentSurah, app.currentAyah);

        if (hasNative()) {
          window.AndroidTarteel.vibrateSuccess();
        }

        if (prefs.autoAdvance) {
          const surahMeta = getSurahMeta(app.currentSurah);
          if (app.currentAyah < surahMeta.ayahs) {
            setTimeout(() => setActiveAyah(app.currentAyah + 1, true), 450);
          }
        }
      }
      savePrefs();
      renderProgressScreen();
    } else if (mistakeFound && prefs.vibrateMistake && hasNative()) {
      const sig = `partial:${app.currentSurah}:${app.currentAyah}:${rIdx}`;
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

    if (prefs.stats.todayAyahs === 0 && prefs.stats.streak === 0) {
      prefs.stats.streak = 1;
    }
    prefs.stats.todayAyahs += 1;
    prefs.stats.totalRecited += 1;
    savePrefs();
  }

  function logMistake(surahNum, ayahNum, displayText, heard, normScore) {
    const meta = getSurahMeta(surahNum);
    prefs.stats.mistakes.unshift({
      surah: surahNum,
      ayah: ayahNum,
      surahAr: meta.ar,
      surahEn: meta.en,
      d: displayText,
      heard,
      normScore,
      ts: Date.now(),
    });
    if (prefs.stats.mistakes.length > 30) {
      prefs.stats.mistakes = prefs.stats.mistakes.slice(0, 30);
    }
    savePrefs();
  }

  // =========================================================================
  // Voice Search Bottom Sheet
  // =========================================================================
  function showVoiceMatchesSheet(matches) {
    const body = $('voiceMatchesBody');
    if (!matches.length) {
      body.innerHTML = `<p class="empty-note">${esc(prefs.lang === 'ar' ? 'لم يتم العثور على آية مطابقة.' : 'No matching verse found.')}</p>`;
    } else {
      body.innerHTML = matches.map((m) => `
        <div class="voice-match-card" data-jump-s="${m.surah}" data-jump-a="${m.ayah}">
          <div class="voice-match-head">
            <span>${esc(prefs.lang === 'ar' ? `سورة ${m.surahAr} — الآية ${arNum(m.ayah)}` : `${m.surahEn} — Ayah ${m.ayah}`)}</span>
            <span>${Math.round(m.score * 100)}%</span>
          </div>
          <p class="voice-match-text" lang="ar" dir="rtl">${esc(m.d)}</p>
        </div>
      `).join('');
    }
    $('voiceSheetBackdrop').hidden = false;
  }

  // =========================================================================
  // Native Android SpeechRecognizer + Browser Web Speech Fallback
  // =========================================================================
  function animateVoiceBars(rmsDb) {
    const bars = $('voiceBars').querySelectorAll('i');
    // Normalize Android rmsdB (-2 to 10) into [0..1]
    const level = Math.max(0.08, Math.min(1, (rmsDb + 2) / 11));
    const weights = [0.45, 0.72, 0.92, 1.0, 0.9, 0.7, 0.45];
    bars.forEach((bar, idx) => {
      const jitter = 0.8 + Math.random() * 0.35;
      const h = Math.round(5 + level * 19 * weights[idx] * jitter);
      bar.style.height = `${Math.min(24, h)}px`;
    });
  }

  function resetVoiceBars() {
    $('voiceBars').classList.remove('live');
    $('voiceBars').querySelectorAll('i').forEach((b) => { b.style.height = '6px'; });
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

    // Fallback for desktop/mobile web browser preview
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setListeningUi(false);
      toast(prefs.lang === 'ar' ? 'استخدم زر الإدخال النصي للتجربة على هذا المتصفح' : 'Use text input to test in this browser');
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
    if (hasNative()) {
      window.AndroidTarteel.stopListening();
    }
    if (app.webRecognition) {
      try { app.webRecognition.stop(); } catch (_) { /* ignore */ }
      app.webRecognition = null;
    }
  }

  // Native Android Callbacks invoked from MainActivity.java
  window.__onNativeSpeechState = (st) => {
    if (st === 'stopped') setListeningUi(false);
  };
  window.__onNativeRms = (rmsdB) => {
    if (app.isListening) animateVoiceBars(rmsdB);
  };
  window.__onNativeSpeechPartial = (text) => {
    processSpokenTranscript(text, false);
  };
  window.__onNativeSpeechFinal = (text) => {
    processSpokenTranscript(text, true);
  };
  window.__onNativeSpeechError = (code, msg) => {
    setListeningUi(false);
    toast(msg || `Speech error (${code})`);
  };
  window.__onAndroidBack = () => {
    if (!$('voiceSheetBackdrop').hidden) {
      $('voiceSheetBackdrop').hidden = true;
      return true;
    }
    if (!$('manualSheetBackdrop').hidden) {
      $('manualSheetBackdrop').hidden = true;
      return true;
    }
    if (app.activeScreen !== 'mushaf') {
      switchScreen('mushaf');
      return true;
    }
    return false;
  };

  // =========================================================================
  // Surahs, Progress & Settings Rendering
  // =========================================================================
  function updateResumeBanner() {
    const meta = getSurahMeta(app.currentSurah);
    $('resumeLastTitle').textContent = prefs.lang === 'ar'
      ? `سورة ${meta.ar} — الآية ${arNum(app.currentAyah)}`
      : `${meta.en} — Ayah ${app.currentAyah}`;
  }

  function renderSurahList() {
    const q = normAr($('surahSearchInput').value.trim());
    const raw = $('surahSearchInput').value.trim().toLowerCase();
    const list = SURAHS.filter((s) => {
      if (app.surahFilter === 'meccan' && s.type !== 'meccan') return false;
      if (app.surahFilter === 'medinan' && s.type !== 'medinan') return false;
      if (app.surahFilter === 'bookmarked' && !prefs.bookmarks.includes(s.num)) return false;
      if (!raw) return true;
      return String(s.num) === raw || normAr(s.ar).includes(q) || s.en.toLowerCase().includes(raw);
    });

    $('surahList').innerHTML = list.map((s) => {
      const starred = prefs.bookmarks.includes(s.num);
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
          <button type="button" class="star-btn ${starred ? 'starred' : ''}" data-star="${s.num}" aria-label="bookmark">
            ${starred ? '★' : '☆'}
          </button>
        </div>
      `;
    }).join('');
  }

  function renderProgressScreen() {
    const goal = Number(prefs.dailyGoal) || 20;
    const today = prefs.stats.todayAyahs || 0;
    const ratio = Math.min(1, today / goal);
    const circ = 264;
    $('goalRingCircle').style.strokeDashoffset = String(Math.round(circ * (1 - ratio)));
    $('todayAyahsVal').textContent = arNum(today);
    $('dailyGoalLabel').textContent = `/ ${arNum(goal)}`;
    $('goalStatusCopy').textContent = today >= goal ? t('goalReached') : t('goalKeepGoing');

    $('statStreakVal').textContent = arNum(prefs.stats.streak || 0);
    $('statTotalRecitedVal').textContent = arNum(prefs.stats.totalRecited || 0);
    $('statAvgAccVal').textContent = prefs.stats.scoreCount > 0
      ? `${Math.round((prefs.stats.scoreSum / prefs.stats.scoreCount) * 100)}%`
      : '—';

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
  // Theme, Language & Screen Switching
  // =========================================================================
  function applyTheme(theme) {
    prefs.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelectorAll('.theme-opt').forEach((b) => {
      b.classList.toggle('active', b.dataset.themeOpt === theme);
    });
    savePrefs();

    if (hasNative()) {
      const palette = {
        warm: [false, '#F7F4ED', '#FFFFFF'],
        light: [false, '#F9FAFB', '#FFFFFF'],
        dark: [true, '#0F1613', '#16211C'],
      }[theme] || [false, '#F7F4ED', '#FFFFFF'];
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
      ? 'ابحث عن سورة (مثل: البقرة، يس، الملك)...'
      : 'Search surah by name or number...';
    savePrefs();
    renderSurahList();
    renderProgressScreen();
    if (app.quran) {
      renderMushaf(app.currentSurah, app.currentAyah);
      updateContextBanner();
    }
  }

  function applyFontSize(size) {
    prefs.fontSize = Number(size) || 28;
    document.documentElement.style.setProperty('--quran-size', `${prefs.fontSize}px`);
    $('fontSizeVal').textContent = `${prefs.fontSize}px`;
    $('fontSizeSlider').value = String(prefs.fontSize);
    savePrefs();
  }

  function switchScreen(screenName) {
    app.activeScreen = screenName;
    document.querySelectorAll('.screen').forEach((s) => {
      s.hidden = s.id !== `screen-${screenName}`;
    });
    document.querySelectorAll('.bnav-btn').forEach((b) => {
      const active = b.dataset.screen === screenName;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    if (screenName === 'progress') renderProgressScreen();
    if (screenName === 'surahs') renderSurahList();
  }

  // =========================================================================
  // Event Binding & Bootstrap
  // =========================================================================
  function bindEvents() {
    // Bottom Navigation
    document.querySelectorAll('.bnav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchScreen(btn.dataset.screen));
    });

    // Mushaf top bar
    $('mushafSurahBtn').addEventListener('click', () => switchScreen('surahs'));
    $('hifzToggleBtn').addEventListener('click', () => {
      app.hifzMode = !app.hifzMode;
      if (app.hifzMode) app.voiceSearchMode = false;
      $('hifzToggleBtn').classList.toggle('active', app.hifzMode);
      $('hifzToggleBtn').setAttribute('aria-pressed', String(app.hifzMode));
      $('voiceSearchToggleBtn').classList.remove('active');
      $('mushafVerses').classList.toggle('hifz-active', app.hifzMode);
      updateContextBanner();
      updateDockHeader();
    });

    $('voiceSearchToggleBtn').addEventListener('click', () => {
      app.voiceSearchMode = !app.voiceSearchMode;
      if (app.voiceSearchMode) {
        app.hifzMode = false;
        $('hifzToggleBtn').classList.remove('active');
        $('mushafVerses').classList.remove('hifz-active');
      }
      $('voiceSearchToggleBtn').classList.toggle('active', app.voiceSearchMode);
      $('voiceSearchToggleBtn').setAttribute('aria-pressed', String(app.voiceSearchMode));
      updateContextBanner();
      updateDockHeader();
    });

    $('bookmarkSurahBtn').addEventListener('click', () => {
      const idx = prefs.bookmarks.indexOf(app.currentSurah);
      if (idx >= 0) prefs.bookmarks.splice(idx, 1);
      else prefs.bookmarks.push(app.currentSurah);
      savePrefs();
      const starred = prefs.bookmarks.includes(app.currentSurah);
      $('bookmarkSurahBtn').classList.toggle('bookmarked', starred);
      toast(starred
        ? (prefs.lang === 'ar' ? 'تمت إضافة السورة للمفضلة' : 'Surah bookmarked')
        : (prefs.lang === 'ar' ? 'تمت إزالة السورة من المفضلة' : 'Bookmark removed'));
    });

    // Tap on ayah: select as active (and peek in Hifz mode)
    $('mushafVerses').addEventListener('click', (e) => {
      const block = e.target.closest('.ayah-block');
      if (!block) return;
      const num = Number(block.dataset.ayah);
      if (app.hifzMode && num === app.currentAyah) {
        block.classList.toggle('peeked');
      } else {
        setActiveAyah(num, false);
      }
    });

    $('prevSurahBtn').addEventListener('click', () => {
      if (app.currentSurah > 1) renderMushaf(app.currentSurah - 1, 1);
    });
    $('nextSurahBtn').addEventListener('click', () => {
      if (app.currentSurah < 114) renderMushaf(app.currentSurah + 1, 1);
    });

    // Floating Recite Dock
    $('mainMicBtn').addEventListener('click', () => {
      if (app.isListening) stopListening();
      else startListening();
    });

    $('openManualInputBtn').addEventListener('click', () => {
      $('manualSheetBackdrop').hidden = false;
      $('manualReciteInput').focus();
    });

    $('shareAyahBtn').addEventListener('click', () => {
      if (!app.quran) return;
      const meta = getSurahMeta(app.currentSurah);
      const entry = app.quran[String(app.currentSurah)][String(app.currentAyah)];
      const text = `${entry.d}\n— سورة ${meta.ar} (${app.currentAyah})\nعبر تطبيق ترتيل ML`;
      if (hasNative()) {
        window.AndroidTarteel.shareText(`سورة ${meta.ar}`, text);
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(() => toast(prefs.lang === 'ar' ? 'تم نسخ الآية' : 'Ayah copied'));
      }
    });

    // Voice Matches Sheet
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
      renderMushaf(Number(card.dataset.jumpS), Number(card.dataset.jumpA));
    });

    // Manual Practice Sheet
    $('closeManualSheetBtn').addEventListener('click', () => { $('manualSheetBackdrop').hidden = true; });
    $('manualSheetBackdrop').addEventListener('click', (e) => {
      if (e.target === $('manualSheetBackdrop')) $('manualSheetBackdrop').hidden = true;
    });
    document.querySelectorAll('.sample-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('manualReciteInput').value = btn.dataset.msample || '';
      });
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
      const matches = searchAyahsByVoice(val, 5);
      showVoiceMatchesSheet(matches);
    });

    // Surahs Screen
    $('resumeLastCard').addEventListener('click', () => switchScreen('mushaf'));
    $('surahSearchInput').addEventListener('input', renderSurahList);
    document.querySelectorAll('.filter-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        app.surahFilter = chip.dataset.filter;
        document.querySelectorAll('.filter-chip').forEach((c) => c.classList.toggle('active', c === chip));
        renderSurahList();
      });
    });
    $('surahList').addEventListener('click', (e) => {
      const star = e.target.closest('.star-btn');
      if (star) {
        e.stopPropagation();
        const sNum = Number(star.dataset.star);
        const idx = prefs.bookmarks.indexOf(sNum);
        if (idx >= 0) prefs.bookmarks.splice(idx, 1);
        else prefs.bookmarks.push(sNum);
        savePrefs();
        renderSurahList();
        return;
      }
      const row = e.target.closest('.surah-row');
      if (row) {
        renderMushaf(Number(row.dataset.openSurah), 1);
        switchScreen('mushaf');
      }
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
      renderMushaf(Number(btn.dataset.ms), Number(btn.dataset.ma));
      updateContextBanner();
      switchScreen('mushaf');
    });

    // Settings Screen
    document.querySelectorAll('.theme-opt').forEach((btn) => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.themeOpt));
    });
    $('fontSizeSlider').addEventListener('input', (e) => applyFontSize(e.target.value));
    $('localeSettingSelect').value = prefs.locale;
    $('localeSettingSelect').addEventListener('change', (e) => {
      prefs.locale = e.target.value;
      savePrefs();
    });
    $('vibrateMistakeToggle').checked = prefs.vibrateMistake;
    $('vibrateMistakeToggle').addEventListener('change', (e) => {
      prefs.vibrateMistake = e.target.checked;
      savePrefs();
    });
    $('autoAdvanceToggle').checked = prefs.autoAdvance;
    $('autoAdvanceToggle').addEventListener('change', (e) => {
      prefs.autoAdvance = e.target.checked;
      savePrefs();
    });
    $('keepAwakeToggle').checked = prefs.keepAwake;
    $('keepAwakeToggle').addEventListener('change', (e) => {
      prefs.keepAwake = e.target.checked;
      savePrefs();
    });
    $('dailyGoalSelect').value = String(prefs.dailyGoal);
    $('dailyGoalSelect').addEventListener('change', (e) => {
      prefs.dailyGoal = Number(e.target.value);
      savePrefs();
      renderProgressScreen();
    });
    $('mobileLangToggle').addEventListener('click', () => {
      applyLang(prefs.lang === 'ar' ? 'en' : 'ar');
    });
    $('resetStatsBtn').addEventListener('click', () => {
      prefs.stats = JSON.parse(JSON.stringify(defaultPrefs.stats));
      app.completedAyahsSession.clear();
      app.lastEval = null;
      savePrefs();
      renderProgressScreen();
      toast(prefs.lang === 'ar' ? 'تمت إعادة ضبط الإحصائيات' : 'Statistics reset');
    });
  }

  async function init() {
    applyTheme(prefs.theme);
    applyFontSize(prefs.fontSize);
    applyLang(prefs.lang);
    bindEvents();

    try {
      const resp = await fetch('data/quran.json');
      app.quran = await resp.json();
      buildIndex();
      renderMushaf(app.currentSurah, app.currentAyah);
      renderProgressScreen();
    } catch (_) {
      $('mushafVerses').innerHTML = '<div class="loading-box">تعذّر تحميل بيانات المصحف</div>';
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
