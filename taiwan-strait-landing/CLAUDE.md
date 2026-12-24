# 台海兵棋推演（taiwan-strait-landing）— 開發規則

瀏覽器兵棋遊戲：`index.html`（HTML＋CSS）＋ `js/*.js`（程式，依 `index.html` 內的順序載入；沒有建置步驟）。使用者以繁體中文溝通。
任何模型接手前請先讀完這份文件；數據來源與推估說明：`DATA.md` 是索引，內容依主題分在 `docs/data/`（`eras`、`taiwan`、`pla`、`missiles`、`air`、`ground`、`map`、`misc`）。查證或改某類數字時只讀對應的檔案；新增說明寫進對應主題，不要再堆在同一處。

## 一、設計原則（使用者明確要求，不可違反）

1. **一切數字依物理與數學，不憑空生成**。損失的單位不會復原；效果要有來源（公開資料、既有機制）。
   - 反例（已修掉）：戰機「升空」讓空軍 +1、反擊用憑空的 50%／25%／60%、「秘密請求補給」直接加飛彈。
2. **合理是最高原則；真實為先，遊戲平衡不重要**（使用者明確要求）。勝率高低不是目標，每個數字與規則都要說得通。平衡統計只用來回報結果，不是調整數字的理由；發現沒有依據、為了平衡或好玩而設的數字，要列出來給使用者決定。
   **不為了平衡亂調資料**。「以真實資料為準，就算難也不是從改資料數據下手。攻方想贏可以開之前的外掛（假設情境），開了要在結算報告裡說明。」
3. **隨機只留天氣（依季節）**。決策用固定公式；命中率用小數累計（`hitP`、`takeInt`、`ACC`），不要新增散落的 `Math.random()` 判定。
   - 遊戲邏輯的亂數吃戰局種子（`seedRng`）；**動畫用 `NR()`**（原生亂數），不要讓動畫消耗種子。
4. **百分比要有根據**；沒有根據就明講「推估」，或不顯示百分比。
5. **美日介入由戰況自動判定**（`interestEval`）：不再有外交選項、不再有「參戰擲骰 ±N」加減值（`fxMod` 已移除）。守方先動手／縱深打擊用 `S.mods.escal` 反映在評估。
6. **提示文字不要出現「報復」字眼**（`retal` 只是內部變數名）。
7. **文字風格一致**：攻方／守方、白話、單行按鈕（括號內小字，由 `small.pn` 自動處理）。不要在 UI 寫「沙盒」，一律稱「假設情境」。
8. **成本意識**：使用者在意 token 用量；小改動不要大範圍重寫，不要重複探索。

## 〇、模型分工（依工作選模型）

模型只能由使用者用 `/model` 切換，工作中途不能自行切換。使用者要求切換時，依下列分工提醒，並在適當時機建議切換。

- **可用 Haiku（快速、便宜）**：改名、移動或刪除檔案；列 PR、查狀態；單純合併已確認無衝突的 PR；依既定模板改純文字（例如 CHANGELOG 條目、翻譯 TSV 的新增行）。
- **應用較強模型**：合併衝突處理（更新日誌、版本號、`extras.tsv` 的保留與補回要逐條判斷）；改遊戲邏輯或規則；讀測試結果並做判斷；平衡相關的判斷；修改本文件。
- **不確定時**：先用較強模型做，不要用 Haiku 冒險。改錯規則比多花一點成本更難修。

## 二、工作流程（每次改動）

0. **先說明、提問，等使用者確認才動手**（使用者明確要求）：任何修改程式、文件、設定或 git／PR 的動作之前，先說明準備做什麼、改哪些地方、可能的影響與不確定之處，並提問；使用者確認後才行動。只回答問題、查資料、讀程式碼等不改任何東西的工作可以直接做。使用者說「合併」時照第 4 點處理。
   - **例外（使用者 2026-11-12 指示「一切講求真實，以後不用特別再問」）**：已經確定要做的項目裡，數字或做法的選擇一律採最符合真實的方案，直接做，不再逐項詢問；沒有來源的數字照樣標★推估，並在 PR 與回報中列出。要不要做一個新項目、合併 PR，仍要使用者決定。
1. 先 `git fetch origin main`，再從**最新** `origin/main` 開新分支（`git checkout -B <branch> origin/main`）。
   - 本機的 `origin/main` 可能過期；過期會讓你在舊基準上改、推出衝突標記。
2. 實作 → 用 Playwright 實測（見第四節）→ 語法檢查。
3. 版本與資料：
   - `python3 tools/bump_version.py <版本>`，格式 `2026-11-10.NN`（NN 遞增）。會同時改 `js/version.js` 與 `index.html` 裡每個 js 檔的 `?v=` 快取參數。
   - `CHANGELOG`（在 `js/core/changelog.js`）：加在 `const CHANGELOG=[` 之後第一筆（最新在最上面）。一版一行；只留最近 15 版，`bump_version.py` 會自動把更早的搬到 `js/core/changelog_old.js`（看「全部」時才載入，開頁不載入）。
   - **翻譯不用每次改**（使用者 2026-11-14 指示）：平常改動不補 `extras.tsv`、不重建字典；累積一陣子後，使用者要求時再一次補英文（`extras.tsv`）並執行 `python3 tools/i18n/build_dict.py`（需要 `pip install opencc-python-reimplemented`）。
4. 提交、推送、用 GitHub MCP 開 PR。**不要擅自合併**。
   - 使用者說「合併」＝合併所有未合併的 PR（squash）；「合併N」＝只合併第 N 號。
   - 不要更新 Artifact。
5. 疊在未合併 PR 上的新 PR，要等前一個合併後，把 `origin/main` 併進來再合。衝突處理：`git merge -X ours origin/main`，再檢查是否漏掉 CHANGELOG 條目、重新 bump 版本、重建字典。
6. 需要使用者決定的事，用 AskUserQuestion（選項最多 4 個），不要憑空替他決定重大設計。

## 三、程式結構速查

- **檔案配置**（2026-11-14.39 起由單一 `index.html` 拆開；只改相關的檔案，不要整批讀）：
  - `index.html`：HTML 與 CSS（CSS 留在頁內：規則裡有 `fill:url(#gu-atk)` 這類指向頁內 SVG 漸層的寫法，匯出截圖也會讀 `document.styleSheets`，搬到外部檔在部分瀏覽器與 `file://` 下有風險）。
  - `js/i18n/dict.js`：翻譯字典，`build_dict.py` 產生，**不要手改、不要讀**（單行約 680 KB）。`js/i18n.js`：語言切換；`js/ui/btnfix.js`：按鈕括號小字；`js/ui/gamepad.js`：手把。
  - **`js/` 子資料夾分類**（2026-11-18.12）：`core/`（地圖、狀態、更新日誌、啟動）、`rules/`（規則、補給、戰區、空戰、飛彈、海戰、縱深打擊、決策、回合、電腦）、`ui/`（地圖與動畫、狀態列、輸入、手把、登陸提示）、`media/`（戰後報告、影片、統計、單位說明）、`i18n/`（字典、語言切換）、`missions/`（關卡挑戰，見下）、`data/`（地理資料，由 `tools/geo/` 產生）。`js/version.js` 留在 `js/` 根目錄：舊版（單檔時期）頁面的更新檢查固定抓這個路徑。載入順序仍以 `index.html` 為準，下面列的檔名省略子資料夾。大檔已拆開（內容不變，依序載入）：`render`→`render_outer`→`render_bases`；`sealift`→`rules`→`killchain`→`verdict`；`fx`→`ammo`→`mobilecard`；`weather`→`truce`→`allies`→`turn`。**拆檔注意**：同一個檔案裡的 `function` 會提升，所以原本在檔案頂層就呼叫後面才定義的函式還能用；拆到不同檔案後就不行，頂層（載入當下）只能用前面檔案已宣告的東西。
  - 遊戲程式（依載入順序）：`map`（格子、地形、地點、亂數）→ `state`（狀態、台灣海軍）→ `rules`（規則、海運、殺傷鏈）→ `supply`（補給線）→ `ending`（結局、評分、難度、戰績）→ `theater`（事件節點、力量池、基地、美軍立場、雷達、海戰）→ `airwar`（空軍架數、飛彈與攔截、火力點數、空優）→ `carrier`（艦載機、航艦艦隊、護航艦、齊射）→ `strike`（縱深打擊）→ `decisions`（守方決策、重新開始）→ `report`（戰區圖、代價、戰後報告、快訊）→ `turn`（回合流程、天候、港口破壞、停戰、盟軍棋子）→ `ai` → `render`（地圖）→ `fxanim`（動畫）→ `fx`（狀態列、資訊卡、除錯鉤子、手機浮動卡片）→ `video`（影片、匯出、語音、事件卡）→ `stats` → `input` → `unitinfo`（單位說明、戰局碼）→ `version` → `changelog` → `app`（安裝、設定、精靈、縮放、更新檢查、啟動）。
  - **關卡挑戰**（2026-11-14.84 起）：`js/missions/common.js`（框架與共用小工具 `misList`／`misDiff`）＋`js/missions/<id>.js`（各關，用 `MISSION_DEFS[id]` 註冊；每關說明放 `docs/missions/<id>.md`），網址加 `?mission=<id>` 才啟用，沒有參數時完全不動作。戰鬥規則全部共用主遊戲；核心只有三個掛勾點：`beginPhase`（`MISSION.phase`）、`render`（`MISSION.tick`）、`endGame`（`MISSION.onEnd`），以及 `saveSetup` 在關卡中不存設定。選用 `D.skip` 讓玩家快轉到任務重點（`missionFF`，電腦代打、關動畫、不重畫）；成功或失敗都可開「完整戰報」（`missionFullReport`）。關卡不可為了難度改武器數字，只能用開局情境調整；非史實的結局標「假設情境」。
  - 這些檔案是**一般 script（不是 module）、共用同一個全域作用域**：頂層的 `const`／`let`／`function` 彼此看得到，所以頂層名稱不能重複，也不要和瀏覽器內建的全域名稱（`top`、`name`、`status`…）相同。函式可以跨檔互相呼叫；但**載入當下就執行的頂層程式**只能用到前面檔案已宣告的東西，所以新增檔案或調整順序後要重新載入確認沒有錯誤。每個檔案第一行是 `'use strict';`。
  - 新增 js 檔：在 `index.html` 依順序加 `<script src="js/名稱.js?v=版本"></script>`（`bump_version.py` 會檢查每個 js 檔都有 `?v=`）。
  - `index.html` 裡有一行含 `const VERSION='…'` 的註解，是給還停在單檔版的玩家端更新檢查用的，不要刪。
- 全域狀態 `S`；單位、棋子顏色分三類（`unitCat`）；事件節點 `EVENTS`（守方決策用 `defend:true`，戰前三項用 `setup:` 對應設定頁欄位）。
- 設定精靈：`SETUP_PAGES`（欄位 `{sel,q,when,grp,opts:{值:[標籤,說明]}}`）。新增設定項要同步四處：隱藏的 `<select id=opt…>`、change 監聽清單、`CFG_IDS`、`DEFAULT_CFG`。
- 先由電腦推演（`optPre`，`startGame` 設 `S.preAI／S.preCtrl`，`beginPhase('atk')` 的 `preHandOver` 交還操作權）：推演期間 `S.simAuto=true`，事件、快訊自動處理；判定回合選項 6／8／10／12／16／24。
- 確定性：`hitP(p,key)`、`takeInt`、`ACC`；天候 `nextWave/rollWeather`；戰局碼 `seedCode/parseSeedCode/initSeed`。
- 補給與運輸：`unloadCap`、`resolveSupply`、`convoyTurn`、`liftTurn`、`supplyAttrition`；運輸船是真實棋子，可被攻擊。
- 打擊大陸：`strikeCN`（人工與電腦共用同一個飛彈存量與命中公式）、`aiPickCN`。台灣方用 `lrSpend`：300 km 內優先用陸軍戰術飛彈（`rocAtc`，佔用海馬士一次齊射），其餘用雄二E（`rocMsl`）。
- 反艦庫存：`rocAS`＝雄二、`rocAS3`＝雄三（點，每點約 100 枚）；一律用 `ssmStock`／`ssmDraw`／`asMix`／`asAdd`（`pAdd('rocAS',n)` 會分攤），不要直接改 `S.pools.rocAS`。面板（`defLedgerBars`）換算成枚顯示。
- 海馬士：`HMR_ERA`（各年代發射車、棋子數、ATACMS 枚數、GMLRS 莢艙數）、`hmrSpread`（車數平均分配）、`HMR_PKG`（一次齊射最多 4 輛）。
- 潛艦（海鯤）：`subTargets/fireSub/subHidden`；在海上隱蔽、回港時才看得到、可被打。
- 地圖尺度：**每格約 10 km**（2026-11-14.46 起；`js/core/map.js` 開頭的 `KM_HEX`，`FG＝40÷KM_HEX` 是舊粗格的細分倍數）。**射程、移動、距離一律用公里寫，再用 `kmH(km)` 換成格數**（例如 `rd(a,b)<=kmH(80)`、`mv:kmH(80)`），不要寫裸的格數；像素距離用 `HPX`。地面「相鄰」＝`ADJ_KM`（20 km，`ring2`／`enemyAdj`：攻擊距離、支援）；控制區＝`ZOC_KM`（10 km，`inZOC`：敵軍進入相鄰格要停下）。
  - 台灣與澎湖地形：Natural Earth 海岸線（`js/data/geo.js`）＋SRTM 海拔網格（`js/data/dem.js`，每格 `h.elev`；平均 ≥1,000 m 為山地）；兩個檔都由 `tools/geo/` 的腳本產生，不要手改、不要整檔讀。都市範圍：Natural Earth 都市區（`js/data/urban.js`，`tools/geo/build_urban.py` 產生）；每格 `h.urb`＝都市區占比，`h.town`＝城鎮（防禦 +1；打擊命中與定位的掩蔽為城市的一半，用 `terrCover(h)`；平民代價 0.2；細節見 `docs/data/map.md`），城市格數依人口換算（`js/core/map.js` 的 `METRO`）。畫面配色依 `h.elev` 每 500 m 一層。
  - 畫面：圖示、字級用 `SC`（＝R/16）縮放；地圖縮放 <160% 時 `#map.zlo`（只留勝負要點地名、棋子縮成一格 `US_SMALL`）。大陸沿岸、金門、琉球也用 Natural Earth（`GEO_CN`／`GEO_KM`／`GEO_JP`，共用 `gCover`）；馬祖沒有資料，依座標放小島格。
  - 仍以「一格」為單位、改尺度時要再檢查的：`nbrs` 一格內的鄰接（佔領擴張 `claim`、接觸判定 `gContact`、登陸）、`landDist` 步數成本、`ZONES` 等地點清單（目前都由經緯度換算，會自動跟著格子）。
  - 地圖 SVG（2026-11-18.14）：海面不是每格一個 polygon，而是同色的海格合併成一個 `path.tl-sea[data-sea]`，浪紋分 9 組各一個 path。點選／游標移入海面時用 `seaHexAt()` 由座標反查格子（`input.js` 的 `mapHover` 另外聽 `mousemove`）；手把要取得某格的元素用 `hexEl(k)`（海格回傳透明探針）。**不要再寫 `#map polygon[data-k=…]` 去找海格**，會找不到。
  - **極簡畫質 `ULTRA`**（2026-11-18.36；`state.js` 的 `setQual`、localStorage `tsl-qual`、網址 `?ultra=1／0`）：靜態地形依分類合併成平面色塊 path（`path.tl-ul`，近岸的帶 `data-sea="2"`，點選用 `seaHexAt` 反查，陸地也回傳），不畫 3D 側面／陰影／山峰／建築／海浪，`elev()` 恆為 0；節點約 30,500 → 2,900。設定的「地圖畫質」與卡頓提醒的「極簡畫質」按鈕都呼叫 `setQual`。改地形繪製時，`buildStatic`／`buildFar` 兩條路徑（一般／ULTRA）都要顧到。
  - `terList(key,fn)`（`map.js`）：地形是載入後就不變的，「符合條件的格子清單」第一次用到時算一次、之後重用；**條件只能看地形，不能看 S 的狀態**（例：`terList('twCoast',…)`）。每次重畫都會執行的程式不要寫 `Object.values(TER).filter(…)`。
  - 效能：10 km 約 9,000 格，一整場電腦推演桌機約 5 秒。熱點已改寫（`unitsAt`／`unitAt` 比對數字座標、`inZOC`／`enemyAdj` 直接掃單位、`twControl` 快取）；新程式不要在迴圈裡掃整個 `TER` 或每格呼叫 `unitsAt`。
- **存檔**（2026-11-18.66；`js/core/save.js`，說明 `docs/save.md`）：輪到人類操作的階段開始時自動存檔（`beginPhase` 結尾 `saveAuto()`）＋ 3 個手動存檔位，放 localStorage（`tsl-save-auto／1／2／3`）。存的是 S（排除畫面暫存 `SAVE_SKIP`）＋ 亂數位置 `RNGA` ＋ `ACC` ＋ `LOGN` ＋ 設定選項。**S 裡不可放地形格物件（`TER[k]`），只放格子代號**：格子有 `n2` 鄰格快取，會形成循環參照、存檔失敗；同理 `ring2(h)` 只能傳格子，單位先 `hexOf(u)`（2026-12-22 修過）。**新增會跨階段保留的全域變數（`let`）時，要一併存進去**，否則讀檔後結果會和不中斷不同；測試「存檔」會比對。`SAVE_VER` 只在 S 結構不相容時才加 1。
- **手勢縮放**（2026-12-05.05；`js/core/app.js` `zoomLive/liveEnd/liveAnchor`）：雙指、Ctrl＋滾輪、＋／－鈕進行中只對 `#map` 套 CSS `translate+scale`（`will-change`、`.mapwrap` 暫設 `overflow:hidden`），不改寬度、不重排；停手 150 ms（或放開手指）才 `setZoom` 一次提交並把錨點內容位置（占全圖比例）對回視窗內原處。`setZoom` 開頭會 `liveCancel()`，其他呼叫者（視窗大小、全螢幕、回到台灣）照舊直接提交。
- **3D 階段 2-3（2026-12-05.09）**：`v3d_over.js` 的 `V3O_SEL` 加入 `.mport .btag .fxt .ltg`（2D 在節點上標 `data-hk`＝所在格；刻意不用 `data-k`，免得改變 2D 點擊）；`.btag`／`.fac` 帶 `d.pick`，`v3d_pick.js` `v3OverAt` 依看板螢幕矩形回傳 `{base}`／`{fac}` 交給 `mapClickAt`（下移動命令時 `#map.mvsel` 基地標籤不能點、半透明由 `v3OFrame` 套用）；直升機範圍圈在 `heloRingSVG` 補進 `RR3`。外圍戰區基地（`.mcg/.mbg`）留給階段 4。被地形擋住的看板／棋子由 `v3Occ` 視線取樣決定（透明／不可點）。
- **被包圍斷補**（2026-12-05.11，使用者指定「把空降孤立推廣到所有地面部隊」；`js/rules/supply.js` `isEncircled/encircleTurn`，`turn.js` 每個階段開始前呼叫）：從單位出發沿己方占的格連成一群（上限 40 格，超過視為有縱深），外圍鄰格都被敵軍占住或在敵軍 ZOC 內就算被包圍；攻方靠海＝有出口，守方沒有。`u.encl` 連續計數：第 1 次只警告、第 2 次起每階段 −1 步（`damage(u,1,'被包圍斷補')`）；空降部隊不適用（沿用 `abnIsolation`）。電腦對電腦 5 場固定亂數推演沒有出現過包圍事件，結果與關閉時相同——這條規則主要影響玩家主動設局。
- **共軍潛艦淺水限制**（2026-12-05.12，使用者指定「水深不到 20 m 的近岸不會有敵方潛艦」；`js/rules/psub.js` `psubShallow`）：地圖沒有水深資料，用「海格緊鄰陸地（含港口格）」近似（約 253 格／7,812 海格）；`seaReach`（rules.js）、`subEvade`（asw.js）、`psubSpawn` 都避開，只有緊鄰大陸港口的航道例外（回母港）。台灣與盟軍潛艦不受限。若之後有真實水深資料（GEBCO 等；此環境連不到），改這個函式即可。
- **3D 地面設施貼圖與標籤連線**（2026-12-05.14）：`js/view3d/v3d_site.js` 把 2D `tileDetail0`（機場跑道、港口碼頭、城市／城鎮房屋）用 `v3OTexFor` 轉成貼圖，貼成平面（世界座標，隨距離縮放，被山擋住）；`v3d_over.js` `v3OLines` 畫 `.btl`（基地標籤連機場的細線，2D 節點帶 `data-a`＝機場、`data-hk`＝標籤所在格；縮小時隱藏）。地名文字（2D `.lbl`）3D 尚未畫。河流與湖泊見 `v3d_river.js`（2026-12-13）。
- **雷達站 2 點耐久**（2026-12-05.17）：`S.facHit[id]`（命中次數）、`S.facT[id]`（最近命中／搶修判定回合）；`facDmg(id)`＝命中 1 次（仍運作，倍率減半：`leshanPk()`、`dongyinK()`）；第 2 次命中寫 `S.facDown`（`facUp` 為 false，沿用原效果）；`facRepair()`（turn.js 攻方階段開始）受損每 2 回合 50% 搶修，失效不修。圖示：受損橘色＋半條斜線、失效灰色＋整條紅斜線。
- **3D 城市與城鎮建築**（2026-12-05.18）：`v3d_site.js` 的 `V3UR`；`v3URBuild()` 以格子座標為種子（`v3URRng`）產生 InstancedMesh 方塊（城市 10～16 棟、城鎮 3～5 棟，高度與位置固定）＋市區底色（`pcity`／`ptown`，共用徑向漸層貼圖）；機場、港口仍是 `tileDetail0` 貼圖。打包版 three 沒有 Quaternion／Euler（只打包用到的類別），旋轉用 `Matrix4.makeRotationY/X`。`v3SFrame()`（v3d_core 影格內呼叫）依格子畫面寬 `1.7*R*V3U.ppu`：<26px 不畫建築、<14px 不畫城鎮底色。
- **3D 外圍陸地**（2026-12-05.19，階段 4-1）：`js/view3d/v3d_outer.js`——`v3BuildOuter()` 用 2D 共用的真實輪廓資料（`OUTER_LAND` 大陸、`ISL_POLY` 呂宋北部／九州示意、`ISL_CAP` 島鏈膠囊；兩端都在遊戲格內的膠囊略過，由 `GEO_JP` 負責）擠出低平陸塊（比遊戲格內的真實陸塊低 .04 km，重疊以真實輪廓為準）；`v3FlatLand` 對遊戲格外的位置查 `OFINE`（2D 外圍細格）決定高度＝`V3T.base`；`v3CamBox()`（遊戲格∪OFINE）取代 `v3Bounds()` 做鏡頭範圍。外圍海床沒有淺水漸層（仍是深水色）。階段 4-2 要做外圍標記（`.mcg`／`.mbg`／`FAR` 地點，位置在 2D 同一座標系，描述器直接用 `wx,wz`）。
- **3D 外圍標記**（2026-12-05.20，階段 4-2）：`.mcg`（大陸基地，pick `{cn}`）與 `.mbg`（美日基地，pick `{b}`）加進 `V3O_SEL`，`v3ODesc` 用 `basePx()` 的 2D 座標 ×`V3K` 當 `wx,wz`（strip、s:1）；外圍靜態文字（`#gX g.far` 的 `far-lbl`／`far-tag`／`big`／城市點）由 `v3d_outer.js` 的 `v3OutSync()` 轉成看板 `V3OL`（座標×`KS`×`V3K`、縮放 `KS`；有 `FARINFO` 的地名可點 pick `{far}`；隸屬與城市小字 `zlo` 時隱藏）；`v3OverAt` 同時查 `V3O.items` 與 `V3OL.items`；點外圍有名稱的細格走 `v3FarAt`（`v3FarKeys`＝最近非海格，同 2D clickOf）。外圍艦隊棋子（`#gE`）不處理（3D 由未進場艦隊 `ghostFleetUnits` 負責）。
- **手把控制 3D 地圖**（2026-12-06.01）：`gamepad.js` 的 `v3m`（`v3On()&&V3.cv`）時：右搖桿 `v3Pan(-dx,-dy)`＋`v3PlaceCam()`、R2／L2 `V3.view.dist*=exp(∓100*.0012)`（140 ms 一次）、游標在 `#map3d` 上每格呼叫 `v3Hover`、✕ 直接 `v3Click(x,y)`（3D 畫布只認 pointerdown／up，不認合成的 click）；2D 路徑不變。
- **3D 影片模式**（2026-12-06.03，階段 4-3）：影片回放（`vShow` 把 `S=f.S` 後 `renderAll`／`renderMap`）在 3D 下本來就能播；補 `.vfocus`（有變動格的黃色橢圓，2D 脈動動畫）：render_bases 加 `data-hk`、`V3O_SEL` 加 `.vfocus`、`v3ODesc` 的 `pulse:true`，`v3OFrame` 以 sin 調透明度並持續 `v3Wake()`（`prefers-reduced-motion` 時不閃）。`snapFrame` 另存 `facDown`／`facHit`（淺拷貝 S 會共用物件，倒回去看會顯示最終狀態）。影片的 2D 縮放 `fitVideoZoom` 在 3D 無作用（鏡頭維持原位）。截圖匯出（2D SVG→PNG）不做 3D 版（使用者決定）。
- **手把確認面板**（2026-12-06.04）：`#cnPend`／`#afPend` 每次 render 都重建 innerHTML，所以 gamepad.js 用 `pendPick`（'Go'／'No'）記住選擇、每幀把游標吸回；`pendFree`＝搖桿上下推過，面板收起前不再自動吸回；十字鍵／搖桿左右由 `pendMove` 切換，其餘導覽邏輯不動。
- **澎湖階段性小目標**（2026-12-06.23，js/rules/penghu.js）：`phHeld()`＝馬公由攻方控制且澎湖沒有守方地面單位；每個階段開始 `penghuEval()`（beginPhase，`truceEval` 之後）第一次成立時記 `S.stats.penghuT`、守方韌性 `S.mods.resBonus −1`、`bigNews`；人類攻方跳 `askTruce` 決策（繼續／宣布達成目標→`applyTruce`）。`phLimited()`（澎湖仍在攻方手上）時，本島條件 0 項的結算（`verdict(0)`、`truceVerdict` 的 declare／一般停火 n=0）標題為「有限戰果：奪取澎湖」（`PH_LTD`，仍是守方勝）；`strategicTag` 加註。勝負頁 `renderVC` 有獨立一欄，不計入三項條件。
- **航行目的地**（2026-12-06.22，js/rules/dest.js）：人類攻方的旅 `u.dest`（目的地格 key）＋`u.dhp`（旅＋船戰力）；資訊卡 `#btnDest／#btnDestAll／#btnDestNo`，`S.mode='dest'`（`S.destAll`）點地圖由 `destPick` 設定；每個攻方階段開始（`atkPhaseStart` 最後）`destRun()` 對每個有目的地的旅 `destStep`：已在登陸範圍→停下並選取（不自動登陸）、可直接到達→到達、否則走到離目的地最近的海格；戰力下降＝遇襲停下、前進不了取消、沒船等待。`humanMove` 會取消目的地。2D 以 `destSVG` 畫虛線與旗；3D 目前只有資訊卡文字。
- **3D 棋子陸海位置修正**（2026-12-06.21）：`v3UXZ(u)`（v3d_units.js，`v3UPos` 也用）算棋子的 3D 位置：陸地單位若格子中心是海，就在格內（距中心 ≤0.9 格半徑）找最近、周圍 5 點都是陸地的位置；船艦、潛艦與海上單位反過來找水面；依格子＋陸海＋疊放偏移快取（`V3SNAP`，地形載入後才快取）。3D 測試的位置比對也用 `v3UXZ`。
- **艦射對地巡弋飛彈手動**（2026-12-06.19）：人類攻方（`lamManual()`）時，護航艦的 `mag.lam` 不再由 `computeFire` 自動換成火力點；艦艇資訊卡 `#btnLam` 設 `S.mode='strike'`＋`S.lamOn`，點目標開 `S.atkPend={…,lam:true}`；`atkInfo/atkFire` 用 `lamWrap` 暫時把 `S.fire/S.fpk` 換成可發射艦數（一艘一包），沿用同一套攔截與命中；發射後 `lamSpend` 扣彈、`e.lamT=S.turn`（每艘每回合一次）。電腦攻方與電腦代打不變；美軍戰斧原本就有手動（`allyHuman`＋`S.mode='tom'`）。
- **難易度預測模型**（開發用，tools/diff_model.js；資料 tools/data/diff_sweep.json，抽樣 tools/diff_sweep.js）：用 142 組設定的模擬資料擬合「攻方平均分差」線性模型（留一法誤差約 ±13 分）：`fit`／`predict '<JSON>'`／`suggest <目標分差>`。只預測分差、不預測勝率（勝負是三項條件的門檻判定）；資料含美日 none／interest／intel／full（142 組）；未出現的選項會警告「沒算進去」；規則改動後要用 diff_sweep.js 重抽樣再 fit。
- **假設「灘頭補給不限」**（2026-12-07.07）：`optWiSup`（假設頁攻方組）→ strike.js `applyWhatIf` 設 `S.mods.noAttr`，`supplyAttrition()`（supply.js）見旗標就把 `supDef` 歸零並返回；只關補給不足的損耗與崩潰。「加速造艦」本來就加兩棲艦群 +2、滾裝船團 +2（運力有限地增加）；「運力無限」是把運力設 99 的舊外掛。難易度最右檔含此假設（`DIFF_KEYS` 含 optWiSup）。
- **分享戰局連結**（2026-12-07.05，js/core/share.js；save.js 拆出 `saveObj()`／`saveApply(o)`）：`shareEncode()` 把 `saveObj()` 去掉 turnStart、戰報留 12 筆、owner 打包成字串（`shareOwnerPack`／`shareOwnerExpand`）後 gzip＋base64url，連結＝網址 `#tsl=`＋碼（第 1 回合約 10 KB、第 5 回合約 18 KB）；開頁時 `window load` 偵測 `#tsl=` → `shareOpen` → `shareOffer`（選操作攻方／守方／雙方；只能選現在輪到的一方或雙方，因為 AI 無法從階段中途接手）。設定頁存檔區下方有「複製分享連結」與貼上載入。接力式（各自繼續，無即時同步）；即時對打見下一條（`js/core/net.js`）。
- **難易度滑桿**（2026-12-07.03，js/core/diff.js）：設定第 2 頁（`SETUP_PAGES.splice(1,0,…note:diffNote)`）；`DIFF` 9 檔＝`DIFF_KEYS`（年代、optFx、optBuild、六個 optWi*）的組合，依 tools/diff_model.js 預測的攻方分差由低到高排（不標勝率：樣本少、結果多為壓線的固定值），改規則後可用 `diff_model.js predict` 檢查順序是否仍合理。放開滑桿（change）才套用；目前選項不符任何一檔就顯示「自訂」。第 9 檔＝2028／interest／運力無限＋加速造艦＋海象良好（攻方 6 場全勝，但結果重複、僅參考）。拉滑桿覆蓋手動設定前會 confirm；自訂時列出與最近一檔的差異（`diffNearest`）；`diffHint` 掛在含年代／參戰／集結／假設欄位的各頁 note。
- **無人機與無人艇**（2026-12-07.02，js/rules/uav.js）：`UAV_ERA`（依年份 a＝無人機千架、s＝無人艇十艘、gj＝攻 11 等級）；`UAV_POOL(era)` 併入 `previewEra` 的 `S.p0`，庫存 `rocUav`／`rocUsv`；`uavStrike()` 在 `navalPhase` 守方階段執行（近岸 50 km 內的攻方艦艇／登陸部隊，每階段用庫存 2%，成效受 plaAD、`S.airCtl` 影響）；`plaAirAll` 乘 `1+.04*uavGj()`。數值為推估，調過一次平衡（2028／none 仍是勝負接近的年份）。
- **陸戰旅放無人艇**（2026-12-15.04；uav.js `uavMarine`、`UAV.marQ`）：每個活著、在陸上的守方 `mar` 旅，每階段用 `takeInt(poolMax('rocUsv')*marQ)` 批（0.7%，累積小數）對 50 km 內海上敵艦放無人艇，命中率沿用 `usvP`，同樣占用艦隊防空（`uavSoak`）；澎湖、金門的陸戰旅也算。
- **新輕型巡防艦三型**（2026-12-07.01，js/core/state.js）：`lf` 防空型原型（2027 起 1 艘）、`ls` 反潛型（原型 1＋後續）、`lw` 雙船體防空型（後續，海劍二 48、雄風 16）；後續艘數由 `LFN(y,a)` 依年份算（2030:2、2032:4、2034:5 每型），168 取多的一半、124 取少的一半；反潛直升機能力 `HELO_FL.ls=2`（拖曳聲納折算，推估）。
- **3D 低角度遠景**（2026-12-06.24）：`v3UFar(g)`（v3d_units.js）依「鏡頭到棋子距離 ÷ 鏡頭到畫面中心距離」算縮放 s（近≤1.15、遠≥.4）與霞光 h；`v3UFrame` 套到兩層立牌 scale，`v3UVis` 降不透明度並用 `v3UBias`（SpriteMaterial.onBeforeCompile 加 uBias＝LOD 偏移）模糊。`V3U.far=false` 可關閉。不做地球曲率。
- **3D 單位移動滑動**（2026-12-06.17）：`v3SyncUnits` 偵測棋子目標位置改變，且 `ANIM.act`（2D 滑動動畫的 t0/dur，含開火等待）有該單位時，設 `userData.slide` 從目前看到的位置滑向新位置（`v3USlideAt`，每幀由 `v3UFrame→v3USlides` 推進並保持繪製迴圈運作）；超過 20 格（空降、新生成）或減少動態時直接到位。
- **守方電腦空射限額與協同打擊**（2026-12-06.16）：`afAuto` 對海上目標，空射反艦飛彈（`rocAAsh`／`rocHf2A`）每階段限額＝庫存的約 8%（至少 1 批，`afAsmRoom/afAsmUse`，`S.afAsmQ`）；庫存過半用掉後只打高價值船；射程內有岸置飛彈（`m.shots>0`）就呼叫 `coordStrike(k,t,1,co)` 同一波齊射。彈藥面板（ammo.js）加「岸置反艦飛彈發射能力」說明：瓶頸是發射車與射程，不是庫存。
- **縱深打擊多波齊發**（2026-12-06.05）：`S.cnPend={id|u,n,wp}`；`cnWith(nw,pref,f)` 暫設全域 `CNSALVO`（波數）與 `CNPREF`（'auto'|'msl'|'atc'），`cnHitP(tg,nw)`／`lrWpn` 都讀它們，AI 與其他呼叫端預設 1 波自動。`cnIntercept` 接戰量＝`cnAdCap()`（剩餘防空 plaAD×`ROCLR.adK`1.5 次接戰，扣本階段已用 `S.cnAD`；每枚吃 eng 層＝eng 次）÷eng＝能接戰枚數，超過的不受攔截（飽和）；`cnAdUse` 每次打擊後累計、`CNCAP` 讓齊射的每一波用同一個凍結值（2026-12-06.06）；1 波（4 枚）結果與舊版完全相同。`cnMaxWaves(tg,pref)` 算最多幾波；確認鈕迴圈呼叫 `strikeCN／strikeStage` nw 次（每波各自扣 `S.dfire`、飛彈、報復），目標已癱瘓後的命中記為浪費。面板多一列 `.cpb.cpx`（`#cnPendDn/Up/Wp`），手把 `pendRow` 上下換列、`pendMove` 同列左右。
- **共軍火力打擊確認面板**（2026-12-06.08，`js/rules/atkpend.js`）：點守方單位／機場 → `S.atkPend={u|af,n,wp}` → `atkPendSync()`（`#atkPend`，沿用 `#cnPend` 的 CSS／手把邏輯）；`atkInfo` 用 `adSnap`（快照→試算→還原）預覽，不動實際防空與庫存；`atkFire` 依序呼叫 `strike(t,wp)`／`strikeAirfield(k,wp)`（`fireTake` 新增 `wp` 指定火力、`dry` 試算參數）；`ATKPREF` 記住上次包數與火力。電腦攻方仍直接呼叫 `strike(t)`。階段 2 才接設施（`strikeFac`）與美日基地（`strikeBase`）。
- **特效隨縮放變小**（2026-12-05.15）：2D `FXK()`（fxanim.js，`US/US_BIG`，>500% 維持舊的 5/ZOOM；3D 時為 1）併入 `FXS()`；3D `v3FxK()`＝`V3U.m/V3U.px`（下限 .15）併入 `v3FxPx/v3FxWpp` 與戰機圖示 `u`，使 sprite 與棋子同比例縮小（編隊間距仍是世界座標）。飄字（2D `fxText`、3D `v3FxText`）字畫面上 <5px 不畫、5～9px 淡出（3D 每幀重算 `s.visible`）。
- **傾斜視角**（2026-11-18.67；`js/ui/tilt.js`）：`#tiltBox`（包住 `#map` 的 div）用 inline `scaleY(cos 視角)` 壓縮，高度同步縮短；localStorage `tsl-tilt`，ULTRA 固定平面。**不能改成 3D（perspective／rotateX）**：Chrome 對 3D 變形下的 SVG 不做內部點擊判定（實測點不到單位與海面），而 2D 縮放下 `getScreenCTM`／`seaHexAt` 照常。改地圖外層結構時別移掉 `#tiltBox`。
- **機場設施損傷**（2026-12-15.03；`js/rules/theater.js`、`js/ui/render.js`、`js/view3d/v3d_site.js`）：`AF_FAC`（塔台 tw、油料庫 fu、機庫 hg、航廈 tm：修復階段數與起降倍率，★推估）、`S.afFac[k][id]`＝還要修幾個自己的階段；`afOps(k)`（跑道比例×設施倍率，不分守攻）、`afCap`（守方可用，被占領為 0）；`afHitFac(k,hard)` 命中機場時另打壞 1 項（巡弋 60%／其他 30%）。`repairAirfields(side)` 各方在自己階段修自己控制的機場（跑道每階段 1 條），損傷跟著機場換手。攻方佔領機場的空運（`atkAF`）要 `afOps≥.5` 且航廈完好；守方空襲佔領機場上的單位（`afStrike` 島上目標）也有機率炸壞跑道／設施。圖：`afLay(k,x,y)` 是跑道、停機坪、建築的共用版面（2D `airfieldArt`、殘骸 `afRuins`、3D `v3SAfBld` 都用它）；3D 機場貼圖不含建築（`airfieldArt(...,true)`），建築是方塊，簽章含 `S.afFac`／`S.afDmg` 以便受損時重建。
- **3D 外觀：河、水上判斷、地標比例**（2026-12-15.05；`v3d_river.js`、`v3d_site.js`、`v3d_units.js`）：`v3RVSegs()`／`v3OnRiver(x,z,pad)` 是河道線段與「在河面上嗎」；`v3Wet(x,z,pad)`＝海或河（城市建築以固定亂數先抽完再略過落水者，所以位置不變）；陸上棋子的 `v3UXZ` 評分也避開河面。河面是三排頂點的漸層（`V3RV_COL.edge`／`deep`）。地標比例：`V3LM_YS`（101 垂直 3.4 倍）、`V3LM_S`（101 整體縮放＝房子縮放 `V3UR_F`＝0.6；房子數量 `V3UR_N`＝2.4；總統府已移除，101 一直顯示）。
- **3D 地圖模式（進行中，PR 1-1 骨架與地形、PR 1-2 棋子、PR 1-3 點擊與標示、PR 1-4 收尾已完成）**：`js/view3d/`（`v3d_terrain.js` 座標系與地形（陸地基準高度 `V3T.base`＝1.2 km、海面＝0；海床 `v3BuildSeabed` 沿用 2D 的 `seaClass` 依深淺分色與下沉，水面半透明）、`v3d_core.js` 開關與鏡頭、`v3d_units.js` 棋子（2D 樣式立牌，圖案由 `unitSVG` 產生）、`v3d_marks.js` 標示（含階段 2：佔領區、灘頭堡、射程圈；射程圈直接讀 2D 重畫時記下的 `RR3` 清單，不另寫條件；畫成漂在空中的半透明半球，使用者不要貼地起伏的線；階段 2 的雷達設施、水雷、浪高、颱風文字、潛艦上次發現點、艦隊預告標籤在 `v3d_over.js`：讀 2D 留在 `#gD` 的節點轉成貼圖看板，不重寫條件）、`v3d_pick.js` 點擊與游標；需要時才重畫：畫面有變化時呼叫 `v3Wake()`（之後加持續動畫，播放期間要每格呼叫），靜止 30 格停掉繪製迴圈；3D 卡頓提示在 `jank.js` 的 `jankOffer3d`；火力特效 `v3d_fx.js`（階段 3 進行中；畫法照 2D：飛彈圖示用 `FXSHAPE` 造型貼圖、尾跡是帶狀色帶 `v3FxRibbon`、火光與煙為實心圓，使用者要求 3D 動畫維持 2D 風格，新增特效時對照 2D 畫法；`fxanim.js` 底層的 `fxFlash／fxRing／fxSparks／fxText／fxPuff／fxShot／fxShake` 在 3D 時改呼叫 `v3Fx…`，上層組合不動，時間點與規則副作用和 2D 相同；2D 的 arc 變成 3D 高度；飛機：`airGlyph／heliGlyph` 在 3D 時回傳 `v3FxGlyph` 的假元素，2D 程式照舊 `setAttribute('transform'／'opacity')`、`remove()`，轉成 3D 飛機圖示與地面影子）；2D 與 3D 共用 `visUnits()`、`input.js` 的 `mapClickAt(pick)`／`mapHoverAt`（2D 由 `mapPickSVG(e)` 組 pick）；驗收測試 `node tools/test/view3d_play.js`；`?debug=1` 有 `window.__v3`，單獨測試 `node tools/test/view3d.js`）。規格與分階段做法在 `docs/view3d-plan.md`（座標系、點擊共用 `mapClickAt`、可見單位 `visUnits()`、測試方法）；原型 `proto3d.html`＋`js/proto3d/`、Three.js 打包 `vendor/three.min.js`（`tools/build_three.sh`）。做 3D 相關工作前先讀該文件。
- **真實情報模式、參謀團、佯動（進行中，PR 1-1 開關與情報圖骨架、PR 1-2 情報更新、PR 2-1 地圖與資訊卡依情報圖顯示、PR 2-2 戰報不洩漏（`logOnly`／`logSeen`／`logText`，`S.log` 保持真實、`l.hs` 標記看不到的一方）與戰後「情報 vs 實際」、PR 2-3a 不明火力（`intelFx` 在 `fxq` 過濾、`logFire`；`o.by`＝攻擊者 id，動畫用 `fromPx`／`bang`）已完成；PR 3-1 電腦攻方只用情報圖（`aiView`＝情報圖＋開戰前已知編制 `S.intel.ob` 的估計，`aiCur`／`aiRef`／`aiEnemyAdj`／`aiOpp`／`aiEffDef`；經典模式 `aiView` 回傳 `S.units`，結果不變；**新增電腦找敵軍的程式一律用 `aiView`，假棋子不可交給 `strikeable`／`gFound`**）、PR 3-2 電腦守方與美日盟軍只用情報圖（規則函式回傳的真實目標清單，電腦挑目標前用 `aiSees` 過濾、評分用 `aiKnows`／`aiVal`／`aiHp`／`aiKt`）已完成；2-3b 處理 air／cva／swarm 等（`intelSide`／`intelFilter`／`intelMarkSVG`，`visUnits()` 在真實情報模式過濾；`unitSVG` 對 `intelQ` 假棋子畫問號）；`js/rules/intel.js`、說明 `docs/data/intel.md`；`beginPhase` 呼叫 `intelPhase()`、`damage()` 開頭呼叫 `intelSaw`，經典模式都不做事；測試「真實情報模式」；PR 3-3（2026-12-17）起開關 `optIntel` 對所有人開放（`INTEL_UI` 只剩除錯用的 `window.__intel`），玩家的目標清單（`targets`、`escTargets`、`afShipT` 等）與點地圖（`intelClick`）也只認情報圖上現行的紀錄，關卡可在詳細頁／簡報選情報模式（網址 `intel=fog`）；`simRun`（電腦推演、影片、`__score`）會呼叫 `intelInit`；統計工具 `tools/intel_stats.js`；PR 4-1a 情報參謀 `js/rules/staff.js`：`#staff` 卡片、設定 `optStaff`，只透過 `aiView(己方)` 看敵軍、不改狀態不用亂數；PR 4-1b 作戰參謀 `js/rules/staffsim.js`：背景 Worker 載入同一套程式、在推估戰局上試打方案（只給攻方；守方驗證後判不準，不上線）。**新增存在 S 裡、只有一方該知道的欄位時，要加進 `STAFF_OWN`／`STAFF_OWNX`／`STAFF_AIR`／`STAFF_MOD`**，否則參謀會偷看到；校準與限制見 `docs/data/intel.md`）**：規格在 `docs/intel-plan.md`（設定開關 `optIntel`，經典模式行為與基準值不變；雙方情報圖 `S.intel`；電腦 AI 與參謀只用情報圖；佯動與假目標）。做相關工作前先讀該文件。
- 除錯鉤子：網址加 `?debug=1`，提供 `window.__S`、`__dog`、`__fg`、`__ledger` 等。

- **配樂與音效**（2026-12-10.07；`js/media/audio.js`）：全部 Web Audio 即時合成（`SFX` 各音效、`musBar` 配樂，緊張度 `musLevel`），隨機只用 `NR()`；動畫進入點 `runFx` 呼叫 `sfxFx(o)`（發射聲，命中聲依 `fxArrive` 延後），`beginPhase` 呼叫 `sndTurn`、結局呼叫 `sndEnd`（背景配樂淡出→`CUE.win`／`CUE.lose` 約 10 秒結局曲走獨立的 `cueBus`，排程期間 `SND.cueOn` 讓 `mBus()` 改回傳它→10.8 秒後配樂淡入）；戰機與直升機用 `sFly`（都卜勒變調＝播放速度與濾波頻率隨徑向速度變化、左右聲道沿動畫起訖點移動、最近時最響；`sfxFx` 以 `fly(src,dst,下限,上限秒)` 傳路徑，`sfx` 播放當下才用 `sPanOf` 算聲道）；直升機旋翼聲是 `sMakeRotor` 預先產生的循環緩衝區。爆炸、砲擊、發射、攔截、落海用 `js/media/sfxbake.js` 的物理模型（衝擊波 `bkFried`、地面反射、回音 `bkEcho`、火箭劈啪 `bkSpikes`），開局後 `sfxBakeStart` 在閒置時逐一預算成緩衝區（`SFXB_LIST`：版本數、產生函式、音量），`sfx` 先試 `sfxBaked`、沒算好才用 `SFX` 即時合成；`SFX_FAR_DLY` 的命中類音效依畫面外距離延後；`sndDuck` 壓低配樂（`SND.duck` 在 `SND.mus` 與輸出之間）。關閉動畫、錄影、`REC.quiet`（任務快轉）時不出聲。要換成真實音檔：在 `SND_FILES` 填名稱→路徑即可（載入失敗退回合成）。設定 `tsl-snd`（all／sfx／off）。

- **平衡調整（2026-12-24，Sean 依試玩回饋明確要求「攻方有勝算但不穩贏，勝率約 35–55%」）**：`killchain.js` `STRIKE_NEED`＝4（共軍火力打擊單組 50%）、`GLOC` 定位率小幅提高；`ai.js` `AI_LAND`（集中登陸）。Sean 最後選擇「資料維持真實、攻方勝算交給假設情境」：預設 24 場攻方 0 勝、開「加速造艦」13 勝；定位率提高一倍的版本（42%）因作戰參謀判斷失常而不採用。驗證工具：Playwright 跑 `window.__score(cfg)` 多種子、在 `beginPhase` 記錄島上攻方綜合戰力。防空攔截係數（`MSL.pk`）與縱深打擊攔截（`ROCLR.adK`）在電腦對電腦幾乎不影響勝率，瓶頸是登陸量與上岸後的地面戰。

## 四、測試與工具注意事項

- **三級測試**（2026-11-18.13；`tools/test/`，自帶靜態伺服器，不用另外開 http.server）：`node tools/test/run.js [quick|medium|full]`，不加參數＝quick。
  - **quick（約 10 秒，平常用）**：語法、載入無錯誤、更新日誌延遲載入、關卡判定函式、海上突擊規則。
  - **medium（約 40 秒，改規則、回合流程、關卡後跑）**：quick ＋ 固定種子推演 1 場（對照 `tools/test/baseline.json`）＋ 奪港關卡完整流程（過關、失敗，關閉動畫）。
  - **full（約 2 分鐘，大搬動、發版前跑）**：medium ＋ 其餘 3 場推演 ＋ 正常動畫的關卡流程 ＋ 手把登陸流程（單獨最後跑，時間敏感）。
  - **基準值**：固定種子的推演結果（含戰報、單位的雜湊）。規則結果**不該變**時（重構、搬檔）一定要相同；**故意**改規則導致結果變動時，執行 `node tools/test/run.js medium --update-baseline`（full 的設定要用 `full --update-baseline`）重建，並在 PR 說明為什麼變、變成什麼。
  - **加速**：網址加 `?fast=1` ＝關閉動畫（設定裡也有「關閉動畫」；系統設了「減少動態效果」時自動如此）。測試再加 `hide`（`#map{display:none}`，瀏覽器不用繪製 9,000 格 SVG，回合流程快約 3 倍；只能用在不看、不點地圖的測試）。**不要同時用「縮短所有 setTimeout 為 0」跑關卡流程**：結束階段的 4 秒確認計時器會失效而永遠結束不了。
  - **測試加速選項**（2026-12-04）：`--only 關鍵字` 只跑名稱含關鍵字的測試；連續 5 次全過的非 quick、非固定種子測試，之後每 5 次才跑一次（紀錄在 `tools/test/.history.json`，已列入 .gitignore）；`--all` 強制全跑（發版前、大搬動用）。不看動畫的測試開頁加 `fast:true`（`startGame` 約 8.7 秒 → 0.5 秒）；要看卡頓提醒「關閉動畫」鈕、棋子滑動、手把時序的測試不能加。
  - 「航艦打擊」任務（原稱擊沉航艦）是守方操作（要逐一處理事件節點），完整流程目前只測判定函式，沒有自動玩完。
- Playwright 已預裝：`require('playwright')`，`chromium.launch({executablePath:'/opt/pw-browsers/chromium'})`。加速用：`window.setTimeout` 包一層縮短等待。
- 設定精靈現在有 **5 頁**（方式／攻方／守方／假設／確認；2026-11-18.32 由 9 頁整理合併，`SETUP_PAGES` 在 `app.js` 的最後以程式合併，新增設定項請加進對應的頁面與分組），測試要連按 `#wzNext` 至少 5 次（用 `if(n&&!n.disabled)` 保護）才能 `#btnStart`。
- 模擬對局：每個彈窗點 `#mbox .opt`／`#evRoll`／`#evGo`／`#itGo`，人類回合點 `#btnAssist`。長時間工作用 `( cmd & )` 背景執行再等結果。
- 語法檢查：`for f in js/*.js; do node --check $f; done`。
- 改程式用 Python 腳本替換時，對每個 `old` 先 `assert s.count(old)==1`。
- **程式風格**（2026-11-14.93 整理）：一行不超過約 300 字；不要把多個敘述擠在同一行，也不要在單行程式中間插 `//` 註解（會吃掉後半行）。重複出現的流程抽成共用函式：
  - 齊射：`salvoHit(t,n,key)`（攔截＋命中＋航艦每 2 枚扣 1 步，回傳含 `steps`）、`salvoStepTxt(t,steps,none)`（戰報的扣步文字）、`isBigShip(t)`；動畫用 `fxSalvo(from,t,r,air)`。
  - 動畫：格子座標轉畫面位置用 `fxPos([c,r])`。
  - 拆長行工具：`tools/refactor/split_semis.js`、`split_commas.js`（需 `npm i acorn`），會比對前後語法樹，相同才寫入。
- 新舊版比對（重構時用）：`node tools/refactor/score_check.js`，重構前後輸出必須完全相同；或`?debug=1` 的 `window.__score(cfg)` 跑一場電腦推演並回傳分數；用 `addInitScript` 把 `Math.random` 換成固定種子的亂數，新舊兩版結果應完全相同。
- **不要用 `git checkout -- <檔案>` 或 `git checkout <檔案>` 還原**——會丟掉所有未提交的修改（曾經因此重做全部工作）。要保護進度就先 `git commit`。
- 不要用 `git push --force` 覆蓋別人的分支；覆蓋自己剛推錯的分支用 `--force-with-lease`。
- 提交訊息與 PR 描述結尾要加上工作階段給的署名行。

## 五、已知的未完成事項（使用者擱置或待決定）

- 隨機已清理（2026-11-24）：只剩天氣（`rules/weather.js`）與設定頁選「電腦決定」的戰前準備（使用者選的隨機，吃戰局種子）。電腦決策的平手判定用 `HJ(key)`、依權重的選擇用 `wDet(ws,key)`（都在 `core/map.js`），動畫與文字用 `NR()`；新程式不要再寫 `Math.random`。
- 難度評分基準重建（等規則穩定後再一次調整；暫停中）。
- 潮汐擱淺（古寧頭效應）、增援完全由運力驅動、守方優先打運輸船、「隱形戰機台軍看不到」空戰選項、雷霆2000 砲兵（尚未加入）。
- 日文翻譯約 900 條仍回退英文（見 `tools/i18n/ja_todo.txt`）。

- **取消「海運運力無限」**（2026-12-07.09）：`optWiLift` 隱藏保留僅為舊存檔相容（strike.js 視同 `optWiShip`）；加速造艦改為兩棲艦群＋6、滾裝船團＋6（仍有上限）。難易度 9 檔已重排（最右＝2026／不介入／加速造艦＋海象＋灘頭補給不限）。
- **主動隱蔽**（2026-12-07.10）：守方（人類操作）守方階段可對發射車（ssm/hmr/mlrs）與防空營（sam）按「隱蔽」（ammo.js `btnHide`；unitinfo.js 委派點擊）→ killchain.js `hidOK`/`setHide`：`strikeable` 排除、`locateP`/`gLocP` 回 0、sam.js `samCov` 排除、strike.js `lrPackets` 依隱蔽比例扣減；2D 虛線圈 `.hidRing`（render_outer.js），3D 淡化（v3d_units.js `v3UVis`）。電腦守方不用。
- **雄三空射型**（2026-12-08.01）：airstrike.js `AF_HF3A`（pool `rocHf3A`、250 km）；`afAsm` 對經國號有存量時回傳它、否則雄二空射型；`AFS_POOL` 依年代 (年-2026)×20、上限 100（★推估）；超音速由名稱含「雄三」經 `mslProf` 套用。
- **飛彈外觀依彈種**（2026-12-08.02）：fxanim.js `mslFxK`（名稱含雄三→asm3、雄二→asm2、其餘 asm）、`ASM_ST` 尾跡樣式、`FXV.asm2/asm3` 速度；`salvoHit` 把 `prof` 存進 `r.prof`，`fxSalvo` 帶 `mix`，`mslFxList` 分股（慢的先發射）；單發 `t:'msl'` 帶 `mix:fireMixOf`、`mslFxPick` 用動畫亂數 NR。3D 經 fxShot→v3FxShot 自動套用。
- **無人系統牽制防空**（2026-12-08.03）：uav.js `uavSoak`／`UAV_AD`（每批無人機占 2 接戰、耗 2 攔截彈；無人艇每點占 1 接戰）在 `uavStrike` 每發呼叫，共用 `chLeft`（回合＋階段）。巡弋飛彈動畫上限：fxanim.js `fxDur` 對 'cm' 最長 15000 ms；`playFx` 舊特效清除門檻 16 秒。
- **蜂群與無人艇動畫**（2026-12-08.04）：uav.js 先記結果（`out`，`pend` 避免對已注定沉的目標重複出擊）→ `uavFx(type,list)` 每目標一則 `fxq({t:'swarm'|'usv',from:uavFrom(t,sea),to,n,hits,tsea})` → 再 `damage`；fxanim.js `fxSwarm`／`fxUsv`（共用 fxShot，3D 自動套用；`FXSHAPE.usv`、`FXV.usv`、fxShot 新參數 `tl`＝尾跡長度比例）。
- **快訊格式**（2026-12-08.05）：state.js `toastFmt(msg)` 把純文字轉成 `.tH`（括號外第一個「：」前）／`.tP`（句中括號）／`.tK.hit|nil`（命中等＋數字、−N 艘／步）／`.tD`（數字）／`.tN`（句尾括號備註）；HTML 會跳脫。只在 `TSL_LANG` 為中文時套用（英日翻譯以整段比對，切段會翻不到）。`#toast` 最多 3 行。新快訊照舊傳純文字即可。
- **任務：中美航艦對決**（2026-12-08.06；js/missions/cvduel.js，說明 docs/missions/cvduel.md）：`cvduel`（共軍先打）／`cvduel_us`（美軍先制）共用 `cvduelDef`。新增關卡選項：`defAuto`（turn.js `beginPhase` 守方階段呼叫 common.js `missionDefAuto()` 跑 `aiDef`，`misTwLock` 讓國軍棋子不能選取）、`cvwManual`（allies.js `allyEndAuto` 不自動派艦載機）、`side`（首頁卡片「你操作」文字）。
- **任務列表與詳細頁**（2026-12-08.07；js/core/home.js `homeMissions`／`homeMission(id)`）：列表卡片只放 `misTag`、`misLvl`（關卡欄位 `lvl`）、標題、`sum`（一句話，各關新增）、`misTurns`（從 goal 抓「第 N 回合」）；詳細頁的「開始任務」導向 `?mission=<id>&go=1`，`missionStart` 見 `go=1` 就略過簡報直接 `startGame`（並把 go 從網址拿掉，「再挑戰一次」仍先看簡報）。手把 ○ 在詳細頁回列表。
- **潛艦打運輸船本身**（2026-12-08.08；ai.js `HK_P`／`HK_V` 加 `lst`、`ro`，`hkP` 的滾裝船比照補給船團，`subTargets` 排除船上的旅（`e.ship&&shipOf(e)`），`HK_MISSION.ro`／`lnd` 含 `lst`、`ro`；subauto.js `SUB_MIS.def`、app.js 指揮官意圖、unitinfo.js `optSubMisD` 加 'ro'）。
- **接戰通道調高**（2026-12-08.09；carrier.js `SHIPW.chan`、state.js `DDW.chan`，說明 docs/data/missiles.md）。**關卡開局對準**：app.js `mapCenterK(k)`；關卡欄位 `focusK()`（ammo.js `focusOwnOnce` 第 1 回合玩家階段改對準它）；`defAuto` 關卡的守方決策事件由電腦決定（decisions.js `runEvents`），`focusOwnOnce`／`v3FocusOwn` 不計 `misTwLock` 的國軍。
- **航艦打擊群確認面板**（2026-12-11.04；js/rules/uspend.js）：艦隊齊射／單艦對艦射擊（`S.volOnly`＝護航艦資訊卡 `#btnEscFire`）、艦載機對艦、戰斧對地點目標後設 `S.usPend={kind:'ship'|'cvw'|'tom',cv,t,wp,n,only}`，`usPendSync`（render 呼叫）顯示 `#usPend`：艦射選火力（`USW` 自動／asm／mst）＋總枚數，`usShipPlan` 先裝滿能射最多的艦（每艘每階段一輪）；艦載機選枚數（預設沿用舊的自動規則 `usCvwDef`，`cvwManual(cv,t,k)`）；戰斧選艘數（`cnWith(nw,'auto',…)`＋`allyTomahawk`）。預覽 `usSalvoPrev` 用 `usDry` 快照對方接戰狀態與 `ACC` 後還原。護航艦進場即 `shots=1`（原本 mkUnit 預設 0，進場當回合打不了）。
- **美軍攻擊潛艦手動攻擊**（2026-12-11.05；allies.js `SSN_R`＝魚雷 60 km／魚叉 120 km、`ssnTargets(u,w)`、`ssnDetP`、`ssnFire(u,t,{w,n})`）：潛艦資訊卡 `#btnSsnT`／`#btnSsnH` → `S.mode='ssn'`＋`S.ssnW` → 點目標開 `usPend{kind:'ssn'}`（魚雷 2 枚一步，上限 `SSN_TUBES`＝4★）。原本 `shipFoes(u,6)` 是裸格數，魚叉只打得到 60 km，已修正；電腦預設枚數不變。
- **手機橫向資訊卡併入右側欄**（2026-12-11.06；mobilecard.js `UC_LAND`／`ucLand`／`ucDockSync`／`ucSelVis`）：橫向（≤960 寬、≤540 高）且資訊卡顯示時 body 加 `.ucdock`，右側欄 136→300 px、卡片固定在右上、操作按鈕一列在下、`#ucBody{zoom:1.15}`；橫向不能拖曳、不用存的位置。CSS 在 index.html 橫向 media 區塊。
- **排隊上船**（2026-12-11.08；dest.js `qbOK`／`qbWait`／`qbPort`／`qbStep`／`qbRun`／`qbSet`，turn.js 在 `destRun` 前呼叫 `qbRun`）：人類攻方大陸上等船的旅 `u.qb`；每個攻方階段開始往最近的大陸港口格走（港口滿就在旁邊等），`freeShipKind` 有船就 `embark(u,h)` 原地裝船、不設 moved（旅與船停在港口陸地格）；`doMove` 在大陸陸地上以 `move` 移動已裝船的旅會 `unembark`（sealift.js，船回運力池）。手動下令取消排隊。大陸港口格 2026-12-11.09 起 9 個（map.js `put(...,'port')`，加了江陰、湄洲灣、漳州、古雷），每格疊 2。
- **滾裝船卸載放寬**（2026-12-11.11；rules.js `floatPier` 拿掉 `enemyAdj`、新增 `roLaunch(u,h)`）：搭滾裝船的兩棲旅／陸戰旅浪高 ≤1.25 m 可搶灘、強攻（`opposedLanding`）、海上突擊（`targets`），`seaPen` 對滾裝船多 −1；重型旅不變。地圖標示：render_bases.js `pierSVG()`（`mapMarksSVG` 開頭；`.fpierHex` 綠色虛線格＋`.fpier` ⚓，3D 經 `V3O_SEL`），只在人類攻方時畫。
- **726 氣墊登陸艇**（2026-12-11.13；rules.js `LCAC_N`／`lcacOn`／`lcacArm`，`S.pools.plaLcac`、`S.lcacT`）：搭兩棲艦的旅可登陸泥灘；重型旅搭兩棲艦每回合 1 個旅可搶灘（沒有守軍的格）。電腦選點 `beachOK` 未納入泥灘。
- **潮差擱淺**（2026-12-11.14；rules.js `TIDE_W`／`tideRange`／`TIDE_STRAND`／`shipRelease`）：台灣本島依緯度內插潮差，澎湖 2.5 m，東岸 1.0、北岸 0.9；潮差 ≥3 m 兩棲艦卸載後 `retT` 多 1 回合。卸載解除船綁定一律用 `shipRelease`。
- **平潭斷橋**（2026-12-11.15；theater.js `CNB.brgN`／`brgS`（kind `brg`、`br`＝`BRIDGES` 的橋名）、rules.js `brgCut`／`brgNb`、strike.js `CNHARD.brg`）：完整度 0 斷橋、不修復；`landReach` 走橋改用 `brgNb`，不要直接讀 `BRIDGE_NB`。地圖紅 ✕＝render_bases.js `mapMarksSVG` 的 `.brgcut`。
- **彈藥存量顯示一律用枚**（2026-12-12.02；ammo.js `LED_PKG`＝4、`LED_TP`＝2、`LED_RT`＝MLRS_VEH×12）：規則內部仍是點數或齊射數，只在顯示時換算；滿載量在開局由 `ledInit()` 記下。
- **共軍飛彈實際枚數**（2026-12-12.03）：`plaHS`／`plaCM`／`plaLR` 是枚數（不是點數）；每回合發射量在 airwar.js `computeFire` 依 `S.msl.hsL`／`S.msl.cmL`（發射車數）計算；長劍-10 包在 `fireTake` 回傳 `cm:true`、`n:4`，`pkgMod` 會攔截。PCH-191 數量 `PCH_N(era)`，`mslInit` 依年代設定 `MSL.rkt`／`MSL.rktLaunch`。
- **基地與外圍地點標籤**（2026-12-12.04）：基地名稱用 render_bases.js `mlPill`（`.mlp`）；外圍地點用 render_outer.js `farChip`（`g.farloc`，data-x／y＝地點、data-b＝標籤底、data-k＝大小）。3D 旗桿：v3d_over.js `v3PinAdd`／`v3PinFrame`（桿高＝螢幕固定 `V3PIN_H` 單位 × 相機深度），`d.pin` 的項目會去掉 2D 的 `.fstem`／`.fdot`。
- **地標與地名**（2026-12-12.05）：地標（`LANDMARKS`）只在 `ZOOM>=ZMAX` 顯示（`#map.zhi`，橋名 `.brgl` 同）；名稱是 `.lmp` 白底標籤（第 5 欄＝標籤上緣）。淡江大橋圖示由 `djbGeo`／`DJB` 產生（2D 與 3D 共用）。3D 地標模型在 v3d_site.js `V3LM_MODEL`（依名稱，圖示單位 × R × .055），鏡頭距離 ≤ `V3LM_DIST` 才顯示；新增地標要同時加 2D 圖示與 3D 模型。地名 `.lblw` 改畫在 `#gL`（棋子上層），`lblAvoid` 在 render 與 setZoom 後把和棋子／基地標籤重疊的地名移開；改棋子或標籤圖層時記得一併考慮。
- **3D 河流與湖泊**（2026-12-13.01；`js/view3d/v3d_river.js`）：資料直接用 2D 的 `RIVERS`／`TRIBS`／`OUTER_RIVERS`／`OUTER_LAKES`，曲線用 `rvSample`、支流接主流用 `joinTrunk`（世界座標），寬度同 2D；全部河道合成河岸、河水 2 個網格（`v3RVStrip`），湖泊是 `ShapeGeometry`＋湖岸線；`v3SiteSync` 呼叫 `v3RiverSync`（依 `V3.exag|SC` 重建），`v3SFrame` 呼叫 `v3RVFrame`（河名：`body.rvl-on` 且非 `V3U.zlo`）。改 2D 河流資料時 3D 會自動跟著。
- **同時開火（關卡試行）**（2026-12-09.01；rules.js `simulOn/simulQ/simulFlush`）：關卡欄位 `simulFire` 時，`damage()` 對艦艇（不含運輸船 ro/lst/cvy/fob）改為排入 `S.dmgQ`、累計 `u.pend`，turn.js `endPhase` 守方階段結束（`allyEndAuto` 之後）`simulFlush()` 一次生效；`surprise` 時第 1 回合攻方階段例外（照舊立即生效）。選目標**不**排除已累計足以沉沒的船（2026-12-09.02，使用者指出發射當下無法得知戰果，要確保擊沉就得接受重複打擊）；資訊卡只對己方顯示 −N 步，敵方只顯示「遭命中、戰果待回合結束」。目前只有 cvduel 兩關開啟。
- **線上對戰與觀戰**（2026-12-23.01，js/core/net.js，`vendor/peerjs.min.js` 由 chess 複製）：PeerJS 點對點，設定頁最下方「開房／加入對戰／觀戰」，網址 `?room=4碼[&watch=1]` 自動加入。**同步的是整個局面（沿用 `shareEncode`），不是指令**：`beginPhase` 被掛接，輪到 `S.ctrl[side]==='remote'` 時改送 handoff（含亂數位置 RNGA），對方套用後在自己的瀏覽器跑階段開始；操作中每 2.5 秒送 view 給對手與觀戰者（`NET.hold` 避免交出後舊畫面蓋掉對手）；`endGame` 送 over。連線中 `saveCan()` 為 false（ctrl 含 'remote' 的存檔讀回會壞）。沒有防作弊。測試 `--only 線上對戰`（用 BroadcastChannel 模擬 Peer）。待做：斷線重連的細節、勝負結算畫面雙方同步驗證、對手隱蔽資訊（潛艦）遮蔽。
