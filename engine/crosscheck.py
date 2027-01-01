#!/usr/bin/env python3
"""بند 85 — المقارنة الأوتوماتيك بين مصدرين للأسعار قبل أي دمج أو نشر.

المصدر الأساسي: أراب فاينانس (CLOSE_PRICE للإغلاق و PREVIOUS_CLOSE للإغلاق السابق).
مصدر التأكيد: البورصة الرسمية (closePrice و prevClose).
أي فرق في الإغلاق أو الإغلاق السابق لأي سهم مشترك = فشل (كود خروج 1).
الأعمدة التانية (زي last trade) مش بتتقارن ومينفعش توقف التشغيل.
الأسهم اللي مش مشتركة بتتحسب وتتكتب «مشتركة لأ» ومش بتوقف التشغيل.
لو المصدر الرسمي فشل أو فاضي أو أقل من نصف أسهم الكون = فشل بتحذير واضح.

الاستخدام:
  python3 crosscheck.py <arabfinance.json> <egx_official.json> <report.txt> [--min-official N]
"""
import argparse
import json
import math
import os
import re
import sys

TOL = 0.005  # فروق التقريب العشري فقط؛ أي فرق 0.01 جنيه أو أكتر بيتحسب اختلاف
REL_PCT = 90  # الحد الأدنى النسبي: الفيد الرسمي لازم يرجع 90% من أسهم الكون المتداولة في نفس الجلسة


def _num(v):
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return None
    if not math.isfinite(v):
        return None
    return float(v)


def _ticker(v):
    if not isinstance(v, str):
        return ''
    return v.split('.')[0].strip().upper()


def load_snapshot(path, source):
    """يقرأ ملف المصدر. أي خطأ قراءة يرجع snapshot فاشل بدل ما يخفي المشكلة."""
    try:
        with open(path, encoding='utf-8') as fh:
            raw = json.load(fh)
    except Exception as e:
        return {'source': source, 'ok': False, 'error': 'تعذر قراءة الملف: %s' % e,
                'universe': 0, 'rows': []}
    if not isinstance(raw, dict):
        return {'source': source, 'ok': False, 'error': 'الملف مش JSON object',
                'universe': 0, 'rows': []}
    rows = raw.get('rows')
    if not isinstance(rows, list):
        raw = dict(raw)
        raw.update({'ok': False, 'error': raw.get('error') or 'مفيش قائمة rows', 'rows': []})
    return raw


def _valid_row(close, prev):
    return close is not None and prev is not None and close > 0 and prev > 0


def _index(snap):
    out = {}
    for r in snap.get('rows') or []:
        if not isinstance(r, dict):
            continue
        t = _ticker(r.get('ticker'))
        if not t:
            continue
        out[t] = {
            'close': _num(r.get('close')),
            'prev': _num(r.get('prev')),
            'date': str(r.get('date') or '')[:10],
        }
    return out


def _same(a, b):
    return abs(a - b) <= TOL


DEFAULT_OFFICIAL_LAG_POLICY = 'af_only'
LAG_POLICIES = ('wait', 'af_only')


def resolve_lag_policy(lag_policy=None):
    """OFFICIAL_LAG_POLICY: wait (official late = FAIL) or af_only (publish AF with warning)."""
    p = lag_policy if lag_policy is not None else os.environ.get('OFFICIAL_LAG_POLICY')
    if p is None or str(p).strip() == '':
        p = DEFAULT_OFFICIAL_LAG_POLICY
    p = str(p).strip().lower()
    if p not in LAG_POLICIES:
        raise ValueError('OFFICIAL_LAG_POLICY must be wait or af_only, got %r' % p)
    return p


def compare_snapshots(af_snap, egx_snap, min_official=None, lag_policy=None):
    """يقارن المصدرين ويرجع dict بالنتيجة كاملة (بدون كتابة ملفات)."""
    lag_policy = resolve_lag_policy(lag_policy)
    af = _index(af_snap)
    egx = _index(egx_snap)

    af_all_valid = {t: v for t, v in af.items() if _valid_row(v['close'], v['prev'])}
    egx_all_valid = {t: v for t, v in egx.items() if _valid_row(v['close'], v['prev'])}

    # تاريخ الجلسة: من اللقطة نفسها. أسهم أراب فاينانس اللي تاريخها قديم مش بتدخل في الحساب.
    session_date = str(af_snap.get('session_date') or af_snap.get('date') or
                       egx_snap.get('session_date') or egx_snap.get('date') or '')[:10]
    if session_date:
        af_valid = {t: v for t, v in af_all_valid.items() if v['date'] == session_date}
    else:
        af_valid = af_all_valid
    af_stale_count = len(af_all_valid) - len(af_valid)

    # بند 113: فلتر تاريخ الجلسة على صفوف البورصة الرسمية كذلك. أي صف رسمي بتاريخ أقدم
    # من جلسة أراب فاينانس لا يدخل في المقارنة ولا في عدد الأسهم الرسمية.
    egx_session_date = str(egx_snap.get('session_date') or egx_snap.get('date') or '')[:10]
    if not re.match(r'^\d{4}-\d{2}-\d{2}$', egx_session_date):
        egx_session_date = ''
    if not egx_session_date:
        egx_dates = sorted(v['date'] for v in egx_all_valid.values()
                           if re.match(r'^\d{4}-\d{2}-\d{2}$', v['date']))
        egx_session_date = egx_dates[-1] if egx_dates else ''
    if session_date:
        egx_valid = {t: v for t, v in egx_all_valid.items() if v['date'] == session_date}
    else:
        egx_valid = egx_all_valid
    egx_stale_count = len(egx_all_valid) - len(egx_valid)

    shared = sorted(set(af_valid) & set(egx_valid))
    diffs = []
    close_match = 0
    prev_match = 0
    for t in shared:
        a, o = af_valid[t], egx_valid[t]
        cd = not _same(a['close'], o['close'])
        pd = not _same(a['prev'], o['prev'])
        if not cd:
            close_match += 1
        if not pd:
            prev_match += 1
        if cd or pd:
            diffs.append({
                'ticker': t,
                'af_close': a['close'], 'egx_close': o['close'],
                'af_prev': a['prev'], 'egx_prev': o['prev'],
                'close_diff': cd, 'prev_diff': pd,
            })

    af_only = sorted(set(af_valid) - set(egx_valid))
    egx_only = sorted(set(egx_valid) - set(af_valid))
    both_incomplete = sorted((set(af_all_valid) & set(egx_all_valid)) - set(shared)
                             - set(af_stale_tickers(af_all_valid, af_valid)))
    not_shared = sorted(set(af_valid) ^ set(egx_valid))

    universe = 0
    for snap in (af_snap, egx_snap):
        try:
            universe = max(universe, int(snap.get('universe') or 0))
        except Exception:
            pass
    if min_official is None:
        min_official = (universe + 1) // 2 if universe else 0
    # الحد النسبي: المصدر الرسمي لازم يرجع 90% على الأقل من أسهم الكون المتداولة النهاردة في أراب فاينانس
    # (تاريخ صفها = تاريخ الجلسة). الحد الفعلي = الأكبر من الحد المطلق (نصف الكون) و 90% من المتداول النهاردة.
    rel_min = (len(af_valid) * REL_PCT + 99) // 100 if af_valid else 0
    required_official = max(min_official, rel_min)
    ratio = (len(egx_valid) * 100.0 / len(af_valid)) if af_valid else 0.0

    fail_reasons = []
    warnings = []
    fallback_used = False
    af_ok = bool(af_snap.get('ok', True))
    egx_ok = bool(egx_snap.get('ok'))
    egx_err = egx_snap.get('error')

    # أراب فاينانس نفسه لازم يكون كامل: نجح، وفيه صفوف صالحة بتاريخ الجلسة، ومش أقل من نصف الكون.
    if not af_ok:
        fail_reasons.append('مصدر أراب فاينانس فشل/غير متاح: %s' % (af_snap.get('error') or 'خطأ غير معروف'))
    if len(af_valid) == 0:
        fail_reasons.append('أراب فاينانس ناقص/فاضي (مش فروق أسعار): مفيش صفوف صالحة بتاريخ الجلسة %s'
                            % (session_date or '—'))
    elif min_official and len(af_valid) < min_official:
        fail_reasons.append('أراب فاينانس ناقص (مش فروق أسعار): رجّع %d سهم من كون %d سهم (أقل من نصف الكون %d)'
                            % (len(af_valid), universe, min_official))

    official_stale = bool(session_date and egx_session_date and egx_session_date < session_date)
    # official_pending = الفيد الرسمي نجح وفيه بيانات صالحة لكن تاريخه أقدم من جلسة أراب فاينانس،
    # ومفيش صفوف رسمية بتاريخ الجلسة. الفيد الفاضي أو الفاشل أو الناقص مش official_pending: ده FAIL دائمًا.
    official_pending = bool(egx_ok and len(egx_all_valid) > 0 and official_stale and len(egx_valid) == 0)
    if official_pending:
        if lag_policy == 'af_only':
            fallback_used = True
            warnings.append('official_pending: الفيد الرسمي لسه على %s وجلسة أراب فاينانس %s — تم اعتماد إغلاق أراب فاينانس والنشر بتحذير'
                            % (egx_session_date or '—', session_date or '—'))
        else:
            fail_reasons.append('الفيد الرسمي متأخر (official_pending): تاريخه %s أقدم من جلسة أراب فاينانس %s — سياسة wait مش بتسمح بالنشر'
                                % (egx_session_date or '—', session_date or '—'))
    else:
        if not egx_ok:
            fail_reasons.append('الفيد الرسمي ناقص/فشل (مش فروق أسعار): %s' % (egx_err or 'خطأ غير معروف'))
        elif len(egx_all_valid) == 0:
            fail_reasons.append('الفيد الرسمي ناقص (مش فروق أسعار): رجع فاضي (صفر أسهم)')
        elif len(egx_valid) == 0:
            fail_reasons.append('الفيد الرسمي ناقص (مش فروق أسعار): مفيش صفوف بتاريخ جلسة أراب فاينانس %s'
                                % (session_date or '—'))
        elif required_official and len(egx_valid) < required_official:
            fail_reasons.append(
                'الفيد الرسمي ناقص (مش فروق أسعار): رجّع %d سهم من %d سهم متداول في أراب فاينانس '
                'بتاريخ الجلسة %s (النسبة %.1f%%, المطلوب %d سهم = %d%% من المتداول أو نصف الكون %d)'
                % (len(egx_valid), len(af_valid), session_date or '—', ratio,
                   required_official, REL_PCT, min_official))
        if egx_stale_count:
            warnings.append('الفيد الرسمي فيه %d صف بتاريخ غير جلسة أراب فاينانس %s — استبعدت من المقارنة'
                            % (egx_stale_count, session_date or '—'))
        if len(shared) == 0 and egx_ok and len(egx_all_valid) > 0:
            fail_reasons.append('مفيش أي سهم مشترك بين المصدرين')
        if diffs:
            fail_reasons.append('فيه %d سهم مشترك عندهم فرق في الإغلاق أو الإغلاق السابق' % len(diffs))

    ok = len(fail_reasons) == 0
    if not ok:
        fallback_used = False
    status = 'fail' if not ok else ('official_pending' if official_pending else 'ok')
    return {
        'ok': ok,
        'status': status,
        'lag_policy': lag_policy,
        'fail_reasons': fail_reasons,
        'warnings': warnings,
        'fallback_used': fallback_used,
        'official_stale': official_stale,
        'official_pending': official_pending,
        'egx_session_date': egx_session_date,
        'universe': universe,
        'session_date': session_date,
        'min_official': min_official,
        'rel_min': rel_min,
        'rel_pct': REL_PCT,
        'required_official': required_official,
        'ratio': ratio,
        'af_total_count': len(af_all_valid),
        'af_stale_count': af_stale_count,
        'af_count': len(af_valid),
        'egx_total_count': len(egx_all_valid),
        'egx_stale_count': egx_stale_count,
        'egx_count': len(egx_valid),
        'shared_count': len(shared),
        'close_match': close_match,
        'prev_match': prev_match,
        'diffs': diffs,
        'af_only': af_only,
        'egx_only': egx_only,
        'both_incomplete': both_incomplete,
        'not_shared_count': len(not_shared) + len(both_incomplete),
    }


def _fmt(v):
    if v is None:
        return '—'
    return ('%.4f' % v).rstrip('0').rstrip('.')


def af_stale_tickers(af_all_valid, af_valid):
    return set(af_all_valid) - set(af_valid)


def format_report(res, af_snap=None, egx_snap=None):
    af_date = (af_snap or {}).get('date') or '—'
    egx_date = (egx_snap or {}).get('date') or '—'
    lines = []
    ratio = res.get('ratio', 0.0)
    lines.append('تقرير مقارنة المصدرين — بند 85 / Two-source price cross-check report — item 85')
    lines.append('تاريخ المصدر الأساسي (أراب فاينانس): %s | تاريخ المصدر الرسمي (البورصة): %s / Arab Finance date: %s | Official feed date: %s'
                 % (af_date, egx_date, af_date, egx_date))
    lines.append('تاريخ الجلسة: %s | الكون: %d سهم / Session date: %s | Universe: %d stocks'
                 % (res['session_date'] or '—', res['universe'], res['session_date'] or '—', res['universe']))
    if res.get('official_pending') or res.get('status') == 'official_pending':
        lines.append('الحالة: official_pending — الفيد الرسمي لسه على %s وجلسة أراب فاينانس %s / Status: official_pending (official %s, session %s)'
                     % (res.get('egx_session_date') or '—', res.get('session_date') or '—',
                        res.get('egx_session_date') or '—', res.get('session_date') or '—'))
    lines.append('سياسة تأخر المصدر الرسمي: %s / Official lag policy: %s'
                 % (res.get('lag_policy', DEFAULT_OFFICIAL_LAG_POLICY), res.get('lag_policy', DEFAULT_OFFICIAL_LAG_POLICY)))
    lines.append('أسهم الكون المتداولة النهاردة في أراب فاينانس (تاريخها = تاريخ الجلسة): %d / Arab Finance universe stocks traded today (row date = session date): %d'
                 % (res['af_count'], res['af_count']))
    lines.append('إجمالي صفوف أراب فاينانس الصالحة: %d؛ مستبعدة بتاريخ قديم: %d / Total valid Arab Finance rows: %d; stale rows excluded: %d'
                 % (res['af_total_count'], res['af_stale_count'], res['af_total_count'], res['af_stale_count']))
    lines.append('أسهم الكون اللي رجّعها الفيد الرسمي بتاريخ الجلسة: %d (إجمالي صالح: %d؛ مستبعد بتاريخ قديم: %d) / Official feed universe stocks on session date: %d (total valid: %d; stale excluded: %d)'
                 % (res['egx_count'], res.get('egx_total_count', res['egx_count']), res.get('egx_stale_count', 0),
                    res['egx_count'], res.get('egx_total_count', res['egx_count']), res.get('egx_stale_count', 0)))
    lines.append('النسبة: %.1f%% (%d ÷ %d) / Ratio: %.1f%% (%d / %d)'
                 % (ratio, res['egx_count'], res['af_count'], ratio, res['egx_count'], res['af_count']))
    lines.append('الحد المطلوب: %d سهم = %d%% من المتداول النهاردة (%d) أو نصف الكون (%d) / Required official count: %d = %d%% of traded today (%d) or half universe (%d)'
                 % (res['required_official'], res['rel_pct'], res['rel_min'], res['min_official'],
                    res['required_official'], res['rel_pct'], res['rel_min'], res['min_official']))
    lines.append('المشتركون (متداولون في المصدرين): %d سهم / Shared stocks: %d'
                 % (res['shared_count'], res['shared_count']))
    lines.append('مطابق في الإغلاق: %d/%d / Close matches: %d/%d'
                 % (res['close_match'], res['shared_count'], res['close_match'], res['shared_count']))
    lines.append('مطابق في الإغلاق السابق: %d/%d / Previous close matches: %d/%d'
                 % (res['prev_match'], res['shared_count'], res['prev_match'], res['shared_count']))
    lines.append('عدد الفروق: %d' % len(res['diffs']))
    lines.append('مشتركة لأ: %d سهم (أراب فاينانس فقط %d | البورصة فقط %d | في المصدرين بناقص قيمة %d)'
                 % (res['not_shared_count'], len(res['af_only']), len(res['egx_only']),
                    len(res['both_incomplete'])))

    if res['af_only']:
        lines.append('مشتركة لأ — أراب فاينانس فقط: ' + ', '.join(res['af_only']))
    if res['egx_only']:
        lines.append('مشتركة لأ — البورصة فقط: ' + ', '.join(res['egx_only']))
    if res['both_incomplete']:
        lines.append('مشتركة لأ — في المصدرين بس ناقصها إغلاق/إغلاق سابق: '
                     + ', '.join(res['both_incomplete']))

    if res['diffs']:
        lines.append('قائمة الفروق:')
        for d in res['diffs']:
            parts = []
            if d['close_diff']:
                parts.append('الإغلاق: أراب فاينانس=%s | البورصة=%s'
                             % (_fmt(d['af_close']), _fmt(d['egx_close'])))
            if d['prev_diff']:
                parts.append('الإغلاق السابق: أراب فاينانس=%s | البورصة=%s'
                             % (_fmt(d['af_prev']), _fmt(d['egx_prev'])))
            lines.append('  - %s — %s' % (d['ticker'], ' | '.join(parts)))
    else:
        lines.append('قائمة الفروق: (فاضية)')

    for w in res.get('warnings') or []:
        lines.append('تحذير: ' + w)
    if res['ok'] and res.get('warnings'):
        label = 'PASS مع تحذير (official_pending)' if res.get('official_pending') else 'PASS مع تحذير'
        lines.append('النتيجة: ' + label + ' — ' + '؛ '.join(res.get('warnings')))
    elif res['ok']:
        lines.append('النتيجة: PASS — المصدران متفقان 100%')
    else:
        lines.append('النتيجة: FAIL — ' + '؛ '.join(res['fail_reasons']))
    return '\n'.join(lines)


def run_crosscheck(af_path, egx_path, report_path=None, min_official=None, af_source='arabfinance',
                   egx_source='egx_official', lag_policy=None, allow_official_fallback=None):
    if lag_policy is None and allow_official_fallback:
        lag_policy = 'af_only'
    af_snap = load_snapshot(af_path, af_source)
    egx_snap = load_snapshot(egx_path, egx_source)
    res = compare_snapshots(af_snap, egx_snap, min_official=min_official,
                            lag_policy=lag_policy)
    report = format_report(res, af_snap, egx_snap)
    if report_path:
        try:
            with open(report_path, 'w', encoding='utf-8') as fh:
                fh.write(report + '\n')
        except Exception as e:
            res = dict(res)
            res['ok'] = False
            res['fail_reasons'] = list(res['fail_reasons']) + ['تعذر كتابة تقرير المقارنة: %s' % e]
            report = format_report(res, af_snap, egx_snap)
    return res['ok'], report, res


def _write_summary(report):
    path = os.environ.get('GITHUB_STEP_SUMMARY')
    if not path:
        return
    try:
        with open(path, 'a', encoding='utf-8') as fh:
            fh.write('### مقارنة المصدرين (بند 85)\n\n```\n' + report + '\n```\n')
    except Exception:
        pass


def main(argv=None):
    ap = argparse.ArgumentParser(description='مقارنة أراب فاينانس مع البورصة الرسمية')
    ap.add_argument('af_json')
    ap.add_argument('official_json')
    ap.add_argument('report')
    ap.add_argument('--min-official', type=int, default=0)
    ap.add_argument('--lag-policy', choices=list(LAG_POLICIES), default=None,
                    help='سياسة تأخر المصدر الرسمي (الافتراضي من OFFICIAL_LAG_POLICY أو af_only)')
    ap.add_argument('--allow-official-fallback', action='store_true',
                    help=argparse.SUPPRESS)
    args = ap.parse_args(argv)
    policy = args.lag_policy or ('af_only' if args.allow_official_fallback else None)
    ok, report, _ = run_crosscheck(
        args.af_json, args.official_json, args.report,
        min_official=args.min_official or None,
        lag_policy=policy)
    print(report)
    _write_summary(report)
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
