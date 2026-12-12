# محرك أسهم البورصة المصرية

كل التشغيل اليومي بيحصل على GitHub Actions. مفيش أي حاجة على جهازك.

## الملفات

- `engine/egx-instinct/` — الكود: جلب اليوم، دمج الأسعار، المؤشرات، الحسابات، الصفقات.
- `engine/egx-instinct/packtest/pk/src/combo/measure.mjs` — المكان الوحيد اللي بيحسب رأس المال والمنحنى والتراجع وأي إحصائية صفقة.
- `engine/egx-instinct/prices-eaa362b7.csv.gz` — تاريخ الأسعار (مضغوط، بيتفك وقت التشغيل).
- `engine/egx-instinct/elig3.csv.gz` — مجموعات الأهلية السنوية (مضغوط).
- `engine/egx-dashboard/*.py` — توليد ملفات الموقع في `docs/`.
- `engine/run_daily.sh` — خط التشغيل اليومي بالترتيب. الـbootstrap بينسخه لـ`engine/egx-instinct/run_daily.sh`.
- `.github/workflows/daily.yml` — التشغيل اليومي + النشر.
- `.github/workflows/bootstrap-engine.yml` — مرة واحدة: يستورد الكود والبيانات.

`docs/` هو المنشور على https://morkos99.github.io/egx-signals/
الـcommit في `docs/` هو النشر. مفيش pomf ولا `.publish-url` في المسار الجديد.

## تشغيل محلي

```sh
git clone https://github.com/Morkos99/egx-signals.git
cd egx-signals
node -v            # 22 أو أحدث (الكود بيستخدم import.meta.dirname)
python3 -V         # 3.12
sudo sh engine/setup_paths.sh    # يربط /mnt/archil/buffy/work بالمجلدات
sh engine/preflight.sh           # بيقول إيه الناقص قبل أي تشغيل
sh engine/egx-instinct/run_daily.sh
python3 engine/verify_docs.py    # 48 مجموعة + تطابق الصفقات والمنحنيات
```

`setup_paths.sh` لازم لأن الكود بيتعامل مع مسارات مطلقة:
`/mnt/archil/buffy/work/egx-instinct` و `/mnt/archil/buffy/work/egx-dashboard/docs`.
السكربت بيعمل symlinks، ومش بيغيّر أي سطر في كود المحرك.

## تشغيل يدوي من Actions

1. افتح `Actions` في المستودع.
2. اختار `daily engine` ← `Run workflow` ← الفرع `main`.
3. الـworkflow بينفّذ `run_daily.sh`، وبعدين `verify_docs.py`، وبعدين بيعمل commit لـ`docs/`.
4. لو `verify_docs.py` فشل، مفيش commit — يعني الأرقام المنشورة بتفضل زي ما هي.

الجدولة: كل الأحد–الخميس 14:45 UTC (17:45 بتوقيت القاهرة).

## إزاي تزوّد يوم أسعار جديد

الطريقة العادية: استنى الـworkflow. `fetch_day.mjs` بيسحب اليوم من Arab Finance ويتحقق إن البورصة فتحت.

يدوي (لو عايز تدخّل يوم جلسة عرفتها بنفسك):

1. اعمل ملف CSV اسمه `YYYY-MM-DD.csv` فيه الأعمدة:
   `ticker,open,high,low,close,volume,status`
2. حطّه في `engine/egx-instinct/live/days/` (المجلد ده مش بيتعمل commit).
3. شغّل `sh engine/egx-instinct/run_daily.sh` — هيدمج اليوم في `prices-eaa362b7.csv` مع حارس التقسيم (35%+ = مرفوض) وحقوق الاكتتاب (FLAG = مرفوض).
4. في الآخر السكربت بيعيد ضغط `prices-eaa362b7.csv.gz` — ده الملف اللي بيتعمل commit.

ممنوع تعديل أو حذف أي صف قديم في تاريخ الأسعار. الإضافة بس.

## الاعتماديات

مفيش `node_modules`. كل ملفات `.mjs` بتستورد `fs` و`path` والملفات المحلية بس.
كل ملفات بايثون بتستخدم المكتبة القياسية بس.

## لو التشغيل وقف

`preflight.sh` بيطبع بالظبط إيه الناقص. الأرقام اللي على الموقع مش بتتغيّر لما التشغيل يفشل.
