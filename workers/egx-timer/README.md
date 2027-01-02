# egx-timer

وركر Cloudflare صغير لمتابعة تشغيل `egx-signals` اليومي.

- المواعيد في ثابت واحد داخل `egx-timer-worker.js`:  
  `SLOTS = ['17:45', '18:45', '20:45']` و`TZ = 'Africa/Cairo'`.
- بيقرا آخر تشغيل ناجح لوركفلو `daily.yml` من GitHub Actions.
- لو مفيش تشغيل ناجح في نفس اليوم قبل **21:00 القاهرة**، بيبعت تنبيه على `ALERT_WEBHOOK_URL`.
- `GET /` بيرجع `egx-timer is running`.
- `GET /status` مسار قراءة فقط بيرجع JSON فيه `SLOTS` و`TZ` والتوقيت الحالي بالقاهرة، و`hc_configured: true/false`.

## متغيرات البيئة

- `GITHUB_REPO` = `Morkos99/egx-signals` (placeholder في `wrangler.toml`)
- `WORKFLOW_FILE` = `daily.yml`
- `ALERT_AFTER_CAIRO` = `21:00`
- `GITHUB_TOKEN` — سر، يتضبط بـ `npx wrangler secret put GITHUB_TOKEN`
- `ALERT_WEBHOOK_URL` — سر، يتضبط بـ `npx wrangler secret put ALERT_WEBHOOK_URL`
- `HC_PING_URL` — اختياري، سر healthchecks.io، يتضبط بـ `npx wrangler secret put HC_PING_URL`

مفيش أي سر حقيقي مكتوب في الملفات.

## إعداد healthchecks.io

1. اعمل حساب على `https://healthchecks.io` واعمل **Check** جديد (مثلاً كل يوم في مواعيد التشغيل).
2. انسخ **Ping URL** من صفحة الـCheck (شكله `https://hc-ping.com/...`).
3. من جهازك، شغّل:

```sh
cd workers/egx-timer
npx wrangler secret put HC_PING_URL
```

ولما يطلب منك القيمة، الصق الـPing URL. **متبعتش الرابط في الشات ولا تكتبه في `wrangler.toml`.**

- بعد كده الوركر يبعت ping عادي بعد أي فحص ناجح.
- لو الفحص لقى إن التشغيل فايت أو فشل، الوركر يبعت ping على `<Ping URL>/fail`.
- لو `HC_PING_URL` مش متظبط، الوركر يشتغل عادي ويكتب في اللوج إنه مش متظبط.
- أي فشل في الـping نفسه يتسجل كتحذير والفحص يكمل عادي.

## الاختبار والنشر

```sh
node --test workers/egx-timer/egx-timer-worker.test.mjs
cd workers/egx-timer && npx wrangler deploy
```

بعد النشر، للتأكد من النسخة المنشورة:

```sh
curl -s https://egx-timer.morkos-trading.workers.dev/status
```
