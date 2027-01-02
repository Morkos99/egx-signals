# بند 52 — خريطة `all_versions` (448 استراتيجية فريدة)

المصدر: `all_versions (002).xlsx` (SHA-256 `5e24e0084325c68070fe99b932a559c7da1f69025c535b1a10fa6b7c1d2a25e2`) — 15 ورقة نسخ: V0..V9 وS1..S5. إجمالي الصفوف اللي فيها مفتاح: **1329**، وبعد إزالة التكرار بالمفتاح الكامل (المكونات + الخروج): **448 استراتيجية فريدة**.

ملف `EGX-eligible-60.xlsx` استُخدم للمقارنة على المؤشرات فقط: 60 تركيبة فيها 39 مؤشرًا، وكلها ضمن الـ58 مؤشر اللي في `all_versions`. الـ60 تركيبة نفسها خارج الجزء الأول.

> أرقام الأداء القديمة اللي في الشيتات **لم تُستخدم ولم تُنشر**. الخريطة دي للتعريفات والمطابقة مع محركنا فقط. مفيش أي رقم منشور اتغير.

## الخلاصة بالأرقام

- **448** استراتيجية فريدة، منها **375 جاهزة للتشغيل عندنا فورًا** و**73 ناقصة**.
- المكونات: **58 من 58** موجودة عندنا في المحرك؛ مفيش أي مؤشر ناقص من الـ58.
- الخروج المكتوب: **5 من 8** خروج منفذ؛ الناقص **3** خروج فقط.
- المفاتيح الناقصة كلها (مفيش رابع أو خامس):
  - `psar` — ناقص في **43** استراتيجية. المؤشر psar له بورت p_psar.mjs، لكن مفيش خروج PSAR في measure.mjs/lib.mjs (قائمة EXITS مفيهاش psar). التعريف التنفيذي ناقص عند مرقس.
  - `amts15` — ناقص في **15** استراتيجية. المؤشر amts له بورت p_amts.mjs، لكن مفيش خروج AMTS15 في measure.mjs/lib.mjs. التعريف التنفيذي ناقص عند مرقس.
  - `hold120` — ناقص في **15** استراتيجية. المحرك فيه time stop عام variant 11 holdBars، لكن hold120 مش خروج مسمى/موثق في المحرك؛ التعريف المطلوب (120 جلسة؟ وحكم المركز المفتوح آخر البيانات؟) مش موجود، فمش محسوب جاهز.
- كل المكونات موجودة كبورتات؛ منها **29** مؤشرًا عليهم علامة تقريب مسجلة في `ports/APPROX_KEYS.md` أو هيدر البورت. من الـ375 الجاهزة: **362** فيها مكوّن تقريبي و**13** بمكونات غير تقريبية.

## مطابقة الخروج المكتوب مع المحرك

| الخروج في الشيت | عدد الاستراتيجيات | منفذ عندنا؟ | اسم المنفذ في المحرك | ملاحظة |
|---|---:|---|---|---|
| `flipany` | 279 | نعم | `measure.mjs tradesFor({variant:10, kExit:1})` | نفس خروج signal K-of-N الموجود؛ التنفيذ على إغلاق الجلسة اللي بعد أول جلسة يقلب فيها >= 1 من مفاتيح المسار. |
| `psar` | 43 | لا — ناقص | — | المؤشر psar له بورت p_psar.mjs، لكن مفيش خروج PSAR في measure.mjs/lib.mjs (قائمة EXITS مفيهاش psar). التعريف التنفيذي ناقص عند مرقس. |
| `flip2` | 42 | نعم | `measure.mjs tradesFor({variant:10, kExit:2})` | نفس خروج signal K-of-N الموجود؛ التنفيذ على إغلاق الجلسة اللي بعد أول جلسة يقلب فيها >= 2 من مفاتيح المسار. |
| `be15t15` | 24 | نعم | `lib.mjs EXITS[0] / measure.mjs variant 0` | وقف 0.85 من الدخول، ويتحرك إلى 0.85 من القمة بعد وصول القمة 1.15 من الدخول. |
| `amts15` | 15 | لا — ناقص | — | المؤشر amts له بورت p_amts.mjs، لكن مفيش خروج AMTS15 في measure.mjs/lib.mjs. التعريف التنفيذي ناقص عند مرقس. |
| `atr2` | 15 | نعم | `lib.mjs EXITS[1] / measure.mjs variant 1` | وقف القمة ناقص 2 × ATR14 (ويلدر). |
| `atr3` | 15 | نعم | `lib.mjs EXITS[2] / measure.mjs variant 2` | وقف القمة ناقص 3 × ATR14 (ويلدر). |
| `hold120` | 15 | لا — ناقص | — | المحرك فيه time stop عام variant 11 holdBars، لكن hold120 مش خروج مسمى/موثق في المحرك؛ التعريف المطلوب (120 جلسة؟ وحكم المركز المفتوح آخر البيانات؟) مش موجود، فمش محسوب جاهز. |

## الـ58 مؤشر

كل الـ58 لهم بورت `p_<key>.mjs` مسجل في `registry_95.json` وعدّوا فحص سريع على سهم عينة (الحالة 0/1 وطولها زي الشموع ومش ثابتة). العمود "تقريبي" يعني فيه علامة تقريب مسجلة في ملفات المحرك، مش إنه ناقص.

| # | المؤشر | عندنا؟ | مفتاح المحرك | عدد الاستراتيجيات | في EGX-eligible-60؟ | تقريبي؟ |
|---:|---|---|---|---:|---|---|
| 1 | `arrsi` | نعم | `arrsi` | 216 | نعم | نعم |
| 2 | `vdpm` | نعم | `vdpm` | 197 | نعم | لا |
| 3 | `ao` | نعم | `ao` | 141 | نعم | نعم |
| 4 | `rtx` | نعم | `rtx` | 134 | نعم | لا |
| 5 | `blackflag` | نعم | `blackflag` | 126 | نعم | لا |
| 6 | `drz` | نعم | `drz` | 89 | نعم | نعم |
| 7 | `ltm` | نعم | `ltm` | 85 | نعم | لا |
| 8 | `ivt` | نعم | `ivt` | 74 | نعم | لا |
| 9 | `hyt` | نعم | `hyt` | 70 | نعم | نعم |
| 10 | `utlr` | نعم | `utlr` | 67 | نعم | نعم |
| 11 | `dotdyn` | نعم | `dotdyn` | 63 | نعم | نعم |
| 12 | `andean` | نعم | `andean` | 61 | نعم | لا |
| 13 | `dgt` | نعم | `dgt` | 60 | نعم | نعم |
| 14 | `zlema` | نعم | `zlema` | 54 | نعم | لا |
| 15 | `mso` | نعم | `mso` | 53 | نعم | لا |
| 16 | `mast` | نعم | `mast` | 49 | نعم | لا |
| 17 | `cdst` | نعم | `cdst` | 47 | نعم | نعم |
| 18 | `ctiv3` | نعم | `ctiv3` | 47 | نعم | نعم |
| 19 | `cmbtf` | نعم | `cmbtf` | 36 | نعم | نعم |
| 20 | `triple` | نعم | `triple` | 29 | نعم | نعم |
| 21 | `tsc` | نعم | `tsc` | 20 | لا | لا |
| 22 | `bayes` | نعم | `bayes` | 17 | نعم | لا |
| 23 | `adst` | نعم | `adst` | 16 | نعم | لا |
| 24 | `smc` | نعم | `smc` | 9 | نعم | لا |
| 25 | `ztp` | نعم | `ztp` | 9 | نعم | نعم |
| 26 | `adxdi` | نعم | `adxdi` | 7 | نعم | لا |
| 27 | `atf` | نعم | `atf` | 7 | نعم | لا |
| 28 | `trendmagic` | نعم | `trendmagic` | 7 | نعم | لا |
| 29 | `diyrf` | نعم | `diyrf` | 6 | نعم | لا |
| 30 | `loken` | نعم | `loken` | 6 | نعم | لا |
| 31 | `asrz` | نعم | `asrz` | 5 | نعم | نعم |
| 32 | `vfvg` | نعم | `vfvg` | 5 | لا | نعم |
| 33 | `amts` | نعم | `amts` | 4 | نعم | نعم |
| 34 | `freealgo` | نعم | `freealgo` | 4 | نعم | لا |
| 35 | `mgsig` | نعم | `mgsig` | 4 | لا | نعم |
| 36 | `smctl` | نعم | `smctl` | 4 | نعم | نعم |
| 37 | `zlts` | نعم | `zlts` | 4 | نعم | لا |
| 38 | `brk` | نعم | `brk` | 3 | نعم | لا |
| 39 | `atrzl` | نعم | `atrzl` | 2 | نعم | لا |
| 40 | `dcmid` | نعم | `dcmid` | 2 | لا | نعم |
| 41 | `fvgvp` | نعم | `fvgvp` | 2 | لا | نعم |
| 42 | `kama` | نعم | `kama` | 2 | لا | لا |
| 43 | `mts` | نعم | `mts` | 2 | لا | نعم |
| 44 | `radar60` | نعم | `radar60` | 2 | لا | لا |
| 45 | `scalp` | نعم | `scalp` | 2 | لا | نعم |
| 46 | `scm` | نعم | `scm` | 2 | لا | لا |
| 47 | `stai` | نعم | `stai` | 2 | لا | نعم |
| 48 | `stc` | نعم | `stc` | 2 | نعم | نعم |
| 49 | `vcf` | نعم | `vcf` | 2 | نعم | لا |
| 50 | `atrch` | نعم | `atrch` | 1 | لا | لا |
| 51 | `frama` | نعم | `frama` | 1 | لا | نعم |
| 52 | `mas15` | نعم | `mas15` | 1 | لا | نعم |
| 53 | `morkst` | نعم | `morkst` | 1 | لا | لا |
| 54 | `morksys` | نعم | `morksys` | 1 | لا | لا |
| 55 | `obvd` | نعم | `obvd` | 1 | لا | نعم |
| 56 | `rti` | نعم | `rti` | 1 | لا | نعم |
| 57 | `smsg` | نعم | `smsg` | 1 | نعم | نعم |
| 58 | `ultmork` | نعم | `ultmork` | 1 | لا | نعم |

## خريطة كل الـ448 استراتيجية

| # | مفتاح الاستراتيجية | المكونات (نفس أسماء المحرك) | الخروج المكتوب | خروج المحرك | التكرار | الحالة | ناقص إيه بالظبط |
|---:|---|---|---|---|---:|---|---|
| 1 | `loken+drz|amts15` | `loken` + `drz` | `amts15` | — | 5 | ناقص | `exit:amts15` |
| 2 | `vdpm+drz|amts15` | `vdpm` + `drz` | `amts15` | — | 5 | ناقص | `exit:amts15` |
| 3 | `adst+bayes+drz|amts15` | `adst` + `bayes` + `drz` | `amts15` | — | 5 | ناقص | `exit:amts15` |
| 4 | `adst+loken+drz|amts15` | `adst` + `loken` + `drz` | `amts15` | — | 5 | ناقص | `exit:amts15` |
| 5 | `adst+mso+drz|amts15` | `adst` + `mso` + `drz` | `amts15` | — | 5 | ناقص | `exit:amts15` |
| 6 | `adst+vdpm+drz|amts15` | `adst` + `vdpm` + `drz` | `amts15` | — | 5 | ناقص | `exit:amts15` |
| 7 | `andean+adst+drz|amts15` | `andean` + `adst` + `drz` | `amts15` | — | 5 | ناقص | `exit:amts15` |
| 8 | `andean+triple+drz|amts15` | `andean` + `triple` + `drz` | `amts15` | — | 5 | ناقص | `exit:amts15` |
| 9 | `drz+obvd+brk|amts15` | `drz` + `obvd` + `brk` | `amts15` | — | 5 | ناقص | `exit:amts15` |
| 10 | `mast+mts+ltm|amts15` | `mast` + `mts` + `ltm` | `amts15` | — | 5 | ناقص | `exit:amts15` |
| 11 | `mso+triple+drz|amts15` | `mso` + `triple` + `drz` | `amts15` | — | 5 | ناقص | `exit:amts15` |
| 12 | `trendmagic+vdpm+drz|amts15` | `trendmagic` + `vdpm` + `drz` | `amts15` | — | 5 | ناقص | `exit:amts15` |
| 13 | `vdpm+asrz+drz|amts15` | `vdpm` + `asrz` + `drz` | `amts15` | — | 5 | ناقص | `exit:amts15` |
| 14 | `vdpm+loken+drz|amts15` | `vdpm` + `loken` + `drz` | `amts15` | — | 6 | ناقص | `exit:amts15` |
| 15 | `vdpm+triple+drz|amts15` | `vdpm` + `triple` + `drz` | `amts15` | — | 5 | ناقص | `exit:amts15` |
| 16 | `blackflag+dotdyn|atr2` | `blackflag` + `dotdyn` | `atr2` | `lib.mjs EXITS[1] / measure.mjs variant 1` | 6 | جاهز | — |
| 17 | `triple+ltm|atr2` | `triple` + `ltm` | `atr2` | `lib.mjs EXITS[1] / measure.mjs variant 1` | 5 | جاهز | — |
| 18 | `adxdi+kama+vdpm|atr2` | `adxdi` + `kama` + `vdpm` | `atr2` | `lib.mjs EXITS[1] / measure.mjs variant 1` | 5 | جاهز | — |
| 19 | `amts+mso+vdpm|atr2` | `amts` + `mso` + `vdpm` | `atr2` | `lib.mjs EXITS[1] / measure.mjs variant 1` | 5 | جاهز | — |
| 20 | `ao+vdpm+smctl|atr2` | `ao` + `vdpm` + `smctl` | `atr2` | `lib.mjs EXITS[1] / measure.mjs variant 1` | 6 | جاهز | — |
| 21 | `atrch+ao+vdpm|atr2` | `atrch` + `ao` + `vdpm` | `atr2` | `lib.mjs EXITS[1] / measure.mjs variant 1` | 5 | جاهز | — |
| 22 | `blackflag+bayes+dotdyn|atr2` | `blackflag` + `bayes` + `dotdyn` | `atr2` | `lib.mjs EXITS[1] / measure.mjs variant 1` | 6 | جاهز | — |
| 23 | `blackflag+dgt+triple|atr2` | `blackflag` + `dgt` + `triple` | `atr2` | `lib.mjs EXITS[1] / measure.mjs variant 1` | 5 | جاهز | — |
| 24 | `blackflag+dotdyn+asrz|atr2` | `blackflag` + `dotdyn` + `asrz` | `atr2` | `lib.mjs EXITS[1] / measure.mjs variant 1` | 5 | جاهز | — |
| 25 | `blackflag+dotdyn+smc|atr2` | `blackflag` + `dotdyn` + `smc` | `atr2` | `lib.mjs EXITS[1] / measure.mjs variant 1` | 6 | جاهز | — |
| 26 | `cdst+drz+ltm|atr2` | `cdst` + `drz` + `ltm` | `atr2` | `lib.mjs EXITS[1] / measure.mjs variant 1` | 6 | جاهز | — |
| 27 | `mast+drz+ltm|atr2` | `mast` + `drz` + `ltm` | `atr2` | `lib.mjs EXITS[1] / measure.mjs variant 1` | 6 | جاهز | — |
| 28 | `trendmagic+vdpm+drz|atr2` | `trendmagic` + `vdpm` + `drz` | `atr2` | `lib.mjs EXITS[1] / measure.mjs variant 1` | 6 | جاهز | — |
| 29 | `vdpm+triple+drz|atr2` | `vdpm` + `triple` + `drz` | `atr2` | `lib.mjs EXITS[1] / measure.mjs variant 1` | 10 | جاهز | — |
| 30 | `zlema+blackflag+arrsi|atr2` | `zlema` + `blackflag` + `arrsi` | `atr2` | `lib.mjs EXITS[1] / measure.mjs variant 1` | 6 | جاهز | — |
| 31 | `adst+drz|atr3` | `adst` + `drz` | `atr3` | `lib.mjs EXITS[2] / measure.mjs variant 2` | 5 | جاهز | — |
| 32 | `dgt+dotdyn|atr3` | `dgt` + `dotdyn` | `atr3` | `lib.mjs EXITS[2] / measure.mjs variant 2` | 5 | جاهز | — |
| 33 | `adst+drz+ltm|atr3` | `adst` + `drz` + `ltm` | `atr3` | `lib.mjs EXITS[2] / measure.mjs variant 2` | 5 | جاهز | — |
| 34 | `adst+hyt+utlr|atr3` | `adst` + `hyt` + `utlr` | `atr3` | `lib.mjs EXITS[2] / measure.mjs variant 2` | 5 | جاهز | — |
| 35 | `blackflag+triple+ctiv3|atr3` | `blackflag` + `triple` + `ctiv3` | `atr3` | `lib.mjs EXITS[2] / measure.mjs variant 2` | 5 | جاهز | — |
| 36 | `cdst+bayes+dotdyn|atr3` | `cdst` + `bayes` + `dotdyn` | `atr3` | `lib.mjs EXITS[2] / measure.mjs variant 2` | 5 | جاهز | — |
| 37 | `dgt+dotdyn+asrz|atr3` | `dgt` + `dotdyn` + `asrz` | `atr3` | `lib.mjs EXITS[2] / measure.mjs variant 2` | 5 | جاهز | — |
| 38 | `mast+adst+dotdyn|atr3` | `mast` + `adst` + `dotdyn` | `atr3` | `lib.mjs EXITS[2] / measure.mjs variant 2` | 6 | جاهز | — |
| 39 | `mast+bayes+dotdyn|atr3` | `mast` + `bayes` + `dotdyn` | `atr3` | `lib.mjs EXITS[2] / measure.mjs variant 2` | 5 | جاهز | — |
| 40 | `mast+dgt+dotdyn|atr3` | `mast` + `dgt` + `dotdyn` | `atr3` | `lib.mjs EXITS[2] / measure.mjs variant 2` | 5 | جاهز | — |
| 41 | `mast+dotdyn+ltm|atr3` | `mast` + `dotdyn` + `ltm` | `atr3` | `lib.mjs EXITS[2] / measure.mjs variant 2` | 5 | جاهز | — |
| 42 | `mso+vdpm+radar60|atr3` | `mso` + `vdpm` + `radar60` | `atr3` | `lib.mjs EXITS[2] / measure.mjs variant 2` | 5 | جاهز | — |
| 43 | `mso+vdpm+utlr|atr3` | `mso` + `vdpm` + `utlr` | `atr3` | `lib.mjs EXITS[2] / measure.mjs variant 2` | 6 | جاهز | — |
| 44 | `trendmagic+dgt+drz|atr3` | `trendmagic` + `dgt` + `drz` | `atr3` | `lib.mjs EXITS[2] / measure.mjs variant 2` | 6 | جاهز | — |
| 45 | `triple+stc+atf|atr3` | `triple` + `stc` + `atf` | `atr3` | `lib.mjs EXITS[2] / measure.mjs variant 2` | 5 | جاهز | — |
| 46 | `adxdi+ztp|be15t15` | `adxdi` + `ztp` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 6 | جاهز | — |
| 47 | `andean+ztp|be15t15` | `andean` + `ztp` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 6 | جاهز | — |
| 48 | `rtx+ztp|be15t15` | `rtx` + `ztp` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 6 | جاهز | — |
| 49 | `ztp+bayes|be15t15` | `ztp` + `bayes` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 6 | جاهز | — |
| 50 | `ztp+mas15|be15t15` | `ztp` + `mas15` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 6 | جاهز | — |
| 51 | `adst+atf+smc|be15t15` | `adst` + `atf` + `smc` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 5 | جاهز | — |
| 52 | `adxdi+andean+utlr|be15t15` | `adxdi` + `andean` + `utlr` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 5 | جاهز | — |
| 53 | `adxdi+mso+dotdyn|be15t15` | `adxdi` + `mso` + `dotdyn` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 5 | جاهز | — |
| 54 | `andean+ztp+dcmid|be15t15` | `andean` + `ztp` + `dcmid` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 7 | جاهز | — |
| 55 | `andean+ztp+smctl|be15t15` | `andean` + `ztp` + `smctl` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 6 | جاهز | — |
| 56 | `andean+ztp+smsg|be15t15` | `andean` + `ztp` + `smsg` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 6 | جاهز | — |
| 57 | `andean+ztp+vdpm|be15t15` | `andean` + `ztp` + `vdpm` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 7 | جاهز | — |
| 58 | `bayes+smctl+ltm|be15t15` | `bayes` + `smctl` + `ltm` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 6 | جاهز | — |
| 59 | `mast+blackflag+freealgo|be15t15` | `mast` + `blackflag` + `freealgo` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 6 | جاهز | — |
| 60 | `trendmagic+stc+ltm|be15t15` | `trendmagic` + `stc` + `ltm` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 5 | جاهز | — |
| 61 | `triple+morksys+mgsig|be15t15` | `triple` + `morksys` + `mgsig` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 5 | جاهز | — |
| 62 | `vdpm+utlr+ltm|be15t15` | `vdpm` + `utlr` + `ltm` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 6 | جاهز | — |
| 63 | `zlema+loken+smc|be15t15` | `zlema` + `loken` + `smc` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 5 | جاهز | — |
| 64 | `zlema+vcf+dotdyn|be15t15` | `zlema` + `vcf` + `dotdyn` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 5 | جاهز | — |
| 65 | `zlema+vcf+morkst|be15t15` | `zlema` + `vcf` + `morkst` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 5 | جاهز | — |
| 66 | `zlts+adst+smc|be15t15` | `zlts` + `adst` + `smc` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 6 | جاهز | — |
| 67 | `zlts+amts+smc|be15t15` | `zlts` + `amts` + `smc` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 6 | جاهز | — |
| 68 | `zlts+loken+atf|be15t15` | `zlts` + `loken` + `atf` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 6 | جاهز | — |
| 69 | `zlts+vdpm+loken|be15t15` | `zlts` + `vdpm` + `loken` | `be15t15` | `lib.mjs EXITS[0] / measure.mjs variant 0` | 6 | جاهز | — |
| 70 | `adxdi+ao+arrsi|flip2` | `adxdi` + `ao` + `arrsi` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 5 | جاهز | — |
| 71 | `ao+ltm+vfvg|flip2` | `ao` + `ltm` + `vfvg` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 5 | جاهز | — |
| 72 | `ao+utlr+arrsi|flip2` | `ao` + `utlr` + `arrsi` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 9 | جاهز | — |
| 73 | `blackflag+arrsi+vfvg|flip2` | `blackflag` + `arrsi` + `vfvg` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 5 | جاهز | — |
| 74 | `mso+ao+arrsi|flip2` | `mso` + `ao` + `arrsi` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 5 | جاهز | — |
| 75 | `mts+arrsi+vfvg|flip2` | `mts` + `arrsi` + `vfvg` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 5 | جاهز | — |
| 76 | `rtx+arrsi+diyrf|flip2` | `rtx` + `arrsi` + `diyrf` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 5 | جاهز | — |
| 77 | `rtx+arrsi+vfvg|flip2` | `rtx` + `arrsi` + `vfvg` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 5 | جاهز | — |
| 78 | `rtx+vdpm+arrsi|flip2` | `rtx` + `vdpm` + `arrsi` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 6 | جاهز | — |
| 79 | `rtx+vdpm+diyrf|flip2` | `rtx` + `vdpm` + `diyrf` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 5 | جاهز | — |
| 80 | `vdpm+arrsi+vfvg|flip2` | `vdpm` + `arrsi` + `vfvg` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 9 | جاهز | — |
| 81 | `vdpm+fvgvp+arrsi|flip2` | `vdpm` + `fvgvp` + `arrsi` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 5 | جاهز | — |
| 82 | `zlema+ao+cmbtf|flip2` | `zlema` + `ao` + `cmbtf` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 5 | جاهز | — |
| 83 | `zlema+ao+dotdyn|flip2` | `zlema` + `ao` + `dotdyn` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 5 | جاهز | — |
| 84 | `zlema+rtx+ao|flip2` | `zlema` + `rtx` + `ao` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 6 | جاهز | — |
| 85 | `adst+ao+arrsi+blackflag|flip2` | `adst` + `ao` + `arrsi` + `blackflag` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 5 | جاهز | — |
| 86 | `andean+ao+blackflag+zlema|flip2` | `andean` + `ao` + `blackflag` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 1 | جاهز | — |
| 87 | `ao+arrsi+blackflag+hyt|flip2` | `ao` + `arrsi` + `blackflag` + `hyt` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 5 | جاهز | — |
| 88 | `ao+blackflag+dgt+zlema|flip2` | `ao` + `blackflag` + `dgt` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 1 | جاهز | — |
| 89 | `ao+blackflag+diyrf+zlema|flip2` | `ao` + `blackflag` + `diyrf` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 1 | جاهز | — |
| 90 | `ao+blackflag+hyt+zlema|flip2` | `ao` + `blackflag` + `hyt` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 1 | جاهز | — |
| 91 | `ao+dgt+ltm+zlema|flip2` | `ao` + `dgt` + `ltm` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 6 | جاهز | — |
| 92 | `ao+dgt+tsc+vdpm|flip2` | `ao` + `dgt` + `tsc` + `vdpm` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 1 | جاهز | — |
| 93 | `andean+ao+blackflag+dgt+zlema|flip2` | `andean` + `ao` + `blackflag` + `dgt` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 1 | جاهز | — |
| 94 | `andean+ao+ivt+vdpm+zlema|flip2` | `andean` + `ao` + `ivt` + `vdpm` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 1 | جاهز | — |
| 95 | `ao+arrsi+blackflag+cdst+hyt|flip2` | `ao` + `arrsi` + `blackflag` + `cdst` + `hyt` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 4 | جاهز | — |
| 96 | `ao+arrsi+ltm+utlr+vdpm|flip2` | `ao` + `arrsi` + `ltm` + `utlr` + `vdpm` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 1 | جاهز | — |
| 97 | `ao+arrsi+ltm+vdpm+zlema|flip2` | `ao` + `arrsi` + `ltm` + `vdpm` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 4 | جاهز | — |
| 98 | `ao+blackflag+cdst+hyt+zlema|flip2` | `ao` + `blackflag` + `cdst` + `hyt` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 1 | جاهز | — |
| 99 | `ao+blackflag+ctiv3+dgt+zlema|flip2` | `ao` + `blackflag` + `ctiv3` + `dgt` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 1 | جاهز | — |
| 100 | `ao+blackflag+ctiv3+hyt+zlema|flip2` | `ao` + `blackflag` + `ctiv3` + `hyt` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 1 | جاهز | — |
| 101 | `ao+blackflag+ctiv3+ivt+zlema|flip2` | `ao` + `blackflag` + `ctiv3` + `ivt` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 1 | جاهز | — |
| 102 | `ao+blackflag+dgt+hyt+zlema|flip2` | `ao` + `blackflag` + `dgt` + `hyt` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 5 | جاهز | — |
| 103 | `ao+blackflag+dotdyn+hyt+zlema|flip2` | `ao` + `blackflag` + `dotdyn` + `hyt` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 1 | جاهز | — |
| 104 | `ao+blackflag+dotdyn+utlr+zlema|flip2` | `ao` + `blackflag` + `dotdyn` + `utlr` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 1 | جاهز | — |
| 105 | `ao+blackflag+hyt+mast+zlema|flip2` | `ao` + `blackflag` + `hyt` + `mast` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 1 | جاهز | — |
| 106 | `ao+blackflag+hyt+mso+zlema|flip2` | `ao` + `blackflag` + `hyt` + `mso` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 1 | جاهز | — |
| 107 | `ao+blackflag+ivt+vdpm+zlema|flip2` | `ao` + `blackflag` + `ivt` + `vdpm` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 6 | جاهز | — |
| 108 | `ao+blackflag+mast+mso+zlema|flip2` | `ao` + `blackflag` + `mast` + `mso` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 4 | جاهز | — |
| 109 | `ao+blackflag+mso+utlr+zlema|flip2` | `ao` + `blackflag` + `mso` + `utlr` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 5 | جاهز | — |
| 110 | `ao+cmbtf+ltm+vdpm+zlema|flip2` | `ao` + `cmbtf` + `ltm` + `vdpm` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 1 | جاهز | — |
| 111 | `ao+drz+ltm+vdpm+zlema|flip2` | `ao` + `drz` + `ltm` + `vdpm` + `zlema` | `flip2` | `measure.mjs tradesFor({variant:10, kExit:2})` | 2 | جاهز | — |
| 112 | `amts+rtx+arrsi|flipany` | `amts` + `rtx` + `arrsi` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 10 | جاهز | — |
| 113 | `kama+rtx+arrsi|flipany` | `kama` + `rtx` + `arrsi` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 10 | جاهز | — |
| 114 | `rtx+arrsi+brk|flipany` | `rtx` + `arrsi` + `brk` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 10 | جاهز | — |
| 115 | `rtx+arrsi+ltm|flipany` | `rtx` + `arrsi` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 10 | جاهز | — |
| 116 | `rtx+arrsi+radar60|flipany` | `rtx` + `arrsi` + `radar60` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 10 | جاهز | — |
| 117 | `rtx+arrsi+smctl|flipany` | `rtx` + `arrsi` + `smctl` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 10 | جاهز | — |
| 118 | `rtx+atf+arrsi|flipany` | `rtx` + `atf` + `arrsi` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 10 | جاهز | — |
| 119 | `rtx+atrzl+arrsi|flipany` | `rtx` + `atrzl` + `arrsi` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 10 | جاهز | — |
| 120 | `rtx+cdst+arrsi|flipany` | `rtx` + `cdst` + `arrsi` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 10 | جاهز | — |
| 121 | `rtx+dotdyn+arrsi|flipany` | `rtx` + `dotdyn` + `arrsi` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 6 | جاهز | — |
| 122 | `rtx+freealgo+arrsi|flipany` | `rtx` + `freealgo` + `arrsi` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 10 | جاهز | — |
| 123 | `rtx+mgsig+arrsi|flipany` | `rtx` + `mgsig` + `arrsi` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 10 | جاهز | — |
| 124 | `rtx+rti+arrsi|flipany` | `rtx` + `rti` + `arrsi` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 6 | جاهز | — |
| 125 | `rtx+vdpm+arrsi|flipany` | `rtx` + `vdpm` + `arrsi` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 7 | جاهز | — |
| 126 | `zlema+blackflag+vdpm|flipany` | `zlema` + `blackflag` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 9 | جاهز | — |
| 127 | `adst+ao+rtx+triple|flipany` | `adst` + `ao` + `rtx` + `triple` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 5 | جاهز | — |
| 128 | `adst+arrsi+rtx+vdpm|flipany` | `adst` + `arrsi` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 129 | `andean+ao+arrsi+blackflag|flipany` | `andean` + `ao` + `arrsi` + `blackflag` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 130 | `andean+ao+cmbtf+vdpm|flipany` | `andean` + `ao` + `cmbtf` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 131 | `andean+ao+dgt+rtx|flipany` | `andean` + `ao` + `dgt` + `rtx` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 5 | جاهز | — |
| 132 | `andean+ao+drz+rtx|flipany` | `andean` + `ao` + `drz` + `rtx` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 133 | `andean+ao+hyt+rtx|flipany` | `andean` + `ao` + `hyt` + `rtx` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 134 | `andean+arrsi+ivt+ltm|flipany` | `andean` + `arrsi` + `ivt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 135 | `andean+arrsi+rtx+vdpm|flipany` | `andean` + `arrsi` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 136 | `ao+arrsi+bayes+blackflag|flipany` | `ao` + `arrsi` + `bayes` + `blackflag` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 137 | `ao+arrsi+bayes+cmbtf|flipany` | `ao` + `arrsi` + `bayes` + `cmbtf` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 138 | `ao+arrsi+bayes+utlr|flipany` | `ao` + `arrsi` + `bayes` + `utlr` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 6 | جاهز | — |
| 139 | `ao+arrsi+blackflag+dotdyn|flipany` | `ao` + `arrsi` + `blackflag` + `dotdyn` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 140 | `ao+arrsi+blackflag+drz|flipany` | `ao` + `arrsi` + `blackflag` + `drz` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 3 | جاهز | — |
| 141 | `ao+arrsi+blackflag+ivt|flipany` | `ao` + `arrsi` + `blackflag` + `ivt` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 3 | جاهز | — |
| 142 | `ao+arrsi+blackflag+utlr|flipany` | `ao` + `arrsi` + `blackflag` + `utlr` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 143 | `ao+arrsi+blackflag+zlema|flipany` | `ao` + `arrsi` + `blackflag` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 144 | `ao+arrsi+cdst+ctiv3|flipany` | `ao` + `arrsi` + `cdst` + `ctiv3` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 145 | `ao+arrsi+ctiv3+dgt|flipany` | `ao` + `arrsi` + `ctiv3` + `dgt` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 146 | `ao+arrsi+ctiv3+ivt|flipany` | `ao` + `arrsi` + `ctiv3` + `ivt` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 147 | `ao+arrsi+ctiv3+mast|flipany` | `ao` + `arrsi` + `ctiv3` + `mast` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 5 | جاهز | — |
| 148 | `ao+arrsi+dotdyn+utlr|flipany` | `ao` + `arrsi` + `dotdyn` + `utlr` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 3 | جاهز | — |
| 149 | `ao+arrsi+ivt+mso|flipany` | `ao` + `arrsi` + `ivt` + `mso` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 150 | `ao+arrsi+ivt+vdpm|flipany` | `ao` + `arrsi` + `ivt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 151 | `ao+bayes+dgt+vdpm|flipany` | `ao` + `bayes` + `dgt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 152 | `ao+blackflag+diyrf+utlr|flipany` | `ao` + `blackflag` + `diyrf` + `utlr` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 153 | `ao+blackflag+dotdyn+ivt|flipany` | `ao` + `blackflag` + `dotdyn` + `ivt` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 154 | `ao+blackflag+dotdyn+utlr|flipany` | `ao` + `blackflag` + `dotdyn` + `utlr` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 155 | `ao+cdst+mso+utlr|flipany` | `ao` + `cdst` + `mso` + `utlr` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 156 | `ao+cmbtf+diyrf+vdpm|flipany` | `ao` + `cmbtf` + `diyrf` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 157 | `ao+cmbtf+tsc+vdpm|flipany` | `ao` + `cmbtf` + `tsc` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 158 | `ao+ctiv3+drz+rtx|flipany` | `ao` + `ctiv3` + `drz` + `rtx` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 159 | `ao+ctiv3+ivt+vdpm|flipany` | `ao` + `ctiv3` + `ivt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 160 | `ao+dgt+rtx+triple|flipany` | `ao` + `dgt` + `rtx` + `triple` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 161 | `ao+dgt+tsc+vdpm|flipany` | `ao` + `dgt` + `tsc` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 6 | جاهز | — |
| 162 | `ao+diyrf+ltm+tsc|flipany` | `ao` + `diyrf` + `ltm` + `tsc` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 163 | `ao+dotdyn+drz+rtx|flipany` | `ao` + `dotdyn` + `drz` + `rtx` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 5 | جاهز | — |
| 164 | `ao+drz+ivt+rtx|flipany` | `ao` + `drz` + `ivt` + `rtx` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 165 | `ao+drz+mso+vdpm|flipany` | `ao` + `drz` + `mso` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 166 | `ao+drz+rtx+tsc|flipany` | `ao` + `drz` + `rtx` + `tsc` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 167 | `ao+hyt+rtx+triple|flipany` | `ao` + `hyt` + `rtx` + `triple` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 168 | `ao+mast+mso+utlr|flipany` | `ao` + `mast` + `mso` + `utlr` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 169 | `arrsi+bayes+cmbtf+tsc|flipany` | `arrsi` + `bayes` + `cmbtf` + `tsc` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 170 | `arrsi+bayes+ivt+vdpm|flipany` | `arrsi` + `bayes` + `ivt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 171 | `arrsi+bayes+rtx+vdpm|flipany` | `arrsi` + `bayes` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 172 | `arrsi+blackflag+hyt+ltm|flipany` | `arrsi` + `blackflag` + `hyt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 173 | `arrsi+blackflag+hyt+utlr|flipany` | `arrsi` + `blackflag` + `hyt` + `utlr` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 174 | `arrsi+blackflag+hyt+vdpm|flipany` | `arrsi` + `blackflag` + `hyt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 175 | `arrsi+blackflag+ltm+tsc|flipany` | `arrsi` + `blackflag` + `ltm` + `tsc` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 176 | `arrsi+blackflag+mso+tsc|flipany` | `arrsi` + `blackflag` + `mso` + `tsc` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 177 | `arrsi+blackflag+rtx+vdpm|flipany` | `arrsi` + `blackflag` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 178 | `arrsi+cdst+dotdyn+rtx|flipany` | `arrsi` + `cdst` + `dotdyn` + `rtx` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 179 | `arrsi+cdst+ivt+rtx|flipany` | `arrsi` + `cdst` + `ivt` + `rtx` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 180 | `arrsi+cdst+ltm+rtx|flipany` | `arrsi` + `cdst` + `ltm` + `rtx` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 6 | جاهز | — |
| 181 | `arrsi+cdst+rtx+vdpm|flipany` | `arrsi` + `cdst` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 182 | `arrsi+ctiv3+hyt+ltm|flipany` | `arrsi` + `ctiv3` + `hyt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 183 | `arrsi+ctiv3+hyt+mso|flipany` | `arrsi` + `ctiv3` + `hyt` + `mso` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 184 | `arrsi+ctiv3+mso+tsc|flipany` | `arrsi` + `ctiv3` + `mso` + `tsc` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 185 | `arrsi+ctiv3+rtx+vdpm|flipany` | `arrsi` + `ctiv3` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 186 | `arrsi+dgt+hyt+ltm|flipany` | `arrsi` + `dgt` + `hyt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 187 | `arrsi+dgt+rtx+vdpm|flipany` | `arrsi` + `dgt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 188 | `arrsi+dotdyn+hyt+ltm|flipany` | `arrsi` + `dotdyn` + `hyt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 6 | جاهز | — |
| 189 | `arrsi+dotdyn+ltm+trendmagic|flipany` | `arrsi` + `dotdyn` + `ltm` + `trendmagic` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 190 | `arrsi+dotdyn+rtx+vdpm|flipany` | `arrsi` + `dotdyn` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 191 | `arrsi+drz+ivt+vdpm|flipany` | `arrsi` + `drz` + `ivt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 192 | `arrsi+drz+rtx+vdpm|flipany` | `arrsi` + `drz` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 193 | `arrsi+hyt+rtx+vdpm|flipany` | `arrsi` + `hyt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 194 | `arrsi+ivt+mast+rtx|flipany` | `arrsi` + `ivt` + `mast` + `rtx` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 195 | `arrsi+ivt+rtx+vdpm|flipany` | `arrsi` + `ivt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 7 | جاهز | — |
| 196 | `arrsi+ltm+mast+rtx|flipany` | `arrsi` + `ltm` + `mast` + `rtx` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 197 | `arrsi+ltm+rtx+vdpm|flipany` | `arrsi` + `ltm` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 3 | جاهز | — |
| 198 | `arrsi+mast+rtx+vdpm|flipany` | `arrsi` + `mast` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 199 | `arrsi+mso+rtx+vdpm|flipany` | `arrsi` + `mso` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 200 | `arrsi+rtx+trendmagic+vdpm|flipany` | `arrsi` + `rtx` + `trendmagic` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 201 | `arrsi+rtx+tsc+vdpm|flipany` | `arrsi` + `rtx` + `tsc` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 202 | `arrsi+rtx+utlr+vdpm|flipany` | `arrsi` + `rtx` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 4 | جاهز | — |
| 203 | `bayes+ltm+vdpm+zlema|flipany` | `bayes` + `ltm` + `vdpm` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 204 | `blackflag+hyt+utlr+zlema|flipany` | `blackflag` + `hyt` + `utlr` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 205 | `dgt+ltm+utlr+zlema|flipany` | `dgt` + `ltm` + `utlr` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 206 | `dgt+ltm+vdpm+zlema|flipany` | `dgt` + `ltm` + `vdpm` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 6 | جاهز | — |
| 207 | `drz+tsc+utlr+vdpm|flipany` | `drz` + `tsc` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 208 | `andean+ao+arrsi+blackflag+dotdyn|flipany` | `andean` + `ao` + `arrsi` + `blackflag` + `dotdyn` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 209 | `andean+ao+arrsi+blackflag+drz|flipany` | `andean` + `ao` + `arrsi` + `blackflag` + `drz` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 210 | `andean+ao+blackflag+cmbtf+hyt|flipany` | `andean` + `ao` + `blackflag` + `cmbtf` + `hyt` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 211 | `andean+ao+blackflag+ltm+vdpm|flipany` | `andean` + `ao` + `blackflag` + `ltm` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 212 | `andean+ao+cdst+ctiv3+vdpm|flipany` | `andean` + `ao` + `cdst` + `ctiv3` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 213 | `andean+ao+cdst+ltm+vdpm|flipany` | `andean` + `ao` + `cdst` + `ltm` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 214 | `andean+ao+ctiv3+dgt+vdpm|flipany` | `andean` + `ao` + `ctiv3` + `dgt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 215 | `andean+ao+ctiv3+drz+vdpm|flipany` | `andean` + `ao` + `ctiv3` + `drz` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 5 | جاهز | — |
| 216 | `andean+ao+ctiv3+hyt+mso|flipany` | `andean` + `ao` + `ctiv3` + `hyt` + `mso` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 3 | جاهز | — |
| 217 | `andean+ao+ctiv3+hyt+vdpm|flipany` | `andean` + `ao` + `ctiv3` + `hyt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 218 | `andean+ao+ctiv3+ivt+vdpm|flipany` | `andean` + `ao` + `ctiv3` + `ivt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 219 | `andean+ao+ctiv3+mast+vdpm|flipany` | `andean` + `ao` + `ctiv3` + `mast` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 220 | `andean+ao+dgt+hyt+ltm|flipany` | `andean` + `ao` + `dgt` + `hyt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 221 | `andean+ao+dotdyn+hyt+ltm|flipany` | `andean` + `ao` + `dotdyn` + `hyt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 222 | `andean+ao+drz+ivt+vdpm|flipany` | `andean` + `ao` + `drz` + `ivt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 223 | `andean+ao+ivt+vdpm+zlema|flipany` | `andean` + `ao` + `ivt` + `vdpm` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 224 | `andean+ao+ltm+mast+vdpm|flipany` | `andean` + `ao` + `ltm` + `mast` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 225 | `andean+arrsi+blackflag+rtx+vdpm|flipany` | `andean` + `arrsi` + `blackflag` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 226 | `andean+arrsi+cdst+rtx+vdpm|flipany` | `andean` + `arrsi` + `cdst` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 227 | `andean+arrsi+cmbtf+rtx+vdpm|flipany` | `andean` + `arrsi` + `cmbtf` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 228 | `andean+arrsi+ctiv3+mso+vdpm|flipany` | `andean` + `arrsi` + `ctiv3` + `mso` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 229 | `andean+arrsi+ctiv3+rtx+vdpm|flipany` | `andean` + `arrsi` + `ctiv3` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 230 | `andean+arrsi+dgt+rtx+vdpm|flipany` | `andean` + `arrsi` + `dgt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 231 | `andean+arrsi+dotdyn+rtx+vdpm|flipany` | `andean` + `arrsi` + `dotdyn` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 232 | `andean+arrsi+drz+rtx+vdpm|flipany` | `andean` + `arrsi` + `drz` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 233 | `andean+arrsi+hyt+rtx+vdpm|flipany` | `andean` + `arrsi` + `hyt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 234 | `andean+arrsi+ivt+ltm+vdpm|flipany` | `andean` + `arrsi` + `ivt` + `ltm` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 235 | `andean+arrsi+ivt+rtx+vdpm|flipany` | `andean` + `arrsi` + `ivt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 236 | `andean+arrsi+ltm+rtx+vdpm|flipany` | `andean` + `arrsi` + `ltm` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 237 | `andean+arrsi+mast+rtx+vdpm|flipany` | `andean` + `arrsi` + `mast` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 238 | `andean+arrsi+mso+rtx+vdpm|flipany` | `andean` + `arrsi` + `mso` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 239 | `andean+arrsi+rtx+utlr+vdpm|flipany` | `andean` + `arrsi` + `rtx` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 240 | `andean+dgt+ltm+utlr+zlema|flipany` | `andean` + `dgt` + `ltm` + `utlr` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 241 | `ao+arrsi+blackflag+cdst+ivt|flipany` | `ao` + `arrsi` + `blackflag` + `cdst` + `ivt` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 242 | `ao+arrsi+blackflag+cmbtf+hyt|flipany` | `ao` + `arrsi` + `blackflag` + `cmbtf` + `hyt` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 243 | `ao+arrsi+blackflag+cmbtf+mso|flipany` | `ao` + `arrsi` + `blackflag` + `cmbtf` + `mso` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 244 | `ao+arrsi+blackflag+dotdyn+drz|flipany` | `ao` + `arrsi` + `blackflag` + `dotdyn` + `drz` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 7 | جاهز | — |
| 245 | `ao+arrsi+blackflag+dotdyn+hyt|flipany` | `ao` + `arrsi` + `blackflag` + `dotdyn` + `hyt` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 246 | `ao+arrsi+blackflag+dotdyn+ivt|flipany` | `ao` + `arrsi` + `blackflag` + `dotdyn` + `ivt` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 3 | جاهز | — |
| 247 | `ao+arrsi+blackflag+dotdyn+zlema|flipany` | `ao` + `arrsi` + `blackflag` + `dotdyn` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 4 | جاهز | — |
| 248 | `ao+arrsi+blackflag+drz+ivt|flipany` | `ao` + `arrsi` + `blackflag` + `drz` + `ivt` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 249 | `ao+arrsi+blackflag+hyt+utlr|flipany` | `ao` + `arrsi` + `blackflag` + `hyt` + `utlr` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 250 | `ao+arrsi+blackflag+ivt+ltm|flipany` | `ao` + `arrsi` + `blackflag` + `ivt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 251 | `ao+arrsi+blackflag+ivt+mast|flipany` | `ao` + `arrsi` + `blackflag` + `ivt` + `mast` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 252 | `ao+arrsi+blackflag+ivt+utlr|flipany` | `ao` + `arrsi` + `blackflag` + `ivt` + `utlr` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 253 | `ao+arrsi+cdst+ctiv3+dgt|flipany` | `ao` + `arrsi` + `cdst` + `ctiv3` + `dgt` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 4 | جاهز | — |
| 254 | `ao+arrsi+cdst+dgt+ltm|flipany` | `ao` + `arrsi` + `cdst` + `dgt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 255 | `ao+arrsi+cdst+ivt+ltm|flipany` | `ao` + `arrsi` + `cdst` + `ivt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 7 | جاهز | — |
| 256 | `ao+arrsi+cmbtf+dgt+ltm|flipany` | `ao` + `arrsi` + `cmbtf` + `dgt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 257 | `ao+arrsi+cmbtf+dotdyn+ltm|flipany` | `ao` + `arrsi` + `cmbtf` + `dotdyn` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 258 | `ao+arrsi+cmbtf+ltm+mast|flipany` | `ao` + `arrsi` + `cmbtf` + `ltm` + `mast` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 259 | `ao+arrsi+ctiv3+ivt+ltm|flipany` | `ao` + `arrsi` + `ctiv3` + `ivt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 260 | `ao+arrsi+dgt+ivt+ltm|flipany` | `ao` + `arrsi` + `dgt` + `ivt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 5 | جاهز | — |
| 261 | `ao+arrsi+dgt+ltm+mast|flipany` | `ao` + `arrsi` + `dgt` + `ltm` + `mast` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 262 | `ao+arrsi+hyt+ivt+ltm|flipany` | `ao` + `arrsi` + `hyt` + `ivt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 263 | `ao+arrsi+ivt+ltm+mast|flipany` | `ao` + `arrsi` + `ivt` + `ltm` + `mast` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 3 | جاهز | — |
| 264 | `ao+blackflag+cdst+vdpm+zlema|flipany` | `ao` + `blackflag` + `cdst` + `vdpm` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 4 | جاهز | — |
| 265 | `ao+blackflag+ctiv3+mso+vdpm|flipany` | `ao` + `blackflag` + `ctiv3` + `mso` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 4 | جاهز | — |
| 266 | `ao+blackflag+dgt+utlr+vdpm|flipany` | `ao` + `blackflag` + `dgt` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 267 | `ao+blackflag+drz+ivt+triple|flipany` | `ao` + `blackflag` + `drz` + `ivt` + `triple` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 268 | `ao+blackflag+drz+ivt+vdpm|flipany` | `ao` + `blackflag` + `drz` + `ivt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 269 | `ao+blackflag+ivt+ltm+utlr|flipany` | `ao` + `blackflag` + `ivt` + `ltm` + `utlr` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 270 | `ao+blackflag+ivt+utlr+vdpm|flipany` | `ao` + `blackflag` + `ivt` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 271 | `ao+cdst+mast+mso+utlr|flipany` | `ao` + `cdst` + `mast` + `mso` + `utlr` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 272 | `ao+cmbtf+ctiv3+ivt+vdpm|flipany` | `ao` + `cmbtf` + `ctiv3` + `ivt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 273 | `ao+cmbtf+dgt+ltm+vdpm|flipany` | `ao` + `cmbtf` + `dgt` + `ltm` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 4 | جاهز | — |
| 274 | `ao+cmbtf+drz+hyt+vdpm|flipany` | `ao` + `cmbtf` + `drz` + `hyt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 275 | `ao+cmbtf+drz+ivt+vdpm|flipany` | `ao` + `cmbtf` + `drz` + `ivt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 276 | `ao+cmbtf+ivt+vdpm+zlema|flipany` | `ao` + `cmbtf` + `ivt` + `vdpm` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 277 | `ao+ctiv3+dotdyn+hyt+utlr|flipany` | `ao` + `ctiv3` + `dotdyn` + `hyt` + `utlr` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 278 | `ao+ctiv3+drz+ivt+vdpm|flipany` | `ao` + `ctiv3` + `drz` + `ivt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 279 | `ao+ctiv3+drz+mso+vdpm|flipany` | `ao` + `ctiv3` + `drz` + `mso` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 280 | `ao+dgt+dotdyn+hyt+ltm|flipany` | `ao` + `dgt` + `dotdyn` + `hyt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 281 | `ao+dgt+drz+utlr+vdpm|flipany` | `ao` + `dgt` + `drz` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 282 | `ao+dgt+ivt+ltm+vdpm|flipany` | `ao` + `dgt` + `ivt` + `ltm` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 283 | `ao+dotdyn+hyt+mso+utlr|flipany` | `ao` + `dotdyn` + `hyt` + `mso` + `utlr` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 284 | `ao+dotdyn+utlr+vdpm+zlema|flipany` | `ao` + `dotdyn` + `utlr` + `vdpm` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 285 | `ao+drz+hyt+mso+vdpm|flipany` | `ao` + `drz` + `hyt` + `mso` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 286 | `ao+hyt+ltm+utlr+vdpm|flipany` | `ao` + `hyt` + `ltm` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 287 | `arrsi+blackflag+cdst+hyt+ivt|flipany` | `arrsi` + `blackflag` + `cdst` + `hyt` + `ivt` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 3 | جاهز | — |
| 288 | `arrsi+blackflag+cdst+ivt+vdpm|flipany` | `arrsi` + `blackflag` + `cdst` + `ivt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 289 | `arrsi+blackflag+cdst+rtx+vdpm|flipany` | `arrsi` + `blackflag` + `cdst` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 290 | `arrsi+blackflag+cmbtf+hyt+utlr|flipany` | `arrsi` + `blackflag` + `cmbtf` + `hyt` + `utlr` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 291 | `arrsi+blackflag+cmbtf+rtx+vdpm|flipany` | `arrsi` + `blackflag` + `cmbtf` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 292 | `arrsi+blackflag+ctiv3+hyt+utlr|flipany` | `arrsi` + `blackflag` + `ctiv3` + `hyt` + `utlr` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 293 | `arrsi+blackflag+ctiv3+rtx+vdpm|flipany` | `arrsi` + `blackflag` + `ctiv3` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 294 | `arrsi+blackflag+dgt+ivt+mso|flipany` | `arrsi` + `blackflag` + `dgt` + `ivt` + `mso` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 295 | `arrsi+blackflag+dgt+rtx+vdpm|flipany` | `arrsi` + `blackflag` + `dgt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 296 | `arrsi+blackflag+dotdyn+hyt+ltm|flipany` | `arrsi` + `blackflag` + `dotdyn` + `hyt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 297 | `arrsi+blackflag+dotdyn+rtx+vdpm|flipany` | `arrsi` + `blackflag` + `dotdyn` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 298 | `arrsi+blackflag+drz+hyt+vdpm|flipany` | `arrsi` + `blackflag` + `drz` + `hyt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 6 | جاهز | — |
| 299 | `arrsi+blackflag+drz+ivt+vdpm|flipany` | `arrsi` + `blackflag` + `drz` + `ivt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 300 | `arrsi+blackflag+drz+rtx+vdpm|flipany` | `arrsi` + `blackflag` + `drz` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 301 | `arrsi+blackflag+hyt+ivt+vdpm|flipany` | `arrsi` + `blackflag` + `hyt` + `ivt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 302 | `arrsi+blackflag+hyt+mso+vdpm|flipany` | `arrsi` + `blackflag` + `hyt` + `mso` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 303 | `arrsi+blackflag+hyt+rtx+vdpm|flipany` | `arrsi` + `blackflag` + `hyt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 304 | `arrsi+blackflag+hyt+utlr+vdpm|flipany` | `arrsi` + `blackflag` + `hyt` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 305 | `arrsi+blackflag+ivt+mast+vdpm|flipany` | `arrsi` + `blackflag` + `ivt` + `mast` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 306 | `arrsi+blackflag+ivt+rtx+vdpm|flipany` | `arrsi` + `blackflag` + `ivt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 307 | `arrsi+blackflag+ltm+rtx+vdpm|flipany` | `arrsi` + `blackflag` + `ltm` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 308 | `arrsi+blackflag+mast+rtx+vdpm|flipany` | `arrsi` + `blackflag` + `mast` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 309 | `arrsi+blackflag+mso+rtx+vdpm|flipany` | `arrsi` + `blackflag` + `mso` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 310 | `arrsi+blackflag+rtx+utlr+vdpm|flipany` | `arrsi` + `blackflag` + `rtx` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 311 | `arrsi+cdst+ctiv3+rtx+vdpm|flipany` | `arrsi` + `cdst` + `ctiv3` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 312 | `arrsi+cdst+dgt+rtx+vdpm|flipany` | `arrsi` + `cdst` + `dgt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 313 | `arrsi+cdst+dotdyn+hyt+ltm|flipany` | `arrsi` + `cdst` + `dotdyn` + `hyt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 314 | `arrsi+cdst+dotdyn+rtx+vdpm|flipany` | `arrsi` + `cdst` + `dotdyn` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 315 | `arrsi+cdst+drz+rtx+vdpm|flipany` | `arrsi` + `cdst` + `drz` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 316 | `arrsi+cdst+hyt+rtx+vdpm|flipany` | `arrsi` + `cdst` + `hyt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 317 | `arrsi+cdst+ivt+mso+vdpm|flipany` | `arrsi` + `cdst` + `ivt` + `mso` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 318 | `arrsi+cdst+ivt+rtx+vdpm|flipany` | `arrsi` + `cdst` + `ivt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 319 | `arrsi+cdst+ltm+rtx+vdpm|flipany` | `arrsi` + `cdst` + `ltm` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 320 | `arrsi+cdst+mast+rtx+vdpm|flipany` | `arrsi` + `cdst` + `mast` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 321 | `arrsi+cdst+mso+rtx+vdpm|flipany` | `arrsi` + `cdst` + `mso` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 322 | `arrsi+cdst+rtx+utlr+vdpm|flipany` | `arrsi` + `cdst` + `rtx` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 323 | `arrsi+cmbtf+dotdyn+hyt+ltm|flipany` | `arrsi` + `cmbtf` + `dotdyn` + `hyt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 3 | جاهز | — |
| 324 | `arrsi+cmbtf+drz+ivt+vdpm|flipany` | `arrsi` + `cmbtf` + `drz` + `ivt` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 325 | `arrsi+cmbtf+ivt+utlr+vdpm|flipany` | `arrsi` + `cmbtf` + `ivt` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 326 | `arrsi+cmbtf+ltm+rtx+vdpm|flipany` | `arrsi` + `cmbtf` + `ltm` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 327 | `arrsi+cmbtf+rtx+utlr+vdpm|flipany` | `arrsi` + `cmbtf` + `rtx` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 328 | `arrsi+ctiv3+dgt+rtx+vdpm|flipany` | `arrsi` + `ctiv3` + `dgt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 329 | `arrsi+ctiv3+dotdyn+hyt+ltm|flipany` | `arrsi` + `ctiv3` + `dotdyn` + `hyt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 330 | `arrsi+ctiv3+dotdyn+rtx+vdpm|flipany` | `arrsi` + `ctiv3` + `dotdyn` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 331 | `arrsi+ctiv3+drz+rtx+vdpm|flipany` | `arrsi` + `ctiv3` + `drz` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 332 | `arrsi+ctiv3+hyt+mso+vdpm|flipany` | `arrsi` + `ctiv3` + `hyt` + `mso` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 333 | `arrsi+ctiv3+hyt+rtx+vdpm|flipany` | `arrsi` + `ctiv3` + `hyt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 334 | `arrsi+ctiv3+ivt+rtx+vdpm|flipany` | `arrsi` + `ctiv3` + `ivt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 335 | `arrsi+ctiv3+ltm+rtx+vdpm|flipany` | `arrsi` + `ctiv3` + `ltm` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 336 | `arrsi+ctiv3+mast+rtx+vdpm|flipany` | `arrsi` + `ctiv3` + `mast` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 337 | `arrsi+ctiv3+mso+rtx+vdpm|flipany` | `arrsi` + `ctiv3` + `mso` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 338 | `arrsi+ctiv3+rtx+utlr+vdpm|flipany` | `arrsi` + `ctiv3` + `rtx` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 339 | `arrsi+dgt+dotdyn+hyt+ltm|flipany` | `arrsi` + `dgt` + `dotdyn` + `hyt` + `ltm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 3 | جاهز | — |
| 340 | `arrsi+dgt+dotdyn+rtx+vdpm|flipany` | `arrsi` + `dgt` + `dotdyn` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 341 | `arrsi+dgt+drz+rtx+vdpm|flipany` | `arrsi` + `dgt` + `drz` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 342 | `arrsi+dgt+hyt+rtx+vdpm|flipany` | `arrsi` + `dgt` + `hyt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 343 | `arrsi+dgt+ivt+rtx+vdpm|flipany` | `arrsi` + `dgt` + `ivt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 344 | `arrsi+dgt+ltm+rtx+vdpm|flipany` | `arrsi` + `dgt` + `ltm` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 345 | `arrsi+dgt+mast+rtx+vdpm|flipany` | `arrsi` + `dgt` + `mast` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 346 | `arrsi+dgt+mso+rtx+vdpm|flipany` | `arrsi` + `dgt` + `mso` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 347 | `arrsi+dgt+rtx+utlr+vdpm|flipany` | `arrsi` + `dgt` + `rtx` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 348 | `arrsi+dotdyn+drz+rtx+vdpm|flipany` | `arrsi` + `dotdyn` + `drz` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 349 | `arrsi+dotdyn+hyt+rtx+vdpm|flipany` | `arrsi` + `dotdyn` + `hyt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 350 | `arrsi+dotdyn+ivt+rtx+vdpm|flipany` | `arrsi` + `dotdyn` + `ivt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 351 | `arrsi+dotdyn+ltm+rtx+vdpm|flipany` | `arrsi` + `dotdyn` + `ltm` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 352 | `arrsi+dotdyn+mast+rtx+vdpm|flipany` | `arrsi` + `dotdyn` + `mast` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 353 | `arrsi+dotdyn+mso+rtx+vdpm|flipany` | `arrsi` + `dotdyn` + `mso` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 354 | `arrsi+dotdyn+rtx+utlr+vdpm|flipany` | `arrsi` + `dotdyn` + `rtx` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 355 | `arrsi+drz+hyt+rtx+vdpm|flipany` | `arrsi` + `drz` + `hyt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 356 | `arrsi+drz+ivt+rtx+vdpm|flipany` | `arrsi` + `drz` + `ivt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 357 | `arrsi+drz+ivt+utlr+vdpm|flipany` | `arrsi` + `drz` + `ivt` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 4 | جاهز | — |
| 358 | `arrsi+drz+ltm+rtx+vdpm|flipany` | `arrsi` + `drz` + `ltm` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 359 | `arrsi+drz+mast+rtx+vdpm|flipany` | `arrsi` + `drz` + `mast` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 360 | `arrsi+drz+mso+rtx+vdpm|flipany` | `arrsi` + `drz` + `mso` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 361 | `arrsi+drz+rtx+utlr+vdpm|flipany` | `arrsi` + `drz` + `rtx` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 362 | `arrsi+hyt+ivt+rtx+vdpm|flipany` | `arrsi` + `hyt` + `ivt` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 363 | `arrsi+hyt+ltm+rtx+vdpm|flipany` | `arrsi` + `hyt` + `ltm` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 364 | `arrsi+hyt+mast+rtx+vdpm|flipany` | `arrsi` + `hyt` + `mast` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 365 | `arrsi+hyt+mso+rtx+vdpm|flipany` | `arrsi` + `hyt` + `mso` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 366 | `arrsi+hyt+rtx+utlr+vdpm|flipany` | `arrsi` + `hyt` + `rtx` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 367 | `arrsi+ivt+ltm+rtx+vdpm|flipany` | `arrsi` + `ivt` + `ltm` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 368 | `arrsi+ivt+ltm+vdpm+zlema|flipany` | `arrsi` + `ivt` + `ltm` + `vdpm` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 369 | `arrsi+ivt+mast+mso+vdpm|flipany` | `arrsi` + `ivt` + `mast` + `mso` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 370 | `arrsi+ivt+mast+rtx+vdpm|flipany` | `arrsi` + `ivt` + `mast` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 371 | `arrsi+ivt+mso+rtx+vdpm|flipany` | `arrsi` + `ivt` + `mso` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 372 | `arrsi+ivt+rtx+utlr+vdpm|flipany` | `arrsi` + `ivt` + `rtx` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 373 | `arrsi+ltm+mast+rtx+vdpm|flipany` | `arrsi` + `ltm` + `mast` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 374 | `arrsi+ltm+mso+rtx+vdpm|flipany` | `arrsi` + `ltm` + `mso` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 375 | `arrsi+ltm+rtx+utlr+vdpm|flipany` | `arrsi` + `ltm` + `rtx` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 376 | `arrsi+mast+mso+rtx+vdpm|flipany` | `arrsi` + `mast` + `mso` + `rtx` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 377 | `arrsi+mast+rtx+utlr+vdpm|flipany` | `arrsi` + `mast` + `rtx` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 378 | `arrsi+mso+rtx+utlr+vdpm|flipany` | `arrsi` + `mso` + `rtx` + `utlr` + `vdpm` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 379 | `blackflag+dgt+drz+utlr+zlema|flipany` | `blackflag` + `dgt` + `drz` + `utlr` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 4 | جاهز | — |
| 380 | `blackflag+drz+hyt+utlr+zlema|flipany` | `blackflag` + `drz` + `hyt` + `utlr` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 2 | جاهز | — |
| 381 | `blackflag+hyt+ltm+utlr+zlema|flipany` | `blackflag` + `hyt` + `ltm` + `utlr` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 5 | جاهز | — |
| 382 | `cdst+hyt+ltm+utlr+zlema|flipany` | `cdst` + `hyt` + `ltm` + `utlr` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 4 | جاهز | — |
| 383 | `cmbtf+ctiv3+drz+mso+zlema|flipany` | `cmbtf` + `ctiv3` + `drz` + `mso` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 384 | `cmbtf+ctiv3+utlr+vdpm+zlema|flipany` | `cmbtf` + `ctiv3` + `utlr` + `vdpm` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 4 | جاهز | — |
| 385 | `cmbtf+drz+ivt+ltm+zlema|flipany` | `cmbtf` + `drz` + `ivt` + `ltm` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 5 | جاهز | — |
| 386 | `cmbtf+drz+ivt+utlr+zlema|flipany` | `cmbtf` + `drz` + `ivt` + `utlr` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 387 | `cmbtf+drz+utlr+vdpm+zlema|flipany` | `cmbtf` + `drz` + `utlr` + `vdpm` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 6 | جاهز | — |
| 388 | `dgt+dotdyn+drz+ltm+zlema|flipany` | `dgt` + `dotdyn` + `drz` + `ltm` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 5 | جاهز | — |
| 389 | `dgt+dotdyn+ltm+utlr+zlema|flipany` | `dgt` + `dotdyn` + `ltm` + `utlr` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 1 | جاهز | — |
| 390 | `ivt+ltm+mast+vdpm+zlema|flipany` | `ivt` + `ltm` + `mast` + `vdpm` + `zlema` | `flipany` | `measure.mjs tradesFor({variant:10, kExit:1})` | 5 | جاهز | — |
| 391 | `adxdi+ao+bayes|hold120` | `adxdi` + `ao` + `bayes` | `hold120` | — | 5 | ناقص | `exit:hold120` |
| 392 | `adxdi+blackflag+scalp|hold120` | `adxdi` + `blackflag` + `scalp` | `hold120` | — | 5 | ناقص | `exit:hold120` |
| 393 | `amts+ao+mgsig|hold120` | `amts` + `ao` + `mgsig` | `hold120` | — | 5 | ناقص | `exit:hold120` |
| 394 | `ao+vdpm+cmbtf|hold120` | `ao` + `vdpm` + `cmbtf` | `hold120` | — | 5 | ناقص | `exit:hold120` |
| 395 | `atf+smc+ltm|hold120` | `atf` + `smc` + `ltm` | `hold120` | — | 5 | ناقص | `exit:hold120` |
| 396 | `blackflag+scm+scalp|hold120` | `blackflag` + `scm` + `scalp` | `hold120` | — | 5 | ناقص | `exit:hold120` |
| 397 | `dgt+dcmid+freealgo|hold120` | `dgt` + `dcmid` + `freealgo` | `hold120` | — | 5 | ناقص | `exit:hold120` |
| 398 | `dgt+freealgo+brk|hold120` | `dgt` + `freealgo` + `brk` | `hold120` | — | 5 | ناقص | `exit:hold120` |
| 399 | `ivt+mgsig+utlr|hold120` | `ivt` + `mgsig` + `utlr` | `hold120` | — | 5 | ناقص | `exit:hold120` |
| 400 | `ivt+scm+arrsi|hold120` | `ivt` + `scm` + `arrsi` | `hold120` | — | 5 | ناقص | `exit:hold120` |
| 401 | `stai+frama+fvgvp|hold120` | `stai` + `frama` + `fvgvp` | `hold120` | — | 5 | ناقص | `exit:hold120` |
| 402 | `stai+smc+ltm|hold120` | `stai` + `smc` + `ltm` | `hold120` | — | 5 | ناقص | `exit:hold120` |
| 403 | `triple+atf+cmbtf|hold120` | `triple` + `atf` + `cmbtf` | `hold120` | — | 5 | ناقص | `exit:hold120` |
| 404 | `vdpm+atf+smc|hold120` | `vdpm` + `atf` + `smc` | `hold120` | — | 5 | ناقص | `exit:hold120` |
| 405 | `vdpm+bayes+drz|hold120` | `vdpm` + `bayes` + `drz` | `hold120` | — | 5 | ناقص | `exit:hold120` |
| 406 | `mast+triple|psar` | `mast` + `triple` | `psar` | — | 6 | ناقص | `exit:psar` |
| 407 | `triple+cdst|psar` | `triple` + `cdst` | `psar` | — | 6 | ناقص | `exit:psar` |
| 408 | `ultmork+smc|psar` | `ultmork` + `smc` | `psar` | — | 6 | ناقص | `exit:psar` |
| 409 | `adst+triple+cdst|psar` | `adst` + `triple` + `cdst` | `psar` | — | 6 | ناقص | `exit:psar` |
| 410 | `dgt+triple+ltm|psar` | `dgt` + `triple` + `ltm` | `psar` | — | 6 | ناقص | `exit:psar` |
| 411 | `mast+adst+triple|psar` | `mast` + `adst` + `triple` | `psar` | — | 6 | ناقص | `exit:psar` |
| 412 | `mast+blackflag+utlr|psar` | `mast` + `blackflag` + `utlr` | `psar` | — | 6 | ناقص | `exit:psar` |
| 413 | `mast+dgt+triple|psar` | `mast` + `dgt` + `triple` | `psar` | — | 7 | ناقص | `exit:psar` |
| 414 | `mast+triple+asrz|psar` | `mast` + `triple` + `asrz` | `psar` | — | 5 | ناقص | `exit:psar` |
| 415 | `mast+triple+cdst|psar` | `mast` + `triple` + `cdst` | `psar` | — | 6 | ناقص | `exit:psar` |
| 416 | `trendmagic+mast+triple|psar` | `trendmagic` + `mast` + `triple` | `psar` | — | 5 | ناقص | `exit:psar` |
| 417 | `triple+atrzl+ltm|psar` | `triple` + `atrzl` + `ltm` | `psar` | — | 6 | ناقص | `exit:psar` |
| 418 | `triple+cdst+asrz|psar` | `triple` + `cdst` + `asrz` | `psar` | — | 5 | ناقص | `exit:psar` |
| 419 | `triple+cdst+drz|psar` | `triple` + `cdst` + `drz` | `psar` | — | 5 | ناقص | `exit:psar` |
| 420 | `triple+cmbtf+ltm|psar` | `triple` + `cmbtf` + `ltm` | `psar` | — | 6 | ناقص | `exit:psar` |
| 421 | `triple+drz+ltm|psar` | `triple` + `drz` + `ltm` | `psar` | — | 6 | ناقص | `exit:psar` |
| 422 | `andean+blackflag+drz+tsc|psar` | `andean` + `blackflag` + `drz` + `tsc` | `psar` | — | 2 | ناقص | `exit:psar` |
| 423 | `andean+dotdyn+hyt+tsc|psar` | `andean` + `dotdyn` + `hyt` + `tsc` | `psar` | — | 1 | ناقص | `exit:psar` |
| 424 | `bayes+blackflag+drz+utlr|psar` | `bayes` + `blackflag` + `drz` + `utlr` | `psar` | — | 1 | ناقص | `exit:psar` |
| 425 | `blackflag+cdst+drz+tsc|psar` | `blackflag` + `cdst` + `drz` + `tsc` | `psar` | — | 1 | ناقص | `exit:psar` |
| 426 | `blackflag+cdst+hyt+tsc|psar` | `blackflag` + `cdst` + `hyt` + `tsc` | `psar` | — | 1 | ناقص | `exit:psar` |
| 427 | `blackflag+dgt+drz+tsc|psar` | `blackflag` + `dgt` + `drz` + `tsc` | `psar` | — | 1 | ناقص | `exit:psar` |
| 428 | `blackflag+drz+hyt+tsc|psar` | `blackflag` + `drz` + `hyt` + `tsc` | `psar` | — | 1 | ناقص | `exit:psar` |
| 429 | `blackflag+drz+mast+tsc|psar` | `blackflag` + `drz` + `mast` + `tsc` | `psar` | — | 1 | ناقص | `exit:psar` |
| 430 | `blackflag+drz+mso+tsc|psar` | `blackflag` + `drz` + `mso` + `tsc` | `psar` | — | 2 | ناقص | `exit:psar` |
| 431 | `blackflag+hyt+mast+tsc|psar` | `blackflag` + `hyt` + `mast` + `tsc` | `psar` | — | 1 | ناقص | `exit:psar` |
| 432 | `cdst+dgt+mast+triple|psar` | `cdst` + `dgt` + `mast` + `triple` | `psar` | — | 1 | ناقص | `exit:psar` |
| 433 | `andean+blackflag+cdst+cmbtf+utlr|psar` | `andean` + `blackflag` + `cdst` + `cmbtf` + `utlr` | `psar` | — | 1 | ناقص | `exit:psar` |
| 434 | `andean+blackflag+cmbtf+mast+utlr|psar` | `andean` + `blackflag` + `cmbtf` + `mast` + `utlr` | `psar` | — | 1 | ناقص | `exit:psar` |
| 435 | `andean+blackflag+dgt+dotdyn+utlr|psar` | `andean` + `blackflag` + `dgt` + `dotdyn` + `utlr` | `psar` | — | 1 | ناقص | `exit:psar` |
| 436 | `andean+blackflag+dotdyn+drz+mso|psar` | `andean` + `blackflag` + `dotdyn` + `drz` + `mso` | `psar` | — | 2 | ناقص | `exit:psar` |
| 437 | `andean+blackflag+dotdyn+drz+utlr|psar` | `andean` + `blackflag` + `dotdyn` + `drz` + `utlr` | `psar` | — | 1 | ناقص | `exit:psar` |
| 438 | `andean+blackflag+dotdyn+hyt+utlr|psar` | `andean` + `blackflag` + `dotdyn` + `hyt` + `utlr` | `psar` | — | 1 | ناقص | `exit:psar` |
| 439 | `andean+blackflag+dotdyn+ltm+mso|psar` | `andean` + `blackflag` + `dotdyn` + `ltm` + `mso` | `psar` | — | 2 | ناقص | `exit:psar` |
| 440 | `andean+blackflag+drz+ivt+vdpm|psar` | `andean` + `blackflag` + `drz` + `ivt` + `vdpm` | `psar` | — | 4 | ناقص | `exit:psar` |
| 441 | `blackflag+cdst+drz+ivt+mso|psar` | `blackflag` + `cdst` + `drz` + `ivt` + `mso` | `psar` | — | 1 | ناقص | `exit:psar` |
| 442 | `blackflag+cdst+drz+mso+vdpm|psar` | `blackflag` + `cdst` + `drz` + `mso` + `vdpm` | `psar` | — | 1 | ناقص | `exit:psar` |
| 443 | `blackflag+ctiv3+dotdyn+drz+hyt|psar` | `blackflag` + `ctiv3` + `dotdyn` + `drz` + `hyt` | `psar` | — | 1 | ناقص | `exit:psar` |
| 444 | `blackflag+dgt+drz+ivt+mso|psar` | `blackflag` + `dgt` + `drz` + `ivt` + `mso` | `psar` | — | 1 | ناقص | `exit:psar` |
| 445 | `blackflag+dgt+drz+ivt+utlr|psar` | `blackflag` + `dgt` + `drz` + `ivt` + `utlr` | `psar` | — | 5 | ناقص | `exit:psar` |
| 446 | `blackflag+dgt+drz+mso+vdpm|psar` | `blackflag` + `dgt` + `drz` + `mso` + `vdpm` | `psar` | — | 1 | ناقص | `exit:psar` |
| 447 | `blackflag+drz+ivt+mast+mso|psar` | `blackflag` + `drz` + `ivt` + `mast` + `mso` | `psar` | — | 1 | ناقص | `exit:psar` |
| 448 | `blackflag+drz+mast+mso+vdpm|psar` | `blackflag` + `drz` + `mast` + `mso` + `vdpm` | `psar` | — | 1 | ناقص | `exit:psar` |
