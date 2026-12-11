// الوضع المستقل: يقرأ data/prices.csv و data/snapshots/*.csv. لا شبكة إطلاقًا.
// يقبل صيغتنا أو تصدير TradingView العربي (تاريخ من اسم الملف أو --date).
import { runPipeline } from '../pipeline.mjs';
import { loadCsvInputs } from '../inputs.mjs';

export function runCsvMode({ config, paths, options = {} }) {
  const { priceRows, actionRows, warnings, meta } = loadCsvInputs({ config, paths, options });

  const report = runPipeline({
    config,
    paths,
    mode: 'csv',
    priceRows,
    actionRows,
    warnings,
    meta
  });
  return { report, warnings };
}
