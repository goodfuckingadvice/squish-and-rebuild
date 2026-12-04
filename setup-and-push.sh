#!/usr/bin/env bash
# ============================================================
# SQUISH — one-shot setup & push to GitHub
# Usage:  cd ~/Desktop/repo/squish/squish-app && bash setup-and-push.sh
# ============================================================
set -euo pipefail

REPO_SSH="git@github.com:context-engineering-pro/squish-app.git"
CLIPS_SRC="../site/assets/clips"

cd "$(dirname "$0")"

echo "▶ 1/5 Copying video clips into public/clips …"
mkdir -p public/clips
if compgen -G "$CLIPS_SRC/*.mp4" > /dev/null; then
  cp -n "$CLIPS_SRC"/*.mp4 public/clips/
else
  echo "  ⚠ No mp4s found at $CLIPS_SRC — skipping (add them to public/clips manually)"
fi

echo "▶ 2/5 Checking for files over GitHub's 100MB limit …"
BIG=$(find public/clips -type f -size +99M 2>/dev/null || true)
if [ -n "$BIG" ]; then
  echo "  ✗ These files are too big for GitHub:"
  echo "$BIG"
  echo "  Shrink them first, e.g.:"
  echo "  ffmpeg -i big.mp4 -vcodec libx264 -crf 28 -preset fast small.mp4"
  exit 1
fi
echo "  ✓ all good"

echo "▶ 3/5 Initialising git …"
if [ ! -d .git ]; then
  git init
  git branch -M main
fi

echo "▶ 4/5 Committing …"
git add -A
git commit -m "SQUISH clay world — Next.js site with engine room + waitlist" || echo "  (nothing new to commit)"

echo "▶ 5/5 Pushing to $REPO_SSH …"
if ! git remote get-url origin >/dev/null 2>&1; then
  git remote add origin "$REPO_SSH"
fi
git push -u origin main

echo ""
echo "✅ Pushed. Now finish on Vercel (one time):"
echo "   1. Open https://vercel.com/new"
echo "   2. Import context-engineering-pro/squish-app"
echo "   3. Framework auto-detects Next.js → click Deploy"
echo ""
echo "   After it's live: submit the waitlist form once and click"
echo "   the FormSubmit confirmation email sent to me@christarasovs.com."
