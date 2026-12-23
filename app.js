/* ==========================================================================
   Tarteel ML Studio — Client-side Engine
   Powered by TarteelAI/tarteel-ml data/quran.json
   ========================================================================== */

(() => {
  'use strict';

  const SURAHS = window.TARTEEL_SURAHS || [];

  // Application state
  const state = {
    lang: localStorage.getItem('tarteel_ml_lang') || 'ar',
    theme: localStorage.getItem('tarteel_ml_theme') || 'light',
    activeTab: 'recite',
    reciteMode: 'discover', // 'discover' | 'verify'
    quran: null,            // { "1": { "1": { d, t }, ... } }
    flatAyahs: [],          // [{ surah, ayah, d, t, norm, words }]
    wordIndex: new Map(),   // word -> Set<flatIndex>
    isRecording: false,
    recognition: null,
    mediaStream: null,
    mediaRecorder: null,
    audioChunks: [],
    lastRecBlob: null,
    audioCtx: null,
    analyser: null,
    rafId: null,
    compareHistory: [],
    uploadedAudioBuffer: null,
    uploadedFileName: 'audio',
    lastCorpusStats: null,
  };

  // =========================================================================
  // i18n Dictionary (Arabic default + English toggle)
  // =========================================================================
  const I18N = {
    ar: {
      brandTitle: 'ترتيل ML',
      brandSub: 'TarteelAI / tarteel-ml',
      tabRecite: 'التعرف على التلاوة',
      tabCompare: 'مقارنة النماذج',
      tabTools: 'البيانات والصوت',
      tabDocs: 'دليل المستودع',
      heroTitle: 'استوديو ترتيل للذكاء الاصطناعي القرآني',
      heroLead: 'واجهة ويب تفاعلية مبنية مباشرة على بيانات وخوارزميات مستودع TarteelAI/tarteel-ml: تعرّف على الآيات بالتلاوة الصوتية، قِس دقة المطابقة بخوارزمية Levenshtein، وحوّل التسجيلات إلى 16kHz WAV للتدريب مباشرة داخل المتصفح.',
      statSurahs: 'سورة',
      statAyahs: 'آية قرآنية',
      statDataset: 'بيانات quran.json',
      modeDiscover: 'اكتشاف الآية صوتياً',
      modeVerify: 'اختبار التسميع والتحقق',
      speechLocaleLabel: 'نموذج الصوت:',
      selectSurah: 'السورة',
      selectAyah: 'الآية',
      hifzMask: 'وضع الحفظ (إخفاء النص)',
      randomAyah: 'آية عشوائية',
      revealAyah: 'إظهار النص مؤقتاً',
      startReciting: 'ابدأ التلاوة بالمايكروفون',
      stopReciting: 'إيقاف الاستماع',
      micReady: 'جاهز للاستماع أو الإدخال النصي',
      micListening: 'جارٍ الاستماع لتلاوتك...',
      micUnsupported: 'المتصفح لا يدعم Web Speech API — يمكنك التسجيل أو كتابة التلاوة يدوياً أدناه.',
      exportWav16k: 'تصدير 16kHz WAV',
      transcriptLabel: 'النص الملتقط (أو اكتب تلاوة لاختبار المطابقة فوراً)',
      clear: 'مسح',
      analyzeNow: 'تحليل ومطابقة',
      quickSamples: 'تجربة سريعة:',
      discoverResultsTitle: 'الآيات المطابقة في قاعدة بيانات ترتيل',
      discoverEmpty: 'ابدأ التلاوة بالمايكروفون أو اختر أحد الأمثلة السريعة أعلاه لاكتشاف الآية تلقائياً من بين 6,236 آية.',
      verifyResultsTitle: 'تقرير التحقق من التلاوة (خوارزمية compare_models.py)',
      metricNormScore: 'دقة المطابقة (norm_score)',
      metricLevenshtein: 'مسافة Levenshtein',
      metricWer: 'معدل خطأ الكلمات (WER)',
      metricCer: 'معدل خطأ الحروف (CER)',
      legendOk: 'مطابق',
      legendSub: 'استبدال / نطق مختلف',
      legendDel: 'كلمة ناقصة',
      legendIns: 'كلمة زائدة',
      verifyEmpty: 'اتلُ الآية المختارة أو أدخل النص لرؤية التحليل كلمةً بكلمة.',
      compareTitle: 'مقارنة نماذج التعرف الصوتي (compare_models.py)',
      compareDesc: 'يحاكي هذا المختبر سكريبت compare_models/compare_models.py لحساب score وnorm_score وexact_match بين نموذجين وتصدير النتائج بصيغة CSV.',
      loadPreset: 'تحميل مثال جاهز',
      partialThreshold: 'عتبة التطابق الجزئي (%)',
      groundTruth: 'النص المرجعي (Ground Truth):',
      modelALabel: 'النموذج الأول — Google Cloud Speech (gs_result)',
      modelBLabel: 'النموذج الثاني — Mozilla DeepSpeech (ds_result)',
      runComparison: 'تشغيل المقارنة وإضافة للسجل',
      exportCsv: 'تصدير سجل النتائج CSV',
      clearLog: 'مسح السجل',
      compareHistoryTitle: 'جدول نتائج التجارب (متوافق مع مخرجات compare_models.py)',
      audioToolTitle: 'معالج الصوت للتدريب — 16kHz 16-bit Mono WAV',
      audioToolDesc: 'نسخة متصفح مباشرة من preprocess_data.py وutils/audio.py: يفحص خلو التسجيل من الصمت ويعيد تشكيل التردد إلى 16,000 هرتز قناة أحادية.',
      dropzonePrompt: 'اسحب ملفاً صوتياً (MP3 / WAV / M4A / WebM) أو انقر للاختيار',
      dropzoneLocalNote: 'تتم المعالجة محلياً داخل المتصفح بالكامل عبر Web Audio API دون رفع أي ملفات لخوادم خارجية.',
      audioOrigRate: 'التردد الأصلي',
      audioDuration: 'المدة',
      audioChannels: 'القنوات',
      audioEmptyCheck: 'فحص الصمت (is_empty)',
      download16k: 'تحويل وتحميل 16kHz Mono WAV',
      vocabToolTitle: 'مولّد الأبجدية والمفردات وملف DeepSpeech CSV',
      vocabToolDesc: 'تنفيذ مباشر في المتصفح لملفات generate_alphabet.py وgenerate_vocabulary.py وgenerate_csv_deepspeech.py على بيانات data/quran.json الحقيقية.',
      toolsScopeLabel: 'نطاق البيانات',
      computeCorpus: 'استخراج الأبجدية والمفردات',
      corpusAyahs: 'عدد الآيات',
      corpusChars: 'الحروف الفريدة (alphabet)',
      corpusTotalWords: 'إجمالي الكلمات',
      corpusUniqueWords: 'المفردات الفريدة',
      explorerTitle: 'مستكشف بيانات quran.json (النص العثماني مقابل نص التدريب)',
      explorerDesc: 'استعرض النص العثماني (displayText) والنص الإملائي المجرّد من التشكيل (text) المستخدم لتدريب نماذج التعرف الصوتي.',
      filterAyahs: 'تصفية الآيات',
      docsPipelineTitle: 'خط أنابيب التعلم الآلي في TarteelAI/tarteel-ml',
      docsPipelineDesc: 'يضم المستودع الأصلي أدوات Python لمعالجة تسجيلات التلاوة وتدريب نماذج تحويل الصوت إلى نص قرآني (DeepSpeech و Keras Seq2Seq).',
      pipe1Title: 'تحميل البيانات (download.py)',
      pipe1Desc: 'تنزيل مجموعة بيانات ترتيل الصوتية (تلاوات المستخدمين المرتبطة برقم السورة والآية).',
      pipe2Title: 'تنظيف الصوت وتوحيد التردد (preprocess_data.py)',
      pipe2Desc: 'حذف الملفات الفارغة وتحويل كافة التسجيلات إلى WAV أحادي 16-bit بتردد 16000 Hz باستخدام FFmpeg وPydub.',
      pipe3Title: 'تقسيم البيانات وتوليد قوائم DeepSpeech',
      pipe3Desc: 'تقسيم البيانات إلى Train / Val / Test وتوليد alphabet.txt وملفات CSV المتوافقة مع Mozilla DeepSpeech.',
      pipe4Title: 'التدريب ومقارنة النماذج (training/ & compare_models/)',
      pipe4Desc: 'تدريب نماذج Keras / Seq2Seq / DeepSpeech ثم مقارنة دقة التعرف باستخدام مسافة Levenshtein المطبّعة.',
      docsStructureTitle: 'ملفات المستودع الأصلي',
      docsQuickstartTitle: 'التثبيت السريع لمشروع Python',
      docsPagesNote: 'ملاحظة: يستضيف GitHub Pages مواقع ثابتة (HTML/CSS/JS)، لذلك جرى بناء محرك المطابقة ومحلل الصوت 16kHz WAV ومولّد الأبجدية بالكامل بتقنيات الويب (Web Speech API + Web Audio API + Levenshtein) للعمل الفوري دون خادم، مع توفير كامل أوامر Python أعلاه لتدريب النماذج محلياً أو على GPU.',
      footerCopy: 'مبني على بيانات ومنهجية مستودع TarteelAI/tarteel-ml (رخصة MIT) — يعمل بالكامل على GitHub Pages.',
      exactMatch: 'تطابق تام ✓',
      partialMatch: 'تطابق جزئي',
      lowMatch: 'تطابق منخفض',
      verifyThisAyah: 'اختبار التسميع لهذه الآية',
      copyJson: 'نسخ JSON',
      copied: 'تم النسخ',
      noMatches: 'لم يتم العثور على آية مطابقة لهذا النص. جرّب تلاوة أو كتابة كلمات أطول.',
      readyLabel: 'جاهز ✓',
      loadingLabel: 'جارٍ التحميل...',
      allQuranOption: 'القرآن الكريم كاملاً (114 سورة — 6,236 آية)',
      validAudio: 'صالح (غير صامت)',
      emptyAudio: 'فارغ / صامت!',
    },
    en: {
      brandTitle: 'Tarteel ML',
      brandSub: 'TarteelAI / tarteel-ml',
      tabRecite: 'Recitation ASR',
      tabCompare: 'Compare Models',
      tabTools: 'Dataset & Audio',
      tabDocs: 'Repo Pipeline',
      heroTitle: 'Tarteel Quranic Machine Learning Studio',
      heroLead: 'An interactive web studio powered directly by TarteelAI/tarteel-ml data and algorithms: identify recited ayahs via microphone, score transcripts with Levenshtein metrics, and preprocess recordings to 16kHz WAV in-browser.',
      statSurahs: 'Surahs',
      statAyahs: 'Ayahs',
      statDataset: 'quran.json status',
      modeDiscover: 'Auto-Identify Ayah',
      modeVerify: 'Guided Recitation Test',
      speechLocaleLabel: 'Speech locale:',
      selectSurah: 'Surah',
      selectAyah: 'Ayah',
      hifzMask: 'Hifz mode (hide text)',
      randomAyah: 'Random Ayah',
      revealAyah: 'Peek text',
      startReciting: 'Start Microphone Recitation',
      stopReciting: 'Stop Listening',
      micReady: 'Ready for microphone or text input',
      micListening: 'Listening to your recitation...',
      micUnsupported: 'Web Speech API unavailable in this browser — you can type or test samples below.',
      exportWav16k: 'Export 16kHz WAV',
      transcriptLabel: 'Captured Transcript (or type recitation to match immediately)',
      clear: 'Clear',
      analyzeNow: 'Analyze & Match',
      quickSamples: 'Quick samples:',
      discoverResultsTitle: 'Matching Ayahs in Tarteel Dataset',
      discoverEmpty: 'Start reciting with the microphone or click a quick sample above to identify verses across all 6,236 ayahs.',
      verifyResultsTitle: 'Recitation Evaluation Report (compare_models.py logic)',
      metricNormScore: 'Normalized Score (norm_score)',
      metricLevenshtein: 'Levenshtein Distance',
      metricWer: 'Word Error Rate (WER)',
      metricCer: 'Character Error Rate (CER)',
      legendOk: 'Matched',
      legendSub: 'Substituted',
      legendDel: 'Missing word',
      legendIns: 'Extra word',
      verifyEmpty: 'Recite the selected ayah or enter text to see word-by-word alignment.',
      compareTitle: 'Speech Model Comparator (compare_models.py)',
      compareDesc: 'In-browser implementation of compare_models/compare_models.py computing Levenshtein score, norm_score, exact/partial matches, and CSV export.',
      loadPreset: 'Load Sample',
      partialThreshold: 'Partial Match Threshold (%)',
      groundTruth: 'Ground Truth Reference:',
      modelALabel: 'Model A — Google Cloud Speech (gs_result)',
      modelBLabel: 'Model B — Mozilla DeepSpeech (ds_result)',
      runComparison: 'Run Comparison & Log',
      exportCsv: 'Export Results CSV',
      clearLog: 'Clear Log',
      compareHistoryTitle: 'Experiment Results Log (compare_models.py CSV schema)',
      audioToolTitle: '16kHz 16-bit Mono WAV Audio Preprocessor',
      audioToolDesc: 'Client-side port of preprocess_data.py & utils/audio.py: validates non-empty audio and resamples to 16,000 Hz mono PCM WAV for ML training.',
      dropzonePrompt: 'Drop an audio file (MP3 / WAV / M4A / WebM) or click to select',
      dropzoneLocalNote: 'Processed 100% locally in your browser via Web Audio API — no server upload.',
      audioOrigRate: 'Original Sample Rate',
      audioDuration: 'Duration',
      audioChannels: 'Channels',
      audioEmptyCheck: 'Silence Check (is_empty)',
      download16k: 'Convert & Download 16kHz Mono WAV',
      vocabToolTitle: 'Alphabet, Vocabulary & DeepSpeech CSV Generator',
      vocabToolDesc: 'In-browser execution of generate_alphabet.py, generate_vocabulary.py, and generate_csv_deepspeech.py against live data/quran.json.',
      toolsScopeLabel: 'Corpus Scope',
      computeCorpus: 'Extract Alphabet & Vocab',
      corpusAyahs: 'Ayahs',
      corpusChars: 'Unique Characters',
      corpusTotalWords: 'Total Words',
      corpusUniqueWords: 'Unique Vocabulary',
      explorerTitle: 'quran.json Explorer (Uthmani vs ASR Text)',
      explorerDesc: 'Inspect Uthmani displayText alongside stripped ASR training text for every ayah.',
      filterAyahs: 'Filter Ayahs',
      docsPipelineTitle: 'TarteelAI/tarteel-ml ML Pipeline',
      docsPipelineDesc: 'The upstream repository contains Python pipelines for preprocessing Quranic audio recordings and training ASR models (DeepSpeech & Keras Seq2Seq).',
      pipe1Title: 'Download Dataset (download.py)',
      pipe1Desc: 'Fetch the Tarteel audio dataset linking recitation clips to surah & ayah numbers.',
      pipe2Title: 'Preprocess & Resample Audio (preprocess_data.py)',
      pipe2Desc: 'Remove silent/empty clips and convert all recordings to 16-bit 16000 Hz mono WAV.',
      pipe3Title: 'Split & Generate DeepSpeech Manifests',
      pipe3Desc: 'Create train/val/test CSV splits, alphabet.txt, and DeepSpeech training CSVs.',
      pipe4Title: 'Train & Compare Models (training/ & compare_models/)',
      pipe4Desc: 'Train Keras/Seq2Seq/DeepSpeech models and benchmark accuracy with normalized Levenshtein distance.',
      docsStructureTitle: 'Upstream Repository Modules',
      docsQuickstartTitle: 'Python Local Setup',
      docsPagesNote: 'Note: GitHub Pages serves static web apps (HTML/CSS/JS), so recitation recognition, Levenshtein scoring, alphabet generation, and 16kHz WAV conversion run directly in your browser without a backend server.',
      footerCopy: 'Built on TarteelAI/tarteel-ml data & methodology (MIT License) — running live on GitHub Pages.',
      exactMatch: 'Exact Match ✓',
      partialMatch: 'Partial Match',
      lowMatch: 'Low Match',
      verifyThisAyah: 'Verify this Ayah',
      copyJson: 'Copy JSON',
      copied: 'Copied',
      noMatches: 'No matching ayah found. Try reciting or typing a slightly longer phrase.',
      readyLabel: 'Ready ✓',
      loadingLabel: 'Loading...',
      allQuranOption: 'Full Quran (114 Surahs — 6,236 Ayahs)',
      validAudio: 'Valid (non-empty)',
      emptyAudio: 'Empty / silent!',
    },
  };

  const REPO_FILES = [
    { path: 'data/quran.json', ar: 'النص القرآني الكامل بصيغتي displayText (عثماني) و text (للتدريب).', en: 'Full Quran JSON with Uthmani displayText and ASR text.' },
    { path: 'download.py', ar: 'تحميل مجموعة بيانات ترتيل الصوتية من السحابة.', en: 'Downloads the Tarteel audio recitation dataset.' },
    { path: 'preprocess_data.py', ar: 'فحص الملفات الفارغة وتحويل الصوتيات إلى 16kHz 16-bit WAV.', en: 'Validates non-empty clips and resamples to 16kHz 16-bit WAV.' },
    { path: 'create_train_test_split.py', ar: 'تقسيم البيانات إلى ملفات CSV للتدريب والتحقق والاختبار.', en: 'Generates train, validation, and test CSV splits.' },
    { path: 'generate_alphabet.py', ar: 'استخراج جميع الحروف العربية الفريدة في القرآن لملف alphabet.txt.', en: 'Extracts all unique Quranic characters into alphabet.txt.' },
    { path: 'generate_vocabulary.py', ar: 'توليد قائمة المفردات القرآنية لنموذج اللغة (Language Model).', en: 'Builds vocabulary file for ASR language modeling.' },
    { path: 'generate_csv_deepspeech.py', ar: 'تجهيز ملفات CSV المتوافقة مع Mozilla DeepSpeech.', en: 'Creates CSV manifests formatted for Mozilla DeepSpeech.' },
    { path: 'compare_models/compare_models.py', ar: 'مقارنة دقة Google Speech مقابل DeepSpeech عبر مسافة Levenshtein.', en: 'Benchmarks Google Cloud Speech vs DeepSpeech using Levenshtein.' },
    { path: 'training/train_recitation_to_text.py', ar: 'تدريب نماذج تحويل التلاوة الصوتية إلى نص قرآني.', en: 'Training pipeline for recitation-to-text models.' },
    { path: 'gradio/Test Audio Interface.ipynb', ar: 'واجهة Gradio لتجربة التلاوة الصوتية عبر المايكروفون.', en: 'Gradio microphone interface notebook for live testing.' },
    { path: 'utils/quran_helper.py', ar: 'فئة Quran helper لتحميل السور والآيات من data/quran.json.', en: 'Quran helper class for surah/ayah lookup.' },
    { path: 'utils/audio.py', ar: 'أدوات قراءة بيانات الصوت والتحويل باستخدام sox/pydub/librosa.', en: 'Audio inspection and format conversion utilities.' },
  ];

  // =========================================================================
  // DOM References
  // =========================================================================
  const $ = (id) => document.getElementById(id);

  // =========================================================================
  // Arabic Text Normalization & Levenshtein Metrics
  // =========================================================================
  const DIACRITICS_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
  const NON_ARABIC_RE = /[^\u0621-\u064A\s]/g;

  function normalizeArabic(text) {
    if (!text) return '';
    return String(text)
      .replace(DIACRITICS_RE, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(NON_ARABIC_RE, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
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

  function alignWords(refWords, hypWords, displayWords) {
    const m = refWords.length;
    const n = hypWords.length;
    const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = refWords[i - 1] === hypWords[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,       // deletion
          dp[i][j - 1] + 1,       // insertion
          dp[i - 1][j - 1] + cost // match / sub
        );
      }
    }

    // Backtrack
    const ops = [];
    let i = m;
    let j = n;
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] && refWords[i - 1] === hypWords[j - 1]) {
        ops.push({ type: 'ok', ref: displayWords[i - 1] || refWords[i - 1], hyp: hypWords[j - 1] });
        i--; j--;
      } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
        ops.push({ type: 'sub', ref: displayWords[i - 1] || refWords[i - 1], hyp: hypWords[j - 1] });
        i--; j--;
      } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
        ops.push({ type: 'del', ref: displayWords[i - 1] || refWords[i - 1], hyp: '' });
        i--;
      } else {
        ops.push({ type: 'ins', ref: '', hyp: hypWords[j - 1] });
        j--;
      }
    }
    ops.reverse();
    return { wordEdits: dp[m][n], ops };
  }

  function evaluateRecitation(referencePlain, referenceDisplay, hypothesisRaw, partialThreshold = 0.75) {
    const refNorm = normalizeArabic(referencePlain);
    const hypNorm = normalizeArabic(hypothesisRaw);
    const maxLen = Math.max(refNorm.length, hypNorm.length);
    const distance = levenshtein(refNorm, hypNorm);
    const normScore = maxLen > 0 ? Math.max(0, (maxLen - distance) / maxLen) : 0;
    const cer = refNorm.length > 0 ? distance / refNorm.length : 0;

    const refWords = refNorm ? refNorm.split(' ') : [];
    const hypWords = hypNorm ? hypNorm.split(' ') : [];
    const dispRaw = (referenceDisplay || referencePlain || '').trim().split(/\s+/).filter(Boolean);
    const displayWords = dispRaw.length === refWords.length ? dispRaw : refWords;

    const { wordEdits, ops } = alignWords(refWords, hypWords, displayWords);
    const wer = refWords.length > 0 ? wordEdits / refWords.length : 0;

    return {
      refNorm,
      hypNorm,
      distance,
      normScore,
      cer,
      wer,
      wordEdits,
      isExactMatch: refNorm.length > 0 && distance === 0,
      isPartialMatch: normScore >= partialThreshold,
      ops,
    };
  }

  // =========================================================================
  // Fast Full-Quran Discovery Engine (all 6,236 ayahs + 2-ayah windows)
  // =========================================================================
  function buildSearchIndex() {
    state.flatAyahs = [];
    state.wordIndex = new Map();

    for (const surah of SURAHS) {
      const sObj = state.quran[String(surah.num)];
      if (!sObj) continue;
      for (let a = 1; a <= surah.ayahs; a++) {
        const entry = sObj[String(a)];
        if (!entry) continue;
        const norm = normalizeArabic(entry.t);
        const words = norm ? norm.split(' ') : [];
        const idx = state.flatAyahs.length;
        state.flatAyahs.push({
          surah: surah.num,
          ayah: a,
          surahAr: surah.ar,
          surahEn: surah.en,
          d: entry.d,
          t: entry.t,
          norm,
          words,
        });
        const uniqueWords = new Set(words);
        for (const w of uniqueWords) {
          if (w.length < 2) continue;
          let bucket = state.wordIndex.get(w);
          if (!bucket) {
            bucket = [];
            state.wordIndex.set(w, bucket);
          }
          bucket.push(idx);
        }
      }
    }
  }

  function searchQuranByRecitation(rawQuery, limit = 6) {
    const t0 = performance.now();
    const qNorm = normalizeArabic(rawQuery);
    if (!qNorm || qNorm.length < 3 || !state.flatAyahs.length) {
      return { results: [], elapsedMs: 0 };
    }

    const qWords = qNorm.split(' ').filter(Boolean);
    const candidateHits = new Map();

    // 1) Inverted index lookup (exact + prefix fallback for short queries)
    for (const qw of qWords) {
      if (qw.length < 2) continue;
      const exactList = state.wordIndex.get(qw);
      if (exactList) {
        const weight = exactList.length > 400 ? 0.6 : 1.5;
        for (let k = 0; k < exactList.length; k++) {
          const idx = exactList[k];
          candidateHits.set(idx, (candidateHits.get(idx) || 0) + weight);
        }
      }
    }

    // Fallback scan if user had typos on all words
    let candidateIndices;
    if (candidateHits.size === 0) {
      candidateIndices = [];
      for (let i = 0; i < state.flatAyahs.length; i++) {
        if (state.flatAyahs[i].norm.includes(qNorm.slice(0, Math.min(8, qNorm.length)))) {
          candidateIndices.push(i);
        }
      }
      if (candidateIndices.length === 0) {
        // Broad scan of reasonable length ayahs
        for (let i = 0; i < state.flatAyahs.length; i++) {
          if (Math.abs(state.flatAyahs[i].norm.length - qNorm.length) < Math.max(40, qNorm.length)) {
            candidateIndices.push(i);
          }
        }
      }
    } else {
      candidateIndices = Array.from(candidateHits.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 140)
        .map(([idx]) => idx);
    }

    const scored = [];
    const seenKeys = new Set();

    const scoreCandidate = (normText, displayText, plainText, surah, ayahStart, ayahEnd, surahAr, surahEn) => {
      const key = `${surah}:${ayahStart}-${ayahEnd}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);

      // Substring / prefix bonus when reciting part of a long ayah (e.g. Ayatul Kursi)
      let charSim;
      if (normText.includes(qNorm)) {
        const coverage = qNorm.length / normText.length;
        charSim = 0.84 + 0.16 * coverage;
      } else if (qNorm.includes(normText) && normText.length >= 8) {
        const coverage = normText.length / qNorm.length;
        charSim = 0.78 + 0.2 * coverage;
      } else {
        // If candidate is much longer than query, compare against best sliding window of words
        const candWords = normText.split(' ');
        let targetStr = normText;
        if (candWords.length > qWords.length + 4 && qWords.length >= 2) {
          let bestWin = normText;
          let bestOverlap = -1;
          const qSet = new Set(qWords);
          const winSize = Math.min(candWords.length, qWords.length + 2);
          for (let s = 0; s <= candWords.length - winSize; s++) {
            let ov = 0;
            for (let w = s; w < s + winSize; w++) {
              if (qSet.has(candWords[w])) ov++;
            }
            if (ov > bestOverlap) {
              bestOverlap = ov;
              bestWin = candWords.slice(s, s + winSize).join(' ');
            }
          }
          targetStr = bestWin;
        }
        const maxL = Math.max(targetStr.length, qNorm.length);
        const dist = levenshtein(targetStr, qNorm);
        charSim = maxL > 0 ? Math.max(0, (maxL - dist) / maxL) : 0;
      }

      // Word overlap factor
      const cWords = normText.split(' ');
      const cSet = new Set(cWords);
      let matchedW = 0;
      for (const qw of qWords) {
        if (cSet.has(qw)) matchedW++;
      }
      const recall = qWords.length ? matchedW / qWords.length : 0;
      const finalScore = charSim * 0.7 + recall * 0.3;

      if (finalScore >= 0.34) {
        const fullMax = Math.max(normText.length, qNorm.length);
        const fullDist = levenshtein(normText, qNorm);
        const exactNormScore = fullMax ? Math.max(0, (fullMax - fullDist) / fullMax) : 0;
        scored.push({
          surah,
          ayah: ayahStart,
          ayahEnd,
          surahAr,
          surahEn,
          d: displayText,
          t: plainText,
          score: Math.min(1, finalScore),
          normScore: exactNormScore,
          distance: fullDist,
        });
      }
    };

    for (const idx of candidateIndices) {
      const item = state.flatAyahs[idx];
      scoreCandidate(item.norm, item.d, item.t, item.surah, item.ayah, item.ayah, item.surahAr, item.surahEn);

      // Check 2-ayah consecutive pair if query is longer than single ayah
      if (qWords.length > item.words.length + 1 && idx + 1 < state.flatAyahs.length) {
        const next = state.flatAyahs[idx + 1];
        if (next.surah === item.surah) {
          scoreCandidate(
            `${item.norm} ${next.norm}`,
            `${item.d} ﴿${toArabicDigits(item.ayah)}﴾ ${next.d}`,
            `${item.t} ${next.t}`,
            item.surah,
            item.ayah,
            next.ayah,
            item.surahAr,
            item.surahEn
          );
        }
      }
    }

    scored.sort((a, b) => b.score - a.score);
    const elapsedMs = Math.round(performance.now() - t0);
    return { results: scored.slice(0, limit), elapsedMs };
  }

  // =========================================================================
  // 16kHz 16-bit Mono WAV Encoder (Browser Port of preprocess_data.py)
  // =========================================================================
  async function convertAudioBufferTo16kWav(audioBuffer) {
    const targetRate = 16000;
    const duration = audioBuffer.duration;
    const targetLength = Math.max(1, Math.ceil(duration * targetRate));

    const offlineCtx = new OfflineAudioContext(1, targetLength, targetRate);
    const src = offlineCtx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(offlineCtx.destination);
    src.start(0);

    const rendered = await offlineCtx.startRendering();
    const samples = rendered.getChannelData(0);
    return encodePcmWav(samples, targetRate);
  }

  function encodePcmWav(samples, sampleRate) {
    const numChannels = 1;
    const bitsPerSample = 16;
    const bytesPerSample = bitsPerSample / 8;
    const dataLength = samples.length * bytesPerSample;
    const buffer = new ArrayBuffer(44 + dataLength);
    const view = new DataView(buffer);

    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataLength, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true); // PCM chunk size
    view.setUint16(20, 1, true);  // PCM format
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
    view.setUint16(32, numChannels * bytesPerSample, true);
    view.setUint16(34, bitsPerSample, true);
    writeStr(36, 'data');
    view.setUint32(40, dataLength, true);

    let offset = 44;
    for (let i = 0; i < samples.length; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
    return new Blob([buffer], { type: 'audio/wav' });
  }

  function computeRmsDb(audioBuffer) {
    const ch = audioBuffer.getChannelData(0);
    let sumSq = 0;
    const step = Math.max(1, Math.floor(ch.length / 50000));
    let count = 0;
    for (let i = 0; i < ch.length; i += step) {
      sumSq += ch[i] * ch[i];
      count++;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, count));
    return rms > 1e-9 ? 20 * Math.log10(rms) : -120;
  }

  // =========================================================================
  // UI Helpers
  // =========================================================================
  function t(key) {
    return (I18N[state.lang] && I18N[state.lang][key]) || I18N.ar[key] || key;
  }

  function toArabicDigits(n) {
    if (state.lang === 'en') return String(n);
    return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2600);
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function renderDiffHtml(ops) {
    if (!ops || !ops.length) return '';
    return ops.map((op) => {
      if (op.type === 'ok') {
        return `<span class="tok tok-ok">${escapeHtml(op.ref)}</span>`;
      }
      if (op.type === 'sub') {
        return `<span class="tok tok-sub"><span>${escapeHtml(op.ref)}</span><span class="tok-got">← ${escapeHtml(op.hyp)}</span></span>`;
      }
      if (op.type === 'del') {
        return `<span class="tok tok-del" title="Missing">${escapeHtml(op.ref)}</span>`;
      }
      return `<span class="tok tok-ins" title="Extra">+ ${escapeHtml(op.hyp)}</span>`;
    }).join('');
  }

  // =========================================================================
  // Theme & Language Switching
  // =========================================================================
  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('tarteel_ml_theme', theme);
    $('themeIconSun').hidden = theme !== 'dark';
    $('themeIconMoon').hidden = theme === 'dark';
    drawIdleWaveform();
  }

  function applyLang(lang) {
    state.lang = lang;
    localStorage.setItem('tarteel_ml_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $('langToggle').textContent = lang === 'ar' ? 'EN' : 'عربي';

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key && I18N[lang][key]) {
        el.textContent = I18N[lang][key];
      }
    });

    $('transcriptInput').placeholder = lang === 'ar'
      ? 'اتلُ آية بالمايكروفون أو اكتب نصاً مثل: قل هو الله أحد...'
      : 'Recite an ayah into your mic or type Arabic text (e.g. قل هو الله أحد)...';

    $('explorerSearchInput').placeholder = lang === 'ar'
      ? 'ابحث بكلمة أو رقم آية...'
      : 'Filter by word or ayah number...';

    $('statStatus').textContent = state.quran ? t('readyLabel') : t('loadingLabel');
    if (state.isRecording) {
      $('micBtnLabel').textContent = t('stopReciting');
      $('micStatusText').textContent = t('micListening');
    }

    document.querySelectorAll('.copy-btn').forEach((btn) => {
      btn.textContent = lang === 'ar' ? 'نسخ' : 'Copy';
    });

    populateSurahSelects();
    renderRepoFiles();
    if (state.quran) {
      updateVerifyTargetDisplay();
      updateCompareGroundTruth();
      renderExplorerList();
      runCurrentRecitationAnalysis();
    }
  }

  // =========================================================================
  // Populate Surah & Ayah Selectors
  // =========================================================================
  function populateSurahSelects() {
    const targets = ['verifySurahSelect', 'cmpSurahSelect', 'explorerSurahSelect'];
    for (const id of targets) {
      const sel = $(id);
      const prev = sel.value || '1';
      sel.innerHTML = SURAHS.map((s) => {
        const label = state.lang === 'ar'
          ? `${s.num}. سورة ${s.ar} (${s.ayahs})`
          : `${s.num}. ${s.en} — ${s.ar} (${s.ayahs})`;
        return `<option value="${s.num}">${escapeHtml(label)}</option>`;
      }).join('');
      sel.value = prev;
    }

    // Scope selector for alphabet/vocab tool
    const scopeSel = $('toolsScopeSelect');
    const prevScope = scopeSel.value || 'all';
    const surahOpts = SURAHS.map((s) => {
      const label = state.lang === 'ar'
        ? `${s.num}. سورة ${s.ar} (${s.ayahs} آية)`
        : `${s.num}. ${s.en} (${s.ayahs} ayahs)`;
      return `<option value="${s.num}">${escapeHtml(label)}</option>`;
    }).join('');
    scopeSel.innerHTML = `<option value="all">${escapeHtml(t('allQuranOption'))}</option>${surahOpts}`;
    scopeSel.value = prevScope;

    populateAyahSelect('verifySurahSelect', 'verifyAyahSelect');
    populateAyahSelect('cmpSurahSelect', 'cmpAyahSelect');
  }

  function populateAyahSelect(surahSelId, ayahSelId) {
    const surahNum = Number($(surahSelId).value) || 1;
    const surah = SURAHS.find((s) => s.num === surahNum) || SURAHS[0];
    const ayahSel = $(ayahSelId);
    const prev = Number(ayahSel.value) || 1;
    let html = '';
    for (let i = 1; i <= surah.ayahs; i++) {
      html += `<option value="${i}">${i}</option>`;
    }
    ayahSel.innerHTML = html;
    ayahSel.value = String(Math.min(prev, surah.ayahs));
  }

  // =========================================================================
  // Tab & Recitation Mode Switching
  // =========================================================================
  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.panel').forEach((panel) => {
      panel.hidden = panel.id !== `panel-${tabName}`;
    });
    if (tabName === 'tools' && state.quran && !state.lastCorpusStats) {
      runCorpusExtraction();
    }
  }

  function setReciteMode(mode) {
    state.reciteMode = mode;
    $('modeDiscoverBtn').classList.toggle('active', mode === 'discover');
    $('modeVerifyBtn').classList.toggle('active', mode === 'verify');
    $('verifyTargetCard').hidden = mode !== 'verify';
    $('discoverResultsBlock').hidden = mode !== 'discover';
    $('verifyResultsBlock').hidden = mode !== 'verify';
    runCurrentRecitationAnalysis();
  }

  // =========================================================================
  // Verify Target Display
  // =========================================================================
  function getSelectedAyahObj(surahSelId, ayahSelId) {
    if (!state.quran) return null;
    const s = $(surahSelId).value || '1';
    const a = $(ayahSelId).value || '1';
    const entry = state.quran[s] && state.quran[s][a];
    const surahMeta = SURAHS.find((x) => String(x.num) === String(s));
    return entry ? { surah: Number(s), ayah: Number(a), d: entry.d, t: entry.t, meta: surahMeta } : null;
  }

  function updateVerifyTargetDisplay() {
    const obj = getSelectedAyahObj('verifySurahSelect', 'verifyAyahSelect');
    if (!obj) return;
    $('verifyAyahRef').textContent = state.lang === 'ar'
      ? `سورة ${obj.meta.ar} — الآية ${toArabicDigits(obj.ayah)}`
      : `Surah ${obj.meta.en} (${obj.meta.ar}) — Ayah ${obj.ayah}`;
    $('verifyAyahUthmani').textContent = obj.d;
    $('verifyAyahPlain').textContent = `ASR text: ${obj.t}`;
    const masked = $('hifzMaskToggle').checked;
    $('verifyAyahUthmani').classList.toggle('masked', masked);
    $('verifyAyahPlain').hidden = masked;
    $('revealHintBtn').hidden = !masked;
  }

  // =========================================================================
  // Recitation Analysis (Discover or Verify)
  // =========================================================================
  function runCurrentRecitationAnalysis() {
    if (!state.quran) return;
    const input = $('transcriptInput').value.trim();

    if (state.reciteMode === 'discover') {
      const list = $('discoverMatchList');
      if (!input) {
        $('discoverTimingHint').textContent = '';
        list.innerHTML = `<div class="empty-state">${escapeHtml(t('discoverEmpty'))}</div>`;
        return;
      }
      const { results, elapsedMs } = searchQuranByRecitation(input, 6);
      $('discoverTimingHint').textContent = `${results.length} matches • ${elapsedMs} ms`;
      if (!results.length) {
        list.innerHTML = `<div class="empty-state">${escapeHtml(t('noMatches'))}</div>`;
        return;
      }

      list.innerHTML = results.map((r, idx) => {
        const pct = Math.round(r.score * 100);
        const ayahRange = r.ayah === r.ayahEnd
          ? (state.lang === 'ar' ? `الآية ${toArabicDigits(r.ayah)}` : `Ayah ${r.ayah}`)
          : (state.lang === 'ar' ? `الآيات ${toArabicDigits(r.ayah)}–${toArabicDigits(r.ayahEnd)}` : `Ayahs ${r.ayah}–${r.ayahEnd}`);
        const surahLabel = state.lang === 'ar' ? `سورة ${r.surahAr}` : `${r.surahEn} (${r.surahAr})`;
        return `
          <article class="match-item ${idx === 0 ? 'top-match' : ''}">
            <div class="match-item-head">
              <div class="match-surah-title">
                <span class="rank-num">#${idx + 1}</span>
                <span>${escapeHtml(surahLabel)} — ${escapeHtml(ayahRange)}</span>
              </div>
              <div class="score-bar-wrap">
                <div class="score-meter"><div class="score-meter-fill" style="width:${pct}%"></div></div>
                <span class="score-pct">${pct}%</span>
              </div>
            </div>
            <p class="quran-text quran-text-md" lang="ar" dir="rtl">${escapeHtml(r.d)}</p>
            <div class="match-footer">
              <span>surah=${r.surah} • ayah=${r.ayah} • edit_dist=${r.distance} • norm_score=${(r.normScore * 100).toFixed(1)}%</span>
              <button type="button" class="btn-secondary btn-xs verify-jump-btn" data-surah="${r.surah}" data-ayah="${r.ayah}">
                ${escapeHtml(t('verifyThisAyah'))}
              </button>
            </div>
          </article>
        `;
      }).join('');
    } else {
      const target = getSelectedAyahObj('verifySurahSelect', 'verifyAyahSelect');
      if (!target) return;
      if (!input) {
        $('mNormScore').textContent = '—';
        $('mEditDist').textContent = '—';
        $('mWer').textContent = '—';
        $('mCer').textContent = '—';
        $('verifyVerdictBadge').textContent = '';
        $('verifyVerdictBadge').className = 'match-verdict';
        $('verifyDiffOutput').innerHTML = `<span class="muted-note">${escapeHtml(t('verifyEmpty'))}</span>`;
        return;
      }

      const res = evaluateRecitation(target.t, target.d, input, 0.75);
      $('mNormScore').textContent = `${(res.normScore * 100).toFixed(1)}%`;
      $('mEditDist').textContent = String(res.distance);
      $('mWer').textContent = `${(res.wer * 100).toFixed(1)}%`;
      $('mCer').textContent = `${(res.cer * 100).toFixed(1)}%`;

      const badge = $('verifyVerdictBadge');
      if (res.isExactMatch) {
        badge.textContent = t('exactMatch');
        badge.className = 'match-verdict verdict-exact';
      } else if (res.isPartialMatch) {
        badge.textContent = t('partialMatch');
        badge.className = 'match-verdict verdict-partial';
      } else {
        badge.textContent = t('lowMatch');
        badge.className = 'match-verdict verdict-low';
      }

      $('verifyDiffOutput').innerHTML = renderDiffHtml(res.ops);
    }
  }

  // =========================================================================
  // Live Microphone Speech Recognition + Waveform Canvas + Audio Recording
  // =========================================================================
  function drawIdleWaveform() {
    const canvas = $('waveformCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const style = getComputedStyle(document.documentElement);
    const barColor = style.getPropertyValue('--border-strong').trim() || '#cfc5b1';
    ctx.strokeStyle = barColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
  }

  function startWaveformLoop() {
    const canvas = $('waveformCanvas');
    const ctx = canvas.getContext('2d');
    const analyser = state.analyser;
    const data = new Uint8Array(analyser.fftSize);

    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#0e6b4f';

    const draw = () => {
      if (!state.isRecording || !state.analyser) return;
      state.rafId = requestAnimationFrame(draw);
      analyser.getByteTimeDomainData(data);

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.lineWidth = 2.2;
      ctx.strokeStyle = accent;
      ctx.beginPath();
      const slice = w / data.length;
      let x = 0;
      for (let i = 0; i < data.length; i++) {
        const v = data[i] / 128.0;
        const y = (v * h) / 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        x += slice;
      }
      ctx.lineTo(w, h / 2);
      ctx.stroke();
    };
    draw();
  }

  async function startRecording() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

    state.isRecording = true;
    $('micToggleBtn').classList.add('recording');
    $('micToggleBtn').setAttribute('aria-pressed', 'true');
    $('micBtnLabel').textContent = t('stopReciting');
    $('micStatusText').textContent = t('micListening');

    // 1) Microphone audio stream for waveform & WAV export
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        state.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const source = state.audioCtx.createMediaStreamSource(state.mediaStream);
        state.analyser = state.audioCtx.createAnalyser();
        state.analyser.fftSize = 1024;
        source.connect(state.analyser);
        startWaveformLoop();

        state.audioChunks = [];
        if (typeof MediaRecorder !== 'undefined') {
          state.mediaRecorder = new MediaRecorder(state.mediaStream);
          state.mediaRecorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) state.audioChunks.push(ev.data);
          };
          state.mediaRecorder.onstop = () => {
            if (state.audioChunks.length) {
              state.lastRecBlob = new Blob(state.audioChunks, { type: state.mediaRecorder.mimeType || 'audio/webm' });
              $('recPlayback').src = URL.createObjectURL(state.lastRecBlob);
              $('recordingActions').hidden = false;
            }
          };
          state.mediaRecorder.start();
        }
      } catch (err) {
        $('micStatusText').textContent = state.lang === 'ar'
          ? 'تعذّر الوصول إلى المايكروفون — يرجى السماح بالإذن أو استخدام الإدخال النصي.'
          : 'Microphone permission denied — please allow access or type below.';
        stopRecording();
        return;
      }
    }

    // 2) Web Speech API Arabic Recognition
    if (SpeechRec) {
      const rec = new SpeechRec();
      rec.lang = $('speechLangSelect').value || 'ar-SA';
      rec.continuous = true;
      rec.interimResults = true;
      let finalTranscript = '';

      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += (finalTranscript ? ' ' : '') + piece.trim();
          } else {
            interim += piece;
          }
        }
        const combined = `${finalTranscript} ${interim}`.trim();
        $('transcriptInput').value = combined;
        runCurrentRecitationAnalysis();
      };

      rec.onerror = (ev) => {
        if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
          $('micStatusText').textContent = `Speech API: ${ev.error}`;
        }
      };

      rec.onend = () => {
        if (state.isRecording) {
          // Restart smoothly while user is still reciting
          try { rec.start(); } catch (_) { /* ignore */ }
        }
      };

      state.recognition = rec;
      try { rec.start(); } catch (_) { /* ignore */ }
    } else {
      $('micStatusText').textContent = t('micUnsupported');
    }
  }

  function stopRecording() {
    state.isRecording = false;
    $('micToggleBtn').classList.remove('recording');
    $('micToggleBtn').setAttribute('aria-pressed', 'false');
    $('micBtnLabel').textContent = t('startReciting');
    $('micStatusText').textContent = t('micReady');

    if (state.recognition) {
      try { state.recognition.onend = null; state.recognition.stop(); } catch (_) { /* ignore */ }
      state.recognition = null;
    }
    if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
      try { state.mediaRecorder.stop(); } catch (_) { /* ignore */ }
    }
    if (state.mediaStream) {
      state.mediaStream.getTracks().forEach((tr) => tr.stop());
      state.mediaStream = null;
    }
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    if (state.audioCtx) {
      try { state.audioCtx.close(); } catch (_) { /* ignore */ }
      state.audioCtx = null;
      state.analyser = null;
    }
    drawIdleWaveform();
  }

  async function exportLastRecordingAs16kWav() {
    if (!state.lastRecBlob) return;
    try {
      const arrBuf = await state.lastRecBlob.arrayBuffer();
      const tmpCtx = new (window.AudioContext || window.webkitAudioContext)();
      const decoded = await tmpCtx.decodeAudioData(arrBuf);
      await tmpCtx.close();
      const wavBlob = await convertAudioBufferTo16kWav(decoded);
      const surah = $('verifySurahSelect').value || 'recitation';
      const ayah = $('verifyAyahSelect').value || 'clip';
      triggerDownload(wavBlob, `tarteel_${surah}_${ayah}_16khz.wav`);
      showToast(state.lang === 'ar' ? 'تم تصدير التسجيل بصيغة 16kHz Mono WAV' : 'Exported 16kHz Mono WAV');
    } catch (err) {
      showToast(state.lang === 'ar' ? 'تعذّر تحويل التسجيل الصوتي' : 'Failed to convert audio');
    }
  }

  // =========================================================================
  // Tab 2: Compare Models Simulator (compare_models/compare_models.py)
  // =========================================================================
  function updateCompareGroundTruth() {
    const obj = getSelectedAyahObj('cmpSurahSelect', 'cmpAyahSelect');
    if (!obj) return;
    $('cmpGroundTruthUthmani').textContent = obj.d;
    $('cmpGroundTruthPlain').textContent = obj.t;
  }

  function loadComparePreset() {
    $('cmpSurahSelect').value = '1';
    populateAyahSelect('cmpSurahSelect', 'cmpAyahSelect');
    $('cmpAyahSelect').value = '2';
    updateCompareGroundTruth();
    $('cmpModelAInput').value = 'الحمد لله رب العالمين';
    $('cmpModelBInput').value = 'الحمد لله رب العلمين';
    runCompareModels();
  }

  function runCompareModels() {
    const target = getSelectedAyahObj('cmpSurahSelect', 'cmpAyahSelect');
    if (!target) return;
    const hypA = $('cmpModelAInput').value.trim();
    const hypB = $('cmpModelBInput').value.trim();
    if (!hypA && !hypB) {
      showToast(state.lang === 'ar' ? 'أدخل نصاً لنموذج واحد على الأقل' : 'Enter at least one model transcript');
      return;
    }

    const threshold = Math.max(0.1, Math.min(1, Number($('cmpPartialThreshold').value || 75) / 100));
    const resA = evaluateRecitation(target.t, target.d, hypA, threshold);
    const resB = evaluateRecitation(target.t, target.d, hypB, threshold);

    $('compareCardsGrid').hidden = false;

    const fillCard = (prefix, res) => {
      $(`${prefix}Norm`).textContent = `${(res.normScore * 100).toFixed(1)}%`;
      $(`${prefix}Dist`).textContent = String(res.distance);
      $(`${prefix}Wer`).textContent = `${(res.wer * 100).toFixed(1)}%`;
      const badge = $(`${prefix}Badge`);
      if (res.isExactMatch) {
        badge.textContent = t('exactMatch');
        badge.className = 'verdict-pill verdict-exact';
      } else if (res.isPartialMatch) {
        badge.textContent = t('partialMatch');
        badge.className = 'verdict-pill verdict-partial';
      } else {
        badge.textContent = t('lowMatch');
        badge.className = 'verdict-pill verdict-low';
      }
      $(`${prefix}Diff`).innerHTML = renderDiffHtml(res.ops);
    };

    fillCard('cmpA', resA);
    fillCard('cmpB', resB);

    state.compareHistory.unshift({
      file: `${target.surah}_${target.ayah}.wav`,
      surah: target.surah,
      ayah: target.ayah,
      gs_result: hypA,
      gs_exact_match: resA.isExactMatch,
      gs_partial_match: resA.isPartialMatch,
      gs_score: resA.distance,
      gs_norm_score: Number(resA.normScore.toFixed(4)),
      ds_result: hypB,
      ds_exact_match: resB.isExactMatch,
      ds_partial_match: resB.isPartialMatch,
      ds_score: resB.distance,
      ds_norm_score: Number(resB.normScore.toFixed(4)),
    });

    renderCompareHistory();
  }

  function renderCompareHistory() {
    const card = $('compareHistoryCard');
    if (!state.compareHistory.length) {
      card.hidden = true;
      return;
    }
    card.hidden = false;
    $('compareHistoryBody').innerHTML = state.compareHistory.map((row) => `
      <tr>
        <td>${row.surah}:${row.ayah}</td>
        <td>${row.gs_score}</td>
        <td>${(row.gs_norm_score * 100).toFixed(1)}%</td>
        <td>${row.gs_exact_match ? 'True' : 'False'}</td>
        <td>${row.ds_score}</td>
        <td>${(row.ds_norm_score * 100).toFixed(1)}%</td>
        <td>${row.ds_exact_match ? 'True' : 'False'}</td>
      </tr>
    `).join('');

    const n = state.compareHistory.length;
    const avgGs = state.compareHistory.reduce((s, r) => s + r.gs_norm_score, 0) / n;
    const avgDs = state.compareHistory.reduce((s, r) => s + r.ds_norm_score, 0) / n;
    $('compareAvgSummary').textContent = `N=${n} • avg_gs=${(avgGs * 100).toFixed(1)}% • avg_ds=${(avgDs * 100).toFixed(1)}%`;
  }

  function exportCompareCsv() {
    if (!state.compareHistory.length) {
      showToast(state.lang === 'ar' ? 'لا توجد تجارب مسجلة بعد' : 'No logged runs yet');
      return;
    }
    const headers = [
      'file', 'surah', 'ayah',
      'gs_result', 'gs_exact_match', 'gs_partial_match', 'gs_score', 'gs_norm_score',
      'ds_result', 'ds_exact_match', 'ds_partial_match', 'ds_score', 'ds_norm_score',
    ];
    const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = state.compareHistory.map((r) => headers.map((h) => esc(r[h])).join(','));
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'tarteel_compare_models.csv');
  }

  // =========================================================================
  // Tab 3: Audio 16kHz Preprocessor + Alphabet/Vocab + JSON Explorer
  // =========================================================================
  async function handleAudioFileUpload(file) {
    if (!file) return;
    try {
      const arrBuf = await file.arrayBuffer();
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const audioBuffer = await ctx.decodeAudioData(arrBuf);
      await ctx.close();

      state.uploadedAudioBuffer = audioBuffer;
      state.uploadedFileName = file.name.replace(/\.[^/.]+$/, '') || 'audio';

      const rmsDb = computeRmsDb(audioBuffer);
      const isEmpty = rmsDb < -65 || audioBuffer.duration < 0.05;

      $('audioOrigRate').textContent = `${audioBuffer.sampleRate} Hz`;
      $('audioDuration').textContent = `${audioBuffer.duration.toFixed(2)} s`;
      $('audioChannels').textContent = audioBuffer.numberOfChannels === 1 ? '1 (Mono)' : `${audioBuffer.numberOfChannels} (Stereo)`;
      $('audioEmptyCheck').textContent = isEmpty ? t('emptyAudio') : `${t('validAudio')} (${rmsDb.toFixed(1)} dB)`;
      $('audioToolPreview').src = URL.createObjectURL(file);
      $('audioInfoPanel').hidden = false;

      drawStaticWaveform(audioBuffer);
    } catch (err) {
      showToast(state.lang === 'ar' ? 'تعذّرت قراءة هذا الملف الصوتي' : 'Could not decode audio file');
    }
  }

  function drawStaticWaveform(audioBuffer) {
    const canvas = $('staticWaveCanvas');
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const data = audioBuffer.getChannelData(0);
    const step = Math.max(1, Math.floor(data.length / w));
    const amp = h / 2;
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#0e6b4f';

    ctx.fillStyle = accent;
    for (let i = 0; i < w; i++) {
      let min = 1.0;
      let max = -1.0;
      const start = i * step;
      for (let j = 0; j < step && start + j < data.length; j++) {
        const val = data[start + j];
        if (val < min) min = val;
        if (val > max) max = val;
      }
      const y = (1 + min) * amp;
      const barH = Math.max(1.5, (max - min) * amp);
      ctx.fillRect(i, y, 1, barH);
    }
  }

  function runCorpusExtraction() {
    if (!state.quran) return;
    const scope = $('toolsScopeSelect').value || 'all';
    const charCounts = new Map();
    const wordCounts = new Map();
    const rows = [];
    let totalWords = 0;

    const targetSurahs = scope === 'all' ? SURAHS : SURAHS.filter((s) => String(s.num) === scope);
    for (const s of targetSurahs) {
      const sObj = state.quran[String(s.num)];
      if (!sObj) continue;
      for (let a = 1; a <= s.ayahs; a++) {
        const entry = sObj[String(a)];
        if (!entry) continue;
        const txt = entry.t || '';
        rows.push({ surah: s.num, ayah: a, text: txt });
        for (const ch of txt) {
          charCounts.set(ch, (charCounts.get(ch) || 0) + 1);
        }
        const ws = txt.split(/\s+/).filter(Boolean);
        totalWords += ws.length;
        for (const w of ws) {
          wordCounts.set(w, (wordCounts.get(w) || 0) + 1);
        }
      }
    }

    const sortedChars = Array.from(charCounts.entries()).sort((a, b) => a[0].codePointAt(0) - b[0].codePointAt(0));
    const sortedWords = Array.from(wordCounts.entries()).sort((a, b) => b[1] - a[1]);

    state.lastCorpusStats = { scope, rows, sortedChars, sortedWords, totalWords };

    $('cAyahs').textContent = rows.length.toLocaleString();
    $('cAlphabetCount').textContent = sortedChars.length.toLocaleString();
    $('cTotalWords').textContent = totalWords.toLocaleString();
    $('cUniqueWords').textContent = sortedWords.length.toLocaleString();

    $('alphabetGrid').innerHTML = sortedChars.map(([ch, count]) => {
      const displayGlyph = ch === ' ' ? '␣' : ch;
      const hex = 'U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
      return `
        <div class="char-tile" title="${hex} (${count.toLocaleString()})">
          <span class="char-glyph">${escapeHtml(displayGlyph)}</span>
          <span class="char-code">${hex}</span>
          <span class="char-count">${count.toLocaleString()}</span>
        </div>
      `;
    }).join('');

    $('corpusResults').hidden = false;
  }

  function renderExplorerList() {
    if (!state.quran) return;
    const surahNum = Number($('explorerSurahSelect').value) || 1;
    const surah = SURAHS.find((s) => s.num === surahNum) || SURAHS[0];
    const sObj = state.quran[String(surahNum)] || {};
    const q = normalizeArabic($('explorerSearchInput').value.trim());
    const rawNum = $('explorerSearchInput').value.trim();

    const items = [];
    for (let a = 1; a <= surah.ayahs; a++) {
      const entry = sObj[String(a)];
      if (!entry) continue;
      if (q || rawNum) {
        const matchNum = String(a) === rawNum;
        const matchText = q && normalizeArabic(entry.t).includes(q);
        if (!matchNum && !matchText) continue;
      }
      items.push({ a, d: entry.d, t: entry.t });
    }

    const container = $('explorerList');
    if (!items.length) {
      container.innerHTML = `<div class="empty-state">${escapeHtml(t('noMatches'))}</div>`;
      return;
    }

    container.innerHTML = items.map((item) => `
      <div class="explorer-row">
        <div class="explorer-row-head">
          <span class="explorer-key">quran["${surahNum}"]["${item.a}"]</span>
          <button type="button" class="btn-ghost btn-xs copy-ayah-json" data-s="${surahNum}" data-a="${item.a}">${escapeHtml(t('copyJson'))}</button>
        </div>
        <p class="quran-text quran-text-md" lang="ar" dir="rtl">${escapeHtml(item.d)}</p>
        <p class="asr-ref-text" lang="ar" dir="rtl"><code>text</code>: ${escapeHtml(item.t)}</p>
      </div>
    `).join('');
  }

  // =========================================================================
  // Tab 4: Repo Files Grid
  // =========================================================================
  function renderRepoFiles() {
    const grid = $('repoFilesGrid');
    grid.innerHTML = REPO_FILES.map((f) => `
      <a class="repo-file-card" href="https://github.com/TarteelAI/tarteel-ml/blob/master/${encodeURI(f.path)}" target="_blank" rel="noopener noreferrer">
        <span class="repo-file-path">${escapeHtml(f.path)} ↗</span>
        <span class="repo-file-desc">${escapeHtml(state.lang === 'ar' ? f.ar : f.en)}</span>
      </a>
    `).join('');
  }

  // =========================================================================
  // Dataset Bootstrap
  // =========================================================================
  async function loadQuranDataset() {
    $('statStatus').textContent = t('loadingLabel');
    try {
      const resp = await fetch('data/quran.json');
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      state.quran = await resp.json();
      buildSearchIndex();
      $('statStatus').textContent = t('readyLabel');
      $('statAyahs').textContent = state.flatAyahs.length.toLocaleString();
      updateVerifyTargetDisplay();
      updateCompareGroundTruth();
      renderExplorerList();
    } catch (err) {
      $('statStatus').textContent = 'Error';
      showToast('Failed to load data/quran.json');
    }
  }

  // =========================================================================
  // Event Binding
  // =========================================================================
  function bindEvents() {
    // Top tabs
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    $('brandLink').addEventListener('click', (e) => {
      e.preventDefault();
      switchTab('recite');
    });

    // Theme & Language
    $('themeToggle').addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });
    $('langToggle').addEventListener('click', () => {
      applyLang(state.lang === 'ar' ? 'en' : 'ar');
    });

    // Recite mode switcher
    $('modeDiscoverBtn').addEventListener('click', () => setReciteMode('discover'));
    $('modeVerifyBtn').addEventListener('click', () => setReciteMode('verify'));

    // Verify ayah controls
    $('verifySurahSelect').addEventListener('change', () => {
      populateAyahSelect('verifySurahSelect', 'verifyAyahSelect');
      updateVerifyTargetDisplay();
      runCurrentRecitationAnalysis();
    });
    $('verifyAyahSelect').addEventListener('change', () => {
      updateVerifyTargetDisplay();
      runCurrentRecitationAnalysis();
    });
    $('hifzMaskToggle').addEventListener('change', updateVerifyTargetDisplay);
    $('revealHintBtn').addEventListener('click', () => {
      const el = $('verifyAyahUthmani');
      el.classList.toggle('masked');
    });
    $('randomAyahBtn').addEventListener('click', () => {
      const rSurah = SURAHS[Math.floor(Math.random() * SURAHS.length)];
      const rAyah = 1 + Math.floor(Math.random() * rSurah.ayahs);
      $('verifySurahSelect').value = String(rSurah.num);
      populateAyahSelect('verifySurahSelect', 'verifyAyahSelect');
      $('verifyAyahSelect').value = String(rAyah);
      updateVerifyTargetDisplay();
      runCurrentRecitationAnalysis();
    });

    // Mic & Transcript
    $('micToggleBtn').addEventListener('click', () => {
      if (state.isRecording) stopRecording();
      else startRecording();
    });
    $('exportRecWavBtn').addEventListener('click', exportLastRecordingAs16kWav);
    $('runMatchBtn').addEventListener('click', runCurrentRecitationAnalysis);
    $('clearTranscriptBtn').addEventListener('click', () => {
      $('transcriptInput').value = '';
      runCurrentRecitationAnalysis();
    });

    let inputDebounce = null;
    $('transcriptInput').addEventListener('input', () => {
      clearTimeout(inputDebounce);
      inputDebounce = setTimeout(runCurrentRecitationAnalysis, 180);
    });

    // Sample chips
    document.querySelectorAll('.chip-btn').forEach((chip) => {
      chip.addEventListener('click', () => {
        $('transcriptInput').value = chip.dataset.sample || '';
        runCurrentRecitationAnalysis();
      });
    });

    // Jump from Discover match to Verify mode
    $('discoverMatchList').addEventListener('click', (e) => {
      const btn = e.target.closest('.verify-jump-btn');
      if (!btn) return;
      $('verifySurahSelect').value = btn.dataset.surah;
      populateAyahSelect('verifySurahSelect', 'verifyAyahSelect');
      $('verifyAyahSelect').value = btn.dataset.ayah;
      updateVerifyTargetDisplay();
      setReciteMode('verify');
      $('verifyTargetCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    // Compare Models Tab
    $('cmpSurahSelect').addEventListener('change', () => {
      populateAyahSelect('cmpSurahSelect', 'cmpAyahSelect');
      updateCompareGroundTruth();
    });
    $('cmpAyahSelect').addEventListener('change', updateCompareGroundTruth);
    $('loadComparePresetBtn').addEventListener('click', loadComparePreset);
    $('runCompareBtn').addEventListener('click', runCompareModels);
    $('exportCompareCsvBtn').addEventListener('click', exportCompareCsv);
    $('clearCompareLogBtn').addEventListener('click', () => {
      state.compareHistory = [];
      renderCompareHistory();
    });

    // Audio Preprocessor Dropzone
    const dz = $('audioDropzone');
    const fileInput = $('audioFileInput');
    dz.addEventListener('click', () => fileInput.click());
    dz.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });
    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) handleAudioFileUpload(e.target.files[0]);
    });
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleAudioFileUpload(e.dataTransfer.files[0]);
      }
    });
    $('download16kWavBtn').addEventListener('click', async () => {
      if (!state.uploadedAudioBuffer) return;
      const wavBlob = await convertAudioBufferTo16kWav(state.uploadedAudioBuffer);
      triggerDownload(wavBlob, `${state.uploadedFileName}_16khz_mono.wav`);
      showToast(state.lang === 'ar' ? 'تم تحميل ملف 16kHz Mono WAV' : 'Downloaded 16kHz Mono WAV');
    });

    // Corpus Tools
    $('runCorpusStatsBtn').addEventListener('click', runCorpusExtraction);
    $('dlAlphabetBtn').addEventListener('click', () => {
      if (!state.lastCorpusStats) return;
      const content = state.lastCorpusStats.sortedChars.map(([ch]) => ch).join('\n') + '\n';
      triggerDownload(new Blob([content], { type: 'text/plain;charset=utf-8' }), 'alphabet.txt');
    });
    $('dlVocabBtn').addEventListener('click', () => {
      if (!state.lastCorpusStats) return;
      const content = state.lastCorpusStats.sortedWords.map(([w]) => w).join('\n') + '\n';
      triggerDownload(new Blob([content], { type: 'text/plain;charset=utf-8' }), 'vocabulary.txt');
    });
    $('dlDeepSpeechCsvBtn').addEventListener('click', () => {
      if (!state.lastCorpusStats) return;
      const lines = ['wav_filename,wav_filesize,transcript'];
      for (const r of state.lastCorpusStats.rows) {
        const clean = r.text.replace(/"/g, '""');
        lines.push(`audio/${r.surah}_${r.ayah}.wav,0,"${clean}"`);
      }
      triggerDownload(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }), 'deepspeech_manifest.csv');
    });

    // Explorer
    $('explorerSurahSelect').addEventListener('change', renderExplorerList);
    $('explorerSearchInput').addEventListener('input', renderExplorerList);
    $('explorerList').addEventListener('click', (e) => {
      const btn = e.target.closest('.copy-ayah-json');
      if (!btn || !state.quran) return;
      const entry = state.quran[btn.dataset.s][btn.dataset.a];
      const payload = JSON.stringify({
        surah: Number(btn.dataset.s),
        ayah: Number(btn.dataset.a),
        displayText: entry.d,
        text: entry.t,
      }, null, 2);
      navigator.clipboard.writeText(payload).then(() => showToast(t('copied')));
    });

    // Docs copy buttons
    document.querySelectorAll('.copy-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigator.clipboard.writeText(btn.dataset.copy || '').then(() => showToast(t('copied')));
      });
    });
  }

  // =========================================================================
  // Init
  // =========================================================================
  function init() {
    applyTheme(state.theme);
    applyLang(state.lang);
    bindEvents();
    drawIdleWaveform();
    loadQuranDataset();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
