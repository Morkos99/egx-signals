# محرك أسهم البورصة المصرية

كل التشغيل اليومي على GitHub Actions. مفيش أي حاجة على جهازك. الـcommit في `docs/` هو النشر.
مفيش pomf ولا `.publish-url` في المسار الجديد.

## الملفات

- `engine/run_daily.sh` — خط التشغيل اليومي الوحيد بالترتيب. الـworkflow بينفّذه من مكانه.
- `engine/egx-instinct/` — الكود: جلب اليوم، دمج الأسعار، المؤشرات، الحسابات، الصفقات.
- `engine/egx-instinct/packtest/pk/src/combo/measure.mjs` — المكان الوحيد اللي بيحسب رأس المال والمنحنى والتراجع وأي إحصائية صفقة.
- `engine/egx-instinct/prices-eaa362b7.csv.gz` — تاريخ الأسعار (389,220 صف). بيتفك قبل التشغيل.
- `engine/egx-instinct/elig3.csv.gz` — مجموعات الأهلية السنوية. بيتفك قبل التشغيل.
- `engine/egx-dashboard/*.py` — توليد ملفات الموقع في `docs/`.
- `.github/workflows/daily.yml` — التشغيل اليومي + النشر.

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
2. الخيار `force` = `yes` معناه: أعد كل الحسابات حتى لو مفيش جلسة جديدة (للتحقق).
   `no` معناه: لو مفيش جلسة جديدة السكربت بيخرج بنجاح من غير ما يحسب.
3. بعد الحسابات: `verify_docs.py` بيقارن 48 مجموعة والصفقات والمنحنيات. لو فشل، مفيش commit.

الجدولة: جدولتين، واول خطوة تتأكد إن ساعة القاهرة 17، وإلا تخرج بنجاح من غير شغل:

| UTC | القاهرة |
|---|---|
| 14:45 | 17:45 (الصيف، UTC+3) |
| 15:45 | 17:45 (الشتا، UTC+2) |

## إزاي تزوّد يوم أسعار جديد

الطريقة العادية: استنى الـworkflow. `live/fetch_day.mjs` بيسحب اليوم من Arab Finance ويتحقق منه مع بورصة مصر ومباشر.

يدوي:

1. اعمل CSV اسمه `YYYY-MM-DD.csv` فيه الأعمدة `ticker,open,high,low,close,volume,status`.
2. حطّه في `engine/egx-instinct/live/days/` (المجلد ده مش بيتعمل commit).
3. شغّل `sh engine/run_daily.sh` — هيدمج اليوم في `prices-eaa362b7.csv` مع حارس التقسيم (35%+ = مرفوض) وحقوق الاكتتاب (FLAG = مرفوض).
4. السكربت بيعيد ضغط `prices-eaa362b7.csv.gz` — ده الملف اللي بيتعمل commit.

ممنوع تعديل أو حذف أي صف قديم. الإضافة بس.

## الاعتماديات

مفيش `node_modules`. ملفات `.mjs` بتستورد `fs` و`path` والملفات المحلية بس.
ملفات بايثون بتستخدم المكتبة القياسية بس. `fetch_day.mjs` بيستخدم `curl` (موجود على أي runner).

## ناقص

`egx-dashboard/update_egx100.py` مش موجود في المستودع ولا في الملفين المضغوطين.
لذلك مشي فيه خطوة في الـpipeline. لما يوصل، مكانه قبل `python3 make_data.py`.

## لو التشغيل وقف

`preflight.sh` بيطبع بالظبط إيه الناقص. الأرقام اللي على الموقع مش بتتغيّر لما التشغيل يفشل.
