#!/usr/bin/env python3
"""فحص بعد النشر: كل ملف منشور لازم يطابق الملف اللي عندنا بايت ببايت.

المقارنة بـ SHA-256 على المحتوى الخام (gzip مقفول). لو أي ملف مختلف، أو لسه
GitHub Pages ما حدّثهوش بعد المهلة، السكربت يخرج بكود 1 ويطبع أسماء الملفات
والفروق — عشان الـworkflow يفشل وما نعلنش نشر ناقص.

الاستخدام:  python3 engine/verify_publish.py [base-url]
الافتراضي: https://morkos99.github.io/egx-signals
"""
import hashlib
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, 'docs')
BASE = (sys.argv[1] if len(sys.argv) > 1 else 'https://morkos99.github.io/egx-signals').rstrip('/')
# 40 محاولة × 15 ثانية = 10 دقايق لبناء Pages، وبعدها فشل واضح.
TRIES = int(os.environ.get('VERIFY_TRIES', '40'))
WAIT = int(os.environ.get('VERIFY_WAIT', '15'))


def wanted():
    """كل ملف منشور في docs/ — صفحات وبيانات وسكربتات — لازم يطابق بايت ببايت."""
    files = []
    for root, dirs, names in os.walk(DOCS):
        dirs.sort()
        for f in sorted(names):
            if f.startswith('.'):
                continue
            p = os.path.join(root, f)
            if os.path.isfile(p):
                files.append(os.path.relpath(p, DOCS).replace(os.sep, '/'))
    return files


def sha(b):
    return hashlib.sha256(b).hexdigest()


def fetch(path):
    url = '%s/%s?v=%d' % (BASE, urllib.parse.quote(path), int(time.time()))
    req = urllib.request.Request(url, headers={'Accept-Encoding': 'identity', 'Cache-Control': 'no-cache'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def main():
    files = wanted()
    if not files:
        print('VERIFY PUBLISH FAILED — مفيش ملفات في docs/')
        return 1
    local = {f: open(os.path.join(DOCS, f), 'rb').read() for f in files}
    want = {f: sha(b) for f, b in local.items()}

    # 1) لازم كل الملفات المنشورة تطابق. بنعيد المحاولة لحد ما Pages يبني.
    pending = dict(want)
    for attempt in range(1, TRIES + 1):
        bad = []
        for f in list(pending):
            try:
                body = fetch(f)
            except urllib.error.HTTPError as e:
                bad.append('%s: HTTP %s' % (f, e.code))
                continue
            except Exception as e:  # noqa: BLE001 — شبكة أو timeout
                bad.append('%s: %s' % (f, e))
                continue
            if sha(body) == pending[f]:
                pending.pop(f)
        if not pending:
            print('verify publish ok: %d files byte-identical to %s' % (len(files), BASE))
            return 0
        if attempt < TRIES:
            print('waiting for Pages (%d/%d): %d files still different' % (attempt, TRIES, len(pending)))
            time.sleep(WAIT)

    print('VERIFY PUBLISH FAILED — %d من %d ملف منشور مش مطابق للي عندنا بعد %d دقيقة:'
          % (len(pending), len(files), (TRIES * WAIT) // 60))
    for f in sorted(pending):
        print('  - %s' % f)
        print('    local sha256 %s' % want[f])
        try:
            print('    live  sha256 %s' % sha(fetch(f)))
        except Exception as e:  # noqa: BLE001
            print('    live  error   %s' % e)
    print('GitHub Pages ما حدّثش الملفات في المهلة. اعمل commit تاني أو شوف GitHub Pages. '
          'مفيش إعلان نشر بأرقام مش مطابقة.')
    return 1


if __name__ == '__main__':
    sys.exit(main())
