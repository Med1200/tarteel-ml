# Tarteel ML Studio — ترتيل للذكاء الاصطناعي القرآني

منصة ويب تفاعلية مبنية على بيانات وخوارزميات مستودع [TarteelAI/tarteel-ml](https://github.com/TarteelAI/tarteel-ml)، وتعمل مباشرة على **GitHub Pages** دون الحاجة لخادم خلفي.

**رابط الموقع المباشر:** https://med1200.github.io/tarteel-ml/

## المزايا الرئيسية
- **التعرف على التلاوة بالمايكروفون واكتشاف الآية تلقائياً:** استخدام Web Speech API مع مؤشر موجة صوتية حي (Web Audio API) للبحث الفوري في جميع آيات القرآن الكريم (6,236 آية من `data/quran.json`).
- **اختبار التسميع والتحقق كلمةً بكلمة:** تقييم التلاوة عبر مسافة Levenshtein و`norm_score` و`WER` و`CER` مع وضع الحفظ (إخفاء النص) وإمكانية تسجيل التلاوة وتصديرها بصيغة `16kHz 16-bit Mono WAV`.
- **مختبر مقارنة النماذج (`compare_models.py`):** مقارنة مخرجات نموذجين (مثل Google Speech و DeepSpeech) مقابل النص المرجعي مع تصدير سجل النتائج بصيغة CSV.
- **معالج الصوت للتدريب (`preprocess_data.py`):** تحويل أي ملف صوتي داخل المتصفح إلى `16,000 Hz 16-bit Mono WAV` وفحص خلوّه من الصمت (`is_empty`).
- **مولّد الأبجدية والمفردات ومستكشف `quran.json`:** استخراج `alphabet.txt` و`vocabulary.txt` و`deepspeech_manifest.csv` مباشرة من بيانات القرآن الكاملة.
- **دليل خط الأنابيب (Python Pipeline):** شرح وتوثيق أوامر التدريب والمعالجة في المستودع الأصلي `TarteelAI/tarteel-ml`.
- **دعم ثنائي اللغة (العربية RTL / الإنجليزية LTR) والوضع النهاري/الليلي.**

## البنية
- `index.html` — الهيكل الدلالي والواجهة التفاعلية.
- `styles.css` — نظام التصميم المتجاوب والمظاهر (نهاري/ليلي).
- `app.js` — محرك المطابقة القرآنية (Levenshtein + فهرس معكوس)، التعرف الصوتي، ومشفّر `16kHz WAV`.
- `data/quran.json` — بيانات القرآن الكاملة (114 سورة / 6,236 آية) من `TarteelAI/tarteel-ml`.
- `data/surahs.js` — فهرس أسماء السور وعدد الآيات.

## الرخصة
مبني على بيانات ومنهجية [TarteelAI/tarteel-ml](https://github.com/TarteelAI/tarteel-ml) (رخصة MIT).
