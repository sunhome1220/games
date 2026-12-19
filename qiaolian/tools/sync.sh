#!/usr/bin/env bash
# 從專案共用資料夾重新同步 3D 頁：補上分享用的 Open Graph 標籤與「有新版本」提示（附更新說明）。
# 用法：NOTE="這次更新了什麼" bash qiaolian/tools/sync.sh [來源 index.html]
# 原稿內容有變才會更新 version.js 的版本號與說明；開著頁面的人會在 5 分鐘內（或切回分頁時）看到提示，
# 重新整理後也會看到一次「已更新」的說明。
set -euo pipefail
SRC="${1:-/mnt/project-files/qiaolian-3d/index.html}"
DIR="$(cd "$(dirname "$0")/.." && pwd)"
URL="https://sunhome1220.github.io/games/qiaolian/"
HASH="$(md5sum "$SRC" | cut -c1-8)"
VER="$(TZ=Asia/Taipei date +%Y-%m-%d.%H%M)"
NOTE="${NOTE:-}"
if [ -f "$DIR/version.js" ] && grep -q "HASH = '$HASH'" "$DIR/version.js"; then
  VER="$(sed -n "s/^const VERSION = '\([^']*\)'.*/\1/p" "$DIR/version.js")"
  NOTE="$(python3 -c 'import re,sys,json;m=re.search(r"^const NOTE = (.*);$",open(sys.argv[1]).read(),re.M);print(json.loads(m.group(1)) if m else "")' "$DIR/version.js")"
else
  VER="$VER" HASH="$HASH" NOTE="$NOTE" python3 -c 'import os,json
print("// 由 tools/sync.sh 產生，請勿手動修改\nconst VERSION = %s;\nconst HASH = %s;\nconst NOTE = %s;" % (json.dumps(os.environ["VER"]).replace("\"","\x27"),json.dumps(os.environ["HASH"]).replace("\"","\x27"),json.dumps(os.environ["NOTE"],ensure_ascii=False)))' > "$DIR/version.js"
fi
OG='<meta property="og:type" content="website">\n<meta property="og:title" content="僑蓮雄鋒 3D 完工及周邊圖">\n<meta property="og:description" content="板橋江子翠僑蓮雄鋒的 3D 完工示意：外觀、大廳、中庭花園、頂樓公設、住戶視野與周邊地標，可旋轉縮放。">\n<meta property="og:url" content="'"$URL"'">\n<meta property="og:image" content="'"$URL"'og.png">\n<meta name="twitter:card" content="summary">'
UPD="$(VER="$VER" NOTE="$NOTE" python3 - <<'PY'
import os,json
ver=json.dumps(os.environ["VER"]);note=json.dumps(os.environ["NOTE"],ensure_ascii=False)
print('''<div id="newver" hidden style="position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9999;max-width:92vw;background:#b8955a;color:#1a1408;border-radius:16px;padding:9px 16px;font:600 14px/1.45 system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3);cursor:pointer;text-align:center"></div>
<script>
// 版本更新提示：定期抓 version.js 比對，有新版就顯示更新說明（sync.sh 產生）
(() => {
  const VERSION = __VER__, NOTE = __NOTE__, box = document.getElementById('newver');
  const show = (html, click) => { box.innerHTML = html; box.hidden = false; box.onclick = click; };
  const esc = t => t.replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
  try {
    const seen = localStorage.getItem('qiaolian-seen-ver');
    if (seen && seen !== VERSION && NOTE) { show('✅ 已更新：' + esc(NOTE), () => { box.hidden = true; }); setTimeout(() => { box.hidden = true; }, 9000); }
    localStorage.setItem('qiaolian-seen-ver', VERSION);
  } catch (_) {}
  async function check() {
    try {
      const t = await (await fetch('version.js?check=' + Date.now(), { cache: 'no-store' })).text();
      const v = (t.match(/const VERSION = '([^']+)'/) || [])[1];
      let n = ''; try { n = JSON.parse((t.match(/const NOTE = (.*);/) || [, '""'])[1]); } catch (_) {}
      if (v && v !== VERSION) show('🔔 有新版本' + (n ? '：' + esc(n) : '') + '<br><u>點此重新整理</u>', () => location.replace(location.pathname + '?v=' + Date.now()));
    } catch (_) {}
  }
  if (location.protocol.startsWith('http')) {
    check(); setInterval(check, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    addEventListener('pageshow', check);
  }
})();
</script>'''.replace('__VER__',ver.replace('"',"'")).replace('__NOTE__',note))
PY
)"
grep -v -e 'property="og:' -e 'name="twitter:' "$SRC" | sed "0,/<\/title>/s#</title>#</title>\n$OG#" \
  | UPD="$UPD" python3 -c 'import os,sys;s=sys.stdin.read();i=s.rfind("</body>");sys.stdout.write(s[:i]+os.environ["UPD"]+"\n"+s[i:])' > "$DIR/index.html"
echo "synced $(wc -c < "$DIR/index.html") bytes, VERSION $VER -> $DIR/index.html"
