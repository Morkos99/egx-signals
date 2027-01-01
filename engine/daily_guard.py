#!/usr/bin/env python3
"""حارس التشغيل اليومي: يقرر هل التشغيل المجدول يشتغل ولا يتخطى.

القواعد:
  - التشغيل اليدوي/الـpush (مش schedule) بيشتغل من غير حارس.
  - الجمعة والسبت: مفيش جلسة → تخطي.
  - قبل أو عند 15:00 بتوقيت القاهرة: السوق لسه مفتوح/المزاد لسه مخلصش → تخطي.
  - بعد إغلاق السوق: يشتغل لو جلسة النهاردة لسه مش منشورة في ملف الأسعار.
  - لو جلسة النهاردة منشورة خلاص: تخطي (منع التكرار).
  - مفيش حد أقصى للوقت: تشغيل متأخر (23:00 أو بعده) بيشتغل لو الجلسة مش منشورة.

الاستخدام:
  python3 engine/daily_guard.py --event schedule --prices engine/egx-instinct/prices-eaa362b7.csv.gz \
      --github-output "$GITHUB_OUTPUT" --summary "$GITHUB_STEP_SUMMARY"
  # للاختبار: --now "2026-12-23 23:00" (بتوقيت القاهرة)
"""
import argparse
import gzip
import os
import re
import sys
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

CAIRO = ZoneInfo('Africa/Cairo')
MARKET_CLOSE_HM = 1500  # 15:00 القاهرة: السوق مفتوح لحد هذه اللحظة؛ التشغيل مسموح بعدها فقط
TRADING_WEEKDAYS = (6, 0, 1, 2, 3)  # الأحد=6، الاثنين=0 ... الخميس=3 (Friday=4, Saturday=5)
DATE_RE = re.compile(r'^\d{4}-\d{2}-\d{2}$')


def latest_price_date(path):
    """آخر تاريخ جلسة في ملف الأسعار (csv أو csv.gz)."""
    if not path or not os.path.exists(path):
        return None
    opener = gzip.open if path.endswith('.gz') else open
    last = ''
    with opener(path, 'rt', encoding='utf-8', newline='') as fh:
        first = True
        for line in fh:
            if first:
                first = False
                if line.startswith('date,'):
                    continue
            d = line.split(',', 1)[0].strip()
            if DATE_RE.match(d) and d > last:
                last = d
    return last or None


def cairo_now(now_arg=None):
    if now_arg:
        for fmt in ('%Y-%m-%d %H:%M', '%Y-%m-%dT%H:%M'):
            try:
                return datetime.strptime(now_arg, fmt).replace(tzinfo=CAIRO)
            except ValueError:
                continue
        raise ValueError('--now لازم يكون YYYY-MM-DD HH:MM بتوقيت القاهرة')
    return datetime.now(CAIRO)


def latest_expected_session(now):
    """آخر جلسة المفروض تكون خلصت وقفلت لحد دلوقتي (بتوقيت القاهرة).

    يوم تداول بعد 15:00 = النهاردة. غير كده (جمعة/سبت/قبل الإغلاق) = آخر يوم تداول قبله.
    """
    hm = now.hour * 100 + now.minute
    day = now.date()
    if now.weekday() in TRADING_WEEKDAYS and hm > MARKET_CLOSE_HM:
        return day.strftime('%Y-%m-%d')
    day -= timedelta(days=1)
    while day.weekday() not in TRADING_WEEKDAYS:
        day -= timedelta(days=1)
    return day.strftime('%Y-%m-%d')


def decide(event, now, last_published):
    """يرجع (go, reason)؛ now datetime بتوقيت القاهرة."""
    hm = now.hour * 100 + now.minute
    today = now.strftime('%Y-%m-%d')
    if event != 'schedule':
        return True, '%s — من غير فحص الحارس' % event
    if now.weekday() in TRADING_WEEKDAYS and hm <= MARKET_CLOSE_HM:
        return False, 'الساعة %04d بالقاهرة — السوق لسه مفتوح/المزاد لسه مخلصش (مسموح بعد 15:00)' % hm
    expected = latest_expected_session(now)
    if last_published and last_published >= expected:
        return False, 'جلسة %s منشورة خلاص (آخر جلسة %s) — تخطي منع التكرار' % (expected, last_published)
    if expected == today:
        return True, 'بعد إغلاق السوق وجلسة النهاردة %s لسه مش منشورة (آخر جلسة %s) — تشغيل' % (
            today, last_published or '—')
    return True, 'استدراك: أحدث جلسة متوقعة %s لسه مش منشورة (آخر جلسة %s واليوم %s مش يوم جلسة) — تشغيل' % (
        expected, last_published or '—', now.strftime('%A'))


def main(argv=None):
    ap = argparse.ArgumentParser(description='حارس التشغيل اليومي')
    ap.add_argument('--event', default=os.environ.get('GITHUB_EVENT_NAME', 'schedule'))
    ap.add_argument('--now', default=None, help='وقت القاهرة للاختبار: YYYY-MM-DD HH:MM')
    ap.add_argument('--prices', default='engine/egx-instinct/prices-eaa362b7.csv.gz')
    ap.add_argument('--github-output', default=None)
    ap.add_argument('--summary', default=None)
    args = ap.parse_args(argv)

    now = cairo_now(args.now)
    last = latest_price_date(args.prices)
    go, reason = decide(args.event, now, last)

    print('now UTC:   %s' % now.astimezone(timezone.utc).strftime('%Y-%m-%d %H:%M'))
    print('now Cairo: %s' % now.strftime('%Y-%m-%d %H:%M %Z'))
    print('event: %s' % args.event)
    print('last published session: %s' % (last or '—'))
    if go:
        print('SCHEDULE GO: %s' % reason)
    else:
        print('SKIP: %s' % reason)
        print('::notice::تخطي مقصود: %s' % reason)

    if args.github_output:
        with open(args.github_output, 'a', encoding='utf-8') as fh:
            fh.write('go=%s\n' % ('yes' if go else 'no'))
    if not go and args.summary:
        with open(args.summary, 'a', encoding='utf-8') as fh:
            fh.write('### تخطي مقصود\n\n')
            fh.write('%s. مفيش حساب ومفيش نشر في التشغيل ده.\n' % reason)
    return 0


if __name__ == '__main__':
    sys.exit(main())
