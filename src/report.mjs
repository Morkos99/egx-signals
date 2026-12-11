#!/usr/bin/env node
// تقرير Excel + PDF من نفس المحرك: إحصائيات لكل مجموعة ولكل فترة + سجل صفقات كامل.
// التشغيل: node src/report.mjs   (هذا الملف وحده يحتاج npm install، أما main.mjs فلا)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { loadConfig, dataPaths } from './config.mjs';
import { loadCsvInputs } from './inputs.mjs';
import { prepareUniverse, computeGroups, simulate } from './engine.mjs';
import { buildStats, PERIODS } from './stats.mjs';
import { ensureDir, writeJsonAtomic } from './io.mjs';
import { statusLine } from './status.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const out = { root: '', date: '', file: '' };
  for (const a of argv) {
    const m = a.match(/^--([a-zA-Z0-9_-]+)=(.*)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

function findFont(root, config) {
  const candidates = [
    config && config.reports && config.reports.fontPath,
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    path.join(root, 'assets/fonts/DejaVuSans.ttf'),
    path.join(root, 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf'),
    path.join(here, '../assets/fonts/DejaVuSans.ttf')
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return path.resolve(c);
    } catch {
      /* continue */
    }
  }
  return null;
}

function englishReason(reason) {
  const s = String(reason || '');
  if (s.includes('توقفت')) return 'keys_off';
  if (s.includes('وقف')) return 'trail25';
  return 'other';
}

async function writeExcel({ file, stats, report, config }) {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'EGX Signals';
  wb.created = new Date();

  const sheet = wb.addWorksheet('الملخص', { views: [{ rightToLeft: true, state: 'frozen', ySplit: 4 }] });
  sheet.columns = [
    { header: 'المجموعة', key: 'group', width: 12 },
    { header: 'الفترة', key: 'period', width: 16 },
    { header: 'العائد التراكمي %', key: 'cum', width: 18 },
    { header: 'أقصى تراجع %', key: 'dd', width: 15 },
    { header: 'عدد الصفقات', key: 'trades', width: 12 },
    { header: 'نسبة الكسب %', key: 'win', width: 13 },
    { header: 'متوسط الصفقة', key: 'avg', width: 14 },
    { header: 'أفضل صفقة', key: 'best', width: 13 },
    { header: 'أسوأ صفقة', key: 'worst', width: 13 },
    { header: 'وسيط الاحتفاظ (جلسات)', key: 'hold', width: 22 },
    { header: 'العائد بدون أفضل 3 صفقات %', key: 'ex3', width: 26 }
  ];
  sheet.mergeCells('A1:K1');
  const title = sheet.getCell('A1');
  title.value = 'تقرير إشارات EGX — آخر جلسة ' + report.lastSession;
  title.font = { size: 14, bold: true };
  sheet.getRow(2).getCell(1).value =
    'رأس المال: ' + config.capital + ' ج.م | الصفقات المغلقة: ' + stats.trades.length + ' | المراكز المفتوحة: ' + report.counts.positions;
  const headerRow = sheet.getRow(4);
  headerRow.values = [
    'المجموعة', 'الفترة', 'العائد التراكمي %', 'أقصى تراجع %', 'عدد الصفقات',
    'نسبة الكسب %', 'متوسط الصفقة', 'أفضل صفقة', 'أسوأ صفقة', 'وسيط الاحتفاظ (جلسات)', 'العائد بدون أفضل 3 صفقات %'
  ];
  headerRow.font = { bold: true };
  headerRow.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EEF5' } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    c.border = { bottom: { style: 'thin', color: { argb: 'FFB0BEC5' } } };
  });
  headerRow.height = 32;

  for (const r of stats.rows) {
    const row = sheet.addRow([r.groupLabel, r.periodLabel, r.cumulativeReturnPct, r.maxDrawdownPct, r.trades, r.winRatePct, r.avgTrade, r.bestTrade, r.worstTrade, r.medianHoldSessions, r.returnWithoutTop3Pct]);
    row.eachCell((c, i) => {
      if (i === 2) c.alignment = { horizontal: 'right' };
      else if (i > 2) c.alignment = { horizontal: 'center' };
      if ([3, 4, 6, 11].includes(i) && typeof c.value === 'number') c.numFmt = '0.00';
      if ([7, 8, 9].includes(i) && typeof c.value === 'number') c.numFmt = '#,##0.00';
    });
    if (/^G\d/.test(r.group)) row.font = { bold: false };
    if (r.group === 'ALL') {
      row.font = { bold: true };
      row.eachCell((c) => {
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F6FA' } };
      });
    }
  }

  const tradesSheet = wb.addWorksheet('سجل الصفقات', { views: [{ rightToLeft: true, state: 'frozen', ySplit: 2 }] });
  tradesSheet.columns = [
    { header: 'المجموعة', key: 'group', width: 10 },
    { header: 'السهم', key: 'ticker', width: 10 },
    { header: 'تاريخ الدخول', key: 'entryDate', width: 14 },
    { header: 'سعر الدخول', key: 'entryPrice', width: 12 },
    { header: 'تاريخ الخروج', key: 'exitDate', width: 14 },
    { header: 'سعر الخروج', key: 'exitPrice', width: 12 },
    { header: 'الأسهم', key: 'shares', width: 10 },
    { header: 'جلسات الاحتفاظ', key: 'hold', width: 16 },
    { header: 'الربح (ج.م)', key: 'pnl', width: 14 },
    { header: 'سبب الخروج', key: 'reason', width: 26 }
  ];
  tradesSheet.getRow(1).font = { bold: true };
  tradesSheet.getRow(1).eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EEF5' } };
    c.alignment = { horizontal: 'center' };
  });
  for (const t of stats.trades) {
    const row = tradesSheet.addRow([t.group, t.ticker, t.entryDate, t.entryPrice, t.exitDate, t.exitPrice, t.shares, t.holdSessions, t.pnl, t.reason]);
    row.getCell(9).numFmt = '#,##0.00';
    row.getCell(9).font = { color: { argb: t.pnl >= 0 ? 'FF1F7A3F' : 'FFB03A2E' } };
  }

  const notes = wb.addWorksheet('المنهجية', { views: [{ rightToLeft: true }] });
  notes.columns = [{ header: 'بند', key: 'k', width: 34 }, { header: 'الشرح', key: 'v', width: 100 }];
  notes.getRow(1).font = { bold: true };
  const lines = [
    ['العائد التراكمي %', 'مجموع أرباح الصفقات المغلقة للمجموعة ÷ رأس المال الابتدائي × 100. المراكز المفتوحة غير محسوبة.'],
    ['أقصى تراجع %', 'أكبر هبوط من قمة منحنى الأرباح المحققة إلى قاعه، كنسبة من رأس المال.'],
    ['نسبة الكسب %', 'الصفقات الرابحة ÷ عدد الصفقات المغلقة.'],
    ['وسيط الاحتفاظ', 'وسيط عدد الجلسات بين الدخول والخروج (بالجلسات، من تقويم البيانات).'],
    ['العائد بدون أفضل 3 صفقات', 'نفس العائد التراكمي بعد استبعاد أكبر 3 صفقات ربحًا (اختبار الاعتماد على الحظ).'],
    ['الفترات', 'تصفية حسب تاريخ الخروج: ' + PERIODS.map((p) => p.label).join(' / ') + '.'],
    ['مصدر الأرقام', 'نفس المحرك المستخدم في main.mjs، بدون أي تعديل في القواعد.'],
    ['تنبيه', 'الإعدادات الافتراضية للمؤشرات تحتاج مراجعة مقابل نسخة المستخدم قبل الاستخدام الحقيقي.']
  ];
  for (const [k, v] of lines) {
    const row = notes.addRow([k, v]);
    row.getCell(2).alignment = { wrapText: true, vertical: 'top' };
  }

  await wb.xlsx.writeFile(file);
}

function writePdf({ file, stats, report, config, fontPath }) {
  return new Promise((resolve, reject) => {
    const PDFDocument = require_pdfkit();
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 28 });
    const stream = fs.createWriteStream(file);
    doc.pipe(stream);

    const fontName = 'body';
    const boldName = 'bold';
    if (fontPath) {
      doc.registerFont(fontName, fontPath);
      const boldPath = fontPath.replace(/DejaVuSans\.ttf$/, 'DejaVuSans-Bold.ttf');
      doc.registerFont(boldName, fs.existsSync(boldPath) ? boldPath : fontPath);
      doc.font(fontName);
    }

    const left = doc.page.margins.left;
    const right = doc.page.width - doc.page.margins.right;
    const bottom = doc.page.height - doc.page.margins.bottom;

    doc.font(boldName).fontSize(15).text('EGX Signals — Performance Report', left, doc.y);
    doc.font(fontName).fontSize(9).fillColor('#444');
    doc.text(
      'Last session: ' + report.lastSession + '   |   Capital: ' + config.capital + ' EGP   |   Closed trades: ' +
        stats.trades.length + '   |   Open positions: ' + report.counts.positions +
        '   |   Generated: ' + new Date().toISOString().slice(0, 16).replace('T', ' '),
      left,
      doc.y + 2
    );
    doc.fillColor('#000');

    const cols = [
      { t: 'Group', w: 46 },
      { t: 'Period', w: 96 },
      { t: 'Cum %', w: 58 },
      { t: 'MaxDD %', w: 58 },
      { t: 'Trades', w: 46 },
      { t: 'Win %', w: 46 },
      { t: 'Avg', w: 58 },
      { t: 'Best', w: 58 },
      { t: 'Worst', w: 58 },
      { t: 'MedHold', w: 56 },
      { t: 'ExclTop3 %', w: 66 }
    ];

    const drawRow = (values, { bold = false, shade = false, header = false } = {}) => {
      const h = 14;
      if (doc.y + h > bottom) {
        doc.addPage();
        doc.font(fontName).fontSize(8);
      }
      const y = doc.y;
      if (shade || header) {
        doc.save().rect(left - 2, y - 2, cols.reduce((a, c) => a + c.w, 0) + 4, h).fill('#eef2f7').restore();
      }
      doc.font(bold || header ? boldName : fontName).fontSize(header ? 8 : 7.6).fillColor('#111');
      let x = left;
      values.forEach((v, i) => {
        const text = v === null || v === undefined ? '—' : String(v);
        doc.text(text, x + 2, y, { width: cols[i].w - 4, align: i <= 1 ? 'left' : 'right', lineBreak: false });
        x += cols[i].w;
      });
      doc.y = y + h;
    };

    const fmt = (n) => (n === null || n === undefined ? '—' : Number(n).toFixed(2));

    doc.moveDown(0.8);
    doc.font(boldName).fontSize(10).text('Statistics by group and period', left, doc.y);
    doc.moveDown(0.3);
    drawRow(cols.map((c) => c.t), { header: true });
    let lastGroup = null;
    for (const r of stats.rows) {
      const shade = r.group === 'ALL';
      if (lastGroup && r.group !== lastGroup) {
        doc.moveDown(0.15);
      }
      drawRow(
        [
          r.group === 'ALL' ? 'TOTAL' : r.group,
          // عناوين إنجليزية في PDF: pdfkit لا يشكّل الحروف العربية (مقطّعة)
          r.periodLabelEn || r.periodLabel,
          fmt(r.cumulativeReturnPct),
          fmt(r.maxDrawdownPct),
          String(r.trades),
          fmt(r.winRatePct),
          fmt(r.avgTrade),
          fmt(r.bestTrade),
          fmt(r.worstTrade),
          r.medianHoldSessions === null ? '—' : String(r.medianHoldSessions),
          fmt(r.returnWithoutTop3Pct)
        ],
        { shade, bold: shade }
      );
      lastGroup = r.group;
    }

    doc.moveDown(0.8);
    doc.font(boldName).fontSize(10).text('Trade log', left, doc.y);
    doc.moveDown(0.3);
    const tcols = [
      { t: 'Group', w: 42 },
      { t: 'Ticker', w: 52 },
      { t: 'Entry', w: 62 },
      { t: 'Entry px', w: 60 },
      { t: 'Exit', w: 62 },
      { t: 'Exit px', w: 60 },
      { t: 'Shares', w: 48 },
      { t: 'Hold', w: 40 },
      { t: 'PnL EGP', w: 62 },
      { t: 'Reason', w: 90 }
    ];
    const drawTrades = (groupKey) => {
      const rows = stats.trades.filter((t) => t.group === groupKey);
      if (!rows.length) return;
      if (doc.y + 40 > bottom) doc.addPage();
      doc.font(boldName).fontSize(9).text('Group ' + groupKey + ' — ' + rows.length + ' trades', left, doc.y);
      doc.moveDown(0.2);
      const y = doc.y;
      doc.font(fontName).fontSize(7.5);
      let x = left;
      for (const c of tcols) {
        doc.text(c.t, x + 2, y, { width: c.w - 4, align: 'left', lineBreak: false });
        x += c.w;
      }
      doc.y = y + 13;
      for (const t of rows) {
        if (doc.y + 12 > bottom) doc.addPage();
        const yy = doc.y;
        const vals = [
          t.group,
          t.ticker,
          t.entryDate,
          Number(t.entryPrice).toFixed(3),
          t.exitDate,
          Number(t.exitPrice).toFixed(3),
          String(t.shares),
          t.holdSessions === null ? '—' : String(t.holdSessions),
          Number(t.pnl).toFixed(2),
          englishReason(t.reason)
        ];
        let xx = left;
        vals.forEach((v, i) => {
          doc.text(String(v), xx + 2, yy, { width: tcols[i].w - 4, align: i === 9 ? 'left' : 'left', lineBreak: false });
          xx += tcols[i].w;
        });
        doc.y = yy + 12;
      }
      doc.moveDown(0.5);
    };

    for (const g of config.groups) drawTrades(g.key);

    doc.font(fontName).fontSize(7).fillColor('#666').text(
      'Same engine as main.mjs. Percentages use starting capital. Open positions are excluded from realized statistics.',
      left,
      bottom - 4
    );
    doc.end();
    stream.on('finish', resolve);
    stream.on('error', reject);
  });
}

// pdfkit حزمة CommonJS: نحمّلها عبر createRequire
const nodeRequire = createRequire(import.meta.url);
function require_pdfkit() {
  return nodeRequire('pdfkit');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const root = args.root ? path.resolve(args.root) : path.resolve(here, '..');

  let config;
  try {
    config = loadConfig(root).config;
  } catch (err) {
    console.error('تحذير: ' + err.message);
    process.exitCode = 1;
    return;
  }
  const paths = dataPaths(root, config);

  try {
    const { priceRows, actionRows, warnings } = loadCsvInputs({ config, paths, options: { date: args.date, file: args.file } });
    const universe = prepareUniverse({ priceRows, actionRows, config });
    const groupsResult = computeGroups({ config, universe });
    const sim = simulate({ config, universe, groups: groupsResult.groups, warnings });
    const stats = buildStats({ config, trades: sim.trades, calendar: sim.calendar });

    ensureDir(paths.outDir);
    const base = path.join(paths.outDir, 'report-' + sim.lastSession);
    const xlsxFile = base + '.xlsx';
    const pdfFile = base + '.pdf';

    await writeExcel({ file: xlsxFile, stats, report: { lastSession: sim.lastSession, counts: { positions: sim.positions.length } }, config });
    const fontPath = findFont(root, config);
    if (!fontPath) console.error('تحذير: خط DejaVu غير موجود — PDF بخط افتراضي (النصوص اللاتينية فقط).');
    await writePdf({ file: pdfFile, stats, report: { lastSession: sim.lastSession, counts: { positions: sim.positions.length } }, config, fontPath });

    const summary = {
      lastSession: sim.lastSession,
      capital: config.capital,
      closedTrades: stats.trades.length,
      openPositions: sim.positions.length,
      files: { xlsx: path.relative(root, xlsxFile), pdf: path.relative(root, pdfFile) },
      rows: stats.rows,
      trades: stats.trades,
      warnings: [...new Set([...warnings, ...groupsResult.warnings])]
    };
    writeJsonAtomic(path.join(paths.outDir, 'report-latest.json'), summary);

    console.log(
      statusLine({
        mode: 'report',
        report: { lastSession: sim.lastSession, counts: { tickers: universe.tickers.size, entries: 0, exits: 0 }, warnings: summary.warnings },
        warnings: [],
        note: 'الصفقات: ' + stats.trades.length
      })
    );
    console.log('Excel: ' + summary.files.xlsx);
    console.log('PDF:   ' + summary.files.pdf);
    process.exitCode = 0;
  } catch (err) {
    console.error('فشل إنشاء التقرير: ' + err.message);
    process.exitCode = 1;
  }
}

main();
