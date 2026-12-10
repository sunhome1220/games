'use strict';
/* ---------- 更新內容（CHANGELOG）：更版後第一次開啟時自動顯示，也可從頁尾「更新內容」重看 ---------- */
/* 只留最近 15 版；更早的在 changelog_old.js（要看「全部」時才載入，開頁不載入） */
const CHANGELOG=[
  {v:'2026-12-10.02',items:['彈藥存量改成國軍、解放軍、美軍、日軍分頁：操作守方看得到國軍的確切數字（美日盟軍由你操作時加美軍、日軍），操作攻方看得到解放軍；觀戰與雙方都由你操作時四軍都看得到；點選某一軍的單位時自動切到那一頁','對方的彈藥只看得到「情報估計」：大約還剩幾成（守方靠美國情報，誤差約 ±15%；美國不介入時沒有情報；攻方靠偵察，對國軍約 ±20%、對美日約 ±25%，推估）','操作攻方與觀戰時也會顯示彈藥存量']},
  {v:'2026-12-10.01',items:['美軍柏克級驅逐艦的對艦武器依公開資料修正：多數（Flight IIA）沒有魚叉，改為 SM-6 對艦模式（每艘 4 枚、約 240 km，推估）與海上打擊型戰斧（約 1,600 km；每艘 2026 年 2 枚、2027 年起 4 枚、2029 年起 8 枚，推估）；近的目標用 SM-6，遠的用戰斧','還沒到場的美軍航艦打擊群預覽，標示加註「尚未到場，不能操作」']},
  {v:'2026-12-09.02',items:['中美航艦對決「同時開火」修正：發射當下不知道戰果，所以已被打到足以沉沒的船仍會繼續被當成目標（要確保擊沉就得接受重複打擊）；敵艦資訊卡不再顯示受損步數，只寫「本回合遭命中，實際戰果要到回合結束才知道」。']},
  {v:'2026-12-09.01',items:['中美航艦對決任務試行「同時開火」：除了標準版第 1 回合共軍的開戰奇襲，同一回合內雙方打到艦艇的傷害都在回合結束時才一起生效，被打中的船當回合仍能還擊；已注定沉沒的船不再被當成目標。主遊戲不受影響。']},
  {v:'2026-12-08.09',items:['神盾與相控陣防空艦的同時接戰通道調高（照射雷達分時引導、標準-6 等主動導引攔截彈不占照射器，★推估）：柏克級／摩耶級 8、提康德羅加級 10、055 10、052D 6、054A 3。台灣艦隊不變。','中美航艦對決：開局畫面對準美軍航艦（太平洋），不再停在台灣；台灣的守方決策事件改由電腦決定，不再跳給你選。']},
  {v:'2026-12-08.08',items:['修正：台灣潛艦原本打的是船上的旅，打不到滾裝船與登陸艦本身（「截斷後續梯隊」任務裡潛艦戰果完全不算）。現在改打船，船沉了旅一併損失；滾裝船命中約 80～85%（附近每有一艘護航艦 −10%）。','潛艦任務新增「滾裝船」（只打滾裝船團）；「登陸船團」改為打兩棲艦群與滾裝船團。','「截斷後續梯隊」簡報補充：重型旅的滾裝船要等攻方拿下台灣港口才出海，港口守得好就要打大陸港內的船。']},
  {v:'2026-12-08.07',items:['任務挑戰列表改成精簡卡片（操作方、難度、一句話、限時），點選後才顯示簡報、過關條件、評星與提示；按「開始任務」才開局（不再重複顯示簡報）。']},
  {v:'2026-12-08.06',items:['新任務「中美航艦對決」：你指揮兩支美軍航艦打擊群（含護航艦、攻擊潛艦），台灣國軍由電腦指揮；5 回合內重創共軍航艦。標準版共軍先發動第一波反艦彈道飛彈，另有簡易版「美軍先制」。','這兩個任務中，艦載機要自己下令出擊（沒派出的不會在階段結束時自動出擊）。']},
  {v:'2026-12-08.05',items:['快訊改成分層格式（中文介面）：標題（冒號前）金黃粗體獨立一行；括號說明小一號灰色；命中、擊沉、擊落、摧毀、突破與扣步用色塊（大於 0 橘紅、0 灰色）；數字粗體；句尾的推估備註換到最下面一行小字。快訊最多顯示 3 行（原 2 行），點一下看全文。']},
  {v:'2026-12-08.04',items:['無人機蜂群與無人艇有了新動畫（2D、3D）：蜂群是一團小點從台灣沿岸飛向目標，出發時散開、接近時聚攏，沒命中的比例越高，中途被打掉（閃一下消失）的越多；無人艇改成海面上的小船，拖白色航跡與水花，從近岸海面高速衝向目標，途中被打掉的閃光沉沒。每個目標一團／一群，戰果文字在抵達後才出現。']},
  {v:'2026-12-08.03',items:['守方無人機蜂群與自殺無人艇會牽制共軍艦隊防空：飛向防空艦涵蓋範圍內的目標時，占用該艦本階段的接戰量（每批無人機 2、每點無人艇 1）並消耗少量攔截彈（★推估）；蜂群在守方階段一開始出擊，之後同一階段的雄二、雄三在防空接近飽和時更容易突破。','巡弋飛彈（雄二E、戰斧、萬劍彈、SLAM-ER）動畫改照真實比例，最長 15 秒（例如飛 1000 km 約 12 秒）；嫌慢可在設定把動畫速度調快。魚雷、無人機仍最長 3.5 秒。']},
  {v:'2026-12-08.02',items:['反艦飛彈動畫依彈種區分（2D 與 3D）：魚叉藍灰細尾跡、雄二金黃細尾跡（皆亞音速）、雄三橘紅粗亮尾焰且飛得快約 2.4 倍（約 2 馬赫）。混合齊射（艦隊雄二／雄三、空射加岸置聯合打擊）分成並排的幾股，慢的先發射，雄三後發先至。']},
  {v:'2026-12-08.01',items:['新增「雄三空射型」（經國號）：依 2026 年 7 月九棚外海首次實彈射擊的報導，射程取 250 km（報導 250～400 km）、超音速，比雄二空射型更難攔截；★數量未公開，推估 2027 年起每年約 20 枚（上限 100）。有存量時經國號優先使用，用完改用雄二空射型。']},
  {v:'2026-12-07.11',items:['修正：隱蔽按鈕按了沒反應（窄螢幕時資訊卡會搬到底部，按鈕事件收不到）。現在寬、窄螢幕都會切換隱蔽／展開。']},
  {v:'2026-12-07.10',items:['守方可主動隱蔽發射車與防空營（守方階段切換，棋子淡化並有虛線圈）：隱蔽中攻方打不到、定位不到，也不能開火或開雷達；展開後攻方下一個攻方階段起看得到。電腦守方不使用此功能。']},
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
