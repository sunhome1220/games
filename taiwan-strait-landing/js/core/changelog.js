'use strict';
/* ---------- 更新內容（CHANGELOG）：更版後第一次開啟時自動顯示，也可從頁尾「更新內容」重看 ---------- */
/* 只留最近 15 版；更早的在 changelog_old.js（要看「全部」時才載入，開頁不載入） */
const CHANGELOG=[
  {v:'2026-12-17.02',items:['真實情報模式（開發中）：電腦攻方只用情報圖——看不到的守軍不再影響電腦的登陸區、打擊目標與推進；沒看到的部隊以開戰前已知的編制估計（停在最後已知位置、視為滿編）；直接攻擊摧毀才確認戰果。經典模式不變。']},
  {v:'2026-12-17.01',items:['拿掉總統府；台北101 在 2D、3D 都一直顯示；3D 城市與城鎮的房子縮小（×0.6）並加密（×2.4），101 一起等比例縮小']},
  {v:'2026-12-16.01',items:['3D 河口美化：河道延伸進海裡，海面那段漸漸變透明、河口稍微展寬，不再在海岸前突然切斷']},
  {v:'2026-12-16.01',items:['真實情報模式（開發中）：不明火力的戰報補上彈種——掠海飛彈與彈道飛彈／火箭彈來襲時寫出彈種（來源仍不明），魚雷與潛射仍寫不明火力；經典模式不變。']},
  {v:'2026-12-15.10',items:['南部戰區空軍增援（★推估）：第 2～4 回合每回合 50 架戰機轉場加入，合計 150 架；其他戰區卡片說明改為「遊戲目前沒有算入，現實中是否支援沒有公開數字」']},
  {v:'2026-12-15.09',items:['地圖外圍加上其他戰區：南部、北部、中部、西部戰區各一枚示意棋子，沿圖邊依真實方向擺放，點選看編制與離台距離；只顯示規模，不計入遊戲兵力']},
  {v:'2026-12-15.08',items:['彈藥存量面板加上「兵力」區：解放軍與國軍的戰機架數、艦隊、潛艦、登陸運力等地圖上看不到棋子的兵力，雙方確切數字都看得到時多一行戰機對比']},
  {v:'2026-12-15.07',items:['地圖放大後線條不再太粗：放大到 300% 以上時，河流、選取光圈、攻擊圈、格線、灘頭與跑道線等的線寬隨倍率縮小，螢幕上的粗細只慢慢變粗（712% 時約為原本的一半）；另修正艦隊防空接戰量顯示一長串小數。']},
  {v:'2026-12-15.06',items:['新任務「72 小時奪取澎湖」（你操作攻方）：6 回合內奪下馬公並撐過一次守方階段；★ 過關、★★ 第 4 回合前奪下、★★★ 再加運輸船損失 ≤30% 且旅損失 ≤3 個（★推估）。結局是假設情境。']},
  {v:'2026-12-15.05',items:['3D 視角外觀：河面改成岸邊淺、河心深的漸層；城市與城鎮的建築不再蓋在海上或河上，陸上棋子也避開河面；台北101 依比例加高（比一般城市建築高得多）；總統府重做：紅磚主樓、兩側側翼、中央門廊與高塔、白色腰帶與簷口、錐形塔頂，並放大。']},
  {v:'2026-12-15.04',items:['守方陸戰旅可以放自殺無人艇：還活著、在陸上的陸戰旅，每個守方階段可對周圍 50 km 內的海上敵艦放一批（用全軍無人艇庫存，每個旅約 0.7%，★推估；依據海軍陸戰隊水面無人載具採購案）。澎湖、金門的陸戰旅也算，補上島上蜂群涵蓋不到的地方。']},
  {v:'2026-12-15.03',items:['機場設施損傷：塔台、油料庫、機庫、航廈被打壞要數個階段才修好（塔台 2、航廈 4、油料庫 4、機庫 6，★推估），塔台壞起降 ×0.7、油料庫壞 ×0.6、機庫壞 ×0.85，航廈壞則不能空運補給；被毀設施畫成殘骸冒煙，油料庫是圓柱油槽。攻守雙方（含攻方佔領的機場）同一套規則，各方在自己的階段搶修；3D 視角的機庫、航廈、塔台、油槽改成真的 3D 方塊。']},
  {v:'2026-12-15.02',items:['機場標籤的引線改版：實線細線加白色底線，起點在機場圖示邊緣、有小圓點，終點停在標籤邊框，不再壓到新的機場圖示；失守的機場標籤引線仍為紅色。']},
  {v:'2026-12-15.01',items:['機場圖示改版：跑道數依各機場實際條數（桃園、台南、岡山、屏東、嘉義、志航 2 條平行跑道，其餘 1 條），跑道有厚度、中線與跑道頭標線，旁邊有停機坪、航廈、塔台與機庫；被打斷的跑道會畫出彈坑，搶修後消失。']},
  {v:'2026-12-14.05',items:['真實情報模式（開發中）第五步：不明火力——沒偵察到的敵軍開火時，被打的一方不知道是誰打的：戰報只寫「遭不明火力攻擊」，飛彈從雲外的來襲方向飛入（不畫發射點），潛射與砲擊只有落點爆炸；目前只在除錯模式開啟，經典模式完全不變。']},
  {v:'2026-12-14.04',items:['真實情報模式（開發中）第四步：戰報與快訊不再洩漏沒偵察到的敵軍行動（出航、增援、補給船團、動員、布雷、決策與意圖等），戰報頁有隱藏時顯示「戰爭迷霧」小標示；戰後檢討報告新增「情報 vs 實際」，揭露全部戰報；目前只在除錯模式開啟，經典模式完全不變。']},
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
