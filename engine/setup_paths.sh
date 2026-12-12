#!/bin/sh
# يربط مجلدات المحرك بالمسارات المطلقة اللي الكود بيعتمد عليها.
# الكود ما اتعدلش: كل الملفات بتقرأ وتكتب في /mnt/archil/buffy/work.
# الاستخدام:  bash engine/setup_paths.sh        (لو /mnt مش قابل للكتابة: sudo bash engine/setup_paths.sh)
set -e
R=$(cd "$(dirname "$0")/.." && pwd)
W=${EGX_WORK:-/mnt/archil/buffy/work}

mkdir -p "$W/egx-dashboard"
mkdir -p "$R/engine/egx-instinct/live/days"
mkdir -p "$R/engine/egx-instinct/packtest/pk/src/combo/state_cache"

ln -sfn "$R/engine/egx-instinct" "$W/egx-instinct"
for f in "$R"/engine/egx-dashboard/*.py; do
  [ -e "$f" ] || continue
  ln -sfn "$f" "$W/egx-dashboard/$(basename "$f")"
done
ln -sfn "$R/docs" "$W/egx-dashboard/docs"

echo "linked: $W/egx-instinct -> $R/engine/egx-instinct"
echo "linked: $W/egx-dashboard/docs -> $R/docs"
