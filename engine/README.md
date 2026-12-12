# محرك أسهم البورصة المصرية

كل التشغيل اليومي على GitHub Actions. مفيش أي حاجة على جهازك. الـcommit في `docs/` هو النشر.

## الملفات

- `engine/run_daily.sh` — خط التشغيل اليومي الوحيد بالترتيب. الـworkflow بينفّذه من مكانه.
- `engine/merge_prices.py` — دمج جلسة في تاريخ الأسعار (حارس التقسيم 35% وFLAG).
- `engine/update_cache.py` — إضافة الجلسة الجديدة لكاش المؤشرات.
- `engine/egx-instinct/` — الكود: جلب اليوم، المؤشرات، الحسابات، الصفقات.
- `engine/egx-instinct/packtest/pk/src/combo/measure.mjs` — المكان الوحيد اللي بيحسب رأس المال والمنحنى والتراجع وأي إحصائية صفقة.
- `engine/egx-instinct/prices-eaa362b7.csv.gz` — تاريخ الأسعار (389,220 صف). بيتفك قبل التشغيل.
- `engine/egx-instinct/elig3.csv.gz` — مجموعات الأهلية السنوية. بيتفك قبل التشغيل.
- `engine/egx-dashboard/*.py` — توليد ملفات الموقع في `docs/`.
- `manual-prices/` — فولباك يدوي للأسعار (تحت).
- `.github/workflows/daily.yml` — التشغيل اليومي + النشر.

## من أين تأتي الأسعار

1. `live/fetch_day.mjs` بيسحب من Arab Finance ويتحقق مع بورصة مصر ومباشر.
2. لو فشل أو ملقاش صف جديد: بيستخدم أي ملف `*.csv` في `manual-prices/`.
3. لو مفيش ملف ومفيش جلسة جديدة: التشغيل بيفشل برسالة
   `الأسعار مش متاحة — ارفع CSV في manual-prices/`.

## فولباك الأسعار اليدوي

المجلد: `manual-prices/` في جذر المستودع.
أي ملف اسمه `*.csv`، والأعمدة بالسطر ده بالظبط:

```
date,ticker,open,high,low,close,volume
2026-12-11,ALUM,19.4,19.9,19.2,19.7,82000
```

- التاريخ بصيغة `YYYY-MM-DD`.
- السطر الأول لازم يكون العناوين السبعة دي.
- ممكن تحط أكتر من ملف، المحرك بيقرأهم كلهم بالترتيب.
- الصفوف المكررة بتتجاهل، والصف اللي بيتحرك 35% أو أكتر في جلسة واحدة بيترفض.

من الموبايل: افتح المستودع على GitHub ← `manual-prices` ← `Add file` ← `Upload files`
(أو `Create new file` واكتب الاسم `2026-12-11.csv`) ← `Commit changes`.
خلاص. مش محتاج تشغّل أي حاجة — التشغيل المجدول بياخد الملف لوحده.

## تشغيل محلي

```sh
git clone https://github.com/Morkos99/egx-signals.git
cd egx-signals
node -v            # 22 أو أحدث (الكود بيستخدم import.meta.dirname)
python3 -V         # 3.12
sudo sh engine/setup_paths.sh    # يربط /mnt/archil/buffy/work ويصلّح ملكية مجلدات الريبو
sh engine/preflight.sh           # بيقول إيه الناقص قبل أي تشغيل
sh engine/run_daily.sh
python3 engine/verify_docs.py    # 48 مجموعة + تطابق الصفقات والمنحنيات
```

`setup_paths.sh` لازم لأن الكود بيتعامل مع مسارات مطلقة:
`/mnt/archil/buffy/work/egx-instinct` و `/mnt/archil/buffy/work/egx-dashboard/docs`.
السكربت بيعمل symlinks، ومش بيغيّر أي سطر في كود المحرك.

## تشغيل يدوي من Actions

1. افتح `Actions` ← `daily engine` ← `Run workflow` ← `main`.
2. الخيار `force` = `yes`: أعد كل الحسابات حتى لو مفيش جلسة جديدة.
   `no`: لو مفيش جلسة ومفيش ملف في `manual-prices/`التشغيل بيفشل برسالة واضحة.
3. بعد الحسابات: `engine/verify_docs.py` بيتأكد من 48 مجموعة والصفقات والمنحنيات. لو فشل، مفيش commit.

الجدولة: جدولتين، وأول خطوة تتأكد إن ساعة القاهرة 17، وإلا تخرج بنجاح من غير شغل:

| UTC | القاهرة |
|---|---|
| 14:45 | 17:45 (الصيف، UTC+3) |
| 15:45 | 17:45 (الشتا، UTC+2) |

## EGX100

`engine/egx-dashboard/update_egx100.py` بيشتغل قبل `make_data.py` وبيحدّث `docs/egx100.json` من موقع البورصة.
لو المصدر وقع أو القيمة بعيدة ±25%: بيطبع تحذير وبيخرج بكود 1 من غير ما يلمس الملف، والـpipeline بيكمّل عادي.

## الاعتماديات

مفيش `node_modules`. ملفات `.mjs` بتستورد `fs` و`path` والملفات المحلية بس.
ملفات بايثون بتستخدم المكتبة القياسية بس. `fetch_day.mjs` و`update_egx100.py` بيستخدموا `curl`.

## لو التشغيل وقف

`preflight.sh` بيطبع بالظبط إيه الناقص. الأرقام اللي على الموقع مش بتتغيّر لما التشغيل يفشل.
