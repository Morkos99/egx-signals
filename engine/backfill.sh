#!/bin/sh
# استدراك الجلسات الفايتة بأمر واحد:
# يدمج كل ملفات live/days/<YYYY-MM-DD>.csv اللي تاريخها مش موجود في الأسعار (جلسة ناقصة/فايتة، بالترتيب)،
# يطبق إجراءات الشركات ويحدّث الكاش، وبعدين يعيد الحساب والنشر بالكامل.
# الاستخدام: sh engine/backfill.sh
set -e
R=$(cd "$(dirname "$0")/.." && pwd)
W=${EGX_WORK:-/mnt/archil/buffy/work}
E=$W/egx-instinct
C=$E/packtest/pk/src/combo
export EGX_WORK="$W"

if [ ! -f "$E/prices-eaa362b7.csv" ]; then
  gzip -dc "$E/prices-eaa362b7.csv.gz" > "$E/prices-eaa362b7.csv"
  echo "prices unpacked: $(wc -l < "$E/prices-eaa362b7.csv") rows"
fi
if [ ! -f "$E/elig3.csv" ]; then
  gzip -dc "$E/elig3.csv.gz" > "$E/elig3.csv"
  echo "elig3 unpacked: $(wc -l < "$E/elig3.csv") rows"
fi

LAST=$(awk -F, 'NR>1 && $1>m {m=$1} END{print m}' "$E/prices-eaa362b7.csv")
echo "BACKFILL: last prices session = $LAST"

FILES=""
for f in "$E"/live/days/*.csv; do
  [ -f "$f" ] || continue
  d=$(basename "$f" .csv)
  case "$d" in
    20??-??-??) ;;
    *) continue ;;
  esac
  if ! awk -F, -v d="$d" 'NR>1 && $1==d {found=1; exit} END{exit !found}' "$E/prices-eaa362b7.csv"; then
    FILES="$FILES
$f"
  fi
done
FILES=$(printf '%s\n' "$FILES" | sed '/^$/d' | sort)

if [ -z "$FILES" ]; then
  echo "BACKFILL: مفيش جلسات ناقصة في live/days (آخر جلسة في الأسعار $LAST)"
  exit 0
fi

printf '%s\n' "$FILES" | while IFS= read -r f; do
  echo "BACKFILL merge: $f"
  python3 "$R/engine/merge_prices.py" "$f" "$E/prices-eaa362b7.csv"
done

export EGX_CORP_ACTIONS="$R/engine/corporate_actions.json"
python3 "$R/engine/apply_corporate_actions.py" \
  --store "$R/engine/corporate_actions.json" \
  --prices "$E/prices-eaa362b7.csv" --cache-dir "$C"
python3 "$R/engine/update_cache.py" "$E/prices-eaa362b7.csv"

EGX_BACKFILL=1 EGX_FORCE=1 sh "$R/engine/run_daily.sh"
