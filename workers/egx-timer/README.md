# egx-timer

وركر Cloudflare صغير لمتابعة تشغيل `egx-signals` اليومي.

- المواعيد في ثابت واحد داخل `egx-timer-worker.js`:  
  `SLOTS = ['17:45', '18:45', '20:45']` و`TZ = 'Africa/Cairo'`.
- بيقرا آخر تشغيل ناجح لوركفلو `daily.yml` من GitHub Actions.
- لو مفيش تشغيل ناجح في نفس اليوم قبل **21:00 القاهرة**، بيبعت تنبيه على `ALERT_WEBHOOK_URL`.
- `GET /` بيرجع `egx-timer is running`.
- `GET /status` مسار قراءة فقط بيرجع JSON فيه `SLOTS` و`TZ` والتوقيت الحالي بالقاهرة.

## متغيرات البيئة

- `GITHUB_REPO` = `Morkos99/egx-signals` (placeholder في `wrangler.toml`)
- `WORKFLOW_FILE` = `daily.yml`
- `ALERT_AFTER_CAIRO` = `21:00`
- `GITHUB_TOKEN` — سر، يتضبط بـ `npx wrangler secret put GITHUB_TOKEN`
- `ALERT_WEBHOOK_URL` — سر، يتضبط بـ `npx wrangler secret put ALERT_WEBHOOK_URL`

مفيش أي سر حقيقي مكتوب في الملفات.

## الاختبار والنشر

```sh
node --test workers/egx-timer/egx-timer-worker.test.mjs
cd workers/egx-timer && npx wrangler deploy
```

بعد النشر، للتأكد من النسخة المنشورة:

```sh
curl -s https://egx-timer.morkos-trading.workers.dev/status
```
