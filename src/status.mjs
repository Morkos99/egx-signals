// سطر الحالة الواحد بالعربي — في كل تشغيل.
export function statusLine({ mode, report, warnings = [], note = '' }) {
  const parts = [];
  parts.push('الوضع: ' + (mode || '—'));
  parts.push('آخر جلسة: ' + (report && report.lastSession ? report.lastSession : 'لا يوجد'));
  const names = report && report.counts ? report.counts.tickers : 0;
  parts.push('الأسماء: ' + names);
  const entries = report && report.counts ? report.counts.entries : 0;
  const exits = report && report.counts ? report.counts.exits : 0;
  parts.push('الإشارات: دخول ' + entries + ' / خروج ' + exits);
  const allWarnings = [...warnings, ...(report ? report.warnings || [] : [])];
  const unique = [...new Set(allWarnings.filter(Boolean))];
  parts.push('التحذيرات: ' + (unique.length ? unique.length + ' (' + unique.slice(0, 3).join(' | ') + ')' : 'لا يوجد'));
  if (note) parts.push(note);
  return 'الحالة — ' + parts.join(' | ');
}

export function printStatus(opts) {
  process.stdout.write(statusLine(opts) + '\n');
}
