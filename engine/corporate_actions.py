#!/usr/bin/env python3
"""بند 12 — إجراءات الشركات أوتوماتيك من الإفصاحات الرسمية.

المصدر الرسمي: egx.com.eg/ar/NewsDetails.aspx?NewsID=...
الأنواع المدعومة:
  - bonus_split: منحة / تجزئة / تقسيم — معامل السعر = الجديد ÷ القديم (0 < factor < 1)
  - rights: حقوق اكتتاب — معامل السعر (مثال ADIB: 0.870875)
  - cash_dividend: توزيع نقدي — السعر الخام يفضل زي ما هو، والكاش يوم الدفع.

مصدران متفقان (رابطين مختلفين) = confirmed.
مصدر واحد = provisional؛ يتسجل ويتعرض كتنبيه ولا يتطبق على الأسعار أو الكاش.
الحالة pending: إجراء معلن (مثل قرار جمعية) بدون مواعيد/معامل مؤكد؛ للتنبيه فقط ولا يؤثر على الأسعار أو المجموعات.

الاستخدام:
  python3 engine/corporate_actions.py update --store engine/corporate_actions.json \
      --prices engine/egx-instinct/prices-eaa362b7.csv [--fixtures DIR] \
      [--index-url URL ...] [--page-url URL ...]
  python3 engine/corporate_actions.py report --store engine/corporate_actions.json \
      --prices engine/egx-instinct/prices-eaa362b7.csv [--session YYYY-MM-DD]
"""
import argparse
import csv
import gzip
import html as html_lib
import json
import os
import re
import sys
import urllib.parse
import urllib.request
from datetime import date, datetime, timezone

SCHEMA = 1
TYPES = ('bonus_split', 'rights', 'cash_dividend')
AR_INDIC = str.maketrans('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789')
UUID_RE = re.compile(r'NewsDetails\.aspx\?NewsID=(\d+)', re.I)
NUM_PATTERN = r'[0-9]+(?:,[0-9]{3})+(?:\.[0-9]+)?|[0-9]+(?:[.,][0-9]+)?'
DATE_RE = re.compile(r'(\d{4}-\d{2}-\d{2}|\d{1,2}/\d{1,2}/\d{4}|\d{1,2}-\d{1,2}-\d{4})')


class ParseError(ValueError):
    pass


def now_iso():
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def clean_html(raw):
    raw = str(raw or '').translate(AR_INDIC)
    raw = re.sub(r'(?is)<(script|style|noscript)[^>]*>.*?</\1>', ' ', raw)
    raw = re.sub(r'(?i)<br\s*/?>|</p>|</div>|</tr>|</li>|</h[1-6]>', '\n', raw)
    raw = re.sub(r'(?s)<[^>]+>', ' ', raw)
    raw = html_lib.unescape(raw)
    raw = raw.replace('\u00a0', ' ')
    raw = re.sub(r'[ \t\r\f\v]+', ' ', raw)
    raw = re.sub(r'\n\s*\n+', '\n', raw)
    return raw.strip()


def html_title(raw):
    m = re.search(r'(?is)<title[^>]*>(.*?)</title>', str(raw or ''))
    if m:
        return clean_html(m.group(1))
    m = re.search(r'(?is)<h[1-3][^>]*>(.*?)</h[1-3]>', str(raw or ''))
    return clean_html(m.group(1)) if m else ''


def parse_date_value(s):
    if not s:
        return None
    s = str(s).strip().translate(AR_INDIC)
    for fmt in ('%Y-%m-%d', '%d/%m/%Y', '%d-%m-%Y'):
        try:
            return datetime.strptime(s, fmt).date().isoformat()
        except ValueError:
            continue
    return None


def _find_labeled_date(text, labels):
    joined = '|'.join(labels)
    pat = re.compile(r'(?:%s)\s*(?:[:：\-–—]|\s)+\s*([^\n،,؛;]{0,40})' % joined, re.I)
    for m in pat.finditer(text):
        chunk = m.group(1)
        dm = DATE_RE.search(chunk)
        if dm:
            d = parse_date_value(dm.group(1))
            if d:
                return d
    return None


def _parse_num(s):
    s = str(s).strip()
    if ',' in s and '.' in s:
        s = s.replace(',', '')
    elif ',' in s:
        parts = s.split(',')
        if len(parts) > 1 and all(len(p) == 3 for p in parts[1:]):
            s = s.replace(',', '')
        else:
            s = s.replace(',', '.')
    return float(s)


def _labeled_number(text, labels, allow_percent=False):
    joined = '|'.join(labels)
    pat = re.compile(r'(?:%s)\s*(?:[:：=]|هو|هي|\s)+\s*(?:EGP|LE|L\.E\.|جنيه(?:ات)?|جم|قرش)?\s*(%s)' % (joined, NUM_PATTERN), re.I)
    for m in pat.finditer(text):
        try:
            f = _parse_num(m.group(1))
        except ValueError:
            continue
        tail = text[m.end():m.end() + 12]
        if '%' in tail or '٪' in tail:
            if allow_percent:
                f = f / 100.0
            else:
                continue
        if f > 0:
            return f
    return None


def next_egx_trading_day(iso_date):
    d = datetime.strptime(parse_date_value(iso_date), '%Y-%m-%d').date()
    d = date.fromordinal(d.toordinal() + 1)
    while d.weekday() in (4, 5):  # الجمعة والسبت
        d = date.fromordinal(d.toordinal() + 1)
    return d.isoformat()


def _metadata_value(raw, name):
    pats = [
        r'(?is)<meta[^>]+(?:name|property|id)=["\'][^"\']*%s[^"\']*["\'][^>]+content=["\']([^"\']+)["\']' % name,
        r'(?is)<meta[^>]+content=["\']([^"\']+)["\'][^>]+(?:name|property|id)=["\'][^"\']*%s[^"\']*["\']' % name,
        r'(?is)<[^>]+(?:data-)?%s=["\']([^"\']+)["\']' % name,
    ]
    for p in pats:
        m = re.search(p, str(raw or ''))
        if m:
            return html_lib.unescape(m.group(1)).strip()
    return None


def find_ticker(raw, text, tickers=None, aliases=None):
    """Match an official disclosure to one engine ticker. No guessing: ambiguous -> None."""
    tickers = {str(t).strip().upper() for t in (tickers or []) if str(t).strip()}
    aliases = {str(k).strip(): str(v).strip().upper() for k, v in (aliases or {}).items()}

    cand = _metadata_value(raw, r'(?:ticker|symbol|stock[_-]?code|code)')
    if cand:
        t = cand.split('.')[0].strip().upper()
        if not tickers or t in tickers:
            return t

    m = re.search(r'(?:الرمز|الكود|رمز السهم|Ticker|Symbol|Code)\s*(?:[:：]|\s)\s*([A-Za-z][A-Za-z0-9._-]{1,11})', text, re.I)
    if m:
        t = m.group(1).split('.')[0].strip().upper()
        if not tickers or t in tickers:
            return t

    found = set()
    for m in re.finditer(r'(?<![A-Za-z0-9])([A-Z][A-Z0-9]{1,9})(?:\.CA)?(?![A-Za-z0-9])', text):
        t = m.group(1).upper()
        if t in tickers and t not in ('EGX', 'EGX30', 'CAIRO', 'USD', 'EGP'):
            found.add(t)
    if len(found) == 1:
        return next(iter(found))
    if len(found) > 1:
        raise ParseError('أكثر من سهم مطابق في الإفصاح: %s' % ', '.join(sorted(found)))

    alias_hits = {t for name, t in aliases.items() if name and name in text and (not tickers or t in tickers)}
    if len(alias_hits) == 1:
        return next(iter(alias_hits))
    if len(alias_hits) > 1:
        raise ParseError('أكثر من شركة مطابقة: %s' % ', '.join(sorted(alias_hits)))
    return None


def classify(text):
    low = text.lower()
    is_rights = any(k in text for k in ('حق اكتتاب', 'حقوق اكتتاب', 'اكتتاب')) or any(k in low for k in ('rights issue', 'rights offering', 'right issue', 'right offering'))
    is_bonus = any(k in text for k in ('منحة', 'أسهم مجانية', 'اسهم مجانية', 'تجزئة', 'تقسيم', 'زيادة رأس المال')) or \
               any(k in low for k in ('bonus', 'stock split', 'share split', 'capital increase'))
    is_cash = any(k in text for k in ('توزيع نقدي', 'توزيعات نقدية', 'كوبون', 'توزيع أرباح')) or \
              any(k in low for k in ('cash dividend', 'dividend per share', 'dividend'))
    # حقوق الاكتتاب بتحتوي غالبًا على "زيادة رأس المال"؛ النوع الأدق يفوز.
    if is_rights:
        if is_cash and not is_bonus and ('توزيع نقدي' in text and 'حقوق اكتتاب' not in text and 'حق اكتتاب' not in text):
            return 'cash_dividend'
        return 'rights'
    if is_cash and is_bonus:
        raise ParseError('إفصاح بأنواع إجراءات متعددة: bonus_split, cash_dividend')
    if is_cash:
        return 'cash_dividend'
    if is_bonus:
        return 'bonus_split'
    return None


def parse_bonus_factor(text):
    # 3 أسهم مجانية لكل 10 أسهم -> factor = 10 / (10 + 3)
    m = re.search(r'(\d+(?:\.\d+)?)\s*(?:سهم|أسهم)?\s*(?:جديد|جديدة|مجاني|مجانية)?\s*(?:لكل|مقابل)\s*(\d+(?:\.\d+)?)', text)
    if m:
        new, old = float(m.group(1)), float(m.group(2))
        if new > 0 and old > 0:
            return round(old / (old + new), 9)
    # منحة/زيادة بنسبة 30% -> factor = 100 / 130
    m = re.search(r'(?:بنسبة|نسبة)\s*(\d+(?:\.\d+)?)\s*%', text)
    if m and any(k in text for k in ('منحة', 'زيادة رأس المال', 'أسهم مجانية', 'اسهم مجانية')):
        p = float(m.group(1))
        if p > 0:
            return round(100.0 / (100.0 + p), 9)
    return None


def parse_rights_factor(text):
    sub = _labeled_number(text, [r'سعر الاكتتاب', r'Subscription Price'])
    ref = _labeled_number(text, [r'السعر المرجعي', r'سعر الإغلاق', r'Reference Price', r'Last Close'])
    m = re.search(r'(\d+(?:\.\d+)?)\s*(?:سهم|أسهم)?\s*(?:جديد|جديدة)?\s*(?:لكل|مقابل)\s*(\d+(?:\.\d+)?)', text)
    if sub and ref and m:
        new, old = float(m.group(1)), float(m.group(2))
        if new > 0 and old > 0 and ref > 0:
            return round((old * ref + new * sub) / ((old + new) * ref), 9)
    return None


def parse_disclosure_html(raw, source_url='', tickers=None, aliases=None, price_lookup=None):
    """Return one observation dict from an official disclosure page, or None if not a corporate action.
    Raises ParseError when the page looks like an action but terms/date/ticker are not provable.
    """
    text = clean_html(raw)
    title = html_title(raw)
    body = text
    if not body:
        return None
    kind = classify(body)
    if not kind:
        return None

    ticker = find_ticker(raw, body, tickers=tickers, aliases=aliases)
    if not ticker:
        raise ParseError('مش قادر أحدد سهم الإفصاح بشكل قاطع')

    entitlement_date = _find_labeled_date(body, [r'تاريخ الحق حتى نهاية جلسة تداول يوم', r'تاريخ الحق حتى نهاية جلسة تداول',
                                                r'تاريخ الحق', r'تاريخ الأحقية', r'آخر يوم للحق', r'آخر يوم للتداول بالحق',
                                                r'Entitled to Rights Issue till', r'Last Day of Entitlement'])
    ex_date = _find_labeled_date(body, [r'تاريخ الاستحقاق', r'Ex[- ]?Date', r'Ex Date'])
    if not ex_date and entitlement_date:
        ex_date = next_egx_trading_day(entitlement_date)
    if not ex_date:
        raise ParseError('تاريخ الاستحقاق غير موجود في الإفصاح')

    payment_date = _find_labeled_date(body, [r'تاريخ الدفع', r'تاريخ التوزيع', r'تاريخ الصرف', r'Payment Date'])
    factor = None
    cash = None
    if kind in ('bonus_split', 'rights'):
        factor = _labeled_number(body, [r'معامل التعديل', r'معامل السعر', r'معامل التجزئة', r'معامل الحق',
                                        r'Adjustment Factor', r'Price Factor', r'Factor'])
        if factor is None:
            factor = parse_bonus_factor(body) if kind == 'bonus_split' else parse_rights_factor(body)
        if factor is None and kind == 'rights':
            sub = _labeled_number(body, [r'سعر الاكتتاب', r'Subscription Price'])
            old_shares = _labeled_number(body, [r'عدد الاسهم قبل الاكتتاب', r'عدد الأسهم قبل الاكتتاب',
                                                r'Number of Shares Prior to Right Offering',
                                                r'Number of Shares Before'])
            new_shares = _labeled_number(body, [r'عدد اسهم الزيادة', r'عدد الأسهم الزيادة',
                                                r'Number of Shares Increased'])
            ref = price_lookup(ticker, ex_date) if price_lookup else None
            if sub and old_shares and new_shares and ref and ref > 0:
                factor = round((old_shares * ref + new_shares * sub) / ((old_shares + new_shares) * ref), 9)
        if factor is None:
            raise ParseError('معامل السعر غير موجود/غير محسوب من شروط الإفصاح')
    else:
        cash = _labeled_number(body, [r'قيمة التوزيع', r'التوزيع النقدي', r'كوبون', r'الكوبون',
                                      r'توزيع نقدي', r'Dividend per Share', r'Cash Dividend', r'DPS'])
        if cash is None:
            raise ParseError('قيمة التوزيع النقدي غير موجودة في الإفصاح')
        if not payment_date:
            raise ParseError('تاريخ دفع التوزيع النقدي غير موجود في الإفصاح')

    idm = UUID_RE.search(source_url or '')
    disclosure_id = idm.group(1) if idm else None
    return {
        'ticker': ticker,
        'type': kind,
        'ex_date': ex_date,
        'payment_date': payment_date,
        'factor': round(float(factor), 6) if factor is not None else None,
        'cash_per_share': round(float(cash), 6) if cash is not None else None,
        'source_url': source_url or '',
        'source_id': source_url or '',
        'disclosure_id': disclosure_id,
        'title': title,
        'raw_terms': title or body[:240],
    }


def validate_observation(obs):
    errs = []
    if not obs.get('ticker'):
        errs.append('ticker ناقص')
    if obs.get('type') not in TYPES:
        errs.append('نوع إجراء غير معروف: %s' % obs.get('type'))
    if obs.get('status') == 'pending':
        # الإجراء المعلق لسه بدون تاريخ استحقاق أو معامل؛ لو المعامل موجود لازم يكون صالح.
        f = obs.get('factor')
        if f is not None:
            try:
                f = float(f)
            except (TypeError, ValueError):
                errs.append('معامل السعر غير رقمي')
            else:
                if not (0 < f < 1):
                    errs.append('معامل السعر لازم يكون بين 0 و1: %s' % f)
        return errs
    if not parse_date_value(obs.get('ex_date')):
        errs.append('تاريخ استحقاق غير صالح: %s' % obs.get('ex_date'))
    if obs.get('type') in ('bonus_split', 'rights'):
        f = obs.get('factor')
        try:
            f = float(f)
        except (TypeError, ValueError):
            errs.append('معامل السعر غير رقمي')
        else:
            if not (0 < f < 1):
                errs.append('معامل السعر لازم يكون بين 0 و1: %s' % f)
    elif obs.get('type') == 'cash_dividend':
        c = obs.get('cash_per_share')
        try:
            c = float(c)
        except (TypeError, ValueError):
            errs.append('قيمة التوزيع غير رقمية')
        else:
            if c <= 0:
                errs.append('قيمة التوزيع لازم تكون أكبر من صفر')
        pd = obs.get('payment_date')
        if not parse_date_value(pd):
            errs.append('تاريخ الدفع مطلوب للتوزيع النقدي')
        elif parse_date_value(pd) < parse_date_value(obs.get('ex_date')):
            errs.append('تاريخ الدفع قبل تاريخ الاستحقاق')
    return errs


def action_id(obs):
    return '%s|%s|%s' % (obs['ticker'], obs['type'], obs.get('ex_date') or 'pending')


def requires_confirmed_listing_date(action):
    """زيادة نقدية بحق اكتتاب يتداول منفصلًا: لازم تاريخ إدراج مؤكد قبل أي تعديل سعري."""
    action = action or {}
    return action.get('type') == 'rights' and bool(
        action.get('rights_tradable_separately') or action.get('cash_rights'))


def has_confirmed_listing_date(action):
    action = action or {}
    if action.get('status') != 'confirmed':
        return False
    if action.get('listing_date_confirmed') is False:
        return False
    listing = parse_date_value(action.get('listing_date'))
    if not listing:
        return False
    ex_date = parse_date_value(action.get('ex_date'))
    if ex_date and listing < ex_date:
        return False
    return True


def may_apply_action(action):
    action = action or {}
    if action.get('status') != 'confirmed':
        return False
    if requires_confirmed_listing_date(action) and not has_confirmed_listing_date(action):
        return False
    return True


def load_store(path):
    if not path or not os.path.exists(path):
        return {'schema': SCHEMA, 'updated_at': None, 'actions': [], 'seen': []}
    try:
        with open(path, encoding='utf-8') as fh:
            data = json.load(fh)
    except Exception:
        raise ParseError('ملف الإجراءات مش قابل للقراءة: %s' % path)
    if not isinstance(data, dict):
        raise ParseError('ملف الإجراءات مش JSON object')
    data.setdefault('schema', SCHEMA)
    data.setdefault('actions', [])
    data.setdefault('seen', [])
    if not isinstance(data['actions'], list):
        raise ParseError('actions لازم تكون قائمة')
    return data


def save_store(path, store):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    store['schema'] = SCHEMA
    store['actions'] = sorted(store.get('actions', []), key=lambda a: (a.get('ex_date') or '', a.get('ticker') or '', a.get('type') or ''))
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as fh:
        json.dump(store, fh, ensure_ascii=False, indent=2)
        fh.write('\n')
    os.replace(tmp, path)


def _same_terms(a, b):
    for k in ('ticker', 'type', 'ex_date', 'payment_date'):
        if (a.get(k) or None) != (b.get(k) or None):
            return False
    for k in ('factor', 'cash_per_share'):
        av, bv = a.get(k), b.get(k)
        if av is None or bv is None:
            if av is not bv:
                return False
        elif abs(float(av) - float(bv)) > 1e-6:
            return False
    return True


def merge_observations(store, observations):
    """Validate and merge observations into store. Returns (changed, issues, provisional)."""
    issues = []
    groups = {}
    for i, obs in enumerate(observations):
        errs = validate_observation(obs)
        if errs:
            issues.append('صف %d (%s): %s' % (i, obs.get('ticker') or '—', '؛ '.join(errs)))
            continue
        key = (obs['ticker'], obs['type'], obs['ex_date'])
        groups.setdefault(key, []).append(obs)

    by_id = {a.get('id'): a for a in store.get('actions', []) if isinstance(a, dict) and a.get('id')}
    changed = False
    for key, obs_list in groups.items():
        base = obs_list[0]
        conflict = False
        for o in obs_list[1:]:
            if not _same_terms(base, o):
                issues.append('تعارض شروط لنفس الإجراء %s' % (action_id(base),))
                conflict = True
                break
        if conflict:
            continue
        sources = {}
        for o in obs_list:
            url = o.get('source_url') or o.get('source_id') or ''
            if not url:
                continue
            sources.setdefault(url, {
                'url': url, 'source_id': o.get('source_id') or url,
                'disclosure_id': o.get('disclosure_id'), 'title': o.get('title') or '',
            })
        if not sources:
            issues.append('مفيش مصدر موثق للإجراء %s' % action_id(base))
            continue
        status = 'confirmed' if len(sources) >= 2 else 'provisional'
        aid = action_id(base)
        existing = by_id.get(aid)
        if existing:
            if not _same_terms(existing, base):
                issues.append('تعارض مع إجراء محفوظ %s — مش هيتغير' % aid)
                continue
            merged_sources = {s.get('url'): s for s in existing.get('sources', []) if s.get('url')}
            before_urls = set(merged_sources)
            for url, s in sources.items():
                merged_sources.setdefault(url, s)
            if set(merged_sources) != before_urls:
                existing['sources'] = list(merged_sources.values())
                changed = True
            if existing.get('status') == 'provisional' and len(merged_sources) >= 2:
                if existing.get('applied_at'):
                    issues.append('إجراء متطبق %s وصل مصدر تاني بعد التطبيق — الحالة محفوظة كـ confirmed' % aid)
                existing['status'] = 'confirmed'
                existing['confirmed_at'] = now_iso()
                changed = True
            continue

        action = {
            'id': aid,
            'ticker': base['ticker'],
            'type': base['type'],
            'ex_date': base['ex_date'],
            'payment_date': base.get('payment_date'),
            'factor': base.get('factor'),
            'cash_per_share': base.get('cash_per_share'),
            'status': status,
            'sources': list(sources.values()),
            'disclosure_ids': sorted({s.get('disclosure_id') for s in sources.values() if s.get('disclosure_id')}),
            'raw_terms': base.get('raw_terms') or '',
            'created_at': now_iso(),
            'updated_at': now_iso(),
            'confirmed_at': now_iso() if status == 'confirmed' else None,
            'applied_at': None,
            'applied_session': None,
            'applied_fingerprint': None,
        }
        store.setdefault('actions', []).append(action)
        by_id[aid] = action
        changed = True

    if changed:
        store['updated_at'] = now_iso()
    return changed, issues, [a for a in store.get('actions', []) if a.get('status') == 'provisional']


def load_tickers_from_prices(path):
    tickers = set()
    if not path or not os.path.exists(path):
        return tickers
    opener = gzip.open if path.endswith('.gz') else open
    with opener(path, 'rt', encoding='utf-8', newline='') as fh:
        r = csv.DictReader(fh)
        for row in r:
            t = (row.get('ticker') or '').strip().upper()
            if t:
                tickers.add(t)
    return tickers


def load_closes_from_prices(path):
    closes = {}
    if not path or not os.path.exists(path):
        return closes
    for row in load_price_rows(path):
        t = (row.get('ticker') or '').strip().upper()
        d = (row.get('date') or '').strip()
        try:
            c = float(row.get('close') or 0)
        except (TypeError, ValueError):
            continue
        if t and d and c > 0:
            closes.setdefault(t, []).append((d, c))
    for rows in closes.values():
        rows.sort()
    return closes


def ref_close_before(closes, actions, ticker, ex_date):
    """Close on the last session before ex_date, unadjusted if prior actions were already applied."""
    rows = closes.get(str(ticker).strip().upper()) or []
    ref_date = None
    ref_close = None
    for d, c in rows:
        if d < ex_date:
            ref_date, ref_close = d, c
        else:
            break
    if ref_close is None or not ref_date:
        return None
    cum = 1.0
    for a in actions or []:
        if a.get('ticker') != ticker or a.get('status') != 'confirmed' or not a.get('applied_at'):
            continue
        if a.get('type') in ('bonus_split', 'rights') and a.get('factor') and ref_date < (a.get('ex_date') or ''):
            cum *= float(a['factor'])
    return ref_close / cum if cum > 0 else ref_close


def extract_index_links(index_html, base_url='https://www.egx.com.eg'):
    raw = str(index_html or '')
    out = []
    seen = set()
    for m in re.finditer(r'(?is)href=["\']([^"\']*NewsDetails\.aspx\?NewsID=[^"\']+)["\']', raw):
        href = html_lib.unescape(m.group(1))
        url = urllib.parse.urljoin(base_url, href)
        idm = UUID_RE.search(url)
        if not idm:
            continue
        nid = idm.group(1)
        if nid in seen:
            continue
        seen.add(nid)
        out.append((nid, url))
    return out


def _http_get(url, timeout=20):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (compatible; egx-corporate-actions/1)'})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read()
    for enc in ('utf-8', 'cp1256', 'latin-1'):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw.decode('utf-8', errors='replace')


def load_fixture_pages(path):
    manifest = os.path.join(path, 'manifest.json')
    pages = []
    if os.path.isfile(manifest):
        with open(manifest, encoding='utf-8') as fh:
            data = json.load(fh)
        items = data if isinstance(data, list) else data.get('pages') or []
        for it in items:
            fp = os.path.join(path, it['file'])
            with open(fp, encoding='utf-8') as fh:
                pages.append((it.get('url') or ('fixture://' + it['file']), fh.read()))
        return pages
    for name in sorted(os.listdir(path)):
        if name.lower().endswith(('.html', '.htm')):
            with open(os.path.join(path, name), encoding='utf-8') as fh:
                pages.append(('fixture://' + name, fh.read()))
    return pages


def update_command(args):
    store_path = args.store
    try:
        store = load_store(store_path)
    except ParseError as e:
        print('CORP-ACTIONS WARN: %s — مفيش تحديث، هستخدم النسخة القديمة لو موجودة' % e)
        return 0 if not args.strict else 1

    tickers = load_tickers_from_prices(args.prices)
    closes = load_closes_from_prices(args.prices)
    stored_actions = store.get('actions', [])
    price_lookup = lambda t, ex: ref_close_before(closes, stored_actions, t, ex)
    aliases = {}
    if args.aliases and os.path.exists(args.aliases):
        with open(args.aliases, encoding='utf-8') as fh:
            aliases = json.load(fh)

    pages = []
    fetch_errors = 0
    if args.fixtures:
        try:
            pages.extend(load_fixture_pages(args.fixtures))
        except Exception as e:
            fetch_errors += 1
            print('CORP-ACTIONS WARN: فشل قراءة fixtures: %s' % e)
    else:
        index_urls = list(args.index_url or [])
        if not index_urls and os.environ.get('EGX_DISCLOSURES_INDEX'):
            index_urls = [x.strip() for x in os.environ['EGX_DISCLOSURES_INDEX'].split(',') if x.strip()]
        seen = set(store.get('seen', []))
        links = []
        for iu in index_urls:
            try:
                idx = _http_get(iu)
                for nid, url in extract_index_links(idx, urllib.parse.urljoin(iu, '/ar/')):
                    if url not in seen and all(url != x[1] for x in links):
                        links.append((nid, url))
            except Exception as e:
                fetch_errors += 1
                print('CORP-ACTIONS WARN: فشل قراءة فهرس الإفصاحات %s: %s' % (iu, e))
        links = links[:args.max_pages]
        for nid, url in links:
            try:
                pages.append((url, _http_get(url)))
                store.setdefault('seen', []).append(url)
            except Exception as e:
                fetch_errors += 1
                print('CORP-ACTIONS WARN: فشل قراءة الإفصاح %s: %s' % (url, e))
        for url in (args.page_url or []):
            try:
                pages.append((url, _http_get(url)))
                if url not in store.setdefault('seen', []):
                    store['seen'].append(url)
            except Exception as e:
                fetch_errors += 1
                print('CORP-ACTIONS WARN: فشل قراءة الإفصاح %s: %s' % (url, e))

    if fetch_errors and not pages:
        print('CORP-ACTIONS WARN: القراءة فشلت بالكامل — التشغيل اليومي هيكمل بملف الإجراءات القديم')
        return 0 if not args.strict else 1

    observations = []
    parse_issues = []
    for url, raw in pages:
        try:
            obs = parse_disclosure_html(raw, url, tickers=tickers, aliases=aliases, price_lookup=price_lookup)
            if obs:
                observations.append(obs)
        except ParseError as e:
            parse_issues.append('%s: %s' % (url, e))
            print('CORP-ACTIONS ISSUE %s: %s' % (url, e))

    changed, merge_issues, provisional = merge_observations(store, observations)
    issues = parse_issues + merge_issues
    if changed:
        store['seen'] = list(dict.fromkeys(store.get('seen', [])))
        save_store(store_path, store)
    elif not os.path.exists(store_path):
        save_store(store_path, store)

    for a in store.get('actions', []):
        if a.get('status') == 'provisional':
            print('CORP-ACTIONS ALERT (مبدئي — مش متطبق): %s %s %s | sources=%d' %
                  (a['ticker'], a['type'], a['ex_date'], len(a.get('sources', []))))
        elif a.get('status') == 'pending':
            print('CORP-ACTIONS PENDING (مش متطبق): %s %s | reason=%s' %
                  (a.get('ticker'), a.get('type'), a.get('reason') or ''))
        else:
            state = 'متطبق' if a.get('applied_at') else 'مؤكد'
            print('CORP-ACTIONS %s: %s %s %s factor=%s cash=%s' %
                  (state, a['ticker'], a['type'], a['ex_date'], a.get('factor'), a.get('cash_per_share')))
    for msg in issues:
        print('CORP-ACTIONS ISSUE: %s' % msg)
    print('corp actions: %d page(s), %d observation(s), %d total, changed=%s' %
          (len(pages), len(observations), len(store.get('actions', [])), changed))
    return 0


def load_confirmed_actions(path):
    try:
        store = load_store(path)
    except ParseError:
        return []
    out = []
    for a in store.get('actions', []):
        if a.get('status') == 'confirmed' and not validate_observation(a) and may_apply_action(a):
            out.append(a)
    return out


def action_for_day(actions, ticker, day):
    for a in actions:
        if a.get('ticker') == ticker and a.get('ex_date') == day:
            return a
    return None


def adjusted_reference(prev_close, action):
    """Expected ex-date reference price from yesterday's close and a documented action."""
    if not action or prev_close is None:
        return prev_close
    if action.get('type') in ('bonus_split', 'rights') and action.get('factor'):
        return prev_close * float(action['factor'])
    if action.get('type') == 'cash_dividend' and action.get('cash_per_share'):
        return prev_close - float(action['cash_per_share'])
    return prev_close


def load_price_rows(path):
    opener = gzip.open if path.endswith('.gz') else open
    with opener(path, 'rt', encoding='utf-8', newline='') as fh:
        return list(csv.DictReader(fh))


def report_command(args):
    try:
        store = load_store(args.store)
    except ParseError as e:
        print('CORP-ACTIONS REPORT WARN: %s' % e)
        return 0
    actions = load_confirmed_actions(args.store)
    rows = load_price_rows(args.prices)
    session = args.session
    if not session:
        session = max((r.get('date', '') for r in rows), default='')
    print('## إجراءات الشركات — جلسة %s' % (session or '—'))
    prov = [a for a in store.get('actions', []) if a.get('status') == 'provisional']
    pend = [a for a in store.get('actions', []) if a.get('status') == 'pending']
    print('- إجراءات مؤكدة: %d | مبدئية (مش متطبقة): %d | معلقة pending (مش متطبقة): %d' %
          (len(actions), len(prov), len(pend)))
    if prov:
        for a in prov:
            print('  - تنبيه مبدئي: %s %s %s — محتاج مصدر تاني للتأكيد' % (a['ticker'], a['type'], a['ex_date']))
    if pend:
        for a in pend:
            print('  - معلق pending: %s %s — %s' % (a['ticker'], a['type'], a.get('reason') or 'مستني تأكيد'))
    if not session:
        return 0
    prev = {}
    day_rows = []
    for r in rows:
        d = r.get('date')
        if d and d < session:
            prev[r.get('ticker')] = float(r.get('close') or 0)
        elif d == session:
            day_rows.append(r)
    alerts = []
    for r in day_rows:
        t = r.get('ticker')
        pv = prev.get(t)
        if not pv or pv <= 0:
            continue
        try:
            op = float(r.get('open'))
            cl = float(r.get('close'))
        except (TypeError, ValueError):
            continue
        a = action_for_day(actions, t, session)
        ref = adjusted_reference(pv, a)
        if op and ref and ref > 0:
            gap = op / ref - 1
            if abs(gap) >= 0.10:
                alerts.append('INFO-OPEN-FAR: %s افتتاح %.4f vs مرجع %.4f (%+.1f%%)%s' %
                              (t, op, ref, gap * 100, ' — إجراء موثق' if a else ''))
        if a is None and cl / pv - 1 <= -0.20:
            alerts.append('INFO-DROP20: %s هبوط %.1f%% بدون إجراء موثق' % (t, (cl / pv - 1) * 100))
    if alerts:
        for line in alerts:
            print('- ' + line)
    else:
        print('- مفيش تنبيهات افتتاح بعيد أو هبوط >20% غير مفسر')
    summary = os.environ.get('GITHUB_STEP_SUMMARY')
    if summary:
        try:
            with open(summary, 'a', encoding='utf-8') as fh:
                fh.write('\n### إجراءات الشركات\n\n')
                fh.write('- مؤكدة: %d | مبدئية: %d | معلقة: %d\n' % (len(actions), len(prov), len(pend)))
                for line in alerts:
                    fh.write('- %s\n' % line)
        except Exception:
            pass
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(description='بند 12 — إجراءات الشركات من إفصاحات البورصة')
    sub = ap.add_subparsers(dest='cmd')
    up = sub.add_parser('update')
    up.add_argument('--store', default='engine/corporate_actions.json')
    up.add_argument('--prices', default='engine/egx-instinct/prices-eaa362b7.csv')
    up.add_argument('--fixtures', default=None)
    up.add_argument('--index-url', action='append', default=None)
    up.add_argument('--page-url', action='append', default=None)
    up.add_argument('--max-pages', type=int, default=25)
    up.add_argument('--aliases', default=None)
    up.add_argument('--strict', action='store_true')
    rep = sub.add_parser('report')
    rep.add_argument('--store', default='engine/corporate_actions.json')
    rep.add_argument('--prices', default='engine/egx-instinct/prices-eaa362b7.csv')
    rep.add_argument('--session', default=None)
    args = ap.parse_args(argv)
    if args.cmd == 'update':
        return update_command(args)
    if args.cmd == 'report':
        return report_command(args)
    ap.print_help()
    return 2


if __name__ == '__main__':
    sys.exit(main())
