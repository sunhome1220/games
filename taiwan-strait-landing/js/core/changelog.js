'use strict';
/* ---------- 更新內容（CHANGELOG）：更版後第一次開啟時自動顯示，也可從頁尾「更新內容」重看 ---------- */
/* 只留最近 15 版；更早的在 changelog_old.js（要看「全部」時才載入，開頁不載入） */
const CHANGELOG=[
  {v:'2026-12-11.08',items:['共軍：大陸上等運輸船的旅可按「排隊上船」（或「全部等船的旅排隊」）：每回合自動往最近的港口移動，登陸艦或滾裝船一可用就在港口裝船（不消耗移動，點海面即可出航；有航行目的地的會接著出航）','已在港口裝船的旅改走陸路會下船，船回運力池']},
  {v:'2026-12-11.07',items:['魚雷動畫改成水下暗影：半透明深色彈體在水面下前進、拖出白色航跡與上浮消散的小氣泡；命中時在船底掀起白色水柱']},
  {v:'2026-12-11.06',items:['手機橫向：單位資訊卡改併入右側欄（右側欄加寬，卡片在上、三個操作按鈕排成一列在下），不再蓋住地圖中央；選到的單位若被擠出畫面會自動對準','手機橫向：資訊卡文字、地圖工具鈕與操作按鈕放大一級，方便投到大螢幕時操作']},
  {v:'2026-12-11.05',items:['美軍攻擊潛艦資訊卡加「魚雷攻擊（60 km）」「魚叉攻擊（120 km）」：點目標後選枚數，並預覽命中與被反潛兵力發現的機率','修正：潛艦魚叉射程原本誤算成 60 km，改為 120 km（電腦代打結果因此改變）','不能開火時，按鈕旁寫出原因（本階段已開火、射程內沒有敵艦、已用完）']},
  {v:'2026-12-11.04',items:['航艦打擊群的打擊改成先跳確認面板（比照台軍縱深打擊）：艦隊齊射可選火力（自動／艦射反艦／海上打擊型戰斧）與總枚數，程式分配到射程內的艦（先裝滿能射最多的，沒用到的艦保留）；艦載機對艦可選這一波用幾枚；戰斧對地可選幾艘齊射；都預覽對方攔截、突破與預期命中，預期傷害超過目標剩餘戰力時提醒','護航艦資訊卡加「對艦射擊」（只由這艘發射；打不了時寫原因）','修正：航艦打擊群剛進場的那個回合，護航艦不能開火（進場時射擊次數是 0）']},
  {v:'2026-12-11.03',items:['音效改用物理模型合成：爆炸＝衝擊波（Friedlander 波形）＋地面反射＋火球轟鳴＋滾雷尾音＋碎片劈啪＋遠方地形回音；海面爆炸與落海加水柱與水花落下聲；砲擊、火箭發射（噴流劈啪聲、升空遠離變悶）、巡弋飛彈（助推器→渦輪嘯音）、高空攔截（兩聲悶爆＋長滾雷）各自重做；開局後在背景預先算好，每種 2～3 個版本輪流播放','來襲飛彈命中前約 1 秒有掠過的呼嘯聲；畫面外越遠的爆炸聲越晚到（最多約 0.6 秒）；大爆炸時配樂暫時壓低']},
  {v:'2026-12-11.02',items:['航艦命令（艦隊齊射、艦載機對艦／對地）選目標更好用：手機按下後資訊卡自動縮成小標籤，地圖上方出現提示列（目標數、「下一個」捲到下一個目標、「取消」），畫面外的目標在地圖邊緣用綠色箭頭指出方向（點箭頭捲過去）；點錯地方會說明原因（己方單位、超出射程、份額用完），不再直接取消；打完後資訊卡恢復']},
  {v:'2026-12-11.01',items:['戰機與直升機改成「呼嘯而過」：聲音沿動畫的起點→終點由左聲道移到右聲道（依地圖畫面位置），接近時音高偏高、越過後降低（都卜勒效應），最接近時最響、遠離時變悶；戰機加上渦輪高頻嘯音，直升機改成每片槳葉的拍擊聲（約 21 次／秒）＋尾旋翼與引擎聲，不再是電子嗡嗡聲']},
  {v:'2026-12-10.10',items:['結局音樂：任務或戰局結束時，背景配樂在 1.5 秒內淡出，接著播放約 10 秒的結局曲（成功＝D 大調銅管凱旋、失敗＝D 小調法國號輓歌），播完後背景配樂從安靜段落慢慢淡入；只開音效時仍是短號角']},
  {v:'2026-12-10.09',items:['配樂改成合成管弦樂：弦樂群、低音弦樂跳弓、法國號與小號、定音鼓、軍鼓、鈸、合唱，加上音樂廳殘響；D 小調、每 8 小節一句的主題由法國號吹奏，依戰況三段（待命：弦樂長音＋法國號主題；交戰：加入低音弦樂跳弓與定音鼓；決戰：小號高八度吹主題、銅管重音、定音鼓滾奏、合唱與鈸）','結局配樂：勝利是 D 大調銅管號角，失敗是低音弦樂下行']},
  {v:'2026-12-10.08',items:['音效重做：加上戶外空間殘響（爆炸有回音拖尾）、改用較低沉的棕噪音與粉紅噪音並加輕微失真、爆炸分成低頻衝擊＋主體轟鳴＋碎裂劈啪＋滾雷尾巴、每次播放略有不同；依地圖位置定位（畫面左右＝左右聲道，畫面外越遠越悶越小）；拿掉晶片風格的方波與三角波']},
  {v:'2026-12-10.07',items:['新增配樂與音效（全部即時合成，不需音檔）：飛彈發射、爆炸、海面爆炸、攔截、戰機掠過、直升機、潛艦聲納、輪到你操作的提示音；配樂是 D 小調的弦樂鋪底與戰鼓，依戰況分三段緊張度（待命／交戰／登陸或決戰），結局有勝負配樂','地圖工具列新增聲音按鈕：配樂＋音效 → 只有音效 → 靜音（記在這台裝置）；預設開啟、音量偏小，第一次點擊後才會出聲（瀏覽器規定）']},
  {v:'2026-12-10.06',items:['修正動畫錯位：共軍空襲約三成原本畫成從畫面上一個固定的海上點起飛（不是航艦實際的位置），看起來像飛彈從空海射出、戰機飛回空海；現在改成從實際的共軍航艦棋子起飛（彈道飛彈仍從大陸發射）','艦載機出擊後，返航改飛回航艦「現在」的位置（電腦常在戰機返航途中把航艦移走）']},
  {v:'2026-12-10.05',items:['防空壓制改成明確的反輻射作戰：原本空戰時每回合 50% 機率直接「守方防空 −1」，現在改成共軍出動殲-16D 反輻射打擊包（依制空 1～3 批，推估），只打得到上一回合雷達開機接戰過的防空營，每批約 40% 打掉 1 步，防空營反擊也會擊落共軍戰機（推估）；雷達沒開機的營不會被反輻射飛彈鎖定']},
  {v:'2026-12-10.04',items:['電腦螢幕上，單位資訊卡改成可拖曳的浮動視窗（預設在地圖右下角，位置會記住；連點兩下回到預設位置）；按「⇲」可固定回右側欄，側欄的「↗ 浮動視窗」再切回來']},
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
