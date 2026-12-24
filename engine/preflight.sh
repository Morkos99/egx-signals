#!/bin/sh
# فحص سريع قبل التشغيل: يقول بالظبط إيه الناقص، وبيقف قبل ما يلمس docs/.
# لو حاجة ناقصة، مفيش نشر — أحسن من أرقام غلط.
set -e
R=$(cd "$(dirname "$0")/.." && pwd)
W=${EGX_WORK:-/mnt/archil/buffy/work}
E=$R/engine/egx-instinct
PK=$E/packtest/pk/src
C=$PK/combo
MISSING=""

need() { [ -e "$1" ] || MISSING="$MISSING\n  - $1"; }

need "$E/prices-eaa362b7.csv.gz"
need "$E/elig3.csv.gz"
need "$E/live/fetch_day.mjs"
need "$C/measure.mjs"
need "$C/registry_95.json"
need "$PK/ports"
need "$PK/backup/bench/egx100_daily.csv"
need "$PK/backup/bench/egx100_yearly.json"
need "$C/bars_cache.json"
need "$C/bars_cache.bin"
need "$R/engine/merge_prices.py"
need "$R/engine/crosscheck.py"
need "$R/engine/session_state.py"
need "$R/engine/update_cache.py"
need "$R/engine/corporate_actions.py"
need "$R/engine/apply_corporate_actions.py"
need "$R/engine/egx-dashboard/make_data.py"
need "$C/paper_portfolio.mjs"
need "$C/groups.mjs"
need "$C/live_signals.mjs"
need "$R/engine/egx-dashboard/update_egx100.py"
need "$R/docs/portfolio.json"

if [ -n "$MISSING" ]; then
  printf 'PREFLIGHT FAILED — ناقص:\n%b\n' "$MISSING"
  echo
  echo "المحرك مش هينتج أرقام من غير الملفات دي. مفيش حاجة اتكتبت في docs/."
  exit 1
fi

echo "preflight ok: $W"
