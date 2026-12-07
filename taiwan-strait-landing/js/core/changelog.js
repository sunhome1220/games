'use strict';
/* ---------- 更新內容（CHANGELOG）：更版後第一次開啟時自動顯示，也可從頁尾「更新內容」重看 ---------- */
/* 只留最近 15 版；更早的在 changelog_old.js（要看「全部」時才載入，開頁不載入） */
const CHANGELOG=[
  {v:'2026-12-07.09',items:['取消「海運運力無限」假設：改由「加速造艦」加量取代（兩棲艦群 +6、滾裝船團 +6，運力仍有上限；舊存檔／連結若開了運力無限，視同加速造艦）。難易度滑桿 9 檔依新規則重排，最右端「攻方好打」改為 2026 年、美日不介入、加速造艦＋海象良好＋灘頭補給不限。']},
  {v:'2026-12-07.08',items:['規則頁新增「登陸戰教學（攻方）」：不用手動上船、每個階段的流程、顏色意義、登陸艦與滾裝船的差別、哪裡能登陸、風險、灘頭補給、航行目的地等省事技巧與新手打法。']},
  {v:'2026-12-07.07',items:['假設情境新增攻方「灘頭補給不限（純假設）」：島上部隊不會因灘頭補給容量不足而損耗或崩潰（補給船團運力與被包圍斷補仍照常）；結算頁會標明使用了這個假設。難易度最右檔「攻方好打」一併開啟。']},
  {v:'2026-12-07.06',items:['難易度滑桿不再標示勝率（樣本少、不準）：9 檔改依預測模型排出的相對難度，只顯示每一檔的條件；「攻方好打」仍是 2028 年、運力無限、加速造艦、海象良好的組合。']},
  {v:'2026-12-07.05',items:['新增「分享戰局連結」：設定頁「分享戰局」可複製目前局面的連結（約 10～20 KB），傳給朋友後對方開啟就能從同一局面接手，並選擇操作現在輪到的一方或雙方輪流；也可在設定頁貼上別人的連結載入。這是接力，不是即時同步：兩邊各自繼續。']},
  {v:'2026-12-07.04',items:['難易度滑桿更完整：補了「美日依利益／依情報介入」的模擬樣本，現在最右端「攻方好打」是真的攻方優勢（2028 年、運力無限、加速造艦、海象良好，模擬攻方勝）；已手動改過年代或假設時，拉滑桿會先確認才覆蓋；「自訂」時會列出和最接近一檔差在哪些項目；年代、美日參戰、集結、假設各頁會提示目前是否由難易度決定。']},
  {v:'2026-12-07.03',items:['設定新增「難易度」頁：一條 9 檔的滑桿，從「守方好打」到「攻方好打」，放開後同時套用年代、美日參戰、集結方式與假設開關；每檔顯示電腦對電腦模擬的攻方勝率與平均分差（各 6 場，有誤差）。實測攻方這一端目前最多只到「勢均力敵」附近；後面頁面手動改選項後，滑桿顯示「自訂」。']},
  {v:'2026-12-07.02',items:['新增無人機與無人艇（依年份、★推估）：守方「濱海攻擊無人機」（特別條例，2026 年約 2 萬架、逐年增至 2031 年 20.8 萬架）與「小型自殺無人艇」（2027 年起，至 1,320 艘），守方階段對近岸共軍艦艇與登陸部隊放出蜂群，共軍防空與制空、電戰會降低成效；彈藥面板新增兩列。共軍「攻 11 無人僚機」依年份提高空中戰力（2028 年起 +4%、2030 年起 +8%）。']},
  {v:'2026-12-07.01',items:['依最新報導調整台灣「新輕型巡防艦」：2027 年起有 2 艘原型艦（防空型、反潛型各 1）；後續 10 艘（防空型雙船體 5 艘、反潛型 5 艘）★推估 2030 年起陸續服役、2034 年全數到位，分編蘇澳 168 與左營 124 艦隊。雙船體防空型海劍二 48 枚、雄風 16 枚；反潛型防空量較少，但反潛搜索能力較強。']},
  {v:'2026-12-06.24',items:['3D 低角度遠景更真實：遠方的棋子依距離縮小（近大遠小）、略為變淡並變模糊，融入霞光；俯視時不變。不做地球曲率。']},
  {v:'2026-12-06.23',items:['澎湖成為攻方的階段性小目標（獨立於本島三項條件）：占領馬公並肅清守軍＝「澎湖陷落」，有重大消息、守方社會韌性 −1（火力 +1、補給 +2 照舊）；勝負頁新增「階段性目標：澎湖」。人類攻方在澎湖陷落時可選「整備後繼續進攻本島」或「宣布達成目標（有限戰果）」。本島條件都沒達成就結算時，若澎湖仍在攻方手上，標題為「有限戰果：奪取澎湖」（仍是守方守住本島）。']},
  {v:'2026-12-06.22',items:['手動登陸簡化：選一個兩棲／陸戰旅，按「設定航行目的地」點遠處的海面或台灣、澎湖的海岸格，之後每個攻方階段自動往目的地前進（虛線與旗標顯示）；進入登陸範圍、遇襲或前進不了就自動停下，由你決定。新增「全部待命旅同往」，一次點擊讓所有待命的旅朝同一目的地出航。手動下令會取消該旅的航行目的地。']},
  {v:'2026-12-06.21',items:['3D 地圖：棋子底座再縮小；陸地單位一定站在陸地、船艦與潛艦一定在海面（格子中心是海的小島、海岸格，會在格內找最近的陸地；港口格的艦艇找最近的水面）。']},
  {v:'2026-12-06.20',items:['地圖上補畫澎湖的兩座橋（澎湖跨海大橋：白沙—西嶼、中正橋：白沙—馬公），和平潭的橋一樣只是示意，格子本來就相鄰、走得通；橋名在地圖放到最大時顯示。']},
  {v:'2026-12-06.19',items:['共軍護航艦（055、052D）的對地巡弋飛彈改成手動：點選艦艇按「發射對地巡弋飛彈」，再點守方單位或台灣機場，面板可選齊射艘數（每艘 4 枚）並預覽防空攔截；不再自動併入火力點，沒用的留到下回合。電腦攻方不變。美軍護航艦的戰斧原本就可由你手動指揮（盟軍由玩家操作時）。']},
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
