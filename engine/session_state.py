#!/usr/bin/env python3
"""يقرر معنى خروج fetch_day.mjs لما مفيش جلسة جديدة.

الاستخدام:  python3 session_state.py <prices.csv> <تاريخ القاهرة YYYY-MM-DD> <اليوم بالإنكليزي Fri>

 output الـfetch_day على stdin.

كود الخروج:
  0 = مفيش جلسة جديدة والجلسة اللي عند المصدر متسجلة عندنا خلاص — التشغيل يطلع أخضر.
  1 = فشل حقيقي: مفيش SKIP، أو SKIP بتاريخ أقدم، أو يوم تداول والمصدر لسه على جلسة أقدم.
"""
import re
import sys


def main():
    if len(sys.argv) != 4:
        print('usage: session_state.py <prices.csv> <cairo_today> <cairo_weekday>')
        return 2
    today, dow = sys.argv[2], sys.argv[3]
    out = sys.stdin.read()

    m = re.search(r'^SKIP: (\d{4}-\d{2}-\d{2}) is not newer than (\d{4}-\d{2}-\d{2})', out, re.M)
    if not m:
        print('FAIL: مفيش SKIP من fetch_day — السحب فشل أو الجلسة أحدث من اللي عندنا ومفيش ملف')
        return 1

    skip_day, last_have = m.group(1), m.group(2)
    if skip_day < last_have:
        print('FAIL: SKIP بتاريخ %s أقدم من آخر جلسة عندنا %s' % (skip_day, last_have))
        return 1
    if skip_day == last_have or skip_day == today or dow in ('Fri', 'Sat'):
        print('مفيش جلسة جديدة — الجلسة متسجلة خلاص (%s)' % skip_day)
        return 0

    print('FAIL: النهارده %s (يوم تداول) والمصدر لسه على %s — الجلسة مش متسجلة' % (today, skip_day))
    return 1


if __name__ == '__main__':
    sys.exit(main())
