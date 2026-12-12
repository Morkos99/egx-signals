# مفاتيح قاعدة حالتها مستنتجة (approximation) — مش نص من ملف المالك

أي قايمة نتايج لازم تعلّم المفاتيح دي.

| المفتاح | الملف | القاعدة | الحالة |
|---|---|---|---|
| ao | 65 | طويل لما AO > 0 | مقرر — بند 65 |
| mts | 67 | طويل لما الإغلاق فوق EMA34 | مقرر — بند 65 |
| dcmid | 17 | اختراق أعلى 20 شمعة / كسر أدنى 20 | مستنتج، لسه محتاج تأكيد |
| mas15 | 28 | ترتيب الموفينجات الخمسة (10>20>30>50>100) | مستنتج، لسه محتاج تأكيد |
| triple | 10 | أغلبية 2 من 3، بدون نافذة الـ5 شموع | مستنتج (تبسيط)، لسه محتاج تأكيد |
| stai | 63 | التجميع على نافذة حالية بدل آخر البيانات | انحراف مقصود عن الأصل (الأصل فيه look-ahead) |
| ctiv3 | 6 | مكوّن واحد مختار (Range Filter) من 5 مكونات في الملف | اختيار مكوّن، لسه محتاج تأكيد |
| ztp | 56 | الحالة من Pressure Core (c0>50 و cg>50) | مطابق لمنطق ألوان المؤشر |
| hyt | 9 | على اليومي بنفس أرقامه بدل 9 فريمات | بند 66 — محتاج اختبار تطابق |
| egxm | 11 | على اليومي بدل الفريم الأعلى | بند 66 — محتاج اختبار تطابق |
| cts | 64 | على اليومي بدل 15 دقيقة و1 ساعة | بند 66 — محتاج اختبار تطابق |
| amts | 63 | على اليومي بدل 240 و60 دقيقة | بند 66 — محتاج اختبار تطابق |

## utsv2 — Ultimate Trading System V2 (Fastest) — DECISIONS 128, the owner 11:51 PM 6 Dec 2026
The confidence score's default 8 rows include 4Hr ST (7 pts) and 1Hr ST (6 pts), built from intraday bars we do not have (daily data only).
His decision: drop both rows and count the key with the six remaining rows (Daily ST 8, HMA 7, ROC 6, CMO 5, Aroon 6, Volume 3; max 35 instead of 48).
Thresholds unchanged: BUY at a cross to >= +25, SELL at a cross to <= -25. Recorded as an approximation, not a full port.

## الطبقة الرمادية — بورتات «أساس/جزء» من الأصل، مش تقريب مخترع (اتضافت 7 ديسمبر 6:48 م)
دي مفاتيح بتستخدم قاعدة السورس نفسه، بس بتسيب أجزاء منه (رسم بس، أو فريم مش موجود، أو وضع من الأوضاع). مش في جدول التقريب فوق، لكن أي قايمة «بلا تقريب» لازم تقرر موقفها منها:

| المفتاح | اللي اتساب بره | التصنيف |
|---|---|---|
| arrsi | half-exit مش متمودل، وفلتر السكور مقفول (وهو مقفول في السورس افتراضيًا) | جزء |
| cmbtf | رجل الاتجاه الأساسية بس من أداة مركبة | جزء |
| cts3 | رجل الـST اللحظية اتحسبت على اليومي زي بورت V4 | **استبدال** |
| dgt | 8 من 9 مكوّنات (مكوّن واحد مش داخل) | **استبدال** |
| frama | إشارات الاختراق بس (بلوك الباكتيست/الوقف مش داخل) | جزء |
| joker | preset واحد بس من بريسيتات الملف | جزء |
| macd4c | الأربع ألوان بتظلل الزخم بس، فالحالة اتاخدت من إشارة خط MACD | **استبدال** |
| obsonar | بيتتبع أحدث Order Block بس (تكديس كلهم بيخلي الحالة لونج دايمًا) | **استبدال مقصود** |
| pieki | أحداث QQE بس (Trend Tracer والانعكاس مش داخلين) | جزء |
| scalp | لونج-أونلي | جزء |
| smctl | نواة هيكل السوق (رسم الترندلاين مش داخل) | جزء |
| stc | لونج-أونلي من شرطي التنبيه | جزء |
| ultmork | الشرط السادس سعر مش مقابل Kijun | **استبدال** |
| utlr | مسار شراء UT Bot الأساسي بس | جزء |

## الجدول الرسمي من الهيدرز (24 مفتاح) — اتضاف 7 ديسمبر 6:49 م
المصدر هنا هو ملف البورت نفسه: السطر اللي مكتوب فيه APPROXIMATION. أي مفتاح في الجدول ده لازم يتعلّم في أي قايمة نتايج.

| المفتاح | سطر | النص |
|---|---|---|
| amts | 2 | // APPROXIMATION (item 66) - multi-timeframe by construction: |
| ao | 1 | // #65 Awesome Oscillator (AO) - APPROXIMATION: the study has no trend signal (columns + colour alerts only). |
| asrz | 1 | // #14 Adaptive S/R Zones [BigBeluga] - daily approximation: pivot(5) highs/lows as levels (expire after 300 bars). |
| cdst | 1 | // #23 Concept Dual SuperTrend (fast 2/10, slow 3/10, hl2, Wilder ATR) - APPROXIMATION: |
| cts | 11 | // APPROXIMATION (recorded): request.security multi-timeframe reads are rebuilt by resampling the |
| dcmid | 1 | // #17 Donchian channels (20) - APPROXIMATION: indicator has no signals; state = breakout system: |
| dgt | 3 | // APPROXIMATION - explicit: the source table scores 9 components (/13); here the F&G row is removed (max 12). |
| dotdyn | 1 | // #70 Dot Dynamics - APPROXIMATION: 6 dots (Ichimoku T/K/cloud1/cloud2 + ZLEMA99 + ZLEMA200); |
| drz | 1 | // #22 Delta Reaction Zones [BOSWaves] - daily approximation: cumulative delta (sign(close chg)*volume, |
| egxm | 15 | // APPROXIMATION (recorded, not silent): the other 10 selectable strategies and the 8 entry/exit |
| fvgvp | 1 | // #15 FVG Volume Profile [ChartPrime] - DAILY APPROXIMATION (no lower-TF volume available): |
| hyt | 2 | // APPROXIMATION (item 66): the study is heavily multi-timeframe - its signal filters read |
| lnl | 6 | // so it is not in the state (recorded as approximation). |
| mas15 | 1 | // #28 15 Customizable Moving Averages - APPROXIMATION: a plain MA set with no signal. |
| mgsig | 2 | // APPROXIMATION combination (indicator has no entries): long when close > both MagicTrends and CE dir long; |
| mts | 1 | // #67 Madrid Trend Squeeze - APPROXIMATION: the study plots distance-from-EMA candles only, no signal. |
| obvd | 1 | // #24 Order Blocks Volume Delta 3D / Flux Charts - structure core approximation (skips LTF volume POC): |
| rti | 1 | // #58 Relative Trend Index (Zeiierman) len100 sens95 sig20 - APPROXIMATION: no strategy in source; |
| smsg | 11 | // APPROXIMATION (recorded): the 7 request.security trend reads (1M/5M/15M/30M/1H/4H/D of close vs |
| st_7_3 | 2 | // APPROXIMATION (item 66, same as the amts port): a 4H series cannot be rebuilt from daily bars, so it is |
| triple | 3 | // APPROXIMATION: the 5-bar "fresh signal window" is not modelled; the state is the standing majority. |
| utsv2 | 2 | // APPROXIMATION, his decision 11:51 PM (DECISIONS 128): the confidence score is built from 6 of the 8 default |
| vfvg | 1 | // #16 Volumatic FVG [BigBeluga] - DAILY APPROXIMATION (lower-TF volume split unavailable): plain FVG |
| vwap20 | 1 | // vwap20: close above a rolling 20-bar VWAP (ind70/63.txt s566 vwapBull; ta.vwap is session-anchored and degenerates on |
