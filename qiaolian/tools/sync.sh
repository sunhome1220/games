#!/usr/bin/env bash
# 從專案共用資料夾重新同步 3D 頁，並補上分享用的 Open Graph 標籤。
# 用法：bash qiaolian/tools/sync.sh [來源 index.html]
set -euo pipefail
SRC="${1:-/mnt/project-files/qiaolian-3d/index.html}"
DIR="$(cd "$(dirname "$0")/.." && pwd)"
URL="https://sunhome1220.github.io/games/qiaolian/"
OG='<meta property="og:type" content="website">\n<meta property="og:title" content="僑蓮雄鋒 3D 完工及周邊圖">\n<meta property="og:description" content="板橋江子翠僑蓮雄鋒的 3D 完工示意：外觀、大廳、中庭花園、頂樓公設、住戶視野與周邊地標，可旋轉縮放。">\n<meta property="og:url" content="'"$URL"'">\n<meta property="og:image" content="'"$URL"'og.png">\n<meta name="twitter:card" content="summary">'
grep -v -e 'property="og:' -e 'name="twitter:' "$SRC" | sed "0,/<\/title>/s#</title>#</title>\n$OG#" > "$DIR/index.html"
echo "synced $(wc -c < "$DIR/index.html") bytes -> $DIR/index.html"
