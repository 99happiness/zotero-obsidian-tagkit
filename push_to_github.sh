#!/usr/bin/env bash
# 将 Obsidian TagKit 推送到 GitHub
# 用法 A（推荐，PAT 自动建仓库并推送）:
#   GITHUB_TOKEN=<你的PAT> ./push_to_github.sh <你的GitHub用户名>
# 用法 B（已配置 git 凭据或 SSH key）:
#   ./push_to_github.sh <你的GitHub用户名>

set -euo pipefail

REPO_NAME="zotero-obsidian-tagkit"
DESCRIPTION="Zotero plugin: PDF to Obsidian markdown deeplinks and Chinese tag cleanup for research literature workflow"

GH_USER="${1:-}"
if [ -z "$GH_USER" ]; then
  echo "用法: GITHUB_TOKEN=<PAT> ./push_to_github.sh <GitHub用户名>"
  exit 1
fi

cd "$(dirname "$0")"

# 1. 替换 manifest / README 中的占位符
python - "$GH_USER" "$REPO_NAME" <<'PY'
import sys
from pathlib import Path
user, repo = sys.argv[1], sys.argv[2]
for name in ("manifest.json", "README.md"):
    p = Path(name)
    if not p.exists():
        continue
    s = p.read_text(encoding="utf-8")
    s = s.replace("USERNAME", user).replace("zotero-obsidian-tagkit", repo)
    p.write_text(s, encoding="utf-8")
print("占位符已替换为 GitHub 用户:", user)
PY

# 2. 本地提交配置变更
git add -A
if ! git diff --cached --quiet; then
  git commit -m "Configure repository URLs for GitHub" || true
fi

# 3. 有 PAT 时通过 API 创建远端仓库
if [ -n "${GITHUB_TOKEN:-}" ]; then
  echo "通过 GitHub API 创建远端仓库（已存在则忽略错误）..."
  curl -sS -X POST https://api.github.com/user/repos \
    -H "Authorization: Bearer ${GITHUB_TOKEN}" \
    -H "Accept: application/vnd.github+json" \
    -H "X-GitHub-Api-Version: 2022-11-28" \
    -d "{\"name\":\"${REPO_NAME}\",\"description\":\"${DESCRIPTION}\",\"private\":false,\"auto_init\":false}" \
    || true
  REMOTE="https://x-access-token:${GITHUB_TOKEN}@github.com/${GH_USER}/${REPO_NAME}.git"
else
  REMOTE="https://github.com/${GH_USER}/${REPO_NAME}.git"
fi

# 4. 推送
git remote remove origin 2>/dev/null || true
git remote add origin "$REMOTE"
git branch -M main
git push -u origin main

echo "完成: https://github.com/${GH_USER}/${REPO_NAME}"
