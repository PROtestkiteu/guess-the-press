#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
PUBLISH_ROOT="${PUBLISH_ROOT:-/private/tmp/guess-the-press-publish}"
PUBLIC_REMOTE_URL="${PUBLIC_REMOTE_URL:-https://github.com/PROtestkiteu/guess-the-press.git}"
COMMIT_MESSAGE="${COMMIT_MESSAGE:-Publish current Guess The Press game}"

"$APP_ROOT/scripts/run-with-node22.sh" public:prepare

cd "$PUBLISH_ROOT"
rm -rf .git
git init -b main
git add .
git commit -m "$COMMIT_MESSAGE"
git remote add origin "$PUBLIC_REMOTE_URL"
git push --force origin main
