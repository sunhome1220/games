'use strict';
// 車內廣播：多語言語音（Web Speech API）＋字幕。
// 【依據】北捷到站廣播：國語、閩南語（台語）、客家語（依《大眾運輸工具播音語言平等保障法》）加上英語；
//        日語自 2018 年起在熱門景點與轉乘站增設（共 21 站），韓語自 2023 年起先在 15 站增設，
//        2024 年計畫擴及全線 117 站（搜尋時未確認是否如期完成）。日語站名唸法（訓讀／音讀／華語音譯）曾有爭議。
// 【限制】瀏覽器通常沒有台語、客語語音，這兩種只顯示字幕；日語、韓語的站名沒有官方讀法資料，
//        用裝置語音唸漢字站名，唸法可能不準；「熱門與轉乘站」名單依報導點名的站名加上轉乘站，並不完整。
// 順序依報導：北捷廣播依序為國語、英語、日語、韓語、台語、客語
const BC_LANGS=[
  {id:'zh', name:'國語',   vp:['zh-tw','zh-hk','zh-cn','zh'], tag:'#e8c88a'},
  {id:'en', name:'English',vp:['en-us','en-gb','en'],         tag:'#74c0fc'},
  {id:'ja', name:'日本語', vp:['ja'],                         tag:'#ff8fa3'},
  {id:'ko', name:'한국어', vp:['ko'],                         tag:'#7bd88f'},
  {id:'nan',name:'台語',   vp:['nan','zh-min-nan'],           tag:'#ff9b7b'},
  {id:'hak',name:'客語',   vp:['hak'],                        tag:'#c8a2f0'}
];
// 報導中點名有日語／韓語廣播的站（部分名單）
const BC_NAMED_JK=new Set(['士林','台北101/世貿','民權西路','松江南京','台北車站','西門','淡水','中正紀念堂','關渡','石牌']);
function bcIsTransfer(name){let n=0;for(const k in LINES)if(LINES[k].st.includes(name))n++;return n>1;}
function bcLangOk(id,st){
  if(id!=='ja'&&id!=='ko')return true;
  return SET.bcJk==='all'||BC_NAMED_JK.has(st.name)||bcIsTransfer(st.name);
}
// 語句：kind = next（下一站）／arrive（到站）／lead（本列車往）
const BC_TXT={
  zh:(k,n,s)=>k==='next'?`下一站，${n.zh}`:k==='arrive'?`${n.zh}到了，請由${s==='L'?'左':'右'}側車門下車`:`本列車往${n.zh}`,
  // 台語、客語：沒有正確的語句與語音資料，不編造；只標示站名與「無語音」
  nan:(k,n,s)=>`${n.zh}（台語廣播；此裝置沒有台語語音）`,
  hak:(k,n,s)=>`${n.zh}（客語廣播；此裝置沒有客語語音）`,
  en:(k,n,s)=>k==='next'?`The next station is ${n.en}.`:k==='arrive'?`This is ${n.en}. The doors will open on the ${s==='L'?'left':'right'} side.`:`This train is bound for ${n.en}.`,
  ja:(k,n,s)=>k==='next'?`次は、${n.zh}です。`:k==='arrive'?`${n.zh}に到着しました。${s==='L'?'左':'右'}側のドアが開きます。`:`この電車は${n.zh}行きです。`,
  ko:(k,n,s)=>k==='next'?`다음 역은 ${n.zh}입니다.`:k==='arrive'?`${n.zh}에 도착했습니다. ${s==='L'?'왼쪽':'오른쪽'} 문이 열립니다.`:`이 열차는 ${n.zh}행입니다.`
};
let BCV=[];            // 裝置語音清單
let BCAP=null;         // 目前字幕 {lines:[{id,name,tag,text,voice}],t0,dur}
function bcLoadVoices(){try{if('speechSynthesis' in window)BCV=speechSynthesis.getVoices()||[];}catch(e){BCV=[];}}
if('speechSynthesis' in window){bcLoadVoices();try{speechSynthesis.addEventListener('voiceschanged',()=>{bcLoadVoices();if(typeof fillMenu==='function'&&document.getElementById('m-bcinfo'))bcShowInfo();});}catch(e){}}
// 語音品質評分：名稱含 Premium／Enhanced／Neural／Natural 等（較自然的神經網路或加強版語音）加分，
// 含 Compact／eSpeak 等（簡化版、機械感重）扣分。這只是依名稱的啟發式，不保證每個裝置都更好聽。
function bcVoiceScore(v){
  const n=(v.name||'');let s=0;
  if(/premium|enhanced|neural|natural|wavenet|studio/i.test(n))s+=30;
  if(/online/i.test(n))s+=5;
  if(/^(google|microsoft)/i.test(n))s+=8;
  if(/siri/i.test(n))s+=12;
  if(/compact|espeak|novelty|whisper|zarvox|bad news|bells|cellos|organ|boing|bubbles|trinoids/i.test(n))s-=40;
  if(v.localService===false&&!/online/i.test(n))s+=2;
  return s;
}
// 從語音清單中挑出語言前綴相符的最佳語音（同分取清單中靠前者）
function bcPickVoice(list,prefix){
  let best=null,bs=-1e9;
  for(const v of list){if(!(v.lang||'').toLowerCase().replace('_','-').startsWith(prefix))continue;const s=bcVoiceScore(v);if(s>bs){bs=s;best=v;}}
  return best;
}
function bcVoice(id){
  const L=BC_LANGS.find(l=>l.id===id);if(!L)return null;
  for(const p of L.vp){const v=bcPickVoice(BCV,p);if(v)return v;}
  return null;
}
function bcShowInfo(){
  const el=document.getElementById('m-bcinfo');if(!el)return;
  if(!('speechSynthesis' in window)){el.innerHTML='這個瀏覽器不支援語音播報，只會顯示字幕。';return;}
  el.innerHTML='此裝置的語音：'+BC_LANGS.map(l=>`<span style="color:${bcVoice(l.id)?'#7bd88f':'#ff9b7b'}">${l.name}${bcVoice(l.id)?'✓':'✗'}</span>`).join('　')+(bcVoice('zh')||bcVoice('en')?'<br><span style="opacity:.7">使用的語音：'+['zh','en'].map(i=>bcVoice(i)).filter(Boolean).map(v=>v.name).join('、')+'（自動挑選名稱含 Premium／Enhanced／Neural 等較自然的語音；要更自然可到系統設定下載「加強版」語音）</span>':'')+
    '<br>✗ 的語言只顯示字幕（瀏覽器通常沒有台語、客語語音）。日語、韓語站名以裝置語音唸漢字，唸法可能不準。';
}
// 英語廣播的站名唸法：站名是漢語拼音時，英文語音會把拼音當英文單字唸錯（例如 Jiangzicui），
// 所以拼音的部分改用國語語音唸漢字；站名中的英文單字（Temple、Hall、Park…）仍用英文語音。
// BC_EN_ALL：整個站名本來就是英文或慣用英文名，全部用英文語音；BC_EN_SEG：拼音＋英文單字的混合站名；其餘為純拼音站名。
const BC_EN_ALL=new Set(['中正紀念堂','國父紀念館','台北車站','台北101/世貿','市政府','台大醫院','台北小巨蛋','台電大樓','亞東醫院','動物園','科技大樓']);
const BC_EN_SEG={
  '龍山寺':[['zh','龍山'],['en','Temple']],'善導寺':[['zh','善導'],['en','Temple']],
  '大安森林公園':[['zh','大安'],['en','Park']],'大湖公園':[['zh','大湖'],['en','Park']],
  '民權西路':[['zh','民權'],['en','West Road']],'劍南路':[['zh','劍南'],['en','Road']],
  '新店區公所':[['zh','新店'],['en','District Office']],'萬芳社區':[['zh','萬芳'],['en','Community']],'萬芳醫院':[['zh','萬芳'],['en','Hospital']],
  '中山國中':[['zh','中山'],['en','Junior High School']],'松山機場':[['zh','松山'],['en','Airport']],
  '南港軟體園區':[['zh','南港'],['en','Software Park']],'南港展覽館':[['en','Taipei'],['zh','南港'],['en','Exhibition Center']],
  '廣慈/奉天宮':[['zh','廣慈'],['zh','奉天'],['en','Temple']]
};
// 回傳英語句子的朗讀片段 [[語言, 文字], ...]；沒有國語語音時退回整句英文
function bcEnParts(kind,st,enName){
  const lead=kind==='next'?'The next station is':kind==='arrive'?'This is':'This train is bound for';
  const tail=kind==='arrive'?`The doors will open on the ${st.side==='L'?'left':'right'} side.`:'';
  const whole=BC_TXT.en(kind,{zh:st.name,en:enName},st.side);
  if(!bcVoice('zh'))return [['en',whole]];
  let segs;
  if(BC_EN_ALL.has(st.name))segs=[['en',enName.replace('/',', ')]];
  else if(BC_EN_SEG[st.name])segs=BC_EN_SEG[st.name];
  else segs=[['zh',st.name]];
  const out=[['en',lead],...segs];
  if(tail)out.push(['en',tail]);
  return out;
}
// 播報：依設定的語言與站別組出句子，顯示字幕並依序朗讀
// 目前字幕要顯示哪一行（索引）：朗讀完後輪流顯示沒有語音的語言；沒有朗讀事件時用計時輪流；否則是正在朗讀的那一種語言
function bcCurIdx(now){
  const c=BCAP;if(!c)return -1;const n=c.lines.length,el=now-c.t0;
  if(c.tailT)return c.tail[Math.min(c.tail.length-1,Math.floor((now-c.tailT)/2200))];
  if(!c.evt&&el>2500)return Math.min(n-1,Math.floor(el/2600));
  return c.cur;
}
function announce(kind,st){
  const g=G;if(!SET.bcOn||!g||!st)return;
  const en=g.L.en?g.L.en[st.idx]:st.name,n={zh:st.name,en:en||st.name};
  const lines=[];
  for(const L of BC_LANGS){
    if(!SET.bcLangs.includes(L.id)||!bcLangOk(L.id,st))continue;
    lines.push({id:L.id,name:L.name,tag:L.tag,text:BC_TXT[L.id](kind,n,st.side),voice:!!bcVoice(L.id)});
  }
  if(!lines.length)return;
  // 字幕一次只顯示「正在播的那一種語言」：有語音的語言以該語言第一段開始朗讀（onstart）為準；
  // 沒有語音的語言（例如台語、客語）排在最後，各顯示約 2.2 秒；瀏覽器不發出朗讀事件時，改用計時輪流顯示。
  const cap=BCAP={lines,t0:performance.now(),dur:Math.max(kind==='next'?9000:7000,lines.length*2600+800),cur:0,evt:false,tail:null,tailT:0};
  const startTail=()=>{
    if(BCAP!==cap||cap.tailT)return;
    const un=[];lines.forEach((l,i)=>{if(!l.spoken)un.push(i);});
    const now=performance.now();
    if(!un.length){cap.dur=Math.min(cap.dur,now-cap.t0+900);return;}
    cap.tail=un;cap.tailT=now;cap.dur=now-cap.t0+un.length*2200+700;
  };
  let lastU=null;
  if('speechSynthesis' in window){
    try{
      speechSynthesis.cancel();
      lines.forEach((l,i)=>{
        if(!l.voice)return;                       // 沒有語音的語言只顯示字幕，不用別的語言的聲音假裝
        const parts=l.id==='en'?bcEnParts(kind,st,n.en):[[l.id,l.text]];
        let first=true;
        for(const [lang,text] of parts){
          const v=bcVoice(lang);if(!v)continue;
          const u=new SpeechSynthesisUtterance(text);u.voice=v;u.lang=v.lang;u.rate=(l.id==='en'?0.88:0.95)*(0.97+Math.random()*0.06);u.pitch=0.98+Math.random()*0.05;
          if(first){first=false;l.spoken=true;u.onstart=()=>{if(BCAP===cap){cap.cur=i;cap.evt=true;}};}
          lastU=u;speechSynthesis.speak(u);
        }
      });
      if(lastU){const prev=lastU.onstart;lastU.onend=lastU.onerror=startTail;}
    }catch(e){}
  }
  if(!lastU)startTail();                          // 完全沒有語音：全部用計時輪流顯示
}
