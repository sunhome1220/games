#!/usr/bin/env bash
# 從專案共用資料夾重新同步 3D 頁：補上分享用的 Open Graph 標籤與「有新版本」提示。
# 用法：bash qiaolian/tools/sync.sh [來源 index.html]
# 原稿內容有變才會更新 version.js 的版本號；開著頁面的人會在 5 分鐘內（或切回分頁時）看到提示。
set -euo pipefail
SRC="${1:-/mnt/project-files/qiaolian-3d/index.html}"
DIR="$(cd "$(dirname "$0")/.." && pwd)"
URL="https://sunhome1220.github.io/games/qiaolian/"
HASH="$(md5sum "$SRC" | cut -c1-8)"
VER="$(TZ=Asia/Taipei date +%Y-%m-%d.%H%M)"
if [ -f "$DIR/version.js" ] && grep -q "HASH = '$HASH'" "$DIR/version.js"; then
  VER="$(sed -n "s/^const VERSION = '\([^']*\)'.*/\1/p" "$DIR/version.js")"
else
  printf "// 由 tools/sync.sh 產生，請勿手動修改\nconst VERSION = '%s';\nconst HASH = '%s';\n" "$VER" "$HASH" > "$DIR/version.js"
fi
OG='<meta property="og:type" content="website">\n<meta property="og:title" content="僑蓮雄鋒 3D 完工及周邊圖">\n<meta property="og:description" content="板橋江子翠僑蓮雄鋒的 3D 完工示意：外觀、大廳、中庭花園、頂樓公設、住戶視野與周邊地標，可旋轉縮放。">\n<meta property="og:url" content="'"$URL"'">\n<meta property="og:image" content="'"$URL"'og.png">\n<meta name="twitter:card" content="summary">'
UPD=$(cat <<JS
<button id="newver" hidden style="position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9999;background:#b8955a;color:#fff;border:0;border-radius:20px;padding:8px 18px;font:600 15px system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3);cursor:pointer">🔔 有新版本，點此重新整理</button>
<script>
// 版本更新提示：定期抓 version.js 比對，有新版就顯示按鈕（sync.sh 產生）
(() => {
  const VERSION = '$VER', btn = document.getElementById('newver');
  btn.onclick = () => location.replace(location.pathname + '?v=' + Date.now());
  async function check() {
    try {
      const t = await (await fetch('version.js?check=' + Date.now(), { cache: 'no-store' })).text();
      const v = (t.match(/const VERSION = '([^']+)'/) || [])[1];
      btn.hidden = !v || v === VERSION;
    } catch (_) {}
  }
  if (location.protocol.startsWith('http')) {
    check(); setInterval(check, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    addEventListener('pageshow', check);
  }
})();
</script>
JS
)
grep -v -e 'property="og:' -e 'name="twitter:' "$SRC" | sed "0,/<\/title>/s#</title>#</title>\n$OG#" \
  | UPD="$UPD" python3 -c 'import os,sys;s=sys.stdin.read();i=s.rfind("</body>");sys.stdout.write(s[:i]+os.environ["UPD"]+"\n"+s[i:])' > "$DIR/index.html"
echo "synced $(wc -c < "$DIR/index.html") bytes, VERSION $VER -> $DIR/index.html"
