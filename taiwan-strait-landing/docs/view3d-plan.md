# 3D 地圖模式：改寫規格（給執行的模型照做）

> 目標：在遊戲裡加一個可切換的 **2D／3D 地圖模式**。2D（現有 SVG）保持原樣、仍是預設；3D 用 Three.js 畫。
> **規則、AI、事件、存檔、回合流程一律不動**——只動「畫面」與「點擊／游標」兩層。
> 原型：`proto3d.html`＋`js/proto3d/proto3d.js`（已上線，可參考地形、鏡頭、標籤、飛彈軌跡的寫法）。
> 先讀 `CLAUDE.md`（特別是第三節的地圖 SVG、`ULTRA`、傾斜視角、效能、程式風格）。本文件與 `CLAUDE.md` 衝突時以 `CLAUDE.md` 為準，並回報使用者。

---

## 0. 不可違反的原則

1. **2D 完全不受影響**：3D 關閉時，不載入 Three.js、不多做任何計算；`node tools/test/run.js medium` 的基準值（`baseline.json`）**必須完全相同**，不准 `--update-baseline`。
2. **不改規則函式**：`reach`、`targets`、`attack`、`humanMove`、`strike`… 一律只呼叫、不修改。需要的資料從 `S`、`TER` 讀。
3. **點擊行為與 2D 完全一致**：3D 只負責「點到哪一格、哪一個單位」，之後走同一套判斷（見第 3 節）。
4. **看得到的單位與 2D 相同**：用同一套可見性條件（`subHidden`、`u.ship&&atSea(u)`、`u.dropHide`、`GHOSTS`），不能讓 3D 洩漏 2D 看不到的資訊（例如隱蔽中的潛艦）。
5. **動畫亂數用 `NR()`**，不要用 `Math.random`、不要吃戰局種子。
6. **程式風格**：一般 script（不是 module）、共用全域；頂層名稱一律加 `V3` 或 `v3` 前綴避免撞名；一行不超過約 300 字、不在單行中間插 `//` 註解。
7. **Three.js 動態載入**：只在使用者切到 3D 時 `import()`（參考 `chess/js/render3d.js` 第 17 行）。打包檔 `vendor/three.min.js` 由 `tools/build_three.sh` 產生，**要把掃描範圍擴大到 `js/view3d/*.js`**（見第 6 節）。

---

## 1. 檔案配置

新增資料夾 `js/view3d/`（一般 script，依序加進 `index.html`，放在 `js/ui/fxanim.js` 之後；`bump_version.py` 會檢查 `?v=`）：

| 檔案 | 內容 |
|---|---|
| `js/view3d/v3d_core.js` | 開關（`v3On()`、`setView3d(on)`）、載入 Three.js、場景／鏡頭／燈光、畫布大小、繪製迴圈、鏡頭操作 |
| `js/view3d/v3d_terrain.js` | 地形（台澎 DEM 網格、海面、大陸／金門／琉球平面陸塊、格線）——只建一次 |
| `js/view3d/v3d_units.js` | 棋子（依單位 id 增量更新）、選取高亮 |
| `js/view3d/v3d_marks.js` | 地圖標示：可移動範圍、攻擊目標、射程圈…（階段 1 只做前兩項） |
| `js/view3d/v3d_pick.js` | 點擊／游標：光線投射 → 格子 key 或單位 id → 交給共用的點擊處理 |
| `js/view3d/v3d_fx.js` | 特效動畫（階段 3） |

另外：
- `index.html`：在 `.mapwrap` 裡、`#tiltBox` 旁邊加 `<canvas id="map3d" hidden></canvas>`；地圖工具列加一個「3D」切換按鈕（沿用現有按鈕樣式）。CSS 寫在 `index.html`。
- `js/ui/input.js`：把點擊處理抽成共用函式（第 3 節），這是**唯一允許改到既有邏輯檔的地方**，而且只能搬移、不能改判斷。

---

## 2. 座標系（最重要，照抄）

**3D 世界座標直接用遊戲地圖的 SVG 像素座標換算**，這樣 3D 的格子位置和 2D 完全一致，所有現有的格子、單位、射程都能直接套用。

- 格子中心（SVG 像素）：`center(c,r)` → `[x,y]`（`js/ui/render.js`）。**不要用 `cen()`**（`cen` 有扣掉 2D 的假立體高度）。
- 換成公里（3D 世界單位＝1 km）：`const V3K=KM_HEX/HPX;`，`wx=x*V3K`，`wz=y*V3K`，`wy`＝高度（公里，乘上高度誇張倍數）。
- 反查格子（光線投射打到地面後用）：寫 `v3HexAt(wx,wz)`：
  1. `x=wx/V3K, y=wz/V3K`；
  2. 由 `center()` 的公式反推：`r=Math.round((y/KS-OY0)/(1.5*OR/FG))`，`c=Math.round((x/KS-OX0)/(OW/FG)-.5*(r&1))`；
  3. 再比較 `(c,r)` 與它的 6 個鄰格（`nbrs(c,r)`）哪個中心最近，回傳 `K(c,r)`；`TER` 裡沒有就回傳 `null`。
  4. 寫一個自我檢查：對 200 個隨機格子 `v3HexAt(center(c,r)*V3K)` 必須等於自己（放在 `?debug=1` 的 `window.__v3`）。
- 地形高度：陸地用 `js/data/dem.js` 的 DEM（雙線性內插，海拔公尺 ÷1000 ×誇張倍數）；每格也有 `h.elev`（公尺）可用來放棋子的高度。海＝0。
- 經緯度只在畫大陸、琉球等平面陸塊時用：`llToRC` / `rcToLL`（`js/core/map.js`）換成格子座標後再 `center()`，**不要**另外用原型的經緯度投影（原型的投影和遊戲格子對不齊）。
- 高度誇張倍數：預設 ×4，設定可選 ×1／×4／×8（存 localStorage `tsl-v3exag`）。

---

## 3. 點擊與游標（共用 2D 的判斷）

現在 `js/ui/input.js` 第 3～64 行的 `$('#map').addEventListener('click',async e=>{…})` 混合了「從 SVG 元素找出點到什麼」和「點到之後怎麼做」。

**步驟（只搬移、不改判斷）：**
1. 新增 `async function mapClickAt(pick)`，`pick={k, id, cn, fac, b, base, far}`（點到的格子 key、單位 id、大陸基地 id、雷達 id、盟國基地、機場標籤、外圍地名；沒有的填 `null`）。把原本處理器裡「找到元素之後」的程式原封不動搬進去，用 `pick.xxx` 取代 `e.target.closest(...)` 的結果。
2. 原本的 SVG 處理器改成：從 `e.target` 組出 `pick`（含 `seaHexAt` 反查海面），再 `await mapClickAt(pick)`。
3. 3D 的 `v3d_pick.js`：光線投射 → 打到棋子（mesh 的 `userData.id`）就填 `id` 與 `k=K(u.c,u.r)`；打到大陸基地標記填 `cn`；否則打到地面／海面就用 `v3HexAt` 填 `k`。然後呼叫同一個 `mapClickAt(pick)`。
4. 拖曳和點擊要分開：指標移動超過 6 px 就算拖曳，不觸發點擊（2D 的 `.mapwrap` 也是這樣，見 `app.js` 第 297 行附近）。
5. **驗收**：搬移後 2D 的基準值不變；`tools/test/run.js full` 的手把登陸流程仍通過。

游標移入（電腦版提示）：`input.js` 的 `mapHover` 依 `S.hover`／`S.hoverId` 顯示資訊。3D 在 `pointermove`（滑鼠，非觸控）時節流（每 80 ms 一次）做光線投射，設好 `S.hover`／`S.hoverId` 後呼叫 `renderInfo()`。

---

## 4. 分階段工作（每階段一到數個 PR，做完一個再開下一個）

### 階段 1：3D 地圖可以玩（3～4 個 PR）

**PR 1-1 骨架與地形**
- 切換按鈕、`setView3d(on)`：開啟時隱藏 `#tiltBox`、顯示 `#map3d`、動態載入 Three.js、建場景；關閉時反過來，並 `renderer.setAnimationLoop(null)` 停止繪製（不要每次切換都重建地形，建好的保留）。
- 記住選擇（localStorage `tsl-view`，`'2d'`／`'3d'`）；`ULTRA`（極簡畫質）開著時 3D 按鈕停用並說明「極簡畫質不支援 3D」。
- 地形：台澎 DEM 網格＋海面＋大陸／金門／琉球平面陸塊（`GEO_CN`／`GEO_KM`／`GEO_JP`，經 `llToRC`→`center()` 換算）。
- 格線：所有 `TER` 格的六角邊合成**一個** `LineSegments`，鏡頭距離近時才顯示（遠時隱藏，免得一片灰）。
- 鏡頭操作照原型（單指平移、雙指縮放＋旋轉、雙指上下傾斜；電腦左鍵平移、右鍵旋轉傾斜、滾輪縮放），加上：鏡頭目標限制在遊戲範圍內、`focus(k)` 讓鏡頭移到某格（之後回合開始、選取單位時用）。
- 驗收：切換 2D↔3D 十次無錯誤、無記憶體一直增加（`renderer.info.memory`）；2D 基準值不變。

**PR 1-2 棋子**
- 單位清單沿用 `mapUnitsSVG` 的條件：`S.units.filter(u=>!subHidden(u)&&!(u.ship&&atSea(u))&&!u.dropHide)` 再加 `GHOSTS`。**把這個條件抽成 `visUnits()` 放在 `js/ui/render_bases.js`，2D 和 3D 都呼叫它**（避免兩邊不一致）。
- 每個單位一個 `Group`：底座（陸軍方塊、艦艇船形、飛彈發射車小方塊等，依 `unitCat`／`TYPES`）＋雙方顏色（攻紅守藍，色碼沿用 `index.html` 的 CSS 變數值）＋上方一個 Sprite 標籤（兵種簡稱 `TYPES[u.type].s`＋剩餘戰力，沿用 2D 的顯示方式，通俗模式顯示 %）。標籤用 `sizeAttenuation:false` 固定螢幕大小。
- 增量更新：以 `u.id` 為 key 的 `Map`，每次 `render()` 只新增／刪除／移動有變的；位置用 `center()`＋疊放偏移（`stackPos(u)` 的偏移量換算成公里）。
- 已行動的單位變暗、選取中的單位加光圈並稍微抬高。
- 掛勾：在 `render()`（`js/ui/mobilecard.js` 第 69 行）的 `renderAll()` 之後加 `if(typeof v3On==='function'&&v3On())v3Sync();`；`v3Sync` 只更新動態層（棋子、標示），不重建地形。
- 驗收：開局與第 3 回合，3D 看到的單位數量與位置和 2D 一致（寫測試：比對 `visUnits()` 長度與 3D 棋子數）。

**PR 1-3 點擊、選取、移動、攻擊**
- 做第 3 節的 `mapClickAt` 抽取與 3D 光線投射。
- 標示（`v3d_marks.js`）：選了己方單位時，`reach(S.sel)` 的每一格畫半透明格面（同一個 `InstancedMesh`），`targets(S.sel)` 的每個目標畫紅色光圈；`S.mode==='strike'` 時畫可打擊目標（條件照 2D 的 `mapTargetsSVG`）。
- 驗收：用 Playwright 在 3D 模式完成「選單位 → 移動 → 攻擊 → 結束階段」，結果（戰報最後幾行、單位位置）與在 2D 用同樣操作相同。

**PR 1-4 收尾**
- 回合開始、電腦行動時鏡頭不要亂跳（2D 有 `focusOwnOnce`，3D 對應做 `focus`，只在玩家階段開始時一次）。
- 手機效能：`renderer.setPixelRatio(Math.min(2,devicePixelRatio))`；沒有東西在動時不重畫（鏡頭靜止且沒有動畫時暫停 `setAnimationLoop`，有輸入或 `v3Sync` 時再啟動）。
- 卡頓保護：沿用 `js/ui/jank.js` 的偵測，3D 下持續卡頓時提示「切回 2D」。
- WebGL 不支援或載入失敗：自動切回 2D 並 toast 說明。

### 階段 2：地圖上的標示（2～3 個 PR）
依 `renderMap()`（`js/ui/render_bases.js` 第 165 行）的順序逐項移植：射程圈（`rangeRingsSVG`／`atkRingsSVG`，3D 畫成地面上的圓環，半徑用公里）、雷達與設施（`facSVG`）、浪高與颱風（`wxMapSVG`）、未進場艦隊（`ghostFleetsSVG`）、基地標記與標籤、地圖標記、登陸提示、直升機半徑、雷區、補給站、佔領區顏色（`S.owner`）。每項先讀 2D 版本的條件，**條件照抄，只換畫法**。

### 階段 3：特效動畫（3～4 個 PR）
- `playFx(list)`（`js/ui/fxanim.js` 第 477 行）在 3D 模式時改呼叫 `v3PlayFx(list)`；17 種 `o.t` 逐一對應（飛彈拋物線、巡弋飛彈低空、空戰、艦載機往返、轟炸、海馬士、潛艦魚雷、命中閃光、文字浮標…）。
- 時間必須和 2D 相同（`fxDur`、`fxArrive`、`FXSPD`），因為回合流程會等動畫時間；不能讓 3D 動畫比 2D 長。
- 減少動態效果（`reduce()`）時兩邊都略過。

### 階段 4：其他（2～3 個 PR）
外圍戰區（沖繩、關島等示意區，`render_outer.js`）、影片模式（`js/media/video.js` 的播放畫面）、截圖（3D 用 `renderer.domElement.toDataURL`，需 `preserveDrawingBuffer` 或截圖當下重畫一次）、存檔不受影響的確認、`full` 測試。

---

## 5. 測試方法

- 每個 PR：`for f in js/*/*.js; do node --check $f; done`、`node tools/test/run.js quick`；改到 `input.js` 或 `render()` 的 PR 加跑 `medium`（基準值必須相同）。
- 3D 測試用 Playwright，Chromium 加 `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`（雲端沒有 GPU，用軟體繪圖，fps 只有 20～30，屬正常）。
- 在 `?debug=1` 提供 `window.__v3={on,hexAt,projectHex,units,pickAt}`：`projectHex(k)` 回傳某格在螢幕上的座標，測試就能用 `page.mouse.click` 精準點到格子或單位。
- 每個 PR 附手機尺寸（iPhone 13）與電腦尺寸的 3D 截圖給使用者看。
- 雙指旋轉、傾斜無法在雲端模擬，請使用者實機試。

---

## 6. Three.js 打包

- 修改 `tools/build_three.sh`：把 `cat "$HERE"/js/proto3d/*.js` 改成同時讀 `js/proto3d/*.js` 與 `js/view3d/*.js`，打包兩邊用到的所有類別（共用一份 `vendor/three.min.js`）。
- 程式裡一律用 `T.類別名` 取用（例如 `T.Mesh`），打包腳本靠這個找出用到的類別；新增類別後要重新執行 `bash tools/build_three.sh`（需要 npm 與網路，雲端環境可用）。
- 動態載入路徑：一般 script 裡的 `import()` 以該 script 檔案位置為基準，`js/view3d/v3d_core.js` 用 `import('../../vendor/three.min.js')`。

---

## 7. 每個 PR 的流程（照 `CLAUDE.md` 第二節）

1. `git fetch origin main` → `git checkout -B <分支> origin/main`。
2. 實作 → 測試 → `python3 tools/bump_version.py 2026-MM-DD.NN` → `js/core/changelog.js` 加一筆（白話說明玩家看得到的變化）。
3. 提交（繁體中文訊息＋署名行）→ 推送 → 開 PR，說明改了什麼、怎麼驗證、附截圖。**不要自己合併**，等使用者說「合併」。
4. 遇到本文件沒寫到、需要做設計決定的事（例如棋子造型、標示顏色），先問使用者，不要自己決定大方向；小細節照「與 2D 一致」原則處理。

---

## 8. 模型分工建議

- **Sonnet 可以做**：階段 1 的 PR 1-2、1-4，階段 2、3、4 全部（照本文件與 2D 現有程式移植）。
- **建議用 Opus**：PR 1-1（座標系、`v3HexAt` 正確性）與 PR 1-3（`mapClickAt` 抽取，動到 `input.js`，風險最高）；以及任何「點不到、對不齊、2D 基準值變了」的問題，Sonnet 修兩次沒修好就換 Opus。
