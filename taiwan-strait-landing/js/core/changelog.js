'use strict';
/* ---------- 更新內容（CHANGELOG）：更版後第一次開啟時自動顯示，也可從頁尾「更新內容」重看 ---------- */
/* 只留最近 15 版；更早的在 changelog_old.js（要看「全部」時才載入，開頁不載入） */
const CHANGELOG=[
  {v:'2026-12-15.04',items:['守方陸戰旅可以放自殺無人艇：還活著、在陸上的陸戰旅，每個守方階段可對周圍 50 km 內的海上敵艦放一批（用全軍無人艇庫存，每個旅約 0.7%，★推估；依據海軍陸戰隊水面無人載具採購案）。澎湖、金門的陸戰旅也算，補上島上蜂群涵蓋不到的地方。']},
  {v:'2026-12-15.03',items:['機場設施損傷：塔台、油料庫、機庫、航廈被打壞要數個階段才修好（塔台 2、航廈 4、油料庫 4、機庫 6，★推估），塔台壞起降 ×0.7、油料庫壞 ×0.6、機庫壞 ×0.85，航廈壞則不能空運補給；被毀設施畫成殘骸冒煙，油料庫是圓柱油槽。攻守雙方（含攻方佔領的機場）同一套規則，各方在自己的階段搶修；3D 視角的機庫、航廈、塔台、油槽改成真的 3D 方塊。']},
  {v:'2026-12-15.02',items:['機場標籤的引線改版：實線細線加白色底線，起點在機場圖示邊緣、有小圓點，終點停在標籤邊框，不再壓到新的機場圖示；失守的機場標籤引線仍為紅色。']},
  {v:'2026-12-15.01',items:['機場圖示改版：跑道數依各機場實際條數（桃園、台南、岡山、屏東、嘉義、志航 2 條平行跑道，其餘 1 條），跑道有厚度、中線與跑道頭標線，旁邊有停機坪、航廈、塔台與機庫；被打斷的跑道會畫出彈坑，搶修後消失。']},
  {v:'2026-12-14.05',items:['真實情報模式（開發中）第五步：不明火力——沒偵察到的敵軍開火時，被打的一方不知道是誰打的：戰報只寫「遭不明火力攻擊」，飛彈從雲外的來襲方向飛入（不畫發射點），潛射與砲擊只有落點爆炸；目前只在除錯模式開啟，經典模式完全不變。']},
  {v:'2026-12-14.04',items:['真實情報模式（開發中）第四步：戰報與快訊不再洩漏沒偵察到的敵軍行動（出航、增援、補給船團、動員、布雷、決策與意圖等），戰報頁有隱藏時顯示「戰爭迷霧」小標示；戰後檢討報告新增「情報 vs 實際」，揭露全部戰報；目前只在除錯模式開啟，經典模式完全不變。']},
  {v:'2026-12-14.03',items:['真實情報模式（開發中）第三步：地圖與資訊欄只顯示己方情報圖——已辨識的敵軍照常顯示，只偵測到的顯示問號標記（不顯示兵種與戰力），看過但現在不在視野內的淡化並標「N 回合前」，沒看到的不畫；2D 與 3D 一致；目前只在除錯模式開啟，一般對局的經典模式完全不變。']},
  {v:'2026-12-14.02',items:['真實情報模式（開發中）第二步：雙方每個階段依偵察結果更新情報圖（已辨識／接觸／過時），偵測沿用打擊時找目標的同一套機率；目前只在除錯模式開啟，一般遊戲玩法不變。']},
  {v:'2026-12-14.01',items:['真實情報模式（開發中）第一步：新增「情報模式」設定（完全情報／真實情報）與雙方情報圖的資料結構；目前只在除錯模式顯示，一般遊戲維持經典模式，玩法不變。']},
  {v:'2026-12-13.02',items:['3D 地圖也有地標模型：台北101、總統府、高雄85大樓、彰化大佛（外形照 2D 圖示），和淡江大橋一樣在鏡頭拉到最近時才顯示，頂端有白底名稱標籤。']},
  {v:'2026-12-13.01',items:['3D 地圖加上河流與湖泊：台灣的主要河川與支流、大陸與呂宋的河流和湖泊，資料與寬度同 2D（河口粗、上游細），沿地形貼在地面；開著「顯示河名」且鏡頭沒拉太遠時顯示河名。']},
  {v:'2026-12-12.05',items:['地標（台北101、總統府、高雄85大樓、彰化大佛、淡江大橋）改成只在地圖放大到最大（1000%）時顯示，名稱改成和基地一樣的白底圓角標籤。','淡江大橋圖示改成斜跨淡水河口（東北—西南走向，依實際位置），橋塔偏淡水側、兩腳向上合攏；3D 地圖拉近時也看得到這座橋（橋面、橋塔、斜張索）和名稱標籤。','地名改畫在棋子上層，遇到棋子或基地標籤時自動移到旁邊空的地方，不再被棋子擋住，也不壓住棋子上的字。']},
  {v:'2026-12-12.04',items:['大陸基地、美日基地、外圍地點的名稱改成白底色框標籤（和台灣機場標籤同樣式）；外圍地點改成「地面色點＋短桿＋標籤（地名、隸屬）」','3D 地圖：這些基地與地點標籤改成立在地面上的旗桿（地面圓點＋有色細桿＋標籤），不再平貼地面']},
  {v:'2026-12-12.03',items:['共軍飛彈改成實際枚數，每回合發射量依發射車數：東風-17（2026 年 288 枚，每回合 72 枚、不受攔截）、長劍-10 陸射巡弋飛彈（2026 年 250 枚，要過守方防空）、東風-26（2026 年 300 枚傳統彈頭），都隨年代增加','長程火箭依 PCH-191 公開資料修正：每車 8 枚 370 mm 火箭、射程 280 km；2026～2027 年 48 輛（1,152 枚），2028 年起 72 輛（1,728 枚）（部分為推估）']},
  {v:'2026-12-12.02',items:['彈藥存量一律用「枚」：巡弋飛彈、東風-17 每點換成 4 枚（一個打擊包），東風-21D／26 每點 1 枚，潛艦魚雷每次齊射 2 枚，海馬士每莢艙 6 枚，雷霆2000 每次齊射約 132 枚（11 輛 × 12 枚），防空改顯示攔截彈實際枚數（換算比例為推估）']},
];
let wnSeen='';try{wnSeen=localStorage.getItem('tsl-seen-ver')||'';
  if(!wnSeen&&!localStorage.getItem('tsl-setup')&&!localStorage.getItem('tsl-lang')){wnSeen=VERSION;localStorage.setItem('tsl-seen-ver',VERSION);} // 全新使用者不需要看更新內容，直接記為已看過
}catch(e){}
let CHANGELOG_OLD=null; // 更早的版本，需要時才載入 changelog_old.js
function changelogMore(cb){
  if(CHANGELOG_OLD)return cb();
  const s=document.createElement('script');s.src='js/core/changelog_old.js?v='+VERSION;s.onload=()=>{CHANGELOG_OLD=typeof CHANGELOG_OLD_DATA!=='undefined'?CHANGELOG_OLD_DATA:[];cb();};s.onerror=()=>{CHANGELOG_OLD=[];cb();};document.head.appendChild(s);
}
function showChangelog(all){
  const oldest=CHANGELOG[CHANGELOG.length-1].v,needOld=(all||(wnSeen&&wnSeen<oldest))&&!CHANGELOG_OLD;
  if(needOld)return changelogMore(()=>showChangelog(all)); // 看全部、或很久沒開而漏看很多版時，才載入舊的更新內容
  const ALL=CHANGELOG.concat(CHANGELOG_OLD||[]);
  const list=all||!wnSeen?ALL.slice(0,all?ALL.length:3):ALL.filter(c=>c.v>wnSeen);
  if(!list.length)return;
  let d=document.getElementById('wn');if(d)d.remove();
  d=document.createElement('div');d.id='wn';d.setAttribute('role','dialog');d.setAttribute('aria-label','更新內容');
  d.innerHTML='<div class="wn-card"><button class="wn-x" aria-label="關閉">✕</button><h3>更新內容</h3>'+list.map(c=>'<h4>版本 '+c.v+'</h4><ul>'+c.items.map(x=>'<li>'+x+'</li>').join('')+'</ul>').join('')+'<div class="btns"><button id="wnOk">知道了</button></div></div>';
  document.body.appendChild(d);
  const close=()=>{d.remove();try{localStorage.setItem('tsl-seen-ver',VERSION);}catch(e){}};
  d.querySelector('#wnOk').onclick=close;d.querySelector('.wn-x').onclick=close;d.addEventListener('click',e=>{if(e.target===d)close();});
  d.querySelector('#wnOk').focus();
}
