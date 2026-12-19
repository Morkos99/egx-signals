#!/usr/bin/env python3
"""تقرير مختصر لجلسة السحب اليومي، ويظهر في ملخص تشغيل GitHub.

الاستخدام: python3 day_report.py <live/days/YYYY-MM-DD.csv>
يقرأ عمود flags فقط. لا يحسب أي نسبة تغيّر من عمود الفيد.
"""
import csv
import os
import sys


def main():
    if len(sys.argv) != 2:
        print('usage: day_report.py <snapshot.csv>')
        return 2
    path = sys.argv[1]
    rows = list(csv.DictReader(open(path, newline='')))
    if not rows:
        print('تقرير الجلسة: مفيش صفوف')
        return 0
    day = rows[0].get('date', '')
    no_auction = [r['ticker'] for r in rows if 'close_no_auction' in (r.get('flags') or '').split(';')]
    lines = [
        '## تقرير الجلسة %s' % day,
        '',
        '- الصفوف: %d' % len(rows),
        '- close_no_auction (إغلاق من غير مزاد): %d' % len(no_auction),
    ]
    if no_auction:
        sample = ', '.join(no_auction[:12])
        lines.append('- الأمثلة: %s%s' % (sample, ' …' if len(no_auction) > 12 else ''))
        lines.append('')
        lines.append('الأعمدة المستخدمة: close = CLOSE_PRICE، والتغيّر = close ÷ previous close − 1. '
                     'عمود LAST_CHANGE_PRC مش بيتقري.')
    text = '\n'.join(lines) + '\n'
    print(text)
    summary = os.environ.get('GITHUB_STEP_SUMMARY')
    if summary:
        with open(summary, 'a', encoding='utf-8') as fh:
            fh.write(text)
    return 0


if __name__ == '__main__':
    sys.exit(main())
